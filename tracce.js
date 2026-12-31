/* tracce.js — «Viaggi veri»: il percorso di un animale seguito davvero con un trasmettitore (28/12/2026).
   I dati sono in dati/tracce.json (strumenti/tracce.py: Movebank Data Repository, solo licenze CC0 e CC BY 4.0).
   Qui: la linea sulla mappa e il pezzo di scheda con la citazione dello studio. Niente si inventa: chi non ha un viaggio non ha il riquadro.
   Come si usa:
     var tracce = Tracce.collega({ mappa: function () { return mappa; }, sotto: function () { return 'strato che resta sopra'; } });
     html += Tracce.blocco(viaggi, tr, sicuro, data, numero);    // viaggi = dati.viaggi['Ciconia ciconia'] oppure niente
     tracce.attacca(radice, viaggi, tr);                 // collega i bottoni «Mostra sulla mappa»
     tracce.togli(); */
var Tracce = (function () {
  'use strict';
  var TESTI = ['Animale «{nome}»: dal {da} al {a}', 'Posizioni stimate dalla luce del giorno: possono sbagliare di centinaia di chilometri, per questo non si contano i chilometri.', 'Viaggi veri, seguiti con un trasmettitore', 'Animale «{nome}»: dal {da} al {a}, circa {km} km', 'Mostra sulla mappa', 'Nascondi dalla mappa',
    'Resta un punto ogni 50 km almeno; i trasmettitori più piccoli possono sbagliare di decine di chilometri.',
    'Animale minacciato: le posizioni sono arrotondate a circa 25 km.', 'Dati:', 'licenza'];
  /* le longitudini in fila, senza il salto al 180° (una linea da 179 a -179 farebbe il giro del mondo) */
  function inFila(punti) {
    var fuori = [], giro = 0, prima = null;
    (punti || []).forEach(function (p) {
      if (prima !== null) { if (p[0] - prima > 180) giro -= 360; else if (p[0] - prima < -180) giro += 360; }
      prima = p[0]; fuori.push([p[0] + giro, p[1]]);
    });
    return fuori;
  }
  function riquadro(punti) {
    var f = inFila(punti); if (!f.length) return null;
    var o = Infinity, e = -Infinity, s = Infinity, n = -Infinity;
    f.forEach(function (p) { o = Math.min(o, p[0]); e = Math.max(e, p[0]); s = Math.min(s, p[1]); n = Math.max(n, p[1]); });
    return [[o, s], [e, n]];
  }
  function geo(v) {
    var f = inFila(v.p), ultimi = f.length - 1;
    return { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { t: 'linea' }, geometry: { type: 'LineString', coordinates: f } }].concat(
      f.map(function (p, i) { return { type: 'Feature', properties: { t: i === 0 ? 'inizio' : i === ultimi ? 'fine' : 'punto' }, geometry: { type: 'Point', coordinates: p } }; })) };
  }
  function blocco(viaggi, tr, sicuro, data, numero) {
    numero = numero || function (n) { return String(n); };
    if (!viaggi || !viaggi.length) return '';
    var h = '<section class="tracce"><h3>' + sicuro(tr('Viaggi veri, seguiti con un trasmettitore')) + '</h3>';
    viaggi.forEach(function (v, i) {
      h += '<div class="traccia"><p>' + sicuro(v.km ? tr('Animale «{nome}»: dal {da} al {a}, circa {km} km', { nome: v.animale, da: data(v.da), a: data(v.a), km: numero(v.km) }) : tr('Animale «{nome}»: dal {da} al {a}', { nome: v.animale, da: data(v.da), a: data(v.a) })) + '</p>' +
        '<p><button type="button" class="bottone-piccolo traccia-mostra" data-traccia="' + i + '" aria-pressed="false">' + sicuro(tr('Mostra sulla mappa')) + '</button></p>' +
        (v.zona ? '<p class="nota">' + sicuro(tr('Animale minacciato: le posizioni sono arrotondate a circa 25 km.')) + '</p>' : '') +
        (v.luce ? '<p class="nota">' + sicuro(tr('Posizioni stimate dalla luce del giorno: possono sbagliare di centinaia di chilometri, per questo non si contano i chilometri.')) + '</p>' : '') +
        '<p class="nota fonte">' + sicuro(tr('Dati:')) + ' ' + ((v.autori || []).length ? sicuro(v.autori.join('; ').replace(/\.$/, '')) + '. ' : '') +
        '<a target="_blank" rel="noopener" href="https://doi.org/' + sicuro(v.doi) + '"><span translate="no">' + sicuro(v.studio) + '</span></a> · Movebank Data Repository · ' +
        sicuro(tr('licenza')) + ' ' + sicuro(v.licenza) + '</p></div>';
    });
    return h + '<p class="nota">' + sicuro(tr('Resta un punto ogni 50 km almeno; i trasmettitori più piccoli possono sbagliare di decine di chilometri.')) + '</p></section>';
  }
  function collega(o) {
    var acceso = null;
    function mappa() { return o.mappa(); }
    function strati() {
      var m = mappa(); if (!m || m.getSource('traccia')) return;
      var prima = o.sotto ? o.sotto() : undefined; if (prima && !m.getLayer(prima)) prima = undefined;
      m.addSource('traccia', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      /* bordo scuro e linea chiara: si deve leggere sopra il satellite, sopra la carta e sopra i colori delle osservazioni */
      m.addLayer({ id: 'traccia-bordo', type: 'line', source: 'traccia', filter: ['==', ['get', 't'], 'linea'], layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#1b1030', 'line-width': 6, 'line-opacity': 0.85 } }, prima);
      m.addLayer({ id: 'traccia-linea', type: 'line', source: 'traccia', filter: ['==', ['get', 't'], 'linea'], layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#ff5cf0', 'line-width': 3.2 } }, prima);
      m.addLayer({ id: 'traccia-punti', type: 'circle', source: 'traccia', filter: ['!=', ['get', 't'], 'linea'],
        paint: { 'circle-radius': ['match', ['get', 't'], 'punto', 3, 7], 'circle-color': ['match', ['get', 't'], 'inizio', '#7dff4a', 'fine', '#ff5c8a', '#ffffff'],
          'circle-stroke-color': '#1b1030', 'circle-stroke-width': 1.5 } }, prima);
    }
    function togli() {
      acceso = null; var m = mappa();
      if (m && m.getSource('traccia')) m.getSource('traccia').setData({ type: 'FeatureCollection', features: [] });
    }
    function mostra(v) {
      acceso = v;
      /* o.quando(f): l'atlante chiama f quando la mappa ha finito di caricarsi (prima, aggiungere uno strato è un errore) */
      (o.quando || function (f) { f(); })(function () { if (acceso === v) disegna(v); });
    }
    function disegna(v) {
      var m = mappa(); if (!m) return;
      strati(); m.getSource('traccia').setData(geo(v));
      var q = riquadro(v.p);
      /* o.porta(riquadro): l'atlante sa portare la mappa su un riquadro lasciando libera la scheda (sul globo fitBounds sbaglia) */
      if (q) try { if (o.porta) o.porta(q); else if (m.fitBounds) m.fitBounds(q, { padding: 60, maxZoom: 6 }); } catch (e) {}
    }
    function attacca(radice, viaggi, tr) {
      [].forEach.call(radice.querySelectorAll('.traccia-mostra'), function (b) {
        /* la scheda è stata ridisegnata con un viaggio acceso: il suo bottone lo dice ancora */
        if (acceso && viaggi[Number(b.getAttribute('data-traccia'))] === acceso) { b.setAttribute('aria-pressed', 'true'); b.textContent = tr('Nascondi dalla mappa'); }
        b.addEventListener('click', function () {
          var v = viaggi[Number(b.getAttribute('data-traccia'))], era = b.getAttribute('aria-pressed') === 'true';
          [].forEach.call(radice.querySelectorAll('.traccia-mostra'), function (x) { x.setAttribute('aria-pressed', 'false'); x.textContent = tr('Mostra sulla mappa'); });
          if (era) { togli(); return; }
          mostra(v); b.setAttribute('aria-pressed', 'true'); b.textContent = tr('Nascondi dalla mappa');
        });
      });
    }
    return { mostra: mostra, togli: togli, attacca: attacca, acceso: function () { return acceso; } };
  }
  return { collega: collega, blocco: blocco, inFila: inFila, riquadro: riquadro, geo: geo, TESTI: TESTI };
})();
if (typeof module !== 'undefined') module.exports = Tracce;
