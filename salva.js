/* «Salva per l'uso senza rete»: pezzo comune a tutti gli atlanti (Metodo Atlanti, 25/12/2026; dotazione punto 24).
   Il service worker (sw.js) tiene già una copia di ciò che si è guardato: questo bottone chiede in una volta tutti i file
   che servono (schede, traduzioni), così finiscono nella copia e l'atlante si legge anche senza rete.
   - Niente parte da solo la prima volta: decide la persona. Per chi ha già salvato, a ogni apertura (rinfresca()) si riscaricano
     in silenzio solo i file che mancano nella copia, per esempio dopo un aggiornamento (non con «risparmio dati» acceso).
     Non ci si fida di un numero di versione: subito dopo un aggiornamento la copia vecchia può esserci ancora.
   - Un file che manca non ferma gli altri: alla fine si dice quanti ne mancano, e il segno «salvato» si mette solo se ci sono tutti.
   - Lo sfondo della mappa resta solo nelle zone già viste: lo dice il messaggio finale.
   Come si usa: Salva.collega({ bottone, stato, prefisso: 'sigla', tr, file: () => ['dati/schede/0.json', …] })
     file: elenco (o promessa di un elenco) di indirizzi dello stesso sito, uguali a quelli che chiede l'app (con lo stesso ?v=).
     zona (facoltativo, punto 49): { bottone, limiti: () => ({ o, s, e, n }), file: limiti => [...], massimo: 400 }  «Salva solo questa zona»:
       solo i file dei luoghi nella parte di mappa che si vede. Serve dove i dati sono divisi in molti file; con un file solo non fa risparmiare niente.
       Le zone si ricordano (<prefisso>-zone): dopo un aggiornamento i loro file si riprendono da soli.
   Le funzioni pure si provano con prove/prova_salva.mjs. */
var Salva = (function () {
  'use strict';
  var INSIEME = 4;   // file chiesti nello stesso momento
  /* solo indirizzi relativi dello stesso sito, senza doppioni: niente «https://…», «//…», «data:», «../» */
  function pulisci(l) {
    var visti = {};
    return (Array.isArray(l) ? l : []).filter(function (f) {
      if (typeof f !== 'string' || !/^[a-z0-9_][^\s"'<>\\]*$/i.test(f) || /^[a-z][a-z0-9+.-]*:/i.test(f) || /(^|\/)\.\.(\/|$)/.test(f) || visti[f]) return false;
      visti[f] = 1; return true;
    });
  }
  function puo(w) {
    return !!(w && w.navigator && 'serviceWorker' in w.navigator && 'caches' in w && w.location &&
      (w.location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(w.location.hostname)));
  }
  /* chiede tutti i file, pochi per volta; avanti(fatti, tutti) a ogni file; promessa di { tutti, falliti: [...] } */
  function prendi(file, chiedi, avanti) {
    var l = pulisci(file), i = 0, fatti = 0, falliti = [];
    function uno() {
      if (i >= l.length) return Promise.resolve();
      var f = l[i++];
      return Promise.resolve().then(function () { return chiedi(f); }).then(function (r) {
        /* il corpo si legge fino in fondo: solo così la copia è intera */
        if (!r || !r.ok) { falliti.push(f); return; }
        return r.arrayBuffer ? r.arrayBuffer() : null;
      }).catch(function () { if (falliti.indexOf(f) < 0) falliti.push(f); }).then(function () { fatti++; if (avanti) avanti(fatti, l.length); return uno(); });
    }
    var fila = []; for (var k = 0; k < Math.min(INSIEME, l.length); k++) fila.push(uno());
    return Promise.all(fila).then(function () { return { tutti: l.length, falliti: falliti }; });
  }
  function collega(o, w) {
    w = w || window;
    var tr = o.tr || function (s) { return s; }, chiave = o.prefisso + '-senza-rete', b = o.bottone, occupato = false;
    if (!b) return null;
    if (!puo(w)) { b.hidden = true; return null; }
    function di(t) { if (o.stato) o.stato.textContent = t; }
    function memoria(v) { try { if (v === undefined) return w.localStorage.getItem(chiave); w.localStorage.setItem(chiave, v); } catch (e) {} return null; }
    function chiedi(f) { return w.fetch(f, { cache: 'no-cache' }); }
    function elenco() { return Promise.resolve().then(function () { return o.file(); }).then(pulisci); }
    /* «ready» non risponde mai se il service worker non parte: dopo un po' si smette di aspettare e lo si dice */
    function pronto() {
      return Promise.race([w.navigator.serviceWorker.ready, new Promise(function (_, no) { setTimeout(function () { no(new Error('service worker fermo')); }, o.attesa || 15000); })]);
    }
    function salva() {
      if (occupato) return Promise.resolve(null);
      occupato = true; b.disabled = true; di(tr('Preparo il salvataggio…'));
      return pronto().then(elenco).then(function (l) {
        if (!l.length) throw new Error('niente da salvare');
        return prendi(l, chiedi, function (n, m) { di(tr('Salvo: {n} di {m}…').replace('{n}', n).replace('{m}', m)); });
      }).then(function (r) {
        if (r.falliti.length) di(tr('Mancano {n} file: riprova quando la rete è buona.').replace('{n}', r.falliti.length));
        else { memoria('1'); di(tr('Fatto: l\'atlante si apre anche senza rete. Lo sfondo della mappa resta solo nelle zone già viste.')); }
        return r;
      }).catch(function () { di(tr('Non sono riuscito a salvare: riprova quando la rete è buona.')); return null; })
        .then(function (r) { occupato = false; b.disabled = false; return r; });
    }
    /* ---- una zona sola ---- */
    var z = o.zona, kZone = o.prefisso + '-zone';
    function buona(l) { return !!l && ['o', 's', 'e', 'n'].every(function (k) { return typeof l[k] === 'number' && isFinite(l[k]); }) && l.s < l.n; }
    function zone(v) {
      try { if (v) { w.localStorage.setItem(kZone, JSON.stringify(v.slice(-20))); return v; } var l = JSON.parse(w.localStorage.getItem(kZone) || '[]'); return Array.isArray(l) ? l.filter(buona) : []; } catch (e) { return []; }
    }
    function fileZona(l) { return Promise.resolve().then(function () { return z.file(l); }).then(pulisci); }
    function salvaZona() {
      if (occupato) return Promise.resolve(null);
      var l = z.limiti(); if (!buona(l)) { di(tr('Non sono riuscito a salvare: riprova quando la rete è buona.')); return Promise.resolve(null); }
      occupato = true; z.bottone.disabled = b.disabled = true; di(tr('Preparo il salvataggio…'));
      return pronto().then(function () { return fileZona(l); }).then(function (f) {
        if (!f.length) { di(tr('Qui non c\'è niente da salvare: sposta la mappa su un\'altra zona.')); return null; }
        if (f.length > (z.massimo || 400)) { di(tr('La zona è troppo grande: avvicina la mappa e riprova.')); return null; }
        return prendi(f, chiedi, function (n, m) { di(tr('Salvo: {n} di {m}…').replace('{n}', n).replace('{m}', m)); }).then(function (r) {
          if (r.falliti.length) di(tr('Mancano {n} file: riprova quando la rete è buona.').replace('{n}', r.falliti.length));
          else { var t = JSON.stringify(l); zone(zone().filter(function (x) { return JSON.stringify(x) !== t; }).concat([l])); di(tr('Fatto: questa zona si apre anche senza rete. Lo sfondo della mappa resta solo nelle zone già viste.')); }
          return r;
        });
      }).catch(function () { di(tr('Non sono riuscito a salvare: riprova quando la rete è buona.')); return null; })
        .then(function (r) { occupato = false; z.bottone.disabled = b.disabled = false; return r; });
    }
    if (z && z.bottone) { z.bottone.hidden = false; z.bottone.addEventListener('click', salvaZona); }
    function daTenere() {   // tutto, se la persona ha salvato tutto; altrimenti i file delle sue zone
      if (memoria()) return elenco();
      return Promise.all(zone().map(fileZona)).then(function (l) { return pulisci([].concat.apply([], l)); });
    }
    /* a ogni apertura: solo per chi aveva già salvato, solo i file che mancano, in silenzio */
    function rinfresca() {
      var c = w.navigator.connection;
      if ((!memoria() && !(z && zone().length)) || w.navigator.onLine === false || (c && c.saveData)) return Promise.resolve(false);
      return pronto().then(daTenere).then(function (l) {
        return Promise.all(l.map(function (f) { return w.caches.match(f).then(function (x) { return x ? null : f; }); }));
      }).then(function (m) { return prendi(m.filter(Boolean), chiedi); }).then(function (r) { return !r.falliti.length; }).catch(function () { return false; });
    }
    b.addEventListener('click', salva);
    return { salva: salva, salvaZona: salvaZona, rinfresca: rinfresca };
  }
  var TESTI = ['Salva per l\'uso senza rete', 'Salva solo questa zona', 'Qui non c\'è niente da salvare: sposta la mappa su un\'altra zona.', 'La zona è troppo grande: avvicina la mappa e riprova.',
    'Fatto: questa zona si apre anche senza rete. Lo sfondo della mappa resta solo nelle zone già viste.', 'Preparo il salvataggio…', 'Salvo: {n} di {m}…', 'Mancano {n} file: riprova quando la rete è buona.',
    'Fatto: l\'atlante si apre anche senza rete. Lo sfondo della mappa resta solo nelle zone già viste.', 'Non sono riuscito a salvare: riprova quando la rete è buona.'];
  return { pulisci: pulisci, puo: puo, prendi: prendi, collega: collega, TESTI: TESTI };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Salva;
