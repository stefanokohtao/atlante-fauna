/* uccelli_mese.js — «Uccelli qui in questo mese» (27/12/2026).
   Chiede a GBIF (dal dispositivo, senza chiavi né conti) quali uccelli sono stati segnalati più volte in un mese
   in un riquadro di circa 100 km intorno a un punto, usando solo le raccolte con licenza CC0 o CC BY
   (in gran parte l'eBird Observation Dataset, CC BY 4.0). Conta le segnalazioni, non gli animali.
   Qui ci sono solo i conti; la finestra la disegna app.js. */
var UccelliMese = (function () {
  'use strict';
  var API = 'https://api.gbif.org/v1/occurrence/search', SITO = 'https://www.gbif.org/occurrence/search';
  var EOD = 'https://doi.org/10.15468/aomfnb';
  /* riquadro di `km` chilometri di lato intorno al punto (più largo in gradi verso i poli, mai oltre il mondo) */
  function riquadro(lon, lat, km) {
    km = km || 100;
    var dLat = km / 2 / 111.2, c = Math.max(0.05, Math.cos(lat * Math.PI / 180)), dLon = Math.min(180, km / 2 / (111.2 * c));
    var r = function (x) { return Math.round(x * 100) / 100; };
    var su = Math.min(90, lat + dLat), giu = Math.max(-90, lat - dLat), o = lon - dLon, e = lon + dLon;
    if (dLon >= 180) { o = -180; e = 180; }
    else { if (o < -180) { o = -180; } if (e > 180) { e = 180; } }      /* sul 180° si taglia: meglio meno che sbagliato */
    return { ovest: r(o), est: r(e), sud: r(giu), nord: r(su) };
  }
  function filtri(q, mese) {
    return 'month=' + mese + '&classKey=212&occurrenceStatus=PRESENT&decimalLatitude=' + q.sud + ',' + q.nord + '&decimalLongitude=' + q.ovest + ',' + q.est +
      '&license=CC0_1_0&license=CC_BY_4_0';
  }
  function indirizzo(q, mese, quante) { return API + '?limit=0&facet=speciesKey&facetLimit=' + (quante || 80) + '&' + filtri(q, mese); }
  function pagina(q, mese) {
    return SITO + '?month=' + mese + '&taxon_key=212&occurrence_status=present&license=CC0_1_0&license=CC_BY_4_0&has_coordinate=true&geometry=' +
      encodeURIComponent('POLYGON((' + [[q.ovest, q.sud], [q.est, q.sud], [q.est, q.nord], [q.ovest, q.nord], [q.ovest, q.sud]].map(function (p) { return p[0] + ' ' + p[1]; }).join(',') + '))');
  }
  /* la risposta di GBIF + le chiavi degli uccelli dell'atlante → { lista: [{ id, n }], altre: specie che l'atlante non ha, totale } */
  function abbina(risposta, chiavi) {
    var conti = (((risposta || {}).facets || [])[0] || {}).counts || [], lista = [], altre = 0;
    conti.forEach(function (c) {
      var id = chiavi[c.name];
      if (id) lista.push({ id: id, n: c.count }); else altre++;
    });
    return { lista: lista, altre: altre, totale: (risposta || {}).count || 0 };
  }
  return { riquadro: riquadro, indirizzo: indirizzo, pagina: pagina, abbina: abbina, EOD: EOD };
})();
if (typeof module !== 'undefined') module.exports = UccelliMese;
