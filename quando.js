/* quando.js — proprio della Fauna (29/12/2026): «In che mesi si vede».
   Chiede a GBIF (dal dispositivo, senza chiavi né conti, senza dire niente di chi guarda) in quali mesi una specie è stata segnalata,
   contando solo le raccolte con licenza CC0 o CC BY, separatamente a nord e a sud dell'equatore (le stagioni sono rovesciate).
   Conta le segnalazioni, non gli animali: d'estate c'è anche più gente che guarda. */
var Quando = (function () {
  'use strict';
  var API = 'https://api.gbif.org/v1/occurrence/search', SITO = 'https://www.gbif.org/occurrence/search';
  var POCHE = 30, o = null;

  function indirizzo(chiave, nord) {
    return API + '?limit=0&facet=month&facetLimit=12&occurrenceStatus=PRESENT&taxonKey=' + encodeURIComponent(chiave) +
      '&decimalLatitude=' + (nord ? '0,90' : '-90,0') + '&license=CC0_1_0&license=CC_BY_4_0';
  }
  function pagina(chiave) { return SITO + '?taxon_key=' + encodeURIComponent(chiave) + '&occurrence_status=present&license=CC0_1_0&license=CC_BY_4_0'; }
  /* la risposta di GBIF → { mesi: [12 conti], totale }; i mesi mancanti valgono 0 */
  function conti(risposta) {
    var mesi = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], tot = 0;
    ((((risposta || {}).facets || [])[0] || {}).counts || []).forEach(function (c) {
      var m = Number(c.name);
      if (m >= 1 && m <= 12 && c.count > 0) { mesi[m - 1] = c.count; tot += c.count; }
    });
    return { mesi: mesi, totale: tot };
  }
  /* i mesi migliori: quelli con almeno il 60 % del mese più ricco (numeri 1-12) */
  function migliori(mesi) {
    var m = Math.max.apply(null, mesi);
    return m > 0 ? mesi.map(function (x, i) { return x >= 0.6 * m ? i + 1 : 0; }).filter(Boolean) : [];
  }
  function riga(titolo, c) {
    var m = Math.max.apply(null, c.mesi), h = '<div class="quando-riga"><strong>' + o.sicuro(titolo) + '</strong><div class="quando-mesi" aria-hidden="true">';
    c.mesi.forEach(function (x) { h += '<i style="height:' + Math.round(100 * x / m) + '%"></i>'; });
    h += '</div><div class="quando-nomi" aria-hidden="true">';
    for (var i = 1; i <= 12; i++) h += '<span>' + o.sicuro(o.mese(i).slice(0, 1).toUpperCase()) + '</span>';
    return h + '</div><p class="nota">' + o.sicuro(o.tr('Più segnalazioni in: {mesi}.', { mesi: migliori(c.mesi).map(o.mese).join(', ') })) + '</p></div>';
  }
  function disegna(nord, sud, chiave) {
    var h = '';
    if (nord.totale >= POCHE) h += riga(o.tr('A nord dell\'equatore'), nord);
    if (sud.totale >= POCHE) h += riga(o.tr('A sud dell\'equatore'), sud);
    if (!h) return '<p class="nota">' + o.sicuro(o.tr('Troppo poche segnalazioni per dire in che mesi si vede.')) + '</p>';
    return h + '<p class="nota fonte">' + o.sicuro(o.tr('Segnalazioni registrate su GBIF con licenza libera: {n}. Più segnalazioni non vuol dire per forza più animali: nella bella stagione c\'è anche più gente che guarda.',
      { n: o.cifra(nord.totale + sud.totale) })) + ' <a target="_blank" rel="noopener" href="' + o.sicuro(pagina(chiave)) + '">GBIF</a></p>';
  }
  /* il bottone che entra nella scheda */
  function nellaScheda(s) {
    if (!o || !s || !s.k || s.ex) return '';
    return '<div class="quando"><button type="button" class="bottone-piccolo" data-quando="' + o.sicuro(String(s.k)) + '">📅 ' +
      o.sicuro(o.tr('In che mesi si vede')) + '</button><div class="quando-esito" aria-live="polite"></div></div>';
  }
  function chiedi(bottone) {
    var chiave = bottone.getAttribute('data-quando'), dove = bottone.parentNode.querySelector('.quando-esito');
    bottone.disabled = true; dove.innerHTML = '<p class="nota">' + o.sicuro(o.tr('Chiedo a GBIF…')) + '</p>';
    var una = function (nord) { return fetch(indirizzo(chiave, nord)).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(conti); };
    Promise.all([una(true), una(false)]).then(function (x) { dove.innerHTML = disegna(x[0], x[1], chiave); bottone.hidden = true; },
      function () { bottone.disabled = false; dove.innerHTML = '<p class="nota">' + o.sicuro(o.tr('GBIF non risponde o manca la rete: riprova più tardi.')) + '</p>'; });
  }
  /* app: { tr, sicuro, mese(n), cifra(n) } */
  function collega(app) {
    o = app;
    document.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-quando]') : null;
      if (b) chiedi(b);
    });
  }
  return { collega: collega, nellaScheda: nellaScheda, indirizzo: indirizzo, pagina: pagina, conti: conti, migliori: migliori };
})();
if (typeof module !== 'undefined') module.exports = Quando;
