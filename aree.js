/* aree.js — l'area dove vive l'animale, colorata sulla mappa (27/12/2026).
   Due livelli, sempre detti a chi guarda:
   1. «area disegnata dagli esperti»: poligoni di una fonte libera (dati/aree/NN.json, li scrive strumenti/aree.py);
   2. «paesi dove è stato osservato»: i paesi dell'animale (GBIF) sui confini di Natural Earth (dati/paesi.json, strumenti/paesi_mappa.py).
   Niente si inventa: se non c'è né l'una né l'altra cosa, non si colora niente.
   Come si usa:
     var aree = Aree.collega({ mappa: mappa, leggi: leggi, indirizzo: dato, sotto: 'id dello strato che deve restare sopra',
                               colore: '#7dff4a', pezzi: 128, gruppi: { r: 'GARD 1.7' } });
     aree.mostra({ lat: 'Panthera leo', gruppo: 'm', paesi: ['KE', …], soloPaesi: false }).then(function (esito) { … });
         esito = { tipo: 'esperti' | 'paesi' | '', fonte: 'GARD 1.7', quanti: n }
     aree.togli(); */
var Aree = (function () {
  'use strict';
  var TESTI = ['Area dove vive, disegnata dagli esperti ({fonte})', 'Paesi dove è stato osservato'];

  /* in quale pezzo sta un nome scientifico: lo stesso conto di strumenti/aree.py */
  function pezzo(lat, quanti) {
    var h = 0, t = String(lat || '').toLowerCase();
    for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 1000003;
    return h % (quanti || 128);
  }
  function nomePezzo(n) { return (n < 100 ? '0' : '') + (n < 10 ? '0' : '') + n; }
  /* i confini dei soli paesi dell'animale */
  function sceltaPaesi(confini, sigle) {
    var si = {}; (sigle || []).forEach(function (c) { si[c] = true; });
    return { type: 'FeatureCollection', features: ((confini && confini.features) || []).filter(function (f) { return si[f.properties.c]; }) };
  }
  function vuoto() { return { type: 'FeatureCollection', features: [] }; }
  /* la forma salvata (elenco di poligoni) → un pezzo di mappa */
  function forma(poligoni) {
    return { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: poligoni } }] };
  }

  function collega(o) {
    var confini = null, pezzi = {}, giro = 0;
    function mappa() { return typeof o.mappa === 'function' ? o.mappa() : o.mappa; }
    function strati() {
      var m = mappa(); if (!m || m.getSource('area')) return;
      var prima = o.sotto && m.getLayer(typeof o.sotto === 'function' ? o.sotto() : o.sotto) ? (typeof o.sotto === 'function' ? o.sotto() : o.sotto) : undefined;
      m.addSource('area', { type: 'geojson', data: vuoto() });
      m.addLayer({ id: 'area', type: 'fill', source: 'area', paint: { 'fill-color': o.colore || '#7dff4a', 'fill-opacity': 0.2 } }, prima);
      m.addLayer({ id: 'area-bordo', type: 'line', source: 'area', paint: { 'line-color': o.colore || '#7dff4a', 'line-width': 1.2, 'line-opacity': 0.75 } }, prima);
    }
    function metti(dati) { var m = mappa(); if (!m) return; strati(); if (m.getSource('area')) m.getSource('area').setData(dati); }
    function leggiConfini() {
      if (!confini) confini = o.leggi(o.indirizzo('paesi.json')).catch(function (e) { confini = null; throw e; });
      return confini;
    }
    function leggiPezzo(lat) {
      var n = nomePezzo(pezzo(lat, o.pezzi));
      if (!pezzi[n]) pezzi[n] = o.leggi(o.indirizzo('aree/' + n + '.json')).catch(function () { delete pezzi[n]; return {}; });
      return pezzi[n];
    }
    function togli() { giro++; var m = mappa(); if (m && m.getSource('area')) m.getSource('area').setData(vuoto()); }
    function mostra(a) {
      var mio = ++giro, niente = { tipo: '', fonte: '', quanti: 0 };
      var fonte = !a.soloPaesi && o.gruppi ? o.gruppi[a.gruppo] : '';
      var esperti = fonte ? leggiPezzo(a.lat).then(function (p) { return p[a.lat] || null; }) : Promise.resolve(null);
      return esperti.then(function (poligoni) {
        if (mio !== giro) return niente;
        if (poligoni && poligoni.length) { metti(forma(poligoni)); return { tipo: 'esperti', fonte: fonte, quanti: poligoni.length }; }
        if (a.senzaPaesi || !a.paesi || !a.paesi.length) { metti(vuoto()); return niente; }
        return leggiConfini().then(function (c) {
          if (mio !== giro) return niente;
          var scelti = sceltaPaesi(c, a.paesi); metti(scelti);
          return scelti.features.length ? { tipo: 'paesi', fonte: '', quanti: scelti.features.length } : niente;
        });
      }).catch(function () { return niente; });
    }
    return { mostra: mostra, togli: togli };
  }
  return { collega: collega, pezzo: pezzo, nomePezzo: nomePezzo, sceltaPaesi: sceltaPaesi, forma: forma, TESTI: TESTI };
})();
if (typeof module !== 'undefined') module.exports = Aree;
