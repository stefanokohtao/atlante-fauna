/* «Qui e adesso»: pezzo comune a tutti gli atlanti (Metodo Atlanti, 26/12/2026; dotazione punto 48).
   Che cosa vale la pena di vedere in questo mese, e dal più vicino se la persona lo chiede. Solo da dati veri dell'atlante:
   il periodo di ogni voce viene da una fonte; se un atlante non ha periodi, il bottone resta nascosto. Niente si inventa.
   La posizione si chiede solo toccando il bottone e non lascia il telefono (serve vicino.js).
   Come si usa: Adesso.collega({
     bottone, tr, lingua: () => 'it', apri: id => …,
     voci: () => [...], come: { id, nome, lat, lon }  facoltativo,
     quando: (v, mese) => null | 'motivo già tradotto' | { motivo, forza, fonte: { nome, url } facoltativa, solo https }   mese da 1 a 12; forza più alta = prima; deve essere veloce
     ci: () => true/false   ci sono periodi nei dati?  frase: 'sottotitolo del tema'  facoltativo
   }) → { apri, chiudi, aggiorna }   aggiorna(): dati arrivati o lingua cambiata. Prova: prove/prova_adesso.mjs */
var Adesso = (function () {
  'use strict';
  var QUANTI = 40;
  /* in francese prima dei due punti va uno spazio (Archeologico, 26/12/2026) */
  function duePunti() { return typeof document !== 'undefined' && /^fr/i.test((document.documentElement || {}).lang || '') ? '\u00a0: ' : ': '; }
  function sicuro(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /* mesi: [11, 12, 1] o { da: 11, a: 1 } (anche a cavallo dell'anno) */
  function nelMese(mesi, m) {
    if (Array.isArray(mesi)) return mesi.indexOf(m) >= 0;
    if (!mesi || !(mesi.da >= 1 && mesi.da <= 12 && mesi.a >= 1 && mesi.a <= 12)) return false;
    return mesi.da <= mesi.a ? m >= mesi.da && m <= mesi.a : m >= mesi.da || m <= mesi.a;
  }
  function trova(o, mese, qui, km) {
    var c = o.come || {}, id = c.id || function (v) { return v.id; }, nome = c.nome || function (v) { return v.nome; }, la = c.lat || function (v) { return v.lat; }, lo = c.lon || function (v) { return v.lon; }, r = [];
    (o.voci() || []).forEach(function (v) {
      var q = o.quando(v, mese); if (!q) return; if (typeof q === 'string') q = { motivo: q };
      var a = la(v), b = lo(v), x = { id: id(v), nome: nome(v), motivo: q.motivo, forza: Number(q.forza) || 0, km: null, fonte: q.fonte && q.fonte.nome && /^https:\/\//.test(q.fonte.url || '') ? { nome: q.fonte.nome, url: q.fonte.url } : null };
      if (qui && typeof a === 'number' && typeof b === 'number') x.km = km(qui.lat, qui.lon, a, b);
      r.push(x);
    });
    return r.sort(function (x, y) {
      if (qui) return (x.km == null ? 1e9 : x.km) - (y.km == null ? 1e9 : y.km);
      return y.forza - x.forza || String(x.nome).localeCompare(String(y.nome));
    });
  }
  function collega(o, w) {
    w = w || window; if (!o.bottone) return null;
    var doc = w.document, tr = o.tr || String, box = null, mese = new Date().getMonth() + 1, qui = null, detto = '';
    function lingua() { return o.lingua ? o.lingua() : 'it'; }
    function grande(s) { return s.charAt(0).toUpperCase() + s.slice(1); }   // in un menu ogni voce comincia con la maiuscola
    function nomeMese(m) { try { return grande(new Intl.DateTimeFormat(lingua(), { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, m - 1, 15)))); } catch (e) { return String(m); } }
    function disegna() {
      if (!box || box.hidden) return;
      var l = trova(o, mese, qui, w.Vicino && w.Vicino.km), opz = '';
      for (var m = 1; m <= 12; m++) opz += '<option value="' + m + '"' + (m === mese ? ' selected' : '') + '>' + sicuro(nomeMese(m)) + '</option>';
      box.innerHTML = '<button type="button" class="chiudi" data-a="chiudi" aria-label="' + sicuro(tr('Chiudi')) + '">×</button><h2 id="adesso-titolo">' + sicuro(tr('Qui e adesso')) + '</h2>' +
        '<p class="adesso-nota">' + sicuro(tr(o.frase || 'Che cosa vedere in questo periodo.')) + '</p>' +
        '<p class="adesso-comandi"><label>' + sicuro(tr('Mese')) + ' <select data-a="mese">' + opz + '</select></label>' +
        (w.Vicino ? ' <button type="button" data-a="vicino" aria-pressed="' + !!qui + '">' + sicuro(tr('Dal più vicino a me')) + '</button>' : '') + '</p>' +
        '<p class="adesso-nota" role="status">' + sicuro(detto || (l.length > QUANTI ? tr('Ne mostro {n} di {m}.').replace('{n}', QUANTI).replace('{m}', l.length) : l.length ? '' : tr('Niente di particolare in questo mese.'))) + '</p>' +
        '<ul class="adesso-voci">' + l.slice(0, QUANTI).map(function (x) {
          return '<li><button type="button" data-id="' + sicuro(x.id) + '"><strong>' + sicuro(x.nome) + '</strong>' + (x.km != null ? ' <span class="distanza">' + sicuro(w.Vicino.scriviKm(x.km, lingua())) + '</span>' : '') +
            '<small>' + sicuro(x.motivo) + '</small></button>' + (x.fonte ? '<a class="adesso-fonte" href="' + sicuro(x.fonte.url) + '" target="_blank" rel="noopener">' + sicuro(tr('Fonte')) + duePunti() + sicuro(x.fonte.nome) + '</a>' : '') + '</li>'; }).join('') + '</ul>';
    }
    function apri() {
      if (!box) {
        box = doc.createElement('section'); box.className = 'adesso'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-labelledby', 'adesso-titolo'); box.tabIndex = -1;
        doc.body.appendChild(box);
        box.addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b) return;
          if (b.dataset.id != null) { var id = b.dataset.id; chiudi(); o.apri(id); } else if (b.dataset.a === 'chiudi') chiudi(); else if (b.dataset.a === 'vicino') vicino();
        });
        box.addEventListener('change', function (e) { if (e.target.dataset.a === 'mese') { mese = Number(e.target.value); detto = ''; disegna(); box.querySelector('select').focus(); } });
        box.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); chiudi(); } });
      }
      detto = ''; mese = new Date().getMonth() + 1; box.hidden = false; disegna(); box.focus();
    }
    function chiudi() { if (box && !box.hidden) { box.hidden = true; o.bottone.focus(); } }
    function vicino() {
      if (qui) { qui = null; detto = ''; disegna(); return; }
      var g = w.navigator.geolocation, amb = { geolocalizzazione: !!g, sicura: w.isSecureContext !== false };
      function no(e) { detto = tr(w.Vicino.MESSAGGI[w.Vicino.motivo(e, amb)]); disegna(); }
      if (!amb.geolocalizzazione || !amb.sicura) return no(null);
      detto = tr('Cerco la tua posizione…'); disegna();
      g.getCurrentPosition(function (p) { qui = { lat: p.coords.latitude, lon: p.coords.longitude }; detto = ''; disegna(); }, no, { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 });
    }
    function aggiorna() { o.bottone.hidden = !!(o.ci && !o.ci()); disegna(); }
    o.bottone.addEventListener('click', apri); aggiorna();
    return { apri: apri, chiudi: chiudi, aggiorna: aggiorna };
  }
  var TESTI = ['Qui e adesso', 'Che cosa vedere in questo periodo.', 'Mese', 'Dal più vicino a me', 'Ne mostro {n} di {m}.', 'Niente di particolare in questo mese.', 'Chiudi', 'Fonte'];
  return { nelMese: nelMese, trova: trova, collega: collega, TESTI: TESTI };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Adesso;
