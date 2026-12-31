/* I crediti della mappa (dovuti per licenza) e la legenda non restano mai dietro la scheda aperta (Metodo, 28/12/2026).
   Scrive in --destra e --sotto lo spazio preso dalla scheda (come spazioPannello del modello) e in --crediti l'altezza
   dei crediti quando arrivano sotto la legenda: lo stile (stile.css, in fondo) sposta crediti, comandi e legenda. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var atteso = false, eraSu = false, riapri = false, giri = 0;
  function misura() {
    atteso = false;
    var s = $('scheda'), radice = document.documentElement.style; if (!s) return;
    var aperta = !s.hidden, largo = !matchMedia('(max-width: 760px)').matches, r = aperta ? s.getBoundingClientRect() : null;
    radice.setProperty('--destra', largo && aperta ? Math.round(r.width) + 12 + 'px' : '0px');
    radice.setProperty('--sotto', !largo && aperta ? Math.round(r.height) + 'px' : '0px');
    /* sul telefono, con la scheda aperta, la legenda non sale sopra la scheda (coprirebbe il bottone «Mappa»): resta nascosta come prima */
    document.documentElement.classList.toggle('scheda-su', !largo && aperta);
    /* sul telefono con la scheda aperta i crediti si chiudono nel tondino «i» (resta sopra la scheda: chi lo tocca li legge interi),
       così della poca mappa rimasta si vede l'animale; chiusa la scheda tornano aperti com'erano */
    var cr = document.querySelector('#mappa .maplibregl-ctrl-attrib.maplibregl-compact'), su2 = !largo && aperta;
    if (!cr && su2 && giri++ < 40) setTimeout(poi, 500);   /* scheda aperta da un link: i crediti arrivano dopo */
    if (cr && su2 !== eraSu) {
      if (su2) { riapri = cr.classList.contains('maplibregl-compact-show'); cr.classList.remove('maplibregl-compact-show'); cr.removeAttribute('open'); }
      else if (riapri) { cr.classList.add('maplibregl-compact-show'); cr.setAttribute('open', ''); }
      eraSu = su2;
    }
    var l = $('legenda-oss'), c = document.querySelector('#mappa .maplibregl-ctrl-bottom-right'), su = 0;
    if (l && !l.hidden && c) {
      var a = l.getBoundingClientRect();
      Array.prototype.forEach.call(c.children, function (f) {
        var q = f.getBoundingClientRect();
        if (q.width && q.left < a.right + 8) su = Math.max(su, c.getBoundingClientRect().bottom - q.top);
      });
    }
    radice.setProperty('--crediti', Math.round(su) + 'px');
  }
  function poi() { if (!atteso) { atteso = true; setTimeout(misura, 60); } }
  function avvia() {
    var s = $('scheda'); if (!s) return;
    new MutationObserver(poi).observe(s, { attributes: true, attributeFilter: ['hidden'] });
    var l = $('legenda-oss'); if (l) new MutationObserver(poi).observe(l, { attributes: true, attributeFilter: ['hidden'], subtree: true });
    if (window.ResizeObserver) {
      var o = new ResizeObserver(poi); o.observe(s); if (l) o.observe(l);
      var cerca = function () {
        var c = document.querySelector('#mappa .maplibregl-ctrl-bottom-right .maplibregl-ctrl-attrib');
        if (c) o.observe(c); else setTimeout(cerca, 500);
      };
      cerca();
    }
    window.addEventListener('resize', poi);
    poi();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', avvia); else avvia();
  window.Spazio = { misura: misura };
})();
