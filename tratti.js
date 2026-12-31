/* tratti.js — proprio della Fauna (29/12/2026, idee nate dal confronto con i concorrenti):
   «Confronta due animali», «Record», ricerca per caratteristiche, gioco «Chi pesa di più?», grandezza accanto a una persona,
   «Animale del giorno». Tutto parte da dati/tratti.json (strumenti/tratti.py): un riassunto di ciò che le schede già mostrano,
   che si scarica solo quando serve.  riga: [id, peso g, lunghezza cm, vita anni, attività, dove sta, mangia]
   In app.js c'è solo l'aggancio (FaunaApp). */
var Tratti = (function () {
  'use strict';
  var o = null, righe = null, per = null, arrivo = null;
  var ATT = { d: 'diurno', n: 'notturno', c: 'crepuscolare' };
  var DOVE = { t: 'a terra', r: 'sugli alberi', a: 'in acqua', s: 'sottoterra', x: 'sulle rocce', v: 'in volo' };
  var MANGIA = { c: 'altri animali', e: 'piante', o: 'animali e piante' };
  var PESI = { 1: [0, 100], 2: [100, 1000], 3: [1000, 10000], 4: [10000, 100000], 5: [100000, Infinity] };
  var RECORD = { peso: [1, 'Il più pesante'], lungo: [2, 'Il più lungo'], vita: [3, 'Quello che vive di più'] };
  var PERSONA = 1.7, MANO = 0.18;

  function $(id) { return document.getElementById(id); }
  function tr(t, d) { return o.tr(t, d); }
  function sic(t) { return o.A.sicuro(t); }

  /* ---------- funzioni pure, provate da prove/prova_tratti.py ---------- */
  function indice(lista) { var p = {}; lista.forEach(function (r) { p[r[0]] = r; }); return p; }
  /* passa la riga i filtri scelti? scelte: { att, dove, mangia, peso } ('' = non importa) */
  function passa(r, scelte) {
    if (!r) return false;
    if (scelte.att && r[4].indexOf(scelte.att) < 0) return false;
    if (scelte.dove && r[5].indexOf(scelte.dove) < 0) return false;
    if (scelte.mangia && r[6] !== scelte.mangia) return false;
    if (scelte.peso) { var f = PESI[scelte.peso]; if (!r[1] || r[1] < f[0] || r[1] >= f[1]) return false; }
    return true;
  }
  function attivi(scelte) { return !!(scelte.att || scelte.dove || scelte.mangia || scelte.peso); }
  /* i primi `quanti` per la colonna `col`, fra le righe che `tiene` accetta */
  function primi(lista, col, quanti, tiene) {
    return lista.filter(function (r) { return r[col] && (!tiene || tiene(r)); }).sort(function (a, b) { return b[col] - a[col]; }).slice(0, quanti);
  }
  /* una classifica ha senso solo se il dato c'è per almeno 100 animali e per almeno 3 su 100 del gruppo (29/12/2026: fra i pesci
     la lunghezza c'era per 18 specie e il «secondo pesce più lungo» risultava il grongo) */
  function bastano(quanti, tutti) { return quanti >= 100 && quanti >= 0.03 * tutti; }
  /* quante volte: 12 → «12», 1,4 → «1,4»; sotto 1,15 i due valori sono «quasi uguali» */
  function volte(a, b) { if (!a || !b) return 0; var x = Math.max(a, b) / Math.min(a, b); return x < 1.15 ? 1 : x >= 10 ? Math.round(x) : Math.round(x * 10) / 10; }
  /* scala del disegno della grandezza: { metro: pixel per metro, cosa: 'persona' | 'mano' } */
  function scala(m, largo, alto) {
    var cosa = m >= 0.4 ? 'persona' : 'mano';
    var k = cosa === 'persona' ? Math.min(alto / PERSONA, (largo - 14) / (m + 0.55)) : Math.min(alto / (MANO * 0.5), (largo - 16) / (m + MANO));
    return { metro: k, cosa: cosa };
  }
  /* una domanda di «Chi pesa di più?»: `quante` voci con pesi ben distanti (il primo almeno il doppio del secondo) */
  function sfida(voci, pesoDi, quante, rng) {
    var con = voci.filter(function (s) { return pesoDi(s) > 0; });
    if (con.length < quante * 3) return null;
    for (var t = 0; t < 40; t++) {
      var scelti = [], visti = {};
      while (scelti.length < quante) { var s = con[Math.floor(rng() * con.length)]; if (!visti[s.id]) { visti[s.id] = 1; scelti.push(s); } }
      var ord = scelti.slice().sort(function (a, b) { return pesoDi(b) - pesoDi(a); }), bene = pesoDi(ord[0]) >= 2 * pesoDi(ord[1]);
      for (var i = 1; bene && i < ord.length - 1; i++) if (pesoDi(ord[i]) < 1.3 * pesoDi(ord[i + 1])) bene = false;
      if (bene) return { scelti: scelti, primo: ord[0], ordine: ord };
    }
    return null;
  }
  /* l'animale di un giorno: sempre lo stesso per tutti in quel giorno, e cambia ogni giorno */
  function delGiorno(nomi, data) {
    if (!nomi.length) return null;
    var g = Math.floor(Date.UTC(data.getFullYear(), data.getMonth(), data.getDate()) / 864e5);
    return nomi.slice().sort()[(g * 37) % nomi.length];
  }

  /* ---------- i dati ---------- */
  function carica() {
    if (righe) return Promise.resolve(righe);
    if (!arrivo) {
      arrivo = o.leggi(o.dato('tratti.json')).then(function (d) { righe = d.righe; per = indice(righe); return righe; });
      arrivo.catch(function () { arrivo = null; });
    }
    return arrivo;
  }
  function senzaDati() { return '<p class="nota">' + sic(tr('Senza rete questi dati non si possono scaricare. Riprova quando torna la rete.')) + '</p>'; }
  function elenco(lettere, nomi) { return lettere.split('').map(function (x) { return nomi[x] ? sic(tr(nomi[x])) : ''; }).filter(Boolean).join(', '); }
  function valore(r, col) {
    var l = o.lingua();
    if (!r || !r[col]) return '—';
    if (col === 1) return o.A.peso(r[1] / 1000, l);
    if (col === 2) return o.A.lunghezza(r[2] / 100, l);
    if (col === 3) return sic(o.durata(r[3]));
    if (col === 4) return elenco(r[4], ATT);
    if (col === 5) return elenco(r[5], DOVE);
    return sic(tr(MANGIA[r[6]] || ''));
  }

  /* ---------- ricerca per caratteristiche (in «Altre scelte») ---------- */
  function scelteOra() {
    return { att: $('tratti-att').value, dove: $('tratti-dove').value, mangia: $('tratti-mangia').value, peso: $('tratti-peso').value };
  }
  function cambiaFiltri() {
    var s = scelteOra(), nota = $('tratti-nota');
    if (!attivi(s)) { o.filtro = null; nota.hidden = true; o.aggiorna(); return; }
    carica().then(function () {
      o.filtro = function (x) { return passa(per[x.id], s); };
      nota.hidden = false; nota.textContent = tr('Si vedono solo gli animali di cui l\'Atlante conosce questo dato: {n} su {tutti}.',
        { n: o.A.cifra(righe.length, o.lingua()), tutti: o.A.cifra(o.specie().length, o.lingua()) });
      o.aggiorna();
    }, function () { nota.hidden = false; nota.textContent = tr('Senza rete questi dati non si possono scaricare. Riprova quando torna la rete.'); });
  }
  function azzeraFiltri() {
    ['tratti-att', 'tratti-dove', 'tratti-mangia', 'tratti-peso'].forEach(function (id) { $(id).value = ''; });
    o.filtro = null; $('tratti-nota').hidden = true;
  }

  /* ---------- la grandezza accanto a una persona o a una mano ---------- */
  function sagoma(m, colore) {
    var W = 300, H = 96, s = scala(m, W - 20, H - 26), k = s.metro, base = H - 20, h = '', x0 = 8;
    var lung = Math.max(3, m * k);
    if (s.cosa === 'persona') {
      var a = PERSONA * k, t = base - a, cx = x0 + 0.27 * k;
      h += '<g fill="currentColor" opacity="0.55"><circle cx="' + cx.toFixed(1) + '" cy="' + (t + 0.12 * k).toFixed(1) + '" r="' + (0.12 * k).toFixed(1) + '"/>' +
        '<rect x="' + (cx - 0.2 * k).toFixed(1) + '" y="' + (t + 0.27 * k).toFixed(1) + '" width="' + (0.4 * k).toFixed(1) + '" height="' + (0.68 * k).toFixed(1) + '" rx="' + (0.08 * k).toFixed(1) + '"/>' +
        '<rect x="' + (cx - 0.17 * k).toFixed(1) + '" y="' + (t + 0.93 * k).toFixed(1) + '" width="' + (0.14 * k).toFixed(1) + '" height="' + (0.77 * k).toFixed(1) + '"/>' +
        '<rect x="' + (cx + 0.03 * k).toFixed(1) + '" y="' + (t + 0.93 * k).toFixed(1) + '" width="' + (0.14 * k).toFixed(1) + '" height="' + (0.77 * k).toFixed(1) + '"/></g>';
      x0 += 0.55 * k + 6;
    } else {
      var lm = MANO * k, am = lm * 0.5;
      h += '<g fill="currentColor" opacity="0.55"><rect x="' + x0 + '" y="' + (base - am).toFixed(1) + '" width="' + (lm * 0.55).toFixed(1) + '" height="' + am.toFixed(1) + '" rx="' + (am * 0.2).toFixed(1) + '"/>';
      for (var d = 0; d < 4; d++) h += '<rect x="' + (x0 + lm * 0.5).toFixed(1) + '" y="' + (base - am + d * am * 0.26).toFixed(1) + '" width="' + (lm * 0.5).toFixed(1) + '" height="' + (am * 0.2).toFixed(1) + '" rx="' + (am * 0.1).toFixed(1) + '"/>';
      h += '</g>';
      x0 += lm + 8;
    }
    var y = base - 7;
    h += '<rect x="' + x0.toFixed(1) + '" y="' + y + '" width="' + lung.toFixed(1) + '" height="7" rx="3.5" fill="' + colore + '"/>' +
      '<path d="M' + x0.toFixed(1) + ' ' + (y - 5) + 'v17M' + (x0 + lung).toFixed(1) + ' ' + (y - 5) + 'v17" stroke="currentColor" stroke-width="1"/>';
    return '<svg class="tratti-sagoma" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-hidden="true">' + h +
      '<path d="M0 ' + base + 'H' + W + '" stroke="currentColor" stroke-width="0.6" opacity="0.4"/></svg>';
  }
  function lunghezzaDi(s) {
    var q = s.lu || {}, m = Math.max(q.g || 0, q.m || 0, q.f || 0);
    return m || (s.tr && s.tr.lu ? s.tr.lu[0] / 100 : 0);
  }
  /* il pezzo che entra nella scheda di un animale: la grandezza e il bottone del confronto */
  function nellaScheda(s) {
    if (!o || !s || s.ex) return '';
    var m = lunghezzaDi(s), h = '', l = o.lingua();
    if (m > 0.002 && m < 40) {
      var g = o.A.GRUPPO[s.g] || {}, cosa = scala(m, 280, 70).cosa;
      h += '<figure class="tratti-grandezza">' + sagoma(m, g.colore || '#7a5') + '<figcaption>' +
        sic(tr(cosa === 'persona' ? 'Quanto è lungo: {m}, accanto a una persona alta 1,70 m.' : 'Quanto è lungo: {m}, accanto a una mano di 18 cm.',
          { m: o.A.lunghezza(m, l) })) + '</figcaption></figure>';
    }
    return h + '<p class="tratti-bottoni"><button type="button" class="bottone-piccolo" data-confronta="' + sic(s.id) + '">⚖ ' +
      sic(tr('Confronta con un altro animale')) + '</button></p>' + (typeof Quando !== 'undefined' ? Quando.nellaScheda(s) : '');
  }

  /* ---------- «Confronta due animali» ---------- */
  var coppia = [null, null];
  function cerca(testo, quanti) {
    var t = o.A.semplifica(testo), fatti = [], dopo = [];
    if (t.length < 2) return [];
    var sp = o.specie();
    for (var i = 0; i < sp.length && fatti.length < quanti; i++) {
      var s = sp[i];
      if (s.ex) continue;
      var n = o.A.semplifica(o.nome(s)), k = n.indexOf(t);
      if (k < 0 && o.A.semplifica(s.lat).indexOf(t) !== 0) continue;
      if (k === 0 && per[s.id]) fatti.push(s); else if (dopo.length < quanti) dopo.push(s);
    }
    return fatti.concat(dopo).slice(0, quanti);
  }
  function barra(a, b, colore) {
    var m = Math.max(a || 0, b || 0);
    if (!a || !m) return '';
    return '<span class="tratti-barra" style="width:' + Math.max(2, Math.round(100 * a / m)) + '%;background:' + colore + '"></span>';
  }
  function colonna(i) {
    var s = coppia[i] ? o.perId[coppia[i]] : null;
    return '<div class="tratti-chi">' + (s ? '<strong>' + sic(o.nome(s)) + '</strong> <em translate="no">' + sic(s.lat) + '</em> ' +
        '<button type="button" class="bottone-piccolo" data-tratti-apri="' + sic(s.id) + '">' + sic(tr('Apri la scheda')) + '</button>' : '') +
      '<label>' + sic(tr(s ? 'Cambia animale' : (i ? 'Secondo animale' : 'Primo animale'))) +
      ' <input type="search" autocomplete="off" data-tratti-cerca="' + i + '" placeholder="' + sic(tr('Scrivi un nome…')) + '"></label>' +
      '<div class="tratti-trovati" data-tratti-trovati="' + i + '"></div></div>';
  }
  function disegnaConfronto() {
    var a = coppia[0] ? o.perId[coppia[0]] : null, b = coppia[1] ? o.perId[coppia[1]] : null, ra = a && per[a.id], rb = b && per[b.id];
    var h = '<h2 class="scheda-titolo">' + sic(tr('Confronta due animali')) + '</h2><div class="tratti-coppia">' + colonna(0) + colonna(1) + '</div>';
    if (a && b) {
      var ca = (o.A.GRUPPO[a.g] || {}).colore || '#7a5', cb = (o.A.GRUPPO[b.g] || {}).colore || '#57a';
      if (ca === cb) cb = '#888';
      var riga = function (titolo, x, y, bx, by) {
        return '<tr><th scope="row">' + sic(tr(titolo)) + '</th><td>' + x + (bx || '') + '</td><td>' + y + (by || '') + '</td></tr>';
      };
      h += '<table class="tratti-tabella"><thead><tr><td></td><th scope="col">' + sic(o.nome(a)) + '</th><th scope="col">' + sic(o.nome(b)) + '</th></tr></thead><tbody>';
      h += riga('Gruppo', sic(tr((o.A.GRUPPO[a.g] || {}).nome || '')), sic(tr((o.A.GRUPPO[b.g] || {}).nome || '')));
      h += riga('Stato di conservazione', sic(tr(o.A.STATO[o.A.statoDi(a)].nome)), sic(tr(o.A.STATO[o.A.statoDi(b)].nome)));
      [[1, 'Peso'], [2, 'Lunghezza'], [3, 'Vita più lunga registrata']].forEach(function (c) {
        var x = ra && ra[c[0]], y = rb && rb[c[0]];
        h += riga(c[1], valore(ra, c[0]), valore(rb, c[0]), barra(x, y, ca), barra(y, x, cb));
      });
      h += riga('Attività', valore(ra, 4), valore(rb, 4)) + riga('Dove passa il tempo', valore(ra, 5), valore(rb, 5)) + riga('Cosa mangia', valore(ra, 6), valore(rb, 6));
      h += '</tbody></table>';
      var frasi = [];
      [[1, 'Peso'], [2, 'Lunghezza'], [3, 'Vita più lunga registrata']].forEach(function (c) {
        var x = ra && ra[c[0]], y = rb && rb[c[0]], n = volte(x, y);
        if (!n) return;
        var grande = x >= y ? a : b, piccolo = x >= y ? b : a;
        frasi.push('<li><strong>' + sic(tr(c[1])) + '</strong> ' + sic(o.nome(grande)) + ' ≈ ' + (n === 1 ? '' : o.A.cifra(n, o.lingua()) + ' × ') + sic(o.nome(piccolo)) + '</li>');
      });
      if (frasi.length) h += '<ul class="tratti-frasi">' + frasi.join('') + '</ul>';
      h += '<p class="nota">' + sic(tr('I dati sono gli stessi delle due schede, dove c\'è anche la fonte di ognuno. Il trattino vuol dire che l\'Atlante non ha quel dato.')) + '</p>';
    } else {
      h += '<p class="nota">' + sic(tr('Scegli due animali: l\'Atlante mette fianco a fianco peso, lunghezza, durata della vita e abitudini.')) + '</p>';
    }
    o.pannello(h);
  }
  function apriConfronto(id) {
    if (id) { coppia = [id, null]; }
    carica().then(disegnaConfronto, function () { o.pannello('<h2 class="scheda-titolo">' + sic(tr('Confronta due animali')) + '</h2>' + senzaDati()); });
  }

  /* ---------- «Record» ---------- */
  var record = { cosa: 'peso', gruppo: '' };
  function disegnaRecord() {
    var col = RECORD[record.cosa][0], l = o.lingua();
    var tiene = function (r) { var s = o.perId[r[0]]; return s && !s.ex && (!record.gruppo || s.g === record.gruppo); };
    var quanti = righe.filter(function (r) { return r[col] && tiene(r); }).length;
    var tutti = o.specie().filter(function (s) { return !s.ex && (!record.gruppo || s.g === record.gruppo); }).length;
    var lista = bastano(quanti, tutti) ? primi(righe, col, 10, tiene) : [];
    var h = '<h2 class="scheda-titolo">🏆 ' + sic(tr('Record')) + '</h2><div class="tratti-scelte"><label>' + sic(tr('Che cosa')) + ' <select id="tratti-record-cosa">' +
      Object.keys(RECORD).map(function (k) { return '<option value="' + k + '"' + (k === record.cosa ? ' selected' : '') + '>' + sic(tr(RECORD[k][1])) + '</option>'; }).join('') +
      '</select></label> <label>' + sic(tr('Gruppo')) + ' <select id="tratti-record-gruppo"><option value="">' + sic(tr('Tutti gli animali')) + '</option>' +
      o.A.GRUPPI.map(function (g) { return '<option value="' + g.id + '"' + (g.id === record.gruppo ? ' selected' : '') + '>' + sic(tr(g.nome)) + '</option>'; }).join('') +
      '</select></label></div><ol class="tratti-record">' +
      lista.map(function (r) {
        var s = o.perId[r[0]];
        return '<li><button type="button" class="bottone-testo" data-tratti-apri="' + sic(s.id) + '">' + sic(o.nome(s)) + '</button> <span>' + valore(r, col) + '</span></li>';
      }).join('') + '</ol>';
    if (!lista.length) h += '<p class="nota">' + sic(tr('Per questo gruppo l\'Atlante ha questo dato per troppo pochi animali ({n}): una classifica sarebbe sbagliata.', { n: o.A.cifra(quanti, l) })) + '</p>';
    if (lista.length) h += '<p class="nota">' + sic(tr('Classifica fra i {n} animali di cui l\'Atlante conosce questo dato, non fra tutti gli animali del mondo. I valori sono medie o massimi presi dalle banche dati: aprendo la scheda si vede la fonte.',
      { n: o.A.cifra(quanti, l) })) + '</p>';
    o.pannello(h);
  }
  function apriRecord() {
    carica().then(disegnaRecord, function () { o.pannello('<h2 class="scheda-titolo">🏆 ' + sic(tr('Record')) + '</h2>' + senzaDati()); });
  }

  /* ---------- «Animale del giorno» ---------- */
  function apriGiorno() {
    var lat = delGiorno(Object.keys(o.curati()), new Date()), sp = o.specie();
    for (var i = 0; i < sp.length; i++) if (sp[i].lat === lat) { o.apri(sp[i].id); return; }
  }

  /* ---------- aggancio ---------- */
  function collega(app) {
    o = app;
    if (typeof Quando !== 'undefined') Quando.collega({ tr: app.tr, sicuro: app.A.sicuro, mese: function (n) { var m = app.mese(n); return app.lingua() === 'en' ? m : m.toLowerCase(); }, cifra: function (n) { return app.A.cifra(n, app.lingua()); } });
    ['tratti-att', 'tratti-dove', 'tratti-mangia', 'tratti-peso'].forEach(function (id) { if ($(id)) $(id).addEventListener('change', cambiaFiltri); });
    if ($('azzera')) $('azzera').addEventListener('click', azzeraFiltri, true);   /* prima dell'app, che poi ridisegna l'elenco */
    if ($('apri-record')) { $('apri-record').hidden = false; $('apri-record').addEventListener('click', apriRecord); }
    if ($('apri-confronto')) { $('apri-confronto').hidden = false; $('apri-confronto').addEventListener('click', function () { coppia = [null, null]; apriConfronto(); }); }
    if ($('apri-giorno')) { $('apri-giorno').hidden = false; $('apri-giorno').addEventListener('click', apriGiorno); }
    document.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-confronta],[data-tratti-apri],[data-tratti-scegli]') : null;
      if (!b) return;
      if (b.hasAttribute('data-confronta')) apriConfronto(b.getAttribute('data-confronta'));
      else if (b.hasAttribute('data-tratti-apri')) o.apri(b.getAttribute('data-tratti-apri'));
      else { coppia[Number(b.getAttribute('data-tratti-posto'))] = b.getAttribute('data-tratti-scegli'); disegnaConfronto(); }
    });
    document.addEventListener('input', function (e) {
      var c = e.target, i = c.getAttribute && c.getAttribute('data-tratti-cerca');
      if (i == null || !per) return;
      var dove = document.querySelector('[data-tratti-trovati="' + i + '"]');
      dove.innerHTML = cerca(c.value, 8).map(function (s) {
        return '<button type="button" class="bottone-piccolo" data-tratti-scegli="' + sic(s.id) + '" data-tratti-posto="' + i + '">' + sic(o.nome(s)) +
          (o.nome(s) !== s.lat ? ' <em translate="no">' + sic(s.lat) + '</em>' : '') + '</button>';
      }).join('');
    });
    document.addEventListener('change', function (e) {
      if (e.target.id === 'tratti-record-cosa') { record.cosa = e.target.value; disegnaRecord(); }
      if (e.target.id === 'tratti-record-gruppo') { record.gruppo = e.target.value; disegnaRecord(); }
    });
    /* il gioco «Chi pesa di più?»: entra fra i giochi della Fauna quando i dati sono arrivati */
    o.giochi.peso = function (voci, fascia, rng) {
      if (!righe) { carica().catch(function () {}); return null; }
      var pesoDi = function (s) { return (per[s.id] || [])[1] || 0; };
      var d = sfida(voci, pesoDi, fascia === 'grandi' ? 4 : 3, rng);
      if (!d) return null;
      return { tipo: 'peso', testo: 'Quale di questi animali pesa di più?', dati: {}, soggetto: d.primo.id,
        scelte: d.scelti.map(function (s) { return { testo: o.nome(s), giusta: s === d.primo, id: s.id }; }),
        spiega: d.ordine.map(function (s) { return o.nome(s) + ': ' + o.A.peso(pesoDi(s) / 1000, o.lingua()); }).join(' · ') + ' ' + tr('(peso medio da adulto)') };
    };
    if ($('apri-giochi')) $('apri-giochi').addEventListener('click', function () { carica().catch(function () {}); }, true);
  }

  return { collega: collega, nellaScheda: nellaScheda, indice: indice, passa: passa, attivi: attivi, primi: primi, volte: volte, scala: scala,
    sfida: sfida, bastano: bastano, delGiorno: delGiorno, sagoma: sagoma, ATT: ATT, DOVE: DOVE, MANGIA: MANGIA, RECORD: RECORD };
})();
if (typeof module !== 'undefined') module.exports = Tratti;
