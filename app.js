/* Atlante della Fauna: mappa, schede degli animali e migrazioni. La logica pura sta in logica.js, i testi in lingue.js. */
(function () {
  'use strict';
  var A = Fauna, L = Lingue, tr = L.t;
  var $ = function (id) { return document.getElementById(id); };

  var MAX_ELENCO = 150, VERSIONE = 127;
  /* impronta di ogni file di dati (strumenti/impronte.py, la riscrive da solo a ogni pubblicazione): il telefono riscarica un file solo se cambia */
  var IMPRONTE = {"specie/base.json":"8a790daff6","specie/resto.json":"737258fd94","specie/nomi-it.json":"c817d42293","specie/nomi-en.json":"8da0914a26","specie/nomi-es.json":"6665497ef6","specie/nomi-fr.json":"6b2c16ade1","specie/nomi-ca.json":"0a710e4ec2","curati.json":"42d95f6755","foto_nc.json":"51a225f7a3","migrazioni.json":"98d127bb6d","etichette.json":"7d41207536","storia.json":"ef42035bec","storie.json":"76974cde86","versi.json":"af05af7136","novita_mese.json":"eddaabd6de","percorsi.json":"f9be0f9b99","paesi.json":"14fa9f9d49","uccelli_gbif.json":"b5c4aad812","tracce.json":"44af8411cc","schede":"ee135f394f","catalano":"5b6474fffa","aree":"d190916c16","testi-en":"a7b3f20cd5","testi-es":"a268dc4e72","testi-fr":"cece7cc700"};
  /* peso di «Salva per l'uso senza rete» (strumenti/senza_rete.py, la riscrive da solo a ogni pubblicazione) */
  var SENZA_RETE = {"scarica":17,"spazio":51,"catalano":["00","01","02","03","04","05","06","07","08","09","10","11","12","13","14","15","16","17","18","19","20","21","22","23","24","25","26","27","28","29","30","31","32","33","34","35","36","37","38","39","40","41","42","43","44","45","46","47","48","49","50","51","52","53","54","55","56","57","58","59","60","61","62","63","elenco"]};
  function dato(nome) {
    var cartella = nome.split('/')[0], h = IMPRONTE[nome] || IMPRONTE[cartella] || VERSIONE;
    return 'dati/' + nome + '?h=' + h;
  }
  var specie = [], perId = Object.create(null), perLat = {}, curati = {}, storia = {}, etichette = {}, rotte = [], rottaPerId = Object.create(null);
  var visibili = [];
  var filtri = { testo: '', gruppi: {}, paese: '', stato: '', soloCurati: false, soloStoria: false, soloMigratori: false };
  /* «I miei animali» (punto 20): preferiti, visti con la data, note; solo su questo dispositivo, mai mandati fuori */
  var miei = {};
  try { miei = A.pulisciMiei(JSON.parse(localStorage.getItem('fauna-miei') || '{}')); } catch (e) { miei = {}; }
  function salvaMiei() { try { localStorage.setItem('fauna-miei', JSON.stringify(miei)); } catch (e) {} contaMiei(); }
  function oggiISO() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  var tipiAccesi = { aria: true, acqua: true, terra: true };
  var modo = 'specie';            // 'specie' oppure 'migrazioni'
  var estinti = false;            // linguetta «Estinti» (la mappa resta quella degli animali)
  var filtroEx = { tipo: 'tutti', g: '' };
  var scelta = null;              // animale con la scheda aperta
  var rottaScelta = null;         // migrazione con la scheda aperta
  var mese = 1, inMoto = null;
  /* strumenti delle migrazioni (dicembre 2026) */
  var filtriRotte = { g: '', parte: '', mese: '', dist: '', sic: '' };
  var globo = null;   // il mappamondo resta dritto (globo.js)
  /* «Ascolta la scheda» (voce.js): la voce del dispositivo legge i testi scritti per l'Atlante; un testo ancora da tradurre (data-it) fa aspettare */
  var voceScheda = typeof Voce !== 'undefined' ? Voce.collega({ radice: $('scheda-corpo'), selettore: '.scheda-titolo, .da-leggere, ul.curiosita > li',
    tr: tr, locale: function () { return L.locale(); },
    salta: function (el) { return L.attuale() !== 'it' && (el.hasAttribute('data-it') || !!el.querySelector('[data-it]')); } }) : null;
  var aConfronto = [], cercaQui = false, quiPunto = null, vistaScheda = null, giochi = null;
  var versi = {}, storie = [];
  var COLORI_CONFRONTO = ['#ff5c8a', '#7dff8a', '#b48cff', '#ffb02e', '#4dd8ff', '#ffffff', '#ff8a3d', '#3dffd0', '#f4ff52', '#c77dff'];
  var pronta = false, giroScheda = 0;
  var pocoMovimento = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function lingua() { return L.attuale(); }
  function nome(s) { return A.nomeDi(s, lingua()); }
  function foto(file, larghezza) {
    /* le foto di iNaturalist hanno già l'indirizzo intero; qui si sceglie solo la grandezza */
    if (file.indexOf('/image/cache/960x/') > 0) return larghezza > 500 ? file : file.replace('/960x/', '/240x/');
    if (/^https:/.test(file)) return String(file).replace('/medium.', larghezza > 500 ? '/large.' : larghezza > 240 ? '/medium.' : '/small.');
    return 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(String(file).replace(/ /g, '_')) + '?width=' + larghezza;
  }
  /* Interruttore della «versione vendibile» (VENDITA.md, 28/12/2026): spento. Acceso, l'app non mostra niente che abbia una licenza
     «non commerciale»: foto principali CC BY-NC, foto di iNaturalist NC nella galleria, previsioni di Open-Meteo. Deciderlo spetta a Stefano. */
  var VENDIBILE = false;
  var idNC = {};   /* con l'interruttore acceso: gli animali con la foto «non commerciale» (dati/foto_nc.json), per le miniature dell'elenco */
  function fotoNC(s) { return !!(s && (idNC[s.id] || (s.fc && /BY-NC/i.test(s.fc)))); }
  function miniatura(s) {
    if (VENDIBILE && fotoNC(s)) return '<span class="senza-foto"></span>';
    return s && s.f ? '<img loading="lazy" alt="" src="' + A.sicuro(foto(s.f, 120)) + '">' : '<span class="senza-foto"></span>';
  }
  function fotoGrande(s, testo) {
    if (!s.f && s.hf) return '<div class="foto foto-manca">' + Animaletti.svg(Animaletti.perSpecie(s)) + '</div>';   /* la foto arriva col resto dei dati */
    if (!s.f || (VENDIBILE && fotoNC(s))) return '<div class="foto foto-manca">' + Animaletti.svg(Animaletti.perSpecie(s)) + '<p class="nota">' + A.sicuro(tr('Non c\'è ancora una fotografia libera e sicura di questa specie.')) + '</p></div>';
    return '<div class="mascotte">' + Animaletti.svg(Animaletti.perSpecie(s)) + '</div><div class="foto piena"><img alt="' + A.sicuro(testo) + '" src="' + A.sicuro(foto(s.f, 960)) + '"></div>' +
      (s.fc ? '<p class="credito"><a target="_blank" rel="noopener" href="' + A.sicuro(s.fu) + '">' + A.sicuro(s.fc) + '</a></p>' : '');
  }
  var nomiPaesi = null;
  function nomePaese(codice) {
    try {
      if (!nomiPaesi || nomiPaesi.lingua !== lingua()) {
        nomiPaesi = { lingua: lingua(), f: new Intl.DisplayNames([L.locale()], { type: 'region' }) };
      }
      return nomiPaesi.f.of(codice) || codice;
    } catch (e) { return codice; }
  }
  /* ---------- Bandierine (13/12/2026) ---------- */
  /* Le bandiere sono emoji: Mac, iPhone e Android le disegnano a colori; Windows no, e lì compare la sigla del paese in un riquadrino. */
  var bandiereVere = (function () {
    try {
      var c = document.createElement('canvas'); c.width = c.height = 24;
      var x = c.getContext('2d', { willReadFrequently: true });
      x.textBaseline = 'top'; x.fillStyle = '#000';
      x.font = '20px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
      x.fillText(A.bandiera('IT'), 0, 0);
      var d = x.getImageData(0, 0, 24, 24).data;
      for (var i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && (Math.abs(d[i] - d[i + 1]) > 40 || Math.abs(d[i + 1] - d[i + 2]) > 40)) return true;
    } catch (e) {}
    return false;
  })();
  function segnoPaese(c) {
    var n = A.sicuro(nomePaese(c));
    return bandiereVere ? '<span class="bandiera" title="' + n + '" aria-hidden="true">' + A.bandiera(c) + '</span>'
      : '<span class="bandiera sigla" title="' + n + '" aria-hidden="true">' + A.sicuro(c) + '</span>';
  }
  /* Da dove viene: le bandierine dei paesi di cui è endemico, o di quelli dove è più osservato (con «+N» per gli altri). */
  function bandiere(s) {
    var pr = A.provenienza(s, 5);
    if (!pr.paesi.length) return '';
    var elencati = pr.tutti.slice(0, 20), resto = pr.paesi.length + pr.altri - elencati.length;
    var nomi = elencati.map(nomePaese).join(', ') + (resto > 0 ? ' ' + tr('e altri {n} paesi', { n: L.numero(resto) }) : '');
    var titolo = pr.tipo === 'endemico' ? tr('Endemico di: {paesi}', { paesi: nomi }) : pr.tipo === 'origine' ? tr('Paesi d\'origine: {paesi}', { paesi: nomi }) :
      pr.tipo === 'natura' ? tr('Vive in natura in: {paesi}', { paesi: nomi }) : s.ex ? tr('Resti trovati in: {paesi}', { paesi: nomi }) :
      tr('Osservato soprattutto in: {paesi}', { paesi: nomi });
    var h = pr.paesi.map(segnoPaese).join('');
    if (pr.tutti.length === 1) h += '<span class="paese-nome">' + A.sicuro(nomePaese(pr.paesi[0])) + '</span>';
    if (pr.altri) h += '<span class="paesi-altri">+' + L.numero(pr.altri) + '</span>';
    if (pr.endemico) h += '<span class="endemico">' + A.sicuro(tr('endemico')) + '</span>';
    return '<span class="provenienza" title="' + A.sicuro(titolo) + '"><span class="nascosto">' + A.sicuro(titolo) + '</span>' + h + '</span>';
  }
  /* Stato di conservazione in un bollino, solo per chi è minacciato o estinto. */
  var STATI_IN_VISTA = { VU: 1, EN: 1, CR: 1, EW: 1, EX: 1, FE: 1, PE: 1, FO: 1, RT: 1 };
  function bolloStato(s) {
    var st = A.STATO[A.statoDi(s)];
    if (!st || !STATI_IN_VISTA[st.id]) return '';
    var bc = A.bollo(st.colore);
    return '<span class="bollo-stato" style="background:' + bc.fondo + ';color:' + bc.testo + '" title="' + A.sicuro(tr(st.nome)) + '">' +
      (st.id === 'FO' ? '†' : st.id) + '<span class="nascosto"> ' + A.sicuro(tr(st.nome)) + '</span></span>';
  }
  function conEvidenza(testo, cercato) {
    if (!cercato) return A.sicuro(testo);
    return A.evidenzia(testo, cercato).map(function (p) { return p[1] ? '<mark>' + A.sicuro(p[0]) + '</mark>' : A.sicuro(p[0]); }).join('');
  }
  function nomeMese(m) {
    var t = new Intl.DateTimeFormat(L.locale(), { month: 'long' }).format(new Date(2001, (Math.floor(m) - 1 + 120) % 12, 15));
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function chiedi(indirizzo, opzioni, quanto) {
    var c = new AbortController();
    var timer = setTimeout(function () { c.abort(); }, quanto || 15000);
    return fetch(indirizzo, Object.assign({ signal: c.signal }, opzioni || {})).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (j) {
      if (j && j.error && !j.query && !j.entities && !j.claims) throw new Error(String(j.error.code || j.error));
      return j;
    }).finally(function () { clearTimeout(timer); });
  }

  /* ---------- Nomi, confini, fiumi, laghi, monti e mari su satellite e carta ----------
     Disegnati dai dati di OpenStreetMap (OpenFreeMap): il nome nella lingua dell'app e, se diverso, quello originale
     più piccolo sotto (come in Ocean Atlas). */
  /* i nomi sulla mappa: pezzo comune nomi_mappa.js (Metodo Atlanti, COMPITO-LINGUE.md): il nome nella lingua scelta e sotto, più piccolo, l'originale.
     coda: una riga in più sotto i nomi (l'altezza dei monti); prima: un segno davanti (▲). Si rimettono a mappa pronta e a ogni cambio di lingua (linguaNomi). */
  function nomeDoppio(coda, prima) {
    return NomiMappa.doppio(lingua(), { colore: sfondoSatellite ? '#cfe6f5' : '#4f6170', coda: coda || undefined, prima: prima || undefined });
  }
  function testoMonti() {
    return ['case', ['has', 'ele'], nomeDoppio(['concat', ['to-string', ['get', 'ele']], ' m'], '▲ '), nomeDoppio(null, '▲ ')];
  }
  /* La «Carta»: terre, acque, boschi, strade ed edifici disegnati con le tessere vettoriali OpenFreeMap (OpenStreetMap),
     non più l'immagine delle tessere OSM standard con i nomi stampati: così i nomi sopra sono tradotti anche qui. */
  function stratiCarta() {
    function z(a) { return ['interpolate', ['linear'], ['zoom']].concat(a); }
    function classe(v) { return ['in', ['get', 'class'], ['literal', v]]; }
    var nascosto = { visibility: 'none' };
    function strada(id, min, classi, colore, larghezza) {
      return { id: id, type: 'line', source: 'nomi', 'source-layer': 'transportation', minzoom: min, filter: classe(classi),
        layout: { visibility: 'none', 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': colore, 'line-width': larghezza } };
    }
    return [
      { id: 'carta-fondo', type: 'background', layout: nascosto, paint: { 'background-color': '#f2efe6' } },
      { id: 'carta-ghiaccio', type: 'fill', source: 'nomi', 'source-layer': 'landcover', filter: classe(['ice']), layout: nascosto, paint: { 'fill-color': '#ffffff' } },
      { id: 'carta-boschi', type: 'fill', source: 'nomi', 'source-layer': 'landcover', filter: classe(['wood', 'forest']), layout: nascosto, paint: { 'fill-color': '#cfe3c0', 'fill-opacity': 0.8 } },
      { id: 'carta-prati', type: 'fill', source: 'nomi', 'source-layer': 'landcover', filter: classe(['grass', 'farmland', 'wetland']), layout: nascosto, paint: { 'fill-color': '#e3ecd2', 'fill-opacity': 0.7 } },
      { id: 'carta-sabbia', type: 'fill', source: 'nomi', 'source-layer': 'landcover', filter: classe(['sand']), layout: nascosto, paint: { 'fill-color': '#f5e8c3' } },
      { id: 'carta-parchi', type: 'fill', source: 'nomi', 'source-layer': 'park', layout: nascosto, paint: { 'fill-color': '#c8e2b3', 'fill-opacity': 0.5 } },
      { id: 'carta-citta', type: 'fill', source: 'nomi', 'source-layer': 'landuse', filter: classe(['residential', 'suburb', 'neighbourhood', 'commercial', 'industrial']), layout: nascosto, paint: { 'fill-color': '#e7e1d6', 'fill-opacity': z([5, 0.4, 12, 0.8]) } },
      { id: 'carta-acqua', type: 'fill', source: 'nomi', 'source-layer': 'water', layout: nascosto, paint: { 'fill-color': '#9fcbe8' } },
      { id: 'carta-fiumi', type: 'line', source: 'nomi', 'source-layer': 'waterway', minzoom: 6, layout: nascosto, paint: { 'line-color': '#9fcbe8', 'line-width': z([6, 0.5, 12, 2, 16, 5]) } },
      { id: 'carta-edifici', type: 'fill', source: 'nomi', 'source-layer': 'building', minzoom: 14, layout: nascosto, paint: { 'fill-color': '#ddd4c6', 'fill-outline-color': '#cbbfae' } },
      strada('carta-strade-minori', 11, ['minor', 'service', 'track', 'path'], '#ffffff', z([11, 0.5, 16, 4])),
      strada('carta-strade', 5, ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'],
        ['match', ['get', 'class'], ['motorway', 'trunk'], '#f6c27a', '#ffffff'], z([5, 0.4, 10, 1.4, 16, 8])),
      { id: 'carta-traghetti', type: 'line', source: 'nomi', 'source-layer': 'transportation', minzoom: 6, filter: classe(['ferry']),
        layout: nascosto, paint: { 'line-color': '#5c8fb3', 'line-opacity': 0.45, 'line-width': 0.8, 'line-dasharray': [3, 3] } }
    ];
  }
  var STRATI_CARTA = stratiCarta().map(function (l) { return l.id; });
  function stratiNomi() {
    var ALONE = 'rgba(8, 14, 24, .85)';
    function z(a) { return ['interpolate', ['linear'], ['zoom']].concat(a); }
    function classe(elenco) { return ['in', ['get', 'class'], ['literal', elenco]]; }
    function confine(livelli) {
      return ['all', ['in', ['get', 'admin_level'], ['literal', livelli]], ['!=', ['get', 'maritime'], 1]];
    }
    function scritta(id, strato, minzoom, filtro, layout, paint, maxzoom) {
      var l = { id: id, type: 'symbol', source: 'nomi', 'source-layer': strato, minzoom: minzoom, filter: filtro,
        layout: Object.assign({ 'text-field': nomeDoppio(), 'text-font': ['Noto Sans Regular'], 'text-size': 12,
          'text-max-width': 8, 'text-padding': 3, 'text-line-height': 1.15 }, layout),
        paint: Object.assign({ 'text-color': '#ffffff', 'text-halo-color': ALONE, 'text-halo-width': 1.4 }, paint) };
      if (maxzoom) l.maxzoom = maxzoom;
      return l;
    }
    function linea(id, strato, minzoom, filtro, paint) {
      return { id: id, type: 'line', source: 'nomi', 'source-layer': strato, minzoom: minzoom, filter: filtro,
        layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: paint };
    }
    var PUNTO = ['==', ['geometry-type'], 'Point'];
    return [
      linea('ov-fiumi', 'waterway', 5, classe(['river', 'canal']),
        { 'line-color': '#8fd0ff', 'line-opacity': 0.55, 'line-width': z([5, 0.4, 10, 1.4, 14, 3]) }),
      linea('ov-torrenti', 'waterway', 11, classe(['stream']),
        { 'line-color': '#8fd0ff', 'line-opacity': 0.4, 'line-width': z([11, 0.4, 15, 1.4]) }),
      linea('ov-strade', 'transportation', 9, classe(['motorway', 'trunk', 'primary']),
        { 'line-color': '#fff3d6', 'line-opacity': 0.3, 'line-width': z([9, 0.4, 12, 1.1, 16, 2.6]) }),
      linea('ov-confini-regioni', 'boundary', 3, confine([3, 4]),
        { 'line-color': '#ffe9a8', 'line-opacity': 0.7, 'line-width': z([3, 0.5, 8, 1.4, 12, 2]), 'line-dasharray': [4, 2] }),
      linea('ov-confini-stati', 'boundary', 0, confine([2]),
        { 'line-color': '#ffffff', 'line-opacity': 0.9, 'line-width': z([1, 0.6, 6, 1.7, 10, 2.6]) }),
      scritta('ov-nomi-fiumi', 'waterway', 7, classe(['river', 'canal', 'stream']),
        { 'symbol-placement': 'line', 'text-font': ['Noto Sans Italic'], 'text-size': z([7, 10.5, 14, 13]), 'symbol-spacing': 350 },
        { 'text-color': '#c6e6ff' }),
      /* mari e oceani (punti), laghi (punti e linee lungo la riva) */
      scritta('ov-nomi-mari', 'water_name', 0, ['all', PUNTO, classe(['ocean', 'sea'])],
        { 'text-font': ['Noto Sans Italic'], 'text-size': z([0, 11, 4, 15, 8, 18]), 'text-letter-spacing': 0.15, 'text-max-width': 6 },
        { 'text-color': '#bfe3ff' }),
      scritta('ov-nomi-laghi', 'water_name', 3, ['all', PUNTO, ['!', classe(['ocean', 'sea'])]],
        { 'text-font': ['Noto Sans Italic'], 'text-size': z([3, 10.5, 10, 13]) }, { 'text-color': '#c6e6ff' }),
      scritta('ov-monti', 'mountain_peak', 6, ['has', 'name'],
        { 'text-field': testoMonti(),
          'text-size': 10.5, 'symbol-sort-key': ['get', 'rank'] },
        { 'text-color': '#f6e4c0' }),
      scritta('ov-regioni', 'place', 4.5, classe(['state', 'province']),
        { 'text-size': z([4.5, 10, 8, 13]), 'text-transform': 'uppercase', 'text-letter-spacing': 0.12,
          'symbol-sort-key': ['get', 'rank'] }, { 'text-color': '#ffe9a8' }, 9),
      scritta('ov-paesi', 'place', 9, classe(['village']),
        { 'text-size': z([9, 10.5, 14, 13.5]), 'symbol-sort-key': ['get', 'rank'] }, {}),
      scritta('ov-cittadine', 'place', 6.5, classe(['town']),
        { 'text-size': z([6.5, 10.5, 12, 15]), 'symbol-sort-key': ['get', 'rank'] }, {}),
      scritta('ov-citta', 'place', 3.2, classe(['city']),
        { 'text-font': ['Noto Sans Bold'], 'text-size': z([3.2, 10.5, 8, 15, 13, 20]), 'symbol-sort-key': ['get', 'rank'] }, {}),
      scritta('ov-stati', 'place', 1.2, ['all', classe(['country']), ['!', ['in', ['coalesce', ['get', 'iso_a2'], ''], ['literal', ['VA', 'SM', 'MC', 'LI', 'AD']]]]],
        { 'text-font': ['Noto Sans Bold'], 'text-size': z([1.2, 10, 5, 17]), 'symbol-sort-key': ['get', 'rank'] }, {}, 7.5),
      scritta('ov-continenti', 'place', 0, classe(['continent']),
        { 'text-font': ['Noto Sans Bold'], 'text-size': 14, 'text-transform': 'uppercase', 'text-letter-spacing': 0.2 },
        { 'text-color': '#ffe9a8' }, 1.6)
    ];
  }
  var nomiAccesi = true, sfondoSatellite = true, rilieviAccesi = false;
  var STRATI_NOMI = stratiNomi().map(function (l) { return l.id; });
  /* i colori di partenza (pensati per il satellite), per rimetterli quando si torna dalla carta */
  var COLORI_SAT = {};
  stratiNomi().forEach(function (l) { COLORI_SAT[l.id] = l.paint; });
  /* sulla carta chiara: testi scuri con alone chiaro, confini viola come nelle carte stampate */
  var COLORI_CARTA = {
    'ov-nomi-fiumi': '#2f6f99', 'ov-nomi-acque': '#2f6f99', 'ov-nomi-mari': '#2f6f99', 'ov-nomi-laghi': '#2f6f99', 'ov-monti': '#6b4a1c',
    'ov-regioni': '#7a5a1c', 'ov-continenti': '#7a5a1c', 'ov-frazioni': '#3a4752',
    'ov-confini-stati': '#7d6a8c', 'ov-confini-regioni': '#a99bb4', 'ov-confini-comuni': '#b9afc2', 'ov-fiumi': '#6fa9d4', 'ov-torrenti': '#6fa9d4'
  };
  function coloriNomi(chiaro) {
    STRATI_NOMI.forEach(function (id) {
      var l = mappa.getLayer(id);
      if (!l) return;
      var p = COLORI_SAT[id];
      if (l.type === 'symbol') {
        mappa.setPaintProperty(id, 'text-color', chiaro ? (COLORI_CARTA[id] || '#1b2a36') : p['text-color']);
        mappa.setPaintProperty(id, 'text-halo-color', chiaro ? 'rgba(255, 255, 255, .9)' : p['text-halo-color']);
      } else mappa.setPaintProperty(id, 'line-color', chiaro && COLORI_CARTA[id] ? COLORI_CARTA[id] : p['line-color']);
    });
  }

  /* ---------- Mappa ---------- */
  var mappa;
  /* i gruppi di lettere già composti (blocchi indiani e area privata dell'Unicode) vengono da lib/glifi/, in un solo stile Noto */
  var BLOCCHI_COMPOSTI = [63488, 63232, 62976, 62720, 62464, 62208, 61952, 61696, 61440, 61184, 60928, 60672, 60416, 60160, 59904,
    59648, 59392, 59136, 58880, 58624, 58368, 58112, 57856, 57600, 3072, 2816, 2560, 2304, 10240, 10752];
  function glifiComposti(url, tipo) {
    if (tipo !== 'Glyphs') return undefined;
    var m = /(\d+)-(\d+)\.pbf$/.exec(url);
    if (m && BLOCCHI_COMPOSTI.indexOf(+m[1]) >= 0) return { url: new URL('lib/glifi/' + m[1] + '-' + m[2] + '.pbf', location.href).href };
    return undefined;
  }
  /* unisce le lettere dei nomi originali: arabo ed ebraico da destra, scritture indiane, birmano e khmer con i gruppi già composti
     (lib/scritture.js, composto da strumenti/scritture.py). Si carica subito: le lettere indiane non lo farebbero partire da sole. */
  try { if (window.maplibregl && maplibregl.getRTLTextPluginStatus() === 'unavailable') maplibregl.setRTLTextPlugin(new URL('lib/scritture.js', location.href).href, false); } catch (e) {}
  try {
    mappa = new maplibregl.Map({
      container: 'mappa',
      transformRequest: glifiComposti,
      style: {
        version: 8,
        projection: { type: 'globe' },
        sources: {
          sat: {
            type: 'raster', tileSize: 256, maxzoom: 14,
            tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'],
            attribution: '<a href="https://s2maps.eu" target="_blank" rel="noopener">Sentinel-2 cloudless</a> · EOX (Copernicus Sentinel 2016–2017, CC BY 4.0)'
          },
          nomi: {
            type: 'vector', url: 'https://tiles.openfreemap.org/planet',
            attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> (OpenFreeMap)'
          },
          rilievo: {
            type: 'raster-dem', tileSize: 256, maxzoom: 12, encoding: 'terrarium',
            tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
            attribution: 'Rilievi: Mapzen / AWS · animali: <a href="https://www.wikidata.org" target="_blank" rel="noopener">Wikidata</a> e <a href="https://www.gbif.org" target="_blank" rel="noopener">GBIF</a> · testi e foto: Wikipedia e Wikimedia Commons · noms catalans: Wikidata e <a href="https://www.termcat.cat/ca/terminologia-oberta" target="_blank" rel="noopener">TERMCAT</a> (Terminologia Oberta, CC, dicembre 2026)'
          }
        },
        glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
        layers: [
          { id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-saturation': 0.12, 'raster-contrast': 0.08 } },
        ].concat(stratiCarta()).concat(stratiNomi()),
        sky: {
          'sky-color': '#0b1a33', 'horizon-color': '#9cc4ff', 'fog-color': '#cfe3ff', 'sky-horizon-blend': 0.6,
          'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.4,
          'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0]
        }
      },
      center: [15, 20], zoom: window.innerWidth > 760 ? 1.7 : 0.9, minZoom: 0.5, maxZoom: 16, maxPitch: 75,
      attributionControl: { compact: true }
    });
    if (typeof Globo !== 'undefined') { globo = Globo.collega({ mappa: mappa, tr: tr }); Globo.pannelli(function sposta() { if (!mappa) return; if (mappa.isMoving()) { mappa.once('moveend', sposta); return; } if (Math.abs((mappa.getPadding().right || 0) - margini().right) > 1) mappa.setPadding(margini()); }); }   // da lontano sempre dritto, su ogni dispositivo (globo.js)
    mappa.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
  } catch (e) {
    $('mappa-errore').hidden = false;
    $('mappa-errore').textContent = tr('Questo dispositivo non riesce a disegnare la mappa 3D. L\'elenco e le schede funzionano lo stesso.');
  }

  function vuoto() { return { type: 'FeatureCollection', features: [] }; }
  function quandoPronta(azione) {
    if (!mappa) return;
    if (pronta) azione(); else mappa.once('style.load', azione);
  }
  function margini() {
    var largo = window.innerWidth > 760, aperta = !$('scheda').hidden;
    return { top: 60, left: 20, right: Math.max(largo && aperta ? 440 : 20, largo && typeof Globo !== 'undefined' ? Globo.destra() + 20 : 0), bottom: largo ? (modo === 'migrazioni' ? 110 : 30) : Math.round(window.innerHeight * (aperta ? 0.5 : 0.1)) };
  }

  /* Porta la mappa su un riquadro [[ovest, sud], [est, nord]] lasciando libero lo spazio coperto dalla scheda.
     Il calcolo è fatto a mano perché sul globo quello della libreria a volte non riesce. */
  function inquadra(q, zoomMassimo) {
    if (!mappa) return;
    var m = margini(), box = mappa.getContainer().getBoundingClientRect();
    var largo = Math.max(120, box.width - m.left - m.right), alto = Math.max(120, box.height - m.top - m.bottom);
    var gradiLon = Math.max(0.02, q[1][0] - q[0][0]), gradiLat = Math.max(0.02, q[1][1] - q[0][1]);
    var centroLat = Math.max(-75, Math.min(75, (q[0][1] + q[1][1]) / 2));
    /* a zoom z il mondo è largo 512 · 2^z punti: quanti gradi stanno nello spazio libero? */
    var zLon = Math.log2(largo * 360 / (512 * gradiLon * 1.25));
    var zLat = Math.log2(alto * 360 / (512 * gradiLat * 1.25 / Math.cos(centroLat * Math.PI / 180)));
    var zoom = Math.max(0.8, Math.min(zoomMassimo, zLon, zLat));
    mappa.flyTo({ center: [A.inGiro((q[0][0] + q[1][0]) / 2), centroLat], zoom: zoom, padding: m, duration: pocoMovimento ? 0 : 1800, essential: true });
  }

  var COLORE_GRUPPO = ['match', ['get', 'g']];
  A.GRUPPI.forEach(function (g) { COLORE_GRUPPO.push(g.id, g.colore); });
  COLORE_GRUPPO.push('#888888');
  var COLORE_TIPO = ['match', ['get', 'tipo']];
  A.TIPI_ROTTA.forEach(function (t) { COLORE_TIPO.push(t.id, t.colore); });
  COLORE_TIPO.push('#ffffff');

  function preparaStrati() {
    ['scelto', 'rotte', 'rotta-scelta', 'tappe', 'confronto', 'qui'].forEach(function (id) {
      mappa.addSource(id, { type: 'geojson', data: vuoto() });
    });
    /* punti vicini riuniti in un cerchio col numero (punto 8 del Metodo, 25/12/2026); oltre lo zoom 8 tutti i punti sono separati */
    mappa.addSource('specie', { type: 'geojson', data: vuoto(), cluster: true, clusterRadius: 42, clusterMaxZoom: 8 });
    /* «Chi passa da qui?»: il tocco sulla mappa sceglie il punto (prima di tutti gli altri tocchi) */
    mappa.on('click', function (e) {
      if (giochi && giochi.inCaccia()) return;   /* caccia sul globo: il tocco è la risposta, non apre schede */
      if (!cercaQui || modo !== 'migrazioni') return;
      if (e.originalEvent) e.originalEvent.qui = true;
      impostaCercaQui(false);
      mostraChiPassa(A.inGiro(e.lngLat.lng), e.lngLat.lat);
    });
    /* da lontano solo i più conosciuti (r = posto in classifica fra quelli filtrati) */
    var QUANTI = ['step', ['zoom'], 450, 2.2, 900, 3, 1800, 4, 4000, 5, 100000];
    var SOLO = ['!', ['has', 'point_count']];
    mappa.addLayer({ id: 'gruppi', type: 'circle', source: 'specie', filter: ['has', 'point_count'],
      paint: { 'circle-color': '#2f6b3a', 'circle-opacity': 0.88, 'circle-stroke-color': '#7dff4a', 'circle-stroke-width': 1.5,
        'circle-radius': ['step', ['get', 'point_count'], 12, 20, 15, 100, 19, 1000, 24, 10000, 30] } });
    mappa.addLayer({ id: 'gruppi-numero', type: 'symbol', source: 'specie', filter: ['has', 'point_count'],
      layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Regular'], 'text-size': 12, 'text-allow-overlap': true },
      paint: { 'text-color': '#ffffff' } });
    mappa.addLayer({ id: 'punti', type: 'circle', source: 'specie', filter: SOLO,
      paint: {
        'circle-color': COLORE_GRUPPO,
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 3, 3, 4.5, 6, 7, 10, 9],
        'circle-stroke-color': '#ffffff', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 0, 0.6, 5, 1.4],
        'circle-opacity': 0.95
      } });
    mappa.addLayer({ id: 'punti-nomi', type: 'symbol', source: 'specie', minzoom: 4.5, filter: ['all', SOLO, ['<=', ['get', 'r'], QUANTI]],
      layout: { 'text-field': ['get', 'nome'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-offset': [0, 1.1],
        'text-anchor': 'top', 'text-optional': true, 'symbol-sort-key': ['get', 'r'], 'text-max-width': 7 },
      paint: { 'text-color': '#fff7df', 'text-halo-color': 'rgba(8,14,24,.9)', 'text-halo-width': 1.3 } });
    mappa.addLayer({ id: 'scelto-alone', type: 'circle', source: 'scelto',
      paint: { 'circle-radius': 17, 'circle-color': 'rgba(255,255,255,.18)', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2.5 } });
    mappa.addLayer({ id: 'scelto', type: 'circle', source: 'scelto',
      paint: { 'circle-radius': 8, 'circle-color': COLORE_GRUPPO, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2 } });

    /* migrazioni */
    var NASCOSTO = { visibility: 'none' };
    mappa.addLayer({ id: 'rotte-ombra', type: 'line', source: 'rotte', layout: Object.assign({ 'line-cap': 'round', 'line-join': 'round' }, NASCOSTO),
      paint: { 'line-color': 'rgba(0,0,0,.4)', 'line-width': 3, 'line-blur': 1 } });
    mappa.addLayer({ id: 'rotte', type: 'line', source: 'rotte', layout: Object.assign({ 'line-cap': 'round', 'line-join': 'round' }, NASCOSTO),
      paint: { 'line-color': COLORE_TIPO, 'line-width': 1.3, 'line-opacity': 0.5 } });
    mappa.addLayer({ id: 'rotte-tocco', type: 'line', source: 'rotte', layout: NASCOSTO,
      paint: { 'line-color': '#ffffff', 'line-width': 16, 'line-opacity': 0.01 } });
    mappa.addLayer({ id: 'rotta-scelta-ombra', type: 'line', source: 'rotta-scelta', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': 'rgba(0,0,0,.6)', 'line-width': 8, 'line-blur': 2 } });
    mappa.addLayer({ id: 'rotta-scelta', type: 'line', source: 'rotta-scelta', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': COLORE_TIPO, 'line-width': 3, 'line-opacity': 0.55 } });
    mappa.addLayer({ id: 'confronto-ombra', type: 'line', source: 'confronto', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': 'rgba(0,0,0,.55)', 'line-width': 7, 'line-blur': 2 } });
    mappa.addLayer({ id: 'confronto', type: 'line', source: 'confronto', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': ['get', 'colore'], 'line-width': 3.5, 'line-opacity': 0.9 } });
    mappa.addLayer({ id: 'qui', type: 'circle', source: 'qui',
      paint: { 'circle-radius': 9, 'circle-color': '#ff5c8a', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 3 } });
    mappa.addLayer({ id: 'tappe', type: 'circle', source: 'tappe',
      paint: { 'circle-radius': 5, 'circle-color': '#ffffff', 'circle-stroke-color': '#1b2430', 'circle-stroke-width': 2 } });
    mappa.addLayer({ id: 'tappe-nomi', type: 'symbol', source: 'tappe',
      layout: { 'text-field': ['get', 'nome'], 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-offset': [0, 0.9], 'text-anchor': 'top',
        'text-max-width': 11, 'text-optional': true },
      paint: { 'text-color': '#ffffff', 'text-halo-color': 'rgba(8,14,24,.95)', 'text-halo-width': 1.6 } });

    var fumetto = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: 'fumetto', offset: 12 });
    function sopra(strato, testo) {
      mappa.on('mousemove', strato, function (e) {
        mappa.getCanvas().style.cursor = 'pointer';
        var t = testo(e.features[0]);
        if (t) fumetto.setLngLat(e.lngLat).setText(t).addTo(mappa);
      });
      mappa.on('mouseleave', strato, function () { mappa.getCanvas().style.cursor = ''; fumetto.remove(); });
    }
    sopra('punti', function (f) { return f.properties.nome; });
    sopra('rotte-tocco', function (f) { return f.properties.nome; });
    mappa.on('click', 'punti', function (e) {
      if (giochi && giochi.inCaccia()) return;   /* caccia sul globo: il tocco è la risposta, non apre schede */
      var s = perId[e.features[0].properties.id];
      if (!s) return;
      /* più animali nello stesso punto (fra quelli mostrati): l'elenco di tutti, non solo il primo */
      var qui = nelloStessoPunto(s);
      if (qui.length > 1) apriElencoPunto(qui); else apriSpecie(s, false);
    });
    mappa.on('click', 'gruppi', function (e) {
      if (giochi && giochi.inCaccia()) return;
      var f = e.features[0];
      Promise.resolve(mappa.getSource('specie').getClusterExpansionZoom(f.properties.cluster_id)).then(function (z) {
        mappa.easeTo({ center: f.geometry.coordinates, zoom: Math.min(z + 0.3, 12), duration: pocoMovimento ? 0 : 700 });
      }).catch(function () {});
    });
    ['gruppi'].forEach(function (id) {
      mappa.on('mouseenter', id, function () { mappa.getCanvas().style.cursor = 'pointer'; });
      mappa.on('mouseleave', id, function () { mappa.getCanvas().style.cursor = ''; });
    });
    preparaViaggi();
    function toccoRotta(e) {
      if (giochi && giochi.inCaccia()) return;   /* caccia sul globo: il tocco è la risposta, non apre schede */
      if (e.originalEvent && (e.originalEvent.viaggio || e.originalEvent.qui)) return;
      var r = rottaPerId[e.features[0].properties.id];
      if (r) apriRotta(r, false);
    }
    mappa.on('click', 'rotte-tocco', toccoRotta);
  }

  if (mappa) {
    /* 'style.load' e non 'load': 'load' aspetta anche tutte le tessere del satellite, e con poca linea i nomi e i punti arrivavano tardi (Metodo, prova_nomi_mappa) */
    mappa.on('style.load', function () {
      if (typeof Testo !== 'undefined') Testo.comandiMappa($('mappa'), tr);   /* nomi per la voce dei comandi della mappa, nella lingua scelta */
      alzaSuggerimento();
      if (window.ResizeObserver) { var oss = new ResizeObserver(alzaSuggerimento); $('mappa').querySelectorAll('.maplibregl-ctrl-bottom-left, .maplibregl-ctrl-bottom-right').forEach(function (c) { oss.observe(c); }); oss.observe($('suggerimento')); }
      window.addEventListener('resize', alzaSuggerimento);
      /* sul telefono i crediti partono chiusi nella ⓘ: aperti coprirebbero le scritte in basso */
      if (window.innerWidth <= 760) {
        var crediti = document.querySelector('.maplibregl-ctrl-attrib');
        if (crediti) { crediti.classList.remove('maplibregl-compact-show'); crediti.removeAttribute('open'); }
      }
      preparaStrati();
      /* la mappa nasce prima che la lingua sia scelta (L.imposta è in fondo): i nomi si rimettono nella lingua giusta adesso (25/12/2026) */
      linguaNomi();
      /* i nomi dei luoghi sopra i punti, così non restano coperti; sotto i nomi e i segni propri dell'atlante */
      mappa.getStyle().layers.map(function (x) { return x.id; }).filter(function (id) { return STRATI_NOMI.indexOf(id) >= 0; }).forEach(function (id) { var l = mappa.getLayer(id); if (l && l.type === 'symbol' && mappa.getLayer('punti-nomi')) mappa.moveLayer(id, 'punti-nomi'); });
      pronta = true;
      /* se una caccia è già partita, i nomi appena aggiunti si nascondono subito: styledata da solo non sempre scatta (Vino) */
      nomiCaccia();
      aggiorna();
      disegnaRotteSuMappa();
      avviaGiro();
    });
    ['mousedown', 'touchstart', 'wheel'].forEach(function (ev) {
      mappa.getCanvas().addEventListener(ev, fermaGiro, { passive: true });
    });
  }

  /* Il globo gira piano finché non lo si tocca. */
  var giro = null;
  function avviaGiro() {
    if (pocoMovimento || giro) return;
    var prima = 0;
    function passo(ora) {
      if (!giro) return;
      giro = requestAnimationFrame(passo);
      var dt = prima ? Math.min(ora - prima, 100) : 16;
      prima = ora;
      if (mappa.getZoom() > 3.2 || mappa.isMoving()) return;
      var c = mappa.getCenter();
      mappa.jumpTo({ center: [c.lng + dt * 0.0024, c.lat] });
    }
    giro = requestAnimationFrame(passo);
  }
  /* Il suggerimento «Trascina per girare…» non copre mai le attribuzioni della mappa (dovute per licenza): sta sopra i comandi in basso
     che gli passano sotto, anche col testo grande e col riquadro dei crediti aperto (Metodo, 26/12/2026). */
  function alzaSuggerimento() {
    var s = $('suggerimento'), m = $('mappa'); if (!s || s.hidden || !m) return;
    s.style.bottom = ''; var r = s.getBoundingClientRect(), fondo = m.getBoundingClientRect().bottom, su = 0;
    m.querySelectorAll('.maplibregl-ctrl-bottom-left > *, .maplibregl-ctrl-bottom-right > *').forEach(function (c) {
      var q = c.getBoundingClientRect();
      if (q.width && q.left < r.right && q.right > r.left) su = Math.max(su, fondo - q.top);
    });
    if (su) s.style.bottom = Math.max(parseFloat(getComputedStyle(s).bottom) || 0, su + 8) + 'px';
  }
  function fermaGiro() {
    if (giro) { cancelAnimationFrame(giro); giro = null; }
    var s = $('suggerimento');
    if (s && !s.classList.contains('via')) { s.classList.add('via'); setTimeout(function () { s.hidden = true; }, 600); }
  }

  function impostaVista(globo) {
    $('vista-globo').setAttribute('aria-pressed', String(globo));
    $('vista-piana').setAttribute('aria-pressed', String(!globo));
    quandoPronta(function () { mappa.setProjection({ type: globo ? 'globe' : 'mercator' }); });
  }
  function impostaSfondo(satellite) {
    sfondoSatellite = satellite;
    $('sfondo-sat').setAttribute('aria-pressed', String(satellite));
    $('sfondo-carta').setAttribute('aria-pressed', String(!satellite));
    quandoPronta(function () {
      mappa.setLayoutProperty('sat', 'visibility', satellite ? 'visible' : 'none');
      STRATI_CARTA.forEach(function (id) { if (mappa.getLayer(id)) mappa.setLayoutProperty(id, 'visibility', satellite ? 'none' : 'visible'); });
      coloriNomi(!satellite);
    });
    impostaNomi(nomiAccesi);
    linguaNomi();   // il nome originale sotto cambia colore con lo sfondo
  }
  function impostaNomi(accesi) {
    nomiAccesi = accesi;
    $('etichette').setAttribute('aria-pressed', String(accesi));
    quandoPronta(function () {
      STRATI_NOMI.forEach(function (id) {
        var strada = id === 'ov-strade';   // sulla carta le strade ci sono già
        if (mappa.getLayer(id)) mappa.setLayoutProperty(id, 'visibility', accesi && (sfondoSatellite || !strada) ? 'visible' : 'none');
      });
    });
  }
  function impostaRilievi(accesi) {
    rilieviAccesi = accesi;
    $('rilievi').setAttribute('aria-pressed', String(accesi));
    quandoPronta(function () {
      try { mappa.setTerrain(rilieviAccesi ? { source: 'rilievo', exaggeration: 1.3 } : null); }
      catch (e) { rilieviAccesi = false; $('rilievi').setAttribute('aria-pressed', 'false'); }
    });
  }
  /* I nomi sulla mappa seguono la lingua dell'app. */
  function linguaNomi() {
    quandoPronta(function () {
      var nuovi = {};
      stratiNomi().forEach(function (l) { if (l.type === 'symbol') nuovi[l.id] = l.layout['text-field']; });
      Object.keys(nuovi).forEach(function (id) {
        if (mappa.getLayer(id)) mappa.setLayoutProperty(id, 'text-field', nuovi[id]);
      });
    });
  }

  /* ---------- Dove è stato osservato l'animale (strato di GBIF) ---------- */
  /* L'area dove vive (aree.js): poligoni degli esperti dove una fonte libera li dà (rettili: GARD 1.7), altrimenti i paesi dove è stato osservato.
     Pesci, balene e sirenii: niente paesi (vivono in acqua, colorare la terra ingannerebbe). Luoghi fragili: solo i paesi, mai il poligono preciso. */
  var aree = null, esitoArea = null;
  var FONTI_AREE = { r: 'GARD 1.7' }, SENZA_PAESI = { Cetacea: 1, Sirenia: 1 };
  function scriviLegendaArea() {
    var e = esitoArea, c = $('legenda-area'); if (!c) return;
    c.hidden = !e || !e.tipo;
    if (e && e.tipo) $('legenda-area-testo').textContent = e.tipo === 'esperti' ? tr('Area dove vive, disegnata dagli esperti ({fonte})', { fonte: e.fonte }) : tr('Paesi dove è stato osservato');
  }
  function mostraArea(s) {
    if (typeof Aree === 'undefined') return;
    if (!aree) aree = Aree.collega({ mappa: function () { return mappa; }, leggi: leggi, indirizzo: dato, sotto: function () { return mappa.getLayer('oss') ? 'oss' : STRATI_NOMI[0]; },
      colore: '#7dff4a', pezzi: 128, gruppi: FONTI_AREE });
    esitoArea = null; scriviLegendaArea();
    aree.mostra({ lat: s.lat, gruppo: s.g, paesi: s.p || [], soloPaesi: !!s.soloZona, senzaPaesi: s.g === 'p' || !!SENZA_PAESI[s.or] }).then(function (e) {
      if (scelta !== s) return;
      esitoArea = e; scriviLegendaArea();
    });
  }
  /* «Viaggi veri» (tracce.js): percorsi di animali seguiti con un trasmettitore, da dati/tracce.json (Movebank Data Repository, CC0 e CC BY) */
  var viaggiVeri = {}, tracce = null;
  function dataBella(g) { try { return new Date(g + 'T12:00:00').toLocaleDateString(L.locale(), { year: 'numeric', month: 'long', day: 'numeric' }); } catch (e) { return g; } }
  function bloccoTracce(lat) { return typeof Tracce !== 'undefined' ? Tracce.blocco(viaggiVeri[lat], tr, A.sicuro, dataBella, L.numero) : ''; }
  function attaccaTracce(lat) {
    if (typeof Tracce === 'undefined' || !viaggiVeri[lat]) return;
    if (!tracce) tracce = Tracce.collega({ mappa: function () { return mappa; }, sotto: function () { return STRATI_NOMI[0]; }, porta: function (q) { inquadra(q, 6); }, quando: quandoPronta });
    tracce.attacca($('scheda-corpo'), viaggiVeri[lat], tr);
  }
  function togliOsservazioni() {
    $('legenda-oss').hidden = true;
    /* il viaggio vero resta acceso se la scheda aperta è ancora quella del suo animale (la scheda si ridisegna più volte) */
    var suo = (scelta && scelta.lat) || (rottaScelta && rottaScelta.lat);
    if (tracce && !(suo && tracce.acceso() && (viaggiVeri[suo] || []).indexOf(tracce.acceso()) !== -1)) tracce.togli();
    esitoArea = null; if (aree) aree.togli();
    if (!pronta) return;
    if (mappa.getLayer('oss')) mappa.removeLayer('oss');
    if (mappa.getSource('oss')) mappa.removeSource('oss');
  }
  function mostraOsservazioni(s) {
    quandoPronta(function () {
      togliOsservazioni();
      var filtro = s.mu ? '' : '&basisOfRecord=HUMAN_OBSERVATION&basisOfRecord=MACHINE_OBSERVATION';
      mappa.addSource('oss', { type: 'raster', tileSize: 512, maxzoom: s.soloZona ? 5 : 12,   /* luoghi fragili: esagoni di GBIF non più piccoli di circa 25 km */
        tiles: ['https://api.gbif.org/v2/map/occurrence/density/{z}/{x}/{y}@1x.png?srs=EPSG:3857&taxonKey=' + s.k +
          '&bin=hex&hexPerTile=46&style=classic.poly' + filtro],
        attribution: '<a href="https://www.gbif.org/species/' + s.k + '" target="_blank" rel="noopener">GBIF.org</a>' });
      mappa.addLayer({ id: 'oss', type: 'raster', source: 'oss', paint: { 'raster-opacity': 0.78 } }, STRATI_NOMI[0]);
      $('legenda-oss-testo').textContent = tr('Dove è stato osservato: {nome}', { nome: nome(s) });
      $('legenda-oss').hidden = false;
      mostraArea(s);
    });
  }

  /* ---------- Filtri ed elenco ---------- */
  function disegnaGruppi() {
    var conti = {};
    specie.forEach(function (s) { conti[s.g] = (conti[s.g] || 0) + 1; });
    $('gruppi').innerHTML = '';
    A.GRUPPI.forEach(function (g) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (filtri.gruppi[g.id] !== false ? ' attivo' : '');
      b.setAttribute('aria-pressed', String(filtri.gruppi[g.id] !== false));
      b.innerHTML = '<i style="background:' + g.colore + '"></i><span class="icona">' + Animaletti.svg(Animaletti.DEL_GRUPPO[g.id]) + '</span>' + A.sicuro(tr(g.nome)) + ' <small>' + (conti[g.id] || 0) + '</small>';
      b.addEventListener('click', function () {
        /* il primo tocco isola il gruppo; gli altri lo accendono e spengono */
        var tutti = A.GRUPPI.every(function (x) { return filtri.gruppi[x.id] !== false; });
        if (tutti) A.GRUPPI.forEach(function (x) { filtri.gruppi[x.id] = x.id === g.id; });
        else {
          filtri.gruppi[g.id] = filtri.gruppi[g.id] === false;
          if (A.GRUPPI.every(function (x) { return filtri.gruppi[x.id] === false; })) A.GRUPPI.forEach(function (x) { filtri.gruppi[x.id] = true; });
        }
        disegnaGruppi(); aggiorna();
      });
      $('gruppi').appendChild(b);
    });
  }
  function riempiScelte() {
    var paesi = {};
    if (!restoPronto) paesiBase.forEach(function (c) { paesi[c] = true; });   /* prima che arrivino i paesi di ogni animale */
    else specie.forEach(function (s) { (s.p || []).concat(s.en || []).forEach(function (c) { paesi[c] = true; }); });
    var lista = Object.keys(paesi).map(function (c) { return { c: c, n: nomePaese(c) }; })
      .sort(function (a, b) { return a.n.localeCompare(b.n, L.locale()); });
    $('paese').innerHTML = '<option value="">' + A.sicuro(tr('Tutti i paesi')) + '</option>' + lista.map(function (p) {
      return '<option value="' + A.sicuro(p.c) + '"' + (p.c === filtri.paese ? ' selected' : '') + '>' + (bandiereVere && A.bandiera(p.c) ? A.bandiera(p.c) + ' ' : '') + A.sicuro(p.n) + '</option>';
    }).join('');
    $('stato').innerHTML = '<option value="">' + A.sicuro(tr('Qualsiasi stato di conservazione')) + '</option>' + A.STATI.map(function (s) {
      return '<option value="' + s.id + '"' + (s.id === filtri.stato ? ' selected' : '') + '>' + A.sicuro(tr(s.nome)) + '</option>';
    }).join('');
  }

  function aggiorna() {
    visibili = estinti ? specie.filter(function (s) { return A.estinta(s, filtroEx.tipo) && (!filtroEx.g || s.g === filtroEx.g); })
      .sort(function (a, b) { return (b.f || b.hf ? 1 : 0) - (a.f || a.hf ? 1 : 0) || nome(a).localeCompare(nome(b), L.locale()); }) : A.filtra(specie, filtri);
    if (!estinti && filtri.miei) visibili = visibili.filter(function (s) { return A.deiMiei(miei, s.id, filtri.miei); });
    if (!estinti && window.FaunaApp && FaunaApp.filtro) visibili = visibili.filter(FaunaApp.filtro);   /* ricerca per caratteristiche (tratti.js) */
    var cercato = estinti ? '' : A.semplifica(filtri.testo).trim();
    if (cercato) {
      /* prima chi si chiama proprio così, poi chi ha le lettere cercate all'inizio di una parola, ultimi chi le ha dentro una parola */
      visibili = visibili.map(function (s, i) {
        return { s: s, k: A.pertinenza(s, cercato, nome(s)) * 1e6 + i };
      }).sort(function (a, b) { return a.k - b.k; }).map(function (x) { return x.s; });
    }
    if (vicini && !estinti && !cercato) {
      /* «Animali vicino a me»: dal più vicino (punto dove l'animale è più osservato), con gli altri filtri che restano validi */
      visibili = visibili.filter(function (s) { return vicini[s.id] != null; }).sort(function (a, b) { return vicini[a.id] - vicini[b.id]; });
    }
    if (estinti) disegnaEstinti();
    else { $('conta').textContent = L.numero(visibili.length); disegnaElenco(); }
    contaMiei();
    if (pronta) {
      mappa.getSource('specie').setData({ type: 'FeatureCollection', features: visibili.map(function (s, i) {
        return { type: 'Feature', geometry: { type: 'Point', coordinates: [s.lon, s.la] }, properties: { id: s.id, g: s.g, r: i, nome: nome(s) } };
      }) });
    }
  }
  function nomeLingua(codice) {
    try {
      var n = new Intl.DisplayNames([L.locale ? L.locale() : lingua()], { type: 'language' }).of(codice);
      return n && n !== codice ? n : '';
    } catch (e) { return ''; }
  }
  /* «Tukan (tedesco)»: il nome in un'altra lingua, per gli animali che non l'hanno in quella scelta. */
  function nomeAltrove(s, etichetta) {
    var x = A.altroNome(s, lingua());
    if (!x) return '';
    var l = nomeLingua(x.lingua);
    return '<' + etichetta + ' class="altro-nome">' + A.sicuro(x.nome) + (l ? ' (' + A.sicuro(l) + ')' : '') + '</' + etichetta + '>';
  }
  /* ---------- Linguetta «Estinti»: dal 1500 (IUCN) e preistorici (fossili), divisi per gruppo ---------- */
  function disegnaEstinti() {
    var tipi = [['tutti', 'Tutti'], ['storici', 'Dal 1500'], ['forse', 'Forse o quasi estinti'], ['fossili', 'Da fossili e resti']];
    $('tipi-estinti').innerHTML = '';
    tipi.forEach(function (t) {
      var n = 0;
      specie.forEach(function (s) { if (A.estinta(s, t[0])) n++; });
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (filtroEx.tipo === t[0] ? ' attivo' : '');
      b.setAttribute('aria-pressed', String(filtroEx.tipo === t[0]));
      b.innerHTML = A.sicuro(tr(t[1])) + ' <small>' + L.numero(n) + '</small>';
      b.addEventListener('click', function () { filtroEx.tipo = t[0]; aggiorna(); });
      $('tipi-estinti').appendChild(b);
    });
    $('gruppi-estinti').innerHTML = '';
    [{ id: '', nome: 'Tutti i gruppi', colore: '' }].concat(A.GRUPPI).forEach(function (g) {
      var n = 0;
      specie.forEach(function (s) { if (A.estinta(s, filtroEx.tipo) && (!g.id || s.g === g.id)) n++; });
      if (!n && filtroEx.g !== g.id) return;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (filtroEx.g === g.id ? ' attivo' : '');
      b.setAttribute('aria-pressed', String(filtroEx.g === g.id));
      b.innerHTML = (g.colore ? '<i style="background:' + g.colore + '"></i>' : '') + A.sicuro(tr(g.nome)) + ' <small>' + L.numero(n) + '</small>';
      b.addEventListener('click', function () { filtroEx.g = g.id; aggiorna(); });
      $('gruppi-estinti').appendChild(b);
    });
    $('conta-estinti').textContent = L.numero(visibili.length);
    var ul = $('elenco-estinti');
    ul.innerHTML = '';
    if (!visibili.length) { ul.innerHTML = '<li class="vuoto">' + A.sicuro(specie.length ? tr('Nessun animale con questi filtri.') : tr('Sto caricando gli animali…')) + '</li>'; return; }
    visibili.forEach(function (s) {
      var li = document.createElement('li'), b = document.createElement('button'), st = A.STATO[A.statoDi(s)];
      b.type = 'button';
      b.className = 'voce';
      b.innerHTML = miniatura(s) + '<span class="voce-testo"><strong>' + A.sicuro(nome(s)) + '</strong>' + nomeAltrove(s, 'small') + '<small><em>' + A.sicuro(s.lat) + '</em> · <i style="background:' +
        A.GRUPPO[s.g].colore + '"></i> ' + A.sicuro(tr(A.GRUPPO[s.g].nome)) + ' · ' + A.sicuro(tr(st.nome)) + '</small>' + bandiere(s) + '</span>';
      b.addEventListener('click', function () { apriSpecie(s, true); });
      li.appendChild(b); ul.appendChild(li);
    });
  }
  /* Filtri accesi, in parole: mentre si cerca sono nascosti, e qui si dice che stanno agendo. */
  function filtriAttivi() {
    var a = [];
    if (A.GRUPPI.some(function (g) { return filtri.gruppi[g.id] === false; })) {
      a.push(A.GRUPPI.filter(function (g) { return filtri.gruppi[g.id] !== false; }).map(function (g) { return A.sicuro(tr(g.nome)); }).join(', '));
    }
    if (filtri.paese) a.push(segnoPaese(filtri.paese) + ' ' + A.sicuro(nomePaese(filtri.paese)));
    if (filtri.stato) a.push(A.sicuro(tr(A.STATO[filtri.stato].nome)));
    if (filtri.soloStoria) a.push(A.sicuro(tr('Solo gli animali nella storia dell\'uomo')));
    if (filtri.soloCurati) a.push(A.sicuro(tr('Solo le schede scritte per l\'Atlante')));
    if (filtri.soloMigratori) a.push(A.sicuro(tr('Solo gli animali che migrano')));
    if (filtri.miei) a.push(A.sicuro(tr({ miei: 'Solo i miei', p: '⭐ Preferiti', v: '👁 Visti', n: '📝 Con le mie note' }[filtri.miei])));
    return a;
  }
  function aggiornaFiltriAttivi() {
    var app = document.getElementById('app'), a = filtriAttivi(), aperti = app.classList.contains('filtri-aperti');
    $('filtri-n').textContent = a.length ? '(' + a.length + ')' : '';
    $('mostra-filtri').setAttribute('aria-expanded', String(aperti));
    var p = $('filtri-attivi');
    p.hidden = !(A.semplifica(filtri.testo).trim() && a.length && !aperti);
    p.innerHTML = p.hidden ? '' : '<span><strong>' + A.sicuro(tr('Filtri attivi:')) + '</strong> ' + a.join(' · ') + '</span>' +
      '<button type="button" class="bottone-testo">' + A.sicuro(tr('Togli i filtri')) + '</button>';
    if (!p.hidden) p.querySelector('button').addEventListener('click', function () { azzeraFiltri(true); });
  }
  /* «detto anche Procione»: perché l'animale è uscito cercando un suo altro nome italiano */
  function detto(s) {
    var x = A.nomeCercato(s, filtri.testo, nome(s) + ' ' + (s.n || []).join(' ') + ' ' + s.lat);
    return x ? '<small class="altro-nome">' + A.sicuro(tr('detto anche {nome}', { nome: x })) + '</small>' : '';
  }
  /* Una riga dell'elenco: foto, nome (con le lettere cercate evidenziate), nome latino, bandierine e stato. */
  function voceAnimale(s, opz) {
    var g = A.GRUPPO[s.g], c = opz.cercato || '';
    return miniatura(s) + '<span class="voce-testo"><strong>' + conEvidenza(nome(s), c) + '</strong>' + nomeAltrove(s, 'small') + detto(s) +
      '<small><em>' + conEvidenza(s.lat, c) + '</em>' + (opz.sotto ? ' · ' + A.sicuro(tr('sottospecie')) : '') +
      (opz.senzaGruppo ? '' : ' · <i style="background:' + g.colore + '"></i> ' + A.sicuro(tr(g.nome))) + (s.migra || s.mi ? ' · ↝' : '') + '</small>' +
      bandiere(s) + '</span>' + bolloStato(s) +
      (vicini && vicini[s.id] != null && !c ? '<span class="distanza" title="' + A.sicuro(tr('Distanza dal punto dove è più osservato')) + '">' +
        A.sicuro(Vicino.scriviKm(vicini[s.id], L.locale())) + '</span>' : '');
  }
  function disegnaElenco() {
    var ul = $('elenco'), cercato = A.semplifica(filtri.testo).trim();
    ul.innerHTML = '';
    $('conta-testo').textContent = tr(visibili.length === 1 ? 'animale' : 'animali');
    $('conta-cerca').textContent = cercato ? ' ' + tr('per «{testo}»', { testo: filtri.testo.trim() }) : '';
    aggiornaFiltriAttivi();
    if (!visibili.length) {
      ul.innerHTML = '<li class="vuoto">' + A.sicuro(!specie.length ? tr('Sto caricando gli animali…') : cercato && !filtriAttivi().length ?
        tr('Nessun animale trovato: prova a scrivere il nome in un altro modo.') : tr('Nessun animale con questi filtri.')) + '</li>';
      return;
    }
    function aggiungi(s, opz) {
      var li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button';
      b.className = 'voce' + (opz.sotto ? ' sotto' : '');
      b.innerHTML = voceAnimale(s, opz);
      b.addEventListener('click', function () { apriSpecie(s, true); });
      li.appendChild(b); ul.appendChild(li);
    }
    var mostrati = visibili.slice(0, MAX_ELENCO);
    if (cercato) {
      /* cercando, i risultati sono divisi per gruppo, e le sottospecie stanno sotto la loro specie */
      A.raggruppa(mostrati).forEach(function (gr) {
        var g = A.GRUPPO[gr.g], t = document.createElement('li');
        t.className = 'testa-gruppo';
        t.style.borderLeftColor = g.colore;
        t.innerHTML = '<span class="icona">' + Animaletti.svg(Animaletti.DEL_GRUPPO[g.id]) + '</span><span>' + A.sicuro(tr(g.nome)) + '</span> <small>' + L.numero(gr.voci.length) + '</small>';
        ul.appendChild(t);
        gr.voci.forEach(function (v) { aggiungi(v.s, { cercato: filtri.testo, sotto: v.sotto, senzaGruppo: true }); });
      });
    } else mostrati.forEach(function (s) { aggiungi(s, {}); });
    if (visibili.length > MAX_ELENCO) {
      var altro = document.createElement('li');
      altro.className = 'vuoto';
      altro.textContent = tr('…e altri {n}: scrivi un nome per trovarli.', { n: L.numero(visibili.length - MAX_ELENCO) });
      ul.appendChild(altro);
    }
  }

  /* ---------- Traduzione automatica dei testi scritti in italiano ---------- */
  var TRADUTTORE = 'https://translate.wmcloud.org/api/translate';
  var memoriaTrad = {};
  /* 22/12/2026: la memoria delle traduzioni ha un nome nuovo («fau-tr2»): quelle vecchie avevano «⁇» al posto delle virgolette «» */
  try {
    Object.keys(localStorage).forEach(function (k) { if (k.indexOf('fau-tr:') === 0) localStorage.removeItem(k); });
  } catch (e) {}
  function traduciPezzo(testo, da, a) {
    if (da === a || !testo) return Promise.resolve(testo);
    var chiave = 'fau-tr2:' + da + ':' + a + ':' + testo;
    if (memoriaTrad[chiave]) return Promise.resolve(memoriaTrad[chiave]);
    try { var salvata = localStorage.getItem(chiave); if (salvata) { memoriaTrad[chiave] = salvata; return Promise.resolve(salvata); } } catch (e) {}
    return chiedi(TRADUTTORE, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      /* il traduttore non conosce le virgolette «»: diventerebbero «⁇». Gli arrivano come “”, e poi si rimettono quelle della lingua */
      body: JSON.stringify({ source_language: da, target_language: a, format: 'text', content: A.virgoletteVia(testo) }) }, 45000)
      .then(function (d) {
        if (!d || typeof d.translation !== 'string' || !d.translation.trim()) throw new Error('risposta vuota');
        memoriaTrad[chiave] = A.virgoletteDi(d.translation.trim(), a);
        try { localStorage.setItem(chiave, memoriaTrad[chiave]); } catch (e) { svuotaTraduzioniSalvate(); }
        return memoriaTrad[chiave];
      });
  }
  function svuotaTraduzioniSalvate() {
    try {
      for (var i = localStorage.length - 1; i >= 0; i--) { var k = localStorage.key(i); if (k && k.indexOf('fau-tr') === 0) localStorage.removeItem(k); }
    } catch (e) {}
  }
  /* Testi lunghi: un pezzo alla volta, a frasi intere. */
  function traduciTesto(testo, da, a) {
    var pezzi = [], corrente = '';
    A.frasi(testo).forEach(function (f) {
      if (corrente && (corrente + ' ' + f).length > 1300) { pezzi.push(corrente); corrente = f; }
      else corrente = corrente ? corrente + ' ' + f : f;
    });
    if (corrente) pezzi.push(corrente);
    var fatti = [];
    return pezzi.reduce(function (prima, pezzo) {
      return prima.then(function () { return traduciPezzo(pezzo, da, a); }).then(function (t) { fatti.push(t); });
    }, Promise.resolve()).then(function () { return fatti.join(' '); });
  }
  /* Riempie gli elementi marcati data-it con la traduzione nella lingua dell'app (restano in italiano se la rete non risponde). */
  /* Catalano (23/12/2026): i testi scritti per l'Atlante sono già tradotti con cura, con il genere giusto dei nomi catalani
     (fatti con strumenti/testi_catalano.py). Dal 22/12/2026 sono divisi in 64 pezzi (dati/catalano/NN.json, circa 12 KB l'uno
     compressi, più elenco.json con i sottotitoli delle rotte): il telefono scarica solo i pezzi dei testi che deve mostrare, e li tiene in copia.
     Il traduttore automatico resta per i testi nuovi non ancora tradotti. */
  /* Dal 28/12/2026 anche inglese, castigliano e francese hanno i testi dell'Atlante tradotti prima (strumenti/testi_tradotti.py,
     dati/testi-en, testi-es, testi-fr: stessi pezzi del catalano). Dove un testo manca resta il traduttore automatico. */
  var pezziTradotti = {};
  function cartellaTesti(l) { return l === 'ca' ? 'catalano' : 'testi-' + l; }
  function pezzoTradotto(l, nome) {
    var chiave = l + '/' + nome;
    if (!pezziTradotti[chiave]) {
      var c = new AbortController(), timer = setTimeout(function () { c.abort(); }, 20000), arrivato = false;
      pezziTradotti[chiave] = fetch(dato(cartellaTesti(l) + '/' + nome + '.json'), { signal: c.signal })
        .then(function (r) { if (!r.ok) return {}; arrivato = true; return r.json(); }).catch(function () { arrivato = false; return {}; })
        .finally(function () { clearTimeout(timer); });
      /* un pezzo non arrivato si richiede la volta dopo; uno arrivato vuoto no */
      pezziTradotti[chiave].then(function () { if (!arrivato) delete pezziTradotti[chiave]; });
    }
    return pezziTradotti[chiave];
  }
  /* prima il pezzo «elenco» (i sottotitoli delle rotte, che l'elenco mostra tutti insieme), poi solo i pezzi dei testi che mancano */
  function dizionarioTesti(l, testi) {
    if (l === 'it') return Promise.resolve({});
    return pezzoTradotto(l, 'elenco').then(function (elenco) {
      var numeri = {};
      testi.forEach(function (t) { if (!elenco[t]) numeri[A.codiceTesto(t)] = true; });
      return Promise.all(Object.keys(numeri).map(function (n) { return pezzoTradotto(l, (n < 10 ? '0' : '') + n); })).then(function (pezzi) {
        var tutto = {};
        [elenco].concat(pezzi).forEach(function (p) { for (var k in p) tutto[k] = p[k]; });
        return tutto;
      });
    });
  }
  function dizionarioCatalano(testi) { return dizionarioTesti('ca', testi); }
  function traduciElementi(radice) {
    if (lingua() === 'it') return;
    /* ogni riquadro ha il suo turno: se viene riscritto (o cambia lingua) le traduzioni vecchie si fermano, senza toccare gli altri riquadri */
    var a = lingua(), turno = radice._turnoTraduzione = (radice._turnoTraduzione || 0) + 1, diz = null;
    function valido(el) { return radice._turnoTraduzione === turno && lingua() === a && el.isConnected; }
    var elementi = Array.prototype.slice.call(radice.querySelectorAll('[data-it]'));
    /* prima tutte le traduzioni già fatte, in un colpo solo; poi le altre, una alla volta */
    var pronti = dizionarioTesti(a, elementi.map(function (el) { return el.getAttribute('data-it'); })).then(function (d) {
      diz = d || {};
      elementi = elementi.filter(function (el) {
        var fatto = diz[el.getAttribute('data-it')];
        if (!fatto || !valido(el)) return true;
        el.textContent = fatto; el.removeAttribute('data-it');
        return false;
      });
    });
    pronti.then(function () { return elementi.reduce(function (prima, el) {
      return prima.then(function () {
        if (!valido(el)) return;
        var ok = el.getAttribute('data-nome'), lat = el.getAttribute('data-lat');
        /* anche gli altri animali citati: messi da parte e poi rimessi con il nome nella lingua scelta */
        var animali = A.altriAnimali(el.getAttribute('data-protetto') || el.getAttribute('data-it'), indiceNomi('it'), a, lat ? [lat] : []);
        return traduciPezzo(animali.testo, 'it', a).then(function (t) {
          if (valido(el)) { el.textContent = A.ripristinaNomi(A.rimettiAnimali(t, animali.trovati), ok, a); el.removeAttribute('data-it'); }
        });
      }).catch(function () {});
    }, Promise.resolve()); });
  }
  /* Mentre si scrive la scheda di un animale, i suoi nomi da proteggere nella traduzione. */
  var nomiPredefiniti = null;
  function it(testo, etichetta, animale) {
    var extra = '';
    animale = animale || nomiPredefiniti;
    /* con l'animale: il suo nome italiano è sostituito da quello giusto prima di tradurre, perché il traduttore lo storpia */
    if (animale && lingua() !== 'it' && animale.giusto) {
      var pr = A.proteggiNomi(testo, animale.it, animale.giusto, lingua(), 'it', { primaParola: true, indice: indiceNomi('it') });
      /* «data-protetto», non «data-tr»: quello è delle scritte dell'interfaccia, che traduciPagina riscrive */
      if (pr !== testo) extra = ' data-protetto="' + A.sicuro(pr) + '" data-nome="' + A.sicuro(animale.giusto) + '"';
      if (animale.lat) extra += ' data-lat="' + A.sicuro(animale.lat) + '"';
    }
    return '<' + (etichetta || 'span') + ' data-it="' + A.sicuro(testo) + '"' + extra + '>' + A.sicuro(testo) + '</' + (etichetta || 'span') + '>';
  }
  /* I nomi italiani di un animale (anche quelli scritti nelle sue rotte) e il suo nome nella lingua scelta. */
  function nomiSpecie(s) {
    var giusto = nome(s);
    if (!s.n[A.LINGUE.indexOf(lingua())]) giusto = s.lat;   /* nessun nome in questa lingua: il latino, che il traduttore lascia stare */
    var it = [s.n[0]];
    rotte.forEach(function (r) { if (r.lat === s.lat) it.push(r.nome.split(':')[0]); });
    return { it: it.filter(function (n, i) { return n && n !== s.lat && it.indexOf(n) === i; }), giusto: giusto, lat: s.lat };
  }
  /* I nomi italiani dell'animale di una rotta e il suo nome nella lingua scelta. */
  function nomiAnimale(r) {
    var s = perLat[r.lat], giusto = s ? nome(s) : '';
    if (!s || !s.n[A.LINGUE.indexOf(lingua())]) giusto = r.lat;
    return { it: [r.nome.split(':')[0], s && s.n[0]].filter(Boolean), giusto: giusto, lat: r.lat };
  }

  /* ---------- Scheda dell'animale ---------- */
  function riga(etichetta, valore) {
    return valore ? '<dt>' + A.sicuro(etichetta) + '</dt><dd>' + valore + '</dd>' : '';
  }
  function misura(q, formato, unita) {
    if (!q) return '';
    var l = lingua(), pezzi = [];
    function f(x) { return unita ? A.cifra(x, l) + ' ' + unita : formato(x, l); }
    if (q.m) pezzi.push(A.sicuro(tr('maschio')) + ' ' + f(q.m));
    if (q.f) pezzi.push(A.sicuro(tr('femmina')) + ' ' + f(q.f));
    if (q.g && !(q.m && q.f)) pezzi.unshift(f(q.g));
    return pezzi.join(' · ');
  }
  function durata(anni) {
    var l = lingua();
    if (anni >= 1) return A.cifra(anni, l) + ' ' + tr('anni');
    if (anni * 12 >= 1) return A.cifra(anni * 12, l) + ' ' + tr('mesi');
    return A.cifra(anni * 365.25, l) + ' ' + tr('giorni');
  }
  function elencoPaesi(codici) {
    return codici.map(function (c) {
      return (bandiereVere && A.bandiera(c) ? '<span class="bandiera" aria-hidden="true">' + A.bandiera(c) + '</span>\u00a0' : '') + A.sicuro(nomePaese(c));
    }).join(', ');
  }

  function apriSpecie(s, vola) {
    fermaGiro();
    apriComandi(false);
    scelta = s; rottaScelta = null; vistaScheda = null;
    segnaIndirizzo('animale=' + s.id);
    giroScheda++;
    $('scheda').hidden = false;
    document.getElementById('app').classList.add('con-scheda');
    $('scheda').scrollTop = 0;
    document.getElementById('app').classList.remove('pannello-aperto');
    var giro = giroScheda;
    $('scheda-corpo').innerHTML = fotoGrande(s, '') + '<h2 class="scheda-titolo">' +
      A.sicuro(nome(s)) + '</h2><p class="latino"><em>' + A.sicuro(s.lat) + '</em></p><p class="nota">' + A.sicuro(tr('Sto aprendo la scheda…')) + '</p>';
    dettagli(s).then(function () {
      if (giro !== giroScheda) return;
      disegnaScheda(s);
      quandoPronta(function () { if (giro === giroScheda) mostraOsservazioni(s); });
    }).catch(function () {
      if (giro !== giroScheda) return;
      $('scheda-corpo').innerHTML += '<p class="nota">' + A.sicuro(tr('Non riesco a leggere la scheda di questo animale. Riprova fra poco.')) + '</p>';
    });
    quandoPronta(function () {
      mappa.getSource('scelto').setData({ type: 'FeatureCollection', features: [
        { type: 'Feature', geometry: { type: 'Point', coordinates: [s.lon, s.la] }, properties: { g: s.g } }] });
      mappa.getSource('rotta-scelta').setData(vuoto());
      mappa.getSource('tappe').setData(vuoto());
      if (vola) mappa.flyTo({ center: [s.lon, s.la], zoom: Math.max(mappa.getZoom(), 3.4), padding: margini(), duration: pocoMovimento ? 0 : 1800, essential: true });
      else mappa.easeTo({ center: [s.lon, s.la], padding: margini(), duration: pocoMovimento ? 0 : 700 });
    });
  }
  function chiudiScheda() {
    $('scheda').hidden = true;
    document.getElementById('app').classList.remove('con-scheda');
    if (voceScheda) voceScheda.ferma();
    scelta = null; rottaScelta = null; vistaScheda = null; giroScheda++;
    segnaIndirizzo('');
    quandoPronta(function () {
      mappa.getSource('qui').setData(vuoto());
      mappa.getSource('scelto').setData(vuoto());
      mappa.getSource('rotta-scelta').setData(vuoto());
      mappa.getSource('tappe').setData(vuoto());
      togliOsservazioni();
      aggiornaAnimali();
      if (typeof Omonimi !== 'undefined') Omonimi.togli(mappa);
    });
  }

  /* I dettagli di una specie stanno in 256 file (dati/schede/NNN.json): si legge solo quello che serve. */
  var mazzi = {};
  function dettagli(s) {
    if (!restoPronto) return restoPromessa.then(function () { return dettagli(s); });   /* foto, paesi e nomi in tutte le lingue */
    if (s.pieno) return Promise.resolve(s);
    var n = ('00' + (Number(String(s.id).slice(1)) % 256)).slice(-3);
    if (!mazzi[n]) {
      mazzi[n] = leggi(dato('schede/' + n + '.json'));
      mazzi[n].catch(function () { delete mazzi[n]; });
    }
    return mazzi[n].then(function (d) {
      var x = d[s.id] || {};
      Object.keys(x).forEach(function (k) { s[k] = x[k]; });
      if (!s.w) s.w = ['', '', '', ''];
      s.pieno = true;
      return s;
    });
  }

  /* «Tutto su questo posto» (posto.js, punto 37): il «posto» è il punto dove l'animale è più osservato.
     natura = gli animali dello stesso gruppo più osservati lì intorno (iNaturalist). Open-Meteo è gratuito solo per uso non commerciale:
     prima di vendere l'atlante togliere 'meteo' o prendere il piano a pagamento (LICENZE.md). */
  var PARTI_POSTO = ['guida', 'meteo', 'natura', 'strada'].filter(function (x) { return !(VENDIBILE && x === 'meteo'); });
  var TAXA_POSTO = { m: 'Mammalia', u: 'Aves', r: 'Reptilia', a: 'Amphibia', p: 'Actinopterygii', i: 'Insecta', x: 'Mollusca,Arachnida,Animalia' };
  function datiPosto(s) { return { lat: s.la, lon: s.lon, nome: nome(s) }; }
  /* anelli sugli omonimi (omonimi.js, punto 12): gli altri animali con lo stesso nome in una delle 5 lingue */
  var vociOmonimi = null;
  function mostraOmonimi(s) {
    if (typeof Omonimi === 'undefined' || !mappa || !pronta) return;
    if (!vociOmonimi) vociOmonimi = specie.map(function (x) { return { id: x.id, lat: x.la, lon: x.lon, n: x.n }; });
    Omonimi.mostra(mappa, Omonimi.trova(vociOmonimi, { id: s.id, lat: s.la, lon: s.lon, n: s.n }, function (v) { return (v.n || []).filter(Boolean); }));
  }

  function disegnaScheda(s) {
    if (!s.pieno) return;
    nomiPredefiniti = nomiSpecie(s);
    var l = lingua(), g = A.GRUPPO[s.g], c = curati[s.lat], st = A.STATO[A.statoDi(s)];
    var nomi = [['Italiano', s.n[0]], ['Castellano', s.n[2]], ['English', s.n[1]], ['Français', s.n[3]], ['Català', s.n[4]]];
    var paesi = s.p || [], rotteSue = rotte.filter(function (r) { return r.lat === s.lat; });
    var h = '';
    h += fotoGrande(s, nome(s));
    h += '<p class="etichetta" style="color:' + A.leggibile(g.colore, '#f4f1e6') + '">' + A.sicuro(tr(g.nome)) + (c ? ' · ' + A.sicuro(tr('scheda dell\'Atlante')) : '') +
      (storia[s.lat] ? ' · ' + A.sicuro(tr('nella storia dell\'uomo')) : '') + '</p>';
    h += '<h2 class="scheda-titolo">' + A.sicuro(nome(s)) + '</h2>' + nomeAltrove(s, 'p');
    h += '<p class="latino"><em>' + A.sicuro(s.lat) + '</em>' + (s.au ? ' <span class="autore">' + A.sicuro(s.au) + '</span>' : '') + '</p>';
    /* «Affidabilità visibile» (affidabilita.js, punto 42): contano foto, nomi nelle lingue, stato IUCN studiato, paesi osservati,
       voce di Wikipedia e scheda scritta per l'Atlante; fonti = Wikidata e GBIF sempre, IUCN se l'ha studiata, più quelle della scheda curata */
    if (typeof Affidabilita !== 'undefined') h += Affidabilita.blocco({
      foto: s.f, nomi: (s.n || []).filter(Boolean).length >= 3 ? s.n : '', stato: s.st && s.st !== 'NE' ? s.st : '', paesi: s.p,
      wikipedia: s.w, scheda: c ? 1 : '' }, {
      campi: [['foto', 1], ['nomi', 1], ['stato', 1], ['paesi', 2], ['wikipedia', 1], ['scheda', 2]],
      fonti: 2 + (s.st && s.st !== 'NE' ? 1 : 0) + ((c && c.fonti) || []).length }, tr, lingua());
    h += bloccoMiei(s);
    /* «Ascolta la scheda» (voce.js): solo dove c'è un testo scritto per l'Atlante da leggere */
    if (voceScheda && (c || (storia[s.lat] && storia[s.lat].t && storia[s.lat].t.length))) h += voceScheda.bottone();
    var madre = specieMadre(s);
    if (madre) h += '<p class="madre">' + A.sicuro(tr('Sottospecie di')) + ' <button type="button" class="bottone-piccolo" data-vai="' + A.sicuro(madre.lat) + '">' +
      A.sicuro(nome(madre) || madre.lat) + '</button></p>';
    h += '<p class="stato"><span class="bollo" style="background:' + A.bollo(st.colore).fondo + ';color:' + A.bollo(st.colore).testo + '">' + (st.id === 'FO' ? '†' : st.id) + '</span> ' + A.sicuro(tr(st.nome)) + ' <small>(' +
      A.sicuro(tr(st.id === 'FO' ? 'Wikidata e GBIF' : st.id === 'FE' || st.id === 'PE' ? 'WWF' : st.id === 'NE' ? 'la Lista Rossa IUCN non l\'ha ancora studiata' :
        st.id === 'RT' ? 'la Lista Rossa IUCN la dà ancora per estinta' : 'Lista Rossa IUCN')) + ')</small></p>';
    if (s.fe || s.qd || s.fw) {
      h += '<p class="nota">' + (s.fe ? A.sicuro(tr(s.fe === 'funzionale' ? 'Secondo il WWF è funzionalmente estinto: ne restano pochissimi e non possono più salvare la specie da soli.' :
        'Secondo il WWF è probabilmente estinto: in natura non viene visto da molti anni.')) + ' ' : '') +
        (s.qd ? '<strong>' + A.sicuro(tr(s.rt ? 'Ritrovata:' : s.fe ? 'Situazione:' : 'Scomparsa:')) + '</strong> ' +
          (s.rt ? it(s.qd) : A.sicuro(s.qd)) + ' ' : '') +
        (s.fw ? '<small>(' + A.sicuro(tr('fonti')) + ': ' + s.fw.map(function (u, i) { return '<a href="' + A.sicuro(u) + '" target="_blank" rel="noopener">' + (i + 1) + '</a>'; }).join(', ') + ')</small>' : '') + '</p>';
    }

    h += bloccoVerso(s.lat) + bottoneCondividi('animale=' + s.id);
    h += confronto(s, c);

    var sto = storia[s.lat];
    if (sto && sto.t && sto.t.length) {
      h += '<section class="storia"><h3 class="da-leggere">' + A.sicuro(tr('Nella storia dell\'uomo')) + '</h3><ul class="curiosita">' + sto.t.map(function (x) { return it(x, 'li'); }).join('') + '</ul>' +
        '<p class="nota">' + A.sicuro(tr('Fonti:')) + ' ' + sto.f.map(function (u, i) {
          return '<a href="' + A.sicuro(u) + '" target="_blank" rel="noopener">' + A.sicuro(decodeURIComponent(u.split('/wiki/')[1] || String(i + 1)).replace(/_/g, ' ')) + '</a>';
        }).join(' · ') + ' <small>(Wikipedia)</small></p>' + '<p class="nota ia">' + A.sicuro(tr('Testo scritto con l\'intelligenza artificiale, non ancora riletto da un esperto.')) + '</p>' + '</section>';
    }

    h += '<h3>' + A.sicuro(tr('I nomi')) + '</h3><dl class="nomi">';
    nomi.forEach(function (n) {
      h += riga(n[0], n[1] ? A.sicuro(n[1]) + (n[0] === 'Català' && s.tc ? ' <small>(<a target="_blank" rel="noopener" href="https://www.termcat.cat/ca/terminologia-oberta">TERMCAT</a>)</small>' : '') :
        '<span class="manca">' + A.sicuro(tr('nessun nome comune trovato')) + '</span>');
    });
    if (s.ai) h += riga(tr('Altri nomi italiani'), s.ai.map(A.sicuro).join(', ') + ' <small>(it.wikipedia)</small>');
    h += riga(tr('Nome scientifico (latino)'), '<em>' + A.sicuro(s.lat) + '</em>');
    if (s.si) h += riga(tr('Chiamato anche'), '<em>' + s.si.map(A.sicuro).join('</em>, <em>') + '</em>');
    h += riga(tr('Descritta da'), s.au ? A.sicuro(s.au) + (s.pb ? ' <small>· ' + A.sicuro(s.pb) + '</small>' : '') : '');
    h += '</dl><div id="altri-nomi"></div>';

    h += '<h3>' + A.sicuro(tr('Dove vive')) + '</h3>';
    if (s.en && s.en.length) h += '<p><strong>' + A.sicuro(tr('Paese di origine (endemico di):')) + '</strong> ' + elencoPaesi(s.en) + '</p>';
    else if (s.oo && s.oo.length) {
      /* 13/12/2026: paesi d'origine secondo la fonte scientifica del gruppo (origine.py) */
      h += '<p><strong>' + A.sicuro(tr('Paesi d\'origine (secondo {fonte}):', { fonte: s.of })) + '</strong> ' + elencoPaesi(s.oo.slice(0, 14)) + '</p>';
      if (s.oo.length > 14) h += '<details class="altri-paesi"><summary>' + A.sicuro(tr('e altri {n} paesi', { n: s.oo.length - 14 })) + '</summary><p>' + elencoPaesi(s.oo.slice(14)) + '</p></details>';
    }
    if (s.pa) h += '<p class="nota">' + A.sicuro(tr('Posizione sulla mappa approssimata: non ci sono coordinate, è il centro dell\'isola, della regione o del paese dove viveva.')) + '</p>';
    if (paesi.length) {
      h += '<p><strong>' + A.sicuro(s.ex ? tr('Paesi dove sono stati trovati i suoi resti:') : s.po === 'v' ? tr('Paesi più vicini ai luoghi di osservazione (in mare o su piccole isole):') :
        s.po === 'w' ? tr('Paesi dell\'areale secondo Wikidata:') :
        s.mu ? tr('Paesi da cui provengono gli esemplari noti:') : tr('Paesi dove è osservato in natura, dal più frequente:')) + '</strong> ' + elencoPaesi(paesi.slice(0, 14)) + '</p>';
      if (paesi.length > 14) h += '<details class="altri-paesi"><summary>' + A.sicuro(tr('e altri {n} paesi', { n: paesi.length - 14 })) + '</summary><p>' + elencoPaesi(paesi.slice(14)) + '</p></details>';
      /* i paesi d'origine secondo la fonte scientifica non sono «portati dall'uomo» (il registro confonde il lupo con il cane domestico) */
      var portati = (s['in'] || []).filter(function (c) { return !s.oo || s.oo.indexOf(c) === -1; });
      if (portati.length) h += '<p><strong>' + A.sicuro(tr('Portato dall\'uomo, in tutto il paese o in una sua parte:')) + '</strong> ' + elencoPaesi(portati) + ' <small>(' + A.sicuro(tr('registro GRIIS delle specie introdotte e altre fonti')) + ')</small></p>';
      h += '<p class="nota">' + A.sicuro(tr('Elenco ricavato dalle osservazioni registrate su GBIF: dove ci sono più naturalisti ci sono più segnalazioni. Sulla mappa le zone colorate mostrano tutti i luoghi di osservazione.')) + '</p>';
    }
    if (s.ma && s.ma.length) h += '<p><strong>' + A.sicuro(tr('Mari e oceani dove è osservato:')) + '</strong> ' + cose(s.ma) + '</p>';
    if (s.am) h += '<p><strong>' + A.sicuro(tr('Vive in (secondo WoRMS):')) + '</strong> ' + s.am.split('').map(function (x) {
      return A.sicuro(tr({ m: 'mare', s: 'acqua salmastra', d: 'acqua dolce', t: 'terraferma' }[x] || ''));
    }).filter(Boolean).join(', ') + '</p>';
    if (c && c.habitat) h += '<p><strong>' + A.sicuro(tr('Ambiente:')) + '</strong> ' + it(c.habitat) + '</p>';
    if (s.ar) h += '<figure class="areale"><img loading="lazy" alt="' + A.sicuro(tr('Carta dell\'areale')) + '" src="' + A.sicuro(foto(s.ar, 500)) + '"><figcaption>' + A.sicuro(tr('Carta dell\'areale (Wikimedia Commons)')) + '</figcaption></figure>';
    if (rotteSue.length) {
      if (rotteSue.length > 1) h += '<h3>' + A.sicuro(tr('Migrazioni')) + ' (' + rotteSue.length + ')</h3>';
      h += '<div class="azioni">' + rotteSue.map(function (r) {
        /* con più rotte ogni bottone dice quale viaggio apre */
        var quale = rotteSue.length > 1 && sottotitolo(r) ? it(sottotitolo(r).charAt(0).toUpperCase() + sottotitolo(r).slice(1)) : A.sicuro(tr('Vedi la migrazione sulla mappa'));
        return '<button type="button" class="bottone-piccolo" data-rotta="' + A.sicuro(r.id) + '">↝ ' + quale + '</button>';
      }).join(' ') + '</div>';
    }

    h += bloccoTracce(s.lat);

    h += '<h3>' + A.sicuro(tr('Carta d\'identità')) + '</h3><dl>';
    h += riga(tr('Classe'), A.sicuro(s.cl));
    h += riga(tr('Ordine'), A.sicuro(s.or));
    h += riga(tr('Famiglia'), A.sicuro(s.fa));
    h += riga(tr('Peso'), misura(s.ps, A.peso));
    h += riga(tr('Lunghezza'), misura(s.lu, A.lunghezza));
    h += riga(tr('Altezza'), misura(s.al, A.lunghezza));
    h += riga(tr('Apertura alare'), misura(s.ap, A.lunghezza));
    h += riga(tr('Durata della vita'), s.vi ? A.sicuro(tr('fino a')) + ' ' + A.sicuro(durata(Math.max(s.vi.m || 0, s.vi.f || 0, s.vi.g || 0))) : '');
    h += riga(tr('Gestazione o incubazione'), s.ge ? A.sicuro(durata(Math.max(s.ge.m || 0, s.ge.f || 0, s.ge.g || 0))) : '');
    h += riga(tr('Piccoli per parto o covata'), s.cu ? intervallo(s.cu) : '');
    h += riga(tr('Peso alla nascita'), s.ps && s.ps.n ? A.peso(s.ps.n, l) : '');
    h += riga(tr('Attività'), cose(s.dc));
    h += riga(tr('Ambiente'), cose(s.hb));
    h += riga(tr('Cibo principale'), cose(s.cb));
    if (c && c.dieta) h += riga(tr('Cosa mangia'), it(c.dieta));
    h += '</dl>';
    var an = s.an || {}, el = s.el || {}, altre = '';
    altre += riga(tr('Peso da adulto') + ' · AnAge', an.ps ? A.peso(an.ps / 1000, l) : '');
    altre += riga(tr('Peso medio') + ' · EltonTraits', el.ps ? A.peso(el.ps / 1000, l) : '');
    altre += riga(tr('Vita più lunga registrata') + ' · AnAge', an.vi ? A.sicuro(durata(an.vi)) +
      (an.vo ? ' <small>(' + A.sicuro(tr(an.vo === 'c' ? 'in cattività' : 'in natura')) + ')</small>' : '') : '');
    altre += riga(tr('Gestazione o incubazione') + ' · AnAge', an.ge ? A.sicuro(durata(an.ge / 365.25)) : '');
    altre += riga(tr('Piccoli per parto o covata') + ' · AnAge', an.cu ? A.cifra(an.cu, l) : '');
    altre += riga(tr('Parti o covate all\'anno') + ' · AnAge', an.pa ? A.cifra(an.pa, l) : '');
    if (el.d) altre += riga(tr('Dieta') + ' · EltonTraits', Object.keys(el.d).sort(function (a, b) { return el.d[b] - el.d[a]; }).map(function (k) {
      return A.sicuro(tr(DIETE[k] || k)) + ' ' + el.d[k] + '%';
    }).join(', '));
    if (el.a) altre += riga(tr('Attività') + ' · EltonTraits', el.a.split('').map(function (x) {
      return A.sicuro(tr({ n: 'notturno', c: 'crepuscolare', d: 'diurno' }[x] || ''));
    }).filter(Boolean).join(', '));
    if (altre) h += '<p class="sottotitolo">' + A.sicuro(tr('Dalle banche dati scientifiche')) + '</p><dl>' + altre + '</dl>';
    if (typeof Misure !== 'undefined') h += Misure.blocco(s.tr, { tr: tr, sicuro: A.sicuro, peso: A.peso, lunghezza: A.lunghezza, cifra: A.cifra, durata: durata, riga: riga, lingua: l, mese: nomeMese }) + (typeof Tratti !== 'undefined' ? Tratti.nellaScheda(s) : '');
    if (c && c.misure && Object.keys(c.misure).length) {
      h += '<p class="sottotitolo">' + A.sicuro(tr('Misure trovate nelle fonti lette per l\'Atlante')) + '</p><dl>' + Object.keys(c.misure).map(function (k) {
        return riga(tr(MISURE[k] || 'Altro dato'), '<span lang="it">' + A.sicuro(String(c.misure[k])) + '</span>');
      }).join('') + '</dl>' + (l === 'it' ? '' : '<p class="nota">' + A.sicuro(tr('Queste misure sono in italiano: la traduzione automatica le sbagliava.')) + '</p>');
    }
    if (s.ps || s.lu || s.vi) h += '<p class="nota">' + A.sicuro(tr('Misure registrate su Wikidata: sono valori massimi o tipici, non medie precise.')) + '</p>';
    /* (22/12/2026) il vecchio lettore «Ascolta il verso» (s.vs) è stato tolto: il verso compare una volta sola, in «Il verso» */

    h += '<h3' + (c && c.mf ? ' class="da-leggere"' : '') + '>' + A.sicuro(tr('Maschio e femmina')) + '</h3>';
    if (c && c.mf) h += '<p class="da-leggere">' + it(c.mf) + '</p>';
    var misureSesso = [[tr('Peso'), s.ps, A.peso], [tr('Lunghezza'), s.lu, A.lunghezza], [tr('Altezza'), s.al, A.lunghezza]].filter(function (x) { return x[1] && x[1].m && x[1].f; });
    if (misureSesso.length) h += '<ul class="sessi">' + misureSesso.map(function (x) {
      return '<li>' + A.sicuro(x[0]) + ': ♂ ' + x[2](x[1].m, l) + ' · ♀ ' + x[2](x[1].f, l) + '</li>';
    }).join('') + '</ul>';
    h += '<div id="foto-sesso"></div>';
    h += '<div id="sesso-wiki"><p class="nota">' + A.sicuro(tr('Cerco nella voce di Wikipedia…')) + '</p></div>';

    h += '<h3' + (c && c.gio ? ' class="da-leggere"' : '') + '>' + A.sicuro(tr('Piccoli e adulti')) + '</h3>';
    if (c && c.gio) h += '<p class="da-leggere">' + it(c.gio) + '</p>';
    var crescita = [];
    var adulto = s.ps && (s.ps.g || Math.max(s.ps.m || 0, s.ps.f || 0));
    if (s.ps && s.ps.n && adulto) crescita.push(A.sicuro(tr('Peso: alla nascita {a}, da adulto {b}', { a: A.peso(s.ps.n, l), b: A.peso(adulto, l) })));
    else if (s.ps && s.ps.n) crescita.push(A.sicuro(tr('Peso alla nascita')) + ': ' + A.peso(s.ps.n, l));
    if (s.cu) crescita.push(A.sicuro(tr('Piccoli per parto o covata')) + ': ' + intervallo(s.cu));
    if (s.ge) crescita.push(A.sicuro(tr('Gestazione o incubazione')) + ': ' + A.sicuro(durata(Math.max(s.ge.m || 0, s.ge.f || 0, s.ge.g || 0))));
    var an2 = s.an || {};
    if (an2.pn && an2.ps) crescita.push(A.sicuro(tr('Peso: alla nascita {a}, da adulto {b}', { a: A.peso(an2.pn / 1000, l), b: A.peso(an2.ps / 1000, l) })) + ' <small>(AnAge)</small>');
    else if (an2.pn) crescita.push(A.sicuro(tr('Peso alla nascita')) + ': ' + A.peso(an2.pn / 1000, l) + ' <small>(AnAge)</small>');
    if (an2.sv) crescita.push(A.sicuro(tr('Svezzamento')) + ': ' + A.sicuro(durata(an2.sv / 365.25)) + ' <small>(AnAge)</small>');
    if (an2.mf || an2.mm) {
      var mat = [];
      if (an2.mf) mat.push('♀ ' + A.sicuro(durata(an2.mf / 365.25)));
      if (an2.mm) mat.push('♂ ' + A.sicuro(durata(an2.mm / 365.25)));
      crescita.push(A.sicuro(tr('Diventa adulto (maturità sessuale) a')) + ' ' + mat.join(' · ') + ' <small>(AnAge)</small>');
    }
    if (crescita.length) h += '<ul class="sessi">' + crescita.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
    h += '<div id="foto-eta"></div>';
    h += '<div id="eta-wiki"><p class="nota">' + A.sicuro(tr('Cerco nella voce di Wikipedia…')) + '</p></div>';

    if (s.sn) h += '<h3>' + A.sicuro(tr('Sottospecie')) + '</h3><div id="sottospecie"><p class="nota">' + A.sicuro(tr('Sto caricando le sottospecie…')) + '</p></div>';

    if (c && c.cur && c.cur.length) {
      h += '<h3 class="da-leggere">' + A.sicuro(tr('Curiosità')) + '</h3><ul class="curiosita">' + c.cur.map(function (x) { return it(x, 'li'); }).join('') + '</ul>' + '<p class="nota ia">' + A.sicuro(tr('Testo scritto con l\'intelligenza artificiale, non ancora riletto da un esperto.')) + '</p>';
    }

    h += '<h3>' + A.sicuro(tr('Galleria di foto')) + '</h3><div id="foto-colori"></div><div id="galleria" class="galleria"><p class="nota">' + A.sicuro(tr('Sto cercando le fotografie…')) + '</p></div><div id="video-animale"></div>';
    h += '<h3>' + A.sicuro(tr('Tutto quello che si sa')) + '</h3><div id="wiki"><p class="nota">' + A.sicuro(tr('Sto leggendo la voce di Wikipedia…')) + '</p></div>';

    h += '<p class="fonte">' + A.sicuro(tr('Fonti:')) + ' <a target="_blank" rel="noopener" href="https://www.wikidata.org/wiki/' + A.sicuro(s.id) + '">Wikidata</a> · ' +
      '<a target="_blank" rel="noopener" href="https://www.gbif.org/species/' + s.k + '">GBIF</a> · ' +
      '<a target="_blank" rel="noopener" href="https://commons.wikimedia.org/wiki/Special:Search?search=' + encodeURIComponent(s.lat) + '">Wikimedia Commons</a>' +
      ' · ' + collegamento('https://www.iucnredlist.org/search?query=' + encodeURIComponent(s.lat) + '&searchType=species', 'IUCN Red List') +
      (s.an ? ' · ' + collegamento('https://genomics.senescence.info/species/', 'AnAge') : '') +
      (s.el ? ' · ' + collegamento('https://doi.org/10.1890/13-1917.1', 'EltonTraits 1.0') : '') +
      (c ? ' · ' + A.sicuro(tr('differenze fra i sessi e curiosità scritte per l\'Atlante')) : '') + '</p>';
    /* pezzi comuni del Metodo Atlanti (24/12/2026): link alle app (collegamenti.js), «Tutto su questo posto» (posto.js) sul punto
       dove l'animale è più osservato, «Nei dintorni, dagli altri atlanti» (ponte.js), «Correggi alla fonte» (collegamenti.js) */
    var wikiTitoli = {}; A.LINGUE.forEach(function (x, i) { if (s.w && s.w[i]) wikiTitoli[x] = s.w[i]; });
    var taxon = s.x && /^\d+$/.test(String(s.x.inat || '')) ? Number(s.x.inat) : null;
    if (typeof Collegamenti !== 'undefined') h += Collegamenti.app({ qid: s.id, wikipedia: wikiTitoli, lat: s.soloZona ? null : s.la, lon: s.soloZona ? null : s.lon, inaturalist: taxon, ebird: s.x && s.x.ebird, temi: ['inaturalist', 'specie'] }, tr, l);
    if (typeof Posto !== 'undefined' && !s.soloZona) h += Posto.blocco(datiPosto(s), { tr: tr, lingua: l, parti: PARTI_POSTO, taxa: TAXA_POSTO[s.g] });
    if (typeof Avvertenze !== 'undefined') h += Avvertenze.zona(s, tr) + Avvertenze.blocco(['animali'], tr);   /* «Prima di andare», pezzo comune (avvertenze.js) */
    h += '<div id="ponte" class="ponte"></div>';
    if (typeof Collegamenti !== 'undefined') h += Collegamenti.correggi({ qid: s.id, inaturalist: taxon }, tr) + (typeof PerScuola !== 'undefined' ? PerScuola.bottoneCita(tr) : '');   /* ritorna resta spento: il giro mensile non rilegge le specie da Wikidata */
    if ((c || sto) && l !== 'it') h += '<p class="nota">' + A.sicuro(tr('I testi scritti per l\'Atlante sono tradotti automaticamente dall\'italiano: possono contenere errori.')) + '</p>';
    nomiPredefiniti = null;
    if (voceScheda) voceScheda.ferma(); $('scheda-corpo').innerHTML = h;
    collegaSchede($('scheda-corpo'));
    collegaCondividi($('scheda-corpo'), nome(s)); if (typeof PerScuola !== 'undefined') PerScuola.cita($('scheda-corpo'), { nome: nome(s), atlante: tr('Atlante della Fauna'), indirizzo: 'https://stefanokohtao.github.io/atlante-fauna/#animale=' + encodeURIComponent(s.id), lingua: lingua() }, tr);
    collegaMiei(s);
    attaccaTracce(s.lat);
    if (typeof Posto !== 'undefined' && !s.soloZona) Posto.collega($('scheda-corpo'), datiPosto(s), { tr: tr, lingua: lingua(), parti: PARTI_POSTO, taxa: TAXA_POSTO[s.g] });
    if (typeof Ponte !== 'undefined' && $('ponte') && !s.soloZona) Ponte.collega({ contenitore: $('ponte'), tr: tr, lingua: lingua(), atlante: 'fauna', raggio: 30, lat: s.la, lon: s.lon });

    Array.prototype.forEach.call($('scheda-corpo').querySelectorAll('[data-rotta]'), function (b) {
      b.addEventListener('click', function () { impostaModo('migrazioni'); apriRotta(rottaPerId[b.getAttribute('data-rotta')], true); });
    });
    traduciElementi($('scheda-corpo'));
    caricaWikipedia(s, giroScheda);
    caricaGalleria(s, giroScheda);
    caricaFotoSpeciali(s, giroScheda);
    caricaVideo(s, giroScheda);
    if (s.sn) caricaSottospecie(s, giroScheda);
    caricaAltriNomi(s, giroScheda);
  }

  /* ---------- Confronto con le fonti scientifiche ---------- */
  var SCHEDE = [
    ['iucn', 'IUCN Red List', function (x, s) { return 'https://www.iucnredlist.org/search?query=' + encodeURIComponent(s.lat) + '&searchType=species'; }],
    ['adw', 'Animal Diversity Web', function (x) { return 'https://animaldiversity.org/accounts/' + encodeURIComponent(x) + '/'; }],
    ['itis', 'ITIS', function (x) { return 'https://www.itis.gov/servlet/SingleRpt/SingleRpt?search_topic=TSN&search_value=' + encodeURIComponent(x); }],
    ['worms', 'WoRMS', function (x) { return 'https://www.marinespecies.org/aphia.php?p=taxdetails&id=' + encodeURIComponent(x); }],
    ['fishbase', 'FishBase', function (x) { return 'https://www.fishbase.se/summary/' + encodeURIComponent(x); }],
    ['avibase', 'Avibase', function (x) { return 'https://avibase.bsc-eoc.org/species.jsp?avibaseid=' + encodeURIComponent(x); }],
    ['birdlife', 'BirdLife', function (x) { return 'https://datazone.birdlife.org/species/factsheet/' + encodeURIComponent(x); }],
    ['amphibiaweb', 'AmphibiaWeb', function (x) { return 'https://amphibiaweb.org/species/' + encodeURIComponent(x); }],
    ['reptile', 'Reptile Database', function (x) { return 'https://reptile-database.reptarium.cz/species?' + String(x).replace(/[^\w=&.%+-]/g, ''); }],
    ['ncbi', 'NCBI Taxonomy', function (x) { return 'https://www.ncbi.nlm.nih.gov/Taxonomy/Browser/wwwtax.cgi?id=' + encodeURIComponent(x); }],
    ['eol', 'Encyclopedia of Life', function (x) { return 'https://eol.org/pages/' + encodeURIComponent(x); }],
    ['inat', 'iNaturalist', function (x) { return 'https://www.inaturalist.org/taxa/' + encodeURIComponent(x); }]
  ];
  function collegamento(indirizzo, testo) {
    return '<a target="_blank" rel="noopener" href="' + A.sicuro(indirizzo) + '">' + A.sicuro(testo) + '</a>';
  }
  function sito(indirizzo) {
    var m = /^https?:\/\/(?:www\.)?([^\/]+)/.exec(indirizzo || '');
    return m ? m[1] : indirizzo;
  }
  function confronto(s, c) {
    var righe = [], x = s.x || {};
    var conferme = [], diversi = [];
    [['vn', 'GBIF'], ['vc', 'Catalogue of Life'], ['vw', 'WoRMS']].forEach(function (f) {
      var v = s[f[0]];
      if (v === 1) conferme.push(f[1]);
      else if (v) diversi.push(A.sicuro(tr('{fonte} oggi usa un altro nome: {nome}.', { fonte: f[1], nome: v })));
      else if (v === 0) diversi.push(A.sicuro(tr('{fonte} non conferma questo nome come nome accettato.', { fonte: f[1] })));
    });
    if (conferme.length) righe.push('<li class="si">' + A.sicuro(tr('Nome scientifico confermato da: {elenco}.', { elenco: conferme.join(', ') })) + '</li>');
    diversi.forEach(function (d) { righe.push('<li class="avviso">' + d + '</li>'); });
    if (s.cp === 1) righe.push('<li class="si">' + A.sicuro(tr('Peso da adulto: le banche dati concordano (i valori sono nella carta d\'identità).')) + '</li>');
    else if (s.cp === 2) righe.push('<li class="avviso">' + A.sicuro(tr('Peso da adulto: le banche dati danno valori diversi; li trovi tutti nella carta d\'identità.')) + '</li>');
    if (s.rt) righe.push('<li class="avviso">' + A.sicuro(tr('La Lista Rossa IUCN la dà ancora per estinta: la sua valutazione è precedente al ritrovamento.')) + '</li>');
    else if (s.ci === 1) righe.push('<li class="si">' + A.sicuro(tr('Stato di conservazione confermato dalla Lista Rossa IUCN.')) + '</li>');
    else if (s.ci === 2) righe.push('<li class="si">' + A.sicuro(tr('Stato di conservazione aggiornato secondo la Lista Rossa IUCN.')) + '</li>');
    if (c && c.fonti && c.fonti.length) {
      righe.push('<li class="' + (c.ver === 'parziale' ? 'avviso' : 'si') + '">' + A.sicuro(tr('Scheda dell\'Atlante controllata su queste fonti:')) + ' ' +
        c.fonti.filter(function (f) { return /^https?:\/\//.test(f); }).map(function (f) { return collegamento(f, sito(f)); }).join(' · ') + '</li>');
    }
    var schede = [collegamento('https://www.gbif.org/species/' + s.k, 'GBIF'),
      collegamento('https://www.catalogueoflife.org/data/search?q=' + encodeURIComponent(s.lat), 'Catalogue of Life')];
    SCHEDE.forEach(function (d) { if (x[d[0]]) schede.push(collegamento(d[2](x[d[0]], s), d[1])); });
    righe.push('<li>' + A.sicuro(tr('Schede ufficiali:')) + ' ' + schede.join(' · ') + '</li>');
    return '<div class="confronto"><p class="confronto-titolo">' + A.sicuro(tr('Confronto con le fonti scientifiche')) + '</p><ul>' + righe.join('') + '</ul></div>';
  }
  var DIETE = { inv: 'invertebrati', vert: 'mammiferi e uccelli', ret: 'rettili e anfibi', pes: 'pesci', vx: 'vertebrati vari',
    car: 'carogne', fru: 'frutta', net: 'nettare', sem: 'semi', pia: 'altre parti di piante' };
  var MISURE = { peso: 'Peso', lunghezza: 'Lunghezza', altezza: 'Altezza', apertura: 'Apertura alare', vita: 'Durata della vita',
    piccoli: 'Piccoli per parto o covata', gestazione: 'Gestazione o incubazione', maturita: 'Diventa adulto a' };

  /* Nomi in tutte le lingue: si chiedono a Wikidata e a GBIF quando si apre la scheda. */
  var ISO3 = { ita: 'it', eng: 'en', spa: 'es', fra: 'fr', deu: 'de', por: 'pt', nld: 'nl', swe: 'sv', dan: 'da', nor: 'no', nob: 'nb', fin: 'fi',
    pol: 'pl', ces: 'cs', slk: 'sk', hun: 'hu', ron: 'ro', rus: 'ru', ukr: 'uk', ell: 'el', tur: 'tr', ara: 'ar', heb: 'he', hin: 'hi', jpn: 'ja',
    zho: 'zh', kor: 'ko', cat: 'ca', eus: 'eu', glg: 'gl', hrv: 'hr', srp: 'sr', slv: 'sl', bul: 'bg', est: 'et', lav: 'lv', lit: 'lt', isl: 'is',
    swa: 'sw', afr: 'af', msa: 'ms', ind: 'id', vie: 'vi', tha: 'th', fas: 'fa', cym: 'cy', gle: 'ga', mlt: 'mt' };
  function caricaAltriNomi(s, giro) {
    var trovati = {};
    function aggiungi(codice, v) {
      var l = nomeLingua(codice);
      v = String(v || '').trim();
      if (!l || !v || v.length > 80 || v.toLowerCase() === s.lat.toLowerCase() || A.LINGUE.indexOf(codice) !== -1) return;
      var lista = trovati[l] || (trovati[l] = []);
      if (lista.length < 3 && !lista.some(function (x) { return x.toLowerCase() === v.toLowerCase(); })) lista.push(v.charAt(0).toUpperCase() + v.slice(1));
    }
    var wikidata = chiedi('https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&origin=*&props=labels&ids=' + s.id, {}, 15000).then(function (d) {
      var e = d && d.entities && d.entities[s.id], lab = (e && e.labels) || {};
      Object.keys(lab).forEach(function (k) { if (k.indexOf('-') === -1) aggiungi(k, lab[k].value); });
    }).catch(function () {});
    var gbif = chiedi('https://api.gbif.org/v1/species/' + s.k + '/vernacularNames?limit=200', {}, 15000).then(function (d) {
      ((d && d.results) || []).forEach(function (x) { if (ISO3[x.language]) aggiungi(ISO3[x.language], x.vernacularName); });
    }).catch(function () {});
    wikidata.then(function () { return gbif; }).then(function () {
      var box = $('altri-nomi');
      if (giro !== giroScheda || !box) return;
      var h = Object.keys(trovati).sort(function (a, b) { return a.localeCompare(b, lingua()); }).map(function (l) {
        return riga(l.charAt(0).toUpperCase() + l.slice(1), A.sicuro(trovati[l].join(', ')));
      }).join('');
      box.innerHTML = h ? '<details class="blocco"><summary>' + A.sicuro(tr('Nomi in altre lingue')) + ' (' + Object.keys(trovati).length + ')</summary><dl class="nomi">' + h + '</dl></details>' : '';
    });
  }

  function intervallo(v) {
    var l = lingua();
    return v[0] === v[1] ? A.cifra(v[0], l) : A.cifra(v[0], l) + '–' + A.cifra(v[1], l);
  }
  function cose(ids) {
    var i = A.LINGUE.indexOf(lingua());
    return (ids || []).map(function (q) { var e = etichette[q]; return e ? A.sicuro(e[i] || e[1] || e[0]) : ''; }).filter(Boolean).join(', ');
  }

  /* Bottone «Traduci»: il nome dell'animale nella lingua del testo è sostituito, prima di tradurre, da quello nella lingua scelta.
     «an» è l'animale o la sottospecie: { lat, n: nomi [it, en, es, fr], w: titoli delle voci di Wikipedia }. */
  function traduciConNomi(testo, da, a, an, lungo) {
    var i = A.LINGUE.indexOf(da), giusto = an && (an.n[A.LINGUE.indexOf(a)] || an.lat), orig = [];
    if (an) {
      orig = [an.n[i], (an.w && an.w[i] || '').replace(/\s*\(.*\)$/, '')];
      if (da === 'it') rotte.forEach(function (r) { if (r.lat === an.lat) orig.push(r.nome.split(':')[0]); });
      orig = orig.filter(function (n, k) { return n && n !== an.lat && orig.indexOf(n) === k; });
    }
    var titolo = an && an.w && an.w[i];
    return (titolo ? nomiDellaVoce(da, titolo) : Promise.resolve([])).then(function (grassetto) {
      var pronto = orig.length ? A.proteggiNomi(testo, orig, giusto, a, da, { primaParola: false }) : testo;
      /* i nomi che l'Atlante non conosce (in grassetto nella voce) restano nella lingua originale, fra virgolette */
      var noti = orig.concat([an ? an.lat : '']).map(function (n) { return n.toLowerCase(); });
      var altri = A.conservaNomi(pronto, grassetto.filter(function (n) { return noti.indexOf(n.toLowerCase()) < 0; }), da);
      /* gli altri animali citati nel testo, con il loro nome nella lingua scelta */
      var animali = A.altriAnimali(altri.testo, indiceNomi(da), a, an ? [an.lat] : []);
      return (lungo ? traduciTesto : traduciPezzo)(animali.testo, da, a).then(function (t) {
        t = A.rimettiAnimali(t, animali.trovati);
        return A.rimettiNomi(pronto === testo ? t : A.ripristinaNomi(t, giusto, a), altri.trovati, a);
      });
    });
  }
  /* Indice dei nomi di tutti gli animali dell'Atlante in una lingua (fatto una volta sola, quando serve). */
  var indici = {};
  function indiceNomi(l) {
    if (!indici[l] && specie.length) indici[l] = A.indiceNomi(specie, l, curati);
    return indici[l] || null;
  }
  /* I nomi in grassetto nell'introduzione della voce (se Wikipedia non risponde, nessuno). */
  var memoriaGrassetto = {};
  function nomiDellaVoce(linguaVoce, titolo) {
    var chiave = linguaVoce + ':' + titolo;
    if (!memoriaGrassetto[chiave]) {
      memoriaGrassetto[chiave] = chiedi('https://' + linguaVoce + '.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1' +
        '&prop=extracts&exintro=1&titles=' + encodeURIComponent(titolo), {}, 15000)
        .then(function (d) {
          var pagine = d && d.query && d.query.pages, html = '';
          Object.keys(pagine || {}).forEach(function (k) { if (pagine[k].extract) html = pagine[k].extract; });
          return A.nomiInGrassetto(html);
        }).catch(function () { return []; });
    }
    return memoriaGrassetto[chiave];
  }

  /* Mette in un riquadro le frasi trovate nella voce, con il bottone per tradurle se sono in un'altra lingua. */
  function mostraFrasi(box, trovate, usata, straniera, seVuoto, an) {
    if (!box) return;
    if (!trovate.length) { box.innerHTML = seVuoto ? '<p class="nota">' + A.sicuro(seVuoto) + '</p>' : ''; return; }
    var l = lingua();
    box.innerHTML = '<p class="nota">' + A.sicuro(tr('Frasi trovate nella voce di Wikipedia:')) + '</p><ul class="sessi">' +
      trovate.map(function (f) { return '<li>' + A.sicuro(f) + '</li>'; }).join('') + '</ul>' + (straniera ? bottoneTraduci(usata) : '');
    var b = box.querySelector('.traduci');
    if (b) b.addEventListener('click', function () {
      b.disabled = true; b.textContent = tr('Sto traducendo…');
      Promise.all(trovate.map(function (f) { return traduciConNomi(f, usata, l, an); })).then(function (t) {
        box.querySelector('ul').innerHTML = t.map(function (f) { return '<li>' + A.sicuro(f) + '</li>'; }).join(''); b.remove();
      }).catch(function () { b.disabled = false; b.textContent = tr('Traduzione non riuscita: riprova'); });
    });
  }

  /* ---------- Sottospecie ---------- */
  /* 12/12/2026: le sottospecie famose (tigre del Bengala, gorilla di montagna…) hanno una scheda loro: dicono di quale specie sono,
     e nella specie la sottospecie porta alla sua scheda */
  function specieMadre(s) {
    var p = String(s.lat).split(' ');
    if (p.length !== 3) return null;
    var m = perLat[p[0] + ' ' + p[1]];
    return m && m !== s ? m : null;
  }
  function collegaSchede(radice) {
    Array.prototype.forEach.call(radice.querySelectorAll('[data-vai]'), function (b) {
      b.addEventListener('click', function () { var t = perLat[b.getAttribute('data-vai')]; if (t) apriSpecie(t, true); });
    });
  }
  function caricaSottospecie(s, giro) {
    Promise.resolve().then(function () {
      if (giro !== giroScheda || !$('sottospecie')) return;
      var lista = s.ss || [], l = lingua(), i = A.LINGUE.indexOf(l);
      var h = '<p class="nota">' + A.sicuro(tr('Sottospecie accettate dalla tassonomia di GBIF: {n}', { n: lista.length })) + '</p>';
      lista.forEach(function (x, n) {
        var comune = x[3] ? (x[3][i] || (l === 'ca' && x[3][2]) || x[3][1] || x[3][0] || x[3][2] || x[3][3]) : '';
        h += '<details class="blocco sotto" data-n="' + n + '"><summary><em>' + A.sicuro(x[0]) + '</em>' +
          (comune ? ' — ' + A.sicuro(comune) : '') + (x[1] ? ' <span class="autore">' + A.sicuro(x[1]) + '</span>' : '') + '</summary><div class="sotto-corpo"></div></details>';
      });
      $('sottospecie').innerHTML = h;
      Array.prototype.forEach.call($('sottospecie').querySelectorAll('details'), function (d) {
        d.addEventListener('toggle', function () {
          if (!d.open || d.getAttribute('data-fatto')) return;
          d.setAttribute('data-fatto', '1');
          apriSottospecie(lista[Number(d.getAttribute('data-n'))], d.querySelector('.sotto-corpo'));
        });
      });
    }).catch(function () {
      if (giro === giroScheda && $('sottospecie')) $('sottospecie').innerHTML = '<p class="nota">' + A.sicuro(tr('Non riesco a leggere l\'elenco delle sottospecie.')) + '</p>';
    });
  }
  function apriSottospecie(x, box) {
    var l = lingua(), h = '', w = x[5] || ['', '', '', ''];
    if (x[4]) h += '<div class="foto"><img loading="lazy" alt="' + A.sicuro(x[0]) + '" src="' + A.sicuro(foto(x[4], 500)) + '"></div>';
    if (x[3]) {
      var nomi = [['Italiano', x[3][0]], ['Castellano', x[3][2]], ['English', x[3][1]], ['Français', x[3][3]], ['Català', x[3][4]]].filter(function (n) { return n[1]; });
      if (nomi.length) h += '<dl class="nomi">' + nomi.map(function (n) { return riga(n[0], A.sicuro(n[1])); }).join('') + '</dl>';
    }
    var sua = perLat[x[0]];
    if (sua && sua.lat === x[0]) h += '<p><button type="button" class="bottone-piccolo" data-vai="' + A.sicuro(x[0]) + '">' + A.sicuro(tr('Apri la sua scheda')) + '</button></p>';
    h += '<p class="fonte">' + collegamento('https://www.gbif.org/species/' + x[2], 'GBIF') + '</p>';
    var ordine = ordineVoci(l), usata = null;
    ordine.forEach(function (y) { if (!usata && w[A.LINGUE.indexOf(y)]) usata = y; });
    if (!usata) { box.innerHTML = h + '<p class="nota">' + A.sicuro(tr('Nessuna voce di Wikipedia per questa sottospecie.')) + '</p>'; collegaSchede(box); return; }
    box.innerHTML = h + '<div class="sotto-wiki"><p class="nota">' + A.sicuro(tr('Sto leggendo la voce di Wikipedia…')) + '</p></div>';
    collegaSchede(box);
    var titolo = w[A.LINGUE.indexOf(usata)], dentro = box.querySelector('.sotto-wiki'), straniera = usata !== l;
    var sotto = { lat: x[0], n: x[3] || ['', '', '', ''], w: w };
    voce(usata, titolo).then(function (testo) {
      var sez = A.sezioni(testo), intro = sez.length ? sez[0].testo : '';
      dentro.innerHTML = '<div class="testo-wiki">' + paragrafi(intro) + '</div>' +
        '<p><strong>' + A.sicuro(tr('Maschio e femmina')) + '</strong></p><div class="s-sesso"></div>' +
        '<p><strong>' + A.sicuro(tr('Piccoli e adulti')) + '</strong></p><div class="s-eta"></div>' +
        '<p class="fonte">' + A.sicuro(tr('Testo di')) + ' ' + collegamento('https://' + usata + '.wikipedia.org/wiki/' + encodeURIComponent(titolo.replace(/ /g, '_')), 'Wikipedia') + ' (CC BY-SA)</p>';
      mostraFrasi(dentro.querySelector('.s-sesso'), A.frasiSesso(testo, usata, 4), usata, straniera, tr('Nella voce di Wikipedia non ho trovato frasi sulle differenze fra maschio e femmina.'), sotto);
      mostraFrasi(dentro.querySelector('.s-eta'), A.frasiEta(testo, usata, 4), usata, straniera, tr('Nella voce di Wikipedia non ho trovato frasi sulle differenze fra piccoli e adulti.'), sotto);
    }).catch(function () {
      dentro.innerHTML = '<p class="nota">' + A.sicuro(tr('Non riesco a leggere Wikipedia in questo momento. Riprova fra poco.')) + '</p>';
    });
  }

  /* ---------- Testo completo da Wikipedia ---------- */
  var memoriaWiki = {};
  function voce(linguaVoce, titolo) {
    var chiave = linguaVoce + ':' + titolo;
    if (!memoriaWiki[chiave]) {
      memoriaWiki[chiave] = chiedi('https://' + linguaVoce + '.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1' +
        '&prop=extracts&explaintext=1&exsectionformat=wiki&titles=' + encodeURIComponent(titolo), {}, 20000)
        .then(function (d) {
          var pagine = d && d.query && d.query.pages, testo = '';
          Object.keys(pagine || {}).forEach(function (k) { if (pagine[k].extract) testo = pagine[k].extract; });
          if (!testo) throw new Error('voce vuota');
          return testo;
        });
      memoriaWiki[chiave].catch(function () { delete memoriaWiki[chiave]; });
    }
    return memoriaWiki[chiave];
  }
  function paragrafi(testo) {
    return testo.split(/\n+/).filter(function (p) { return p.trim(); }).map(function (p) { return '<p>' + A.sicuro(p.trim()) + '</p>'; }).join('');
  }
  function bottoneTraduci(da) {
    return '<button type="button" class="bottone-testo traduci" data-da="' + da + '">' + A.sicuro(tr('Traduci in {lingua}', { lingua: L.NOMI_LINGUE[lingua()] })) + '</button>';
  }
  /* In quale lingua cercare la voce di Wikipedia: prima quella scelta; per il catalano, se manca, il castellano. */
  function ordineVoci(l) {
    return [l].concat((l === 'ca' ? ['es', 'en', 'fr', 'it'] : ['en', 'it', 'es', 'fr', 'ca']).filter(function (y) { return y !== l; }));
  }
  function caricaWikipedia(s, giro) {
    var l = lingua(), i = A.LINGUE.indexOf(l);
    var ordine = ordineVoci(l);
    var usata = null;
    ordine.forEach(function (x) { if (!usata && s.w[A.LINGUE.indexOf(x)]) usata = x; });
    var box = $('wiki'), boxSesso = $('sesso-wiki');
    if (!usata) {
      box.innerHTML = '<p class="nota">' + A.sicuro(tr('Non c\'è una voce di Wikipedia in nessuna delle lingue dell\'Atlante.')) + '</p>';
      boxSesso.innerHTML = '';
      if ($('eta-wiki')) $('eta-wiki').innerHTML = '';
      return;
    }
    var titolo = s.w[A.LINGUE.indexOf(usata)];
    voce(usata, titolo).then(function (testo) {
      if (giro !== giroScheda) return;
      var sez = A.sezioni(testo), straniera = usata !== l, h = '';
      if (straniera) h += '<p class="nota">' + A.sicuro(tr('Non c\'è una voce in {lingua}: questo è il testo in {altra}.', { lingua: L.NOMI_LINGUE[l], altra: L.NOMI_LINGUE[usata] })) + '</p>';
      sez.forEach(function (x, n) {
        var corpo = '<div class="testo-wiki" data-n="' + n + '">' + paragrafi(x.testo) + '</div>' + (straniera ? bottoneTraduci(usata) : '');
        if (!x.titolo) h += '<div class="blocco">' + corpo + '</div>';
        else h += '<details class="blocco livello' + x.livello + '"><summary>' + A.sicuro(x.titolo) + '</summary>' + corpo + '</details>';
      });
      h += '<p class="fonte">' + A.sicuro(tr('Testo di')) + ' <a target="_blank" rel="noopener" href="https://' + usata + '.wikipedia.org/wiki/' +
        encodeURIComponent(titolo.replace(/ /g, '_')) + '">Wikipedia</a> (CC BY-SA)</p>';
      box.innerHTML = h;
      Array.prototype.forEach.call(box.querySelectorAll('.traduci'), function (b) {
        b.addEventListener('click', function () {
          var div = b.previousElementSibling, x = sez[Number(div.getAttribute('data-n'))];
          b.disabled = true; b.textContent = tr('Sto traducendo…');
          Promise.all(x.testo.split(/\n+/).filter(function (p) { return p.trim(); }).map(function (p) { return traduciConNomi(p, usata, l, s, true); }))
            .then(function (pezzi) { div.innerHTML = pezzi.map(function (p) { return '<p>' + A.sicuro(p) + '</p>'; }).join(''); b.remove(); })
            .catch(function () { b.disabled = false; b.textContent = tr('Traduzione non riuscita: riprova'); });
        });
      });

      mostraFrasi(boxSesso, A.frasiSesso(testo, usata, 6), usata, straniera,
        curati[s.lat] && curati[s.lat].mf ? '' : tr('Nella voce di Wikipedia non ho trovato frasi sulle differenze fra maschio e femmina.'), s);
      mostraFrasi($('eta-wiki'), A.frasiEta(testo, usata, 6), usata, straniera,
        curati[s.lat] && curati[s.lat].gio ? '' : tr('Nella voce di Wikipedia non ho trovato frasi sulle differenze fra piccoli e adulti.'), s);
    }).catch(function () {
      if (giro !== giroScheda) return;
      box.innerHTML = '<p class="nota">' + A.sicuro(tr('Non riesco a leggere Wikipedia in questo momento. Riprova fra poco.')) + '</p>';
      boxSesso.innerHTML = '';
      if ($('eta-wiki')) $('eta-wiki').innerHTML = '';
    });
  }

  /* ---------- Galleria di foto (Wikimedia Commons) ---------- */
  var COMMONS = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=url|mime|extmetadata' +
    '&iiurlwidth=330&iiextmetadatafilter=Artist|LicenseShortName|ImageDescription&iiextmetadatalanguage=en';
  var fotoAperte = [], fotoIndice = 0;
  var decodifica = document.createElement('textarea');
  function senzaEtichette(t) {
    decodifica.innerHTML = String(t || '').replace(/<[^>]*>/g, ' ');   /* textarea: legge i codici (&amp;…) senza eseguire niente */
    return decodifica.value.replace(/\s+/g, ' ').trim();
  }
  function estraiFoto(d) {
    var pagine = (d && d.query && d.query.pages) || {};
    return Object.keys(pagine).map(function (k) { return pagine[k]; })
      .sort(function (a, b) { return (a.index || 0) - (b.index || 0) || String(a.title).localeCompare(b.title); })
      .map(function (p) {
        var i = p.imageinfo && p.imageinfo[0];
        if (!i || !/^image\/(jpeg|png|webp)$/.test(i.mime || '') || !/^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(i.thumburl || '')) return null;
        if (/\b(map|range|distribution|mapa|carte|karte|skull|skeleton|logo|icon|stamp)\b/i.test(p.title)) return null;
        var m = i.extmetadata || {};
        return { titolo: p.title.replace(/^File:/, ''), mini: i.thumburl, pagina: i.descriptionurl, mid: 'M' + p.pageid,
          descrizione: A.didascaliaBreve(m.ImageDescription && m.ImageDescription.value),
          autore: senzaEtichette(m.Artist && m.Artist.value).slice(0, 80), licenza: senzaEtichette(m.LicenseShortName && m.LicenseShortName.value) };
      }).filter(Boolean);
  }
  var categorieCommons = {};
  function categoriaCommons(s) {
    if (!categorieCommons[s.id]) categorieCommons[s.id] = chiedi('https://www.wikidata.org/w/api.php?action=wbgetclaims&format=json&origin=*&property=P373&entity=' + s.id)
      .then(function (d) {
        var c = d && d.claims && d.claims.P373 && d.claims.P373[0];
        return (c && c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value) || null;
      }).catch(function () { return null; });
    categorieCommons[s.id].then(function (c) { if (!c) delete categorieCommons[s.id]; });
    return categorieCommons[s.id];
  }
  function fotoDiCategoria(categoria, quante) {
    return chiedi(COMMONS + '&generator=categorymembers&gcmtype=file&gcmlimit=' + (quante || 60) + '&gcmtitle=' + encodeURIComponent('Category:' + categoria.replace(/^Category:/, '')))
      .then(estraiFoto).catch(function () { return []; });
  }
  var sottoMemo = {};
  function sottocategorie(categoria) {
    if (sottoMemo[categoria]) return sottoMemo[categoria];
    sottoMemo[categoria] = chiedi('https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&list=categorymembers&cmtype=subcat&cmlimit=200&cmtitle=' +
      encodeURIComponent('Category:' + categoria.replace(/^Category:/, '')))
      .then(function (d) { return ((d && d.query && d.query.categorymembers) || []).map(function (m) { return m.title.replace(/^Category:/, ''); }); })
      .catch(function () { delete sottoMemo[categoria]; return []; });
    return sottoMemo[categoria];
  }
  /* ---------- Foto di iNaturalist (22/12/2026, richiesta dell'utente: più foto per gli animali poco noti) ----------
     Osservazioni «di qualità da ricerca» (specie confermata da altri naturalisti), solo foto con licenza Creative Commons.
     Le etichette degli osservatori dicono se è maschio, femmina, piccolo, uovo, bruco… (A.tipoINat); animali morti, ossa e tracce si scartano. */
  var INAT = 'https://api.inaturalist.org/v1/';
  var taxaINat = {}, osservazioniINat = {};
  function taxonINat(s) {
    if (!taxaINat[s.id]) taxaINat[s.id] = chiedi(INAT + 'taxa?per_page=5&q=' + encodeURIComponent(s.lat))
      .then(function (d) {
        var t = ((d && d.results) || []).filter(function (t) { return t.name === s.lat && t.iconic_taxon_name !== 'Plantae'; })[0];
        return t ? t.id : null;
      }).catch(function () { return null; });
    taxaINat[s.id].then(function (id) { if (!id) delete taxaINat[s.id]; });
    return taxaINat[s.id];
  }
  function licenzaINat(codice) { return codice === 'cc0' ? 'CC0' : String(codice).toUpperCase().replace(/^CC-/, 'CC '); }
  /* filtro: '' tutte, 'sesso' solo quelle con maschio/femmina indicato, 'eta' solo uova, larve, piccoli… */
  function fotoINat(s, filtro) {
    var chiave = s.id + '|' + filtro;
    if (osservazioniINat[chiave]) return osservazioniINat[chiave];
    osservazioniINat[chiave] = taxonINat(s).then(function (id) {
      if (!id) return [];
      var extra = filtro === 'sesso' ? '&term_id=9&term_value_id=10,11' : filtro === 'eta' ? '&term_id=1&term_value_id=4,5,6,7,8' : '';
      return chiedi(INAT + 'observations?taxon_id=' + id + '&photos=true&quality_grade=research&photo_licensed=true' + (VENDIBILE ? '&photo_license=cc0,cc-by,cc-by-sa' : '') + '&order_by=votes&per_page=' +
        (filtro ? 40 : 30) + extra).then(function (d) {
        return ((d && d.results) || []).map(function (o) {
          var f = (o.photos || [])[0], nomeT = (o.taxon && o.taxon.name) || '';
          if (!f || !f.license_code || !/^https:\/\/[\w.-]+\/photos\/\d+\/square\.\w+/.test(f.url || '')) return null;
          if (nomeT !== s.lat && nomeT.indexOf(s.lat + ' ') !== 0) return null;
          var tipo = A.tipoINat((o.annotations || []).map(function (a) { return [a.controlled_attribute_id, a.controlled_value_id]; }), s.or);
          if (tipo === 'scarta') return null;
          return { titolo: 'iNaturalist ' + f.id, mini: f.url.replace('/square.', '/medium.'), grande: f.url.replace('/square.', '/large.'),
            pagina: 'https://www.inaturalist.org/observations/' + o.id, fonte: 'iNaturalist', tipo: tipo || undefined,
            luogo: String(o.place_guess || '').slice(0, 100), anno: String(o.observed_on || '').slice(0, 4),
            autore: String(f.attribution || '').replace(/^\(c\)\s*/, '').replace(/,?\s*(some|no|all) rights reserved.*$/i, '').slice(0, 80),
            licenza: licenzaINat(f.license_code) };
        }).filter(Boolean);
      });
    }).catch(function () { return []; });
    osservazioniINat[chiave].then(function (l) { if (!l.length) delete osservazioniINat[chiave]; });
    return osservazioniINat[chiave];
  }
  function elencoFoto(s) {
    return categoriaCommons(s)
      .then(function (categoria) {
        if (!categoria) return [];
        /* prima le foto scelte come le più belle da Commons («Featured», «Quality»), poi le altre */
        /* le foto «belle» si aspettano al massimo 6 secondi: se Commons è lento la galleria esce lo stesso */
        var attesa = new Promise(function (ok) { setTimeout(function () { ok({ belle: [] }); }, 6000); });
        return Promise.all([Promise.race([fotoSpeciali(s), attesa]), fotoDiCategoria(categoria)]).then(function (due) {
          var visti = {}, tutte = [];
          due[0].belle.slice(0, 15).concat(due[1]).forEach(function (f) { if (!visti[f.titolo]) { visti[f.titolo] = true; tutte.push(f); } });
          return tutte;
        });
      }).then(function (lista) {
        if (lista.length >= 24) return lista;   /* poche foto: si aggiungono quelle trovate cercando il nome latino */
        return chiedi(COMMONS + '&generator=search&gsrnamespace=6&gsrlimit=40&gsrsearch=' + encodeURIComponent('"' + s.lat + '" filetype:bitmap'))
          .then(function (d) {
            var visti = {};
            lista.forEach(function (f) { visti[f.titolo] = true; });
            return lista.concat(estraiFoto(d).filter(function (f) { return !visti[f.titolo]; }));
          }).catch(function () { return lista; });
      }).then(function (lista) {
        if (lista.length >= 24) return lista;   /* ancora poche: le foto degli osservatori di iNaturalist */
        return fotoINat(s, '').then(function (altre) { return lista.concat(altre); });
      });
  }
  /* ---------- Foto di maschio, femmina, piccoli e colori diversi (22/12/2026, richiesta dell'utente: i bambini guardano le foto) ----------
     Dalle sottocategorie della specie su Wikimedia Commons (vedi tipoCategoria in logica.js). Ogni foto ha una nota:
     che cosa mostra (maschio, femmina…) e la didascalia di Commons, nella lingua dell'app quando c'è, se no tradotta. */
  var TIPI_FOTO = {
    maschio: '♂ Maschio', femmina: '♀ Femmina', piccoli: 'Piccoli', uova: 'Uova', bruco: 'Bruco', crisalide: 'Crisalide',
    larva: 'Larva', ninfa: 'Ninfa', girino: 'Girino', colori: 'Colori e forme diverse'
  };
  var specialiMemo = {};
  function fotoSpeciali(s) {
    if (specialiMemo[s.id]) return specialiMemo[s.id];
    specialiMemo[s.id] = categoriaCommons(s).then(function (categoria) {
      var vuoto = { belle: [] };
      if (!categoria) return vuoto;
      return sottocategorie(categoria).then(function (sotto) {
        var aperte = sotto.filter(function (c) { return A.tipoCategoria(c, s.lat) === 'apri'; }).slice(0, 3);
        return Promise.all(aperte.map(sottocategorie)).then(function (altre) {
          var tutte = sotto.concat.apply(sotto, altre), perTipo = {};
          tutte.forEach(function (c) {
            var t = A.tipoCategoria(c, s.lat);
            if (t && t !== 'apri' && (perTipo[t] = perTipo[t] || []).length < (t === 'colori' ? 6 : 2)) perTipo[t].push(c);
          });
          var lavori = Object.keys(perTipo).map(function (t) {
            return Promise.all(perTipo[t].map(function (c) {
              return fotoDiCategoria(c, t === 'belle' ? 30 : 10).then(function (lista) {
                if (lista.length >= 3 || t !== 'colori') return lista;
                /* «color variants» spesso contiene solo altre cartelle (volpe argentata, volpe crociata…): si guarda dentro */
                return sottocategorie(c).then(function (cc) {
                  return Promise.all(cc.slice(0, 5).map(function (x) {
                    return fotoDiCategoria(x, 4).then(function (l) {
                      var nomeForma = x.split(s.lat).join(' ').replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
                      l.forEach(function (f) { f.forma = nomeForma; });
                      return l;
                    });
                  })).then(function (pezzi) { return lista.concat.apply(lista, pezzi); });
                });
              });
            })).then(function (liste) {
              var visti = {}, out = [];
              liste.forEach(function (l) { l.forEach(function (f) { if (!visti[f.titolo]) { visti[f.titolo] = true; f.tipo = t; out.push(f); } }); });
              return [t, out.slice(0, t === 'belle' ? 30 : 8)];
            });
          });
          return Promise.all(lavori).then(function (coppie) {
            var r = { belle: [] };
            coppie.forEach(function (c) { r[c[0]] = c[1]; });
            /* una foto sola in una sezione: non la si ripete nelle altre */
            var gia = {};
            Object.keys(TIPI_FOTO).forEach(function (t) {
              r[t] = (r[t] || []).filter(function (f) { if (gia[f.titolo]) return false; gia[f.titolo] = true; return true; });
            });
            return r;
          });
        });
      });
    }).catch(function () { return { belle: [] }; }).then(function (sp) { return completaConINat(s, sp); });
    /* se non è arrivato niente (anche per un limite di Wikimedia), la prossima volta si riprova */
    specialiMemo[s.id].then(function (r) {
      if (!Object.keys(r).some(function (k) { return r[k] && r[k].length; })) delete specialiMemo[s.id];
    });
    return specialiMemo[s.id];
  }
  /* se su Commons mancano maschio/femmina o le età, si aggiungono le foto etichettate dagli osservatori di iNaturalist */
  function completaConINat(s, sp) {
    var ETA = ['piccoli', 'uova', 'bruco', 'larva', 'ninfa', 'girino', 'crisalide'];
    function poche(t) { return !sp[t] || sp[t].length < 4; }
    var serveSesso = poche('maschio') || poche('femmina'), serveEta = ETA.every(poche);
    return Promise.all([serveSesso ? fotoINat(s, 'sesso') : [], serveEta ? fotoINat(s, 'eta') : []]).then(function (due) {
      var gia = {};
      Object.keys(sp).forEach(function (t) { sp[t].forEach(function (f) { gia[f.titolo] = true; }); });
      due[0].concat(due[1]).forEach(function (f) {
        var t = f.tipo;
        if (!t || !TIPI_FOTO[t] || gia[f.titolo] || (sp[t] && sp[t].length >= 8)) return;
        gia[f.titolo] = true;
        (sp[t] = sp[t] || []).push(f);
      });
      return sp;
    }).catch(function () { return sp; });
  }
  /* didascalie strutturate di Commons (le «captions»), nella lingua dell'app o in inglese */
  function didascalieCommons(foto) {
    var mancano = foto.filter(function (f) { return f.mid && f.didascalie === undefined; });
    if (!mancano.length) return Promise.resolve();
    var gruppi = [];
    for (var i = 0; i < mancano.length; i += 50) gruppi.push(mancano.slice(i, i + 50));
    return Promise.all(gruppi.map(function (g) {
      return chiedi('https://commons.wikimedia.org/w/api.php?action=wbgetentities&format=json&origin=*&props=labels&languages=' +
        A.LINGUE.join('|') + '&ids=' + g.map(function (f) { return f.mid; }).join('|'))
        .then(function (d) {
          g.forEach(function (f) {
            var e = d && d.entities && d.entities[f.mid], et = (e && e.labels) || {};
            f.didascalie = {};
            Object.keys(et).forEach(function (l) { f.didascalie[l] = A.didascaliaBreve(et[l].value); });
          });
        }).catch(function () { g.forEach(function (f) { f.didascalie = {}; }); });
    }));
  }
  /* la nota da mostrare: [testo, lingua del testo] */
  function notaFoto(f) {
    var l = lingua(), d = f.didascalie || {};
    if (f.fonte === 'iNaturalist') return [f.luogo ? tr('Luogo della foto: {luogo}', { luogo: f.luogo + (f.anno ? ', ' + f.anno : '') }) : '', l];
    if (d[l]) return [d[l], l];
    if (d.en) return [d.en, 'en'];
    for (var k in d) if (d[k]) return [d[k], k];
    return f.descrizione ? [f.descrizione, 'en'] : ['', l];
  }
  function strisciaFoto(s, titolo, lista, gruppo) {
    if (!lista || !lista.length) return '';
    return '<div class="foto-tipo"><p class="foto-tipo-nome">' + A.sicuro(tr(titolo)) + '</p><div class="galleria galleria-riga">' +
      lista.map(function (f, i) {
        return '<button type="button" data-gruppo="' + A.sicuro(gruppo) + '" data-i="' + i + '" aria-label="' + A.sicuro(tr(titolo) + ' – ' + tr('Ingrandisci la fotografia {n}', { n: i + 1 })) + '">' +
          '<img loading="lazy" alt="' + A.sicuro(nome(s) + ' – ' + tr(titolo)) + '" src="' + A.sicuro(f.mini) + '"></button>';
      }).join('') + '</div></div>';
  }
  function caricaFotoSpeciali(s, giro) {
    fotoSpeciali(s).then(function (sp) {
      if (giro !== giroScheda) return;
      var gruppi = {};
      function metti(id, tipi) {
        var box = $(id);
        if (!box) return;
        var h = '';
        tipi.forEach(function (t) { if (sp[t] && sp[t].length) { gruppi[t] = sp[t]; h += strisciaFoto(s, TIPI_FOTO[t], sp[t], t); } });
        box.innerHTML = h;
        Array.prototype.forEach.call(box.querySelectorAll('[data-gruppo]'), function (b) {
          b.addEventListener('click', function () { fotoAperte = gruppi[b.getAttribute('data-gruppo')]; apriLente(Number(b.getAttribute('data-i'))); });
        });
      }
      metti('foto-sesso', ['maschio', 'femmina']);
      metti('foto-eta', ['piccoli', 'uova', 'bruco', 'larva', 'ninfa', 'girino', 'crisalide']);
      metti('foto-colori', ['colori']);
    });
  }
  /* ---------- Video (22/12/2026, richiesta dell'utente) ----------
     Video liberi di Wikimedia Commons: quello indicato da Wikidata (P10), la cartella «Videos of …» della specie
     e, se non basta, la ricerca col nome latino nel titolo. Si scarica solo quando si preme ▶ (preload="none");
     formato WebM, con la copia .mov di Commons per i Safari vecchi. */
  var VIDEOINFO = '&prop=videoinfo&viprop=url|mime|extmetadata|derivatives&viurlwidth=480&viextmetadatafilter=Artist|LicenseShortName|ImageDescription';
  function estraiVideo(d) {
    var pagine = (d && d.query && d.query.pages) || {};
    return Object.keys(pagine).map(function (k) { return pagine[k]; })
      .sort(function (a, b) { return (a.index || 0) - (b.index || 0) || String(a.title).localeCompare(b.title); })
      .map(function (p) {
        var v = p.videoinfo && p.videoinfo[0], m = (v && v.extmetadata) || {};
        if (!v || !/^(video\/|application\/ogg)/.test(v.mime || '') || !/^https:\/\/upload\.wikimedia\.org\//.test(v.url || '')) return null;
        if (/\b(skull|skeleton|museum|specimen|dead|hunting|slaughter|map)\b/i.test(p.title)) return null;
        var der = v.derivatives || [], prendi = function (chiave) {
          var x = der.filter(function (x) { return x.transcodekey === chiave; })[0];
          return x && /^https:\/\/upload\.wikimedia\.org\//.test(x.src) ? x.src : '';
        };
        var webm = prendi('480p.vp9.webm') || prendi('360p.vp9.webm') || prendi('240p.vp9.webm') || (/webm/.test(v.mime) ? v.url : '');
        var mov = prendi('360p.mpeg4.mov');
        if (!webm && !mov) return null;
        return { titolo: p.title.replace(/^File:/, ''), webm: webm, mov: mov, pagina: v.descriptionurl,
          poster: /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(v.thumburl || '') ? v.thumburl : '',
          descrizione: A.didascaliaBreve(m.ImageDescription && m.ImageDescription.value),
          autore: senzaEtichette(m.Artist && m.Artist.value).slice(0, 80), licenza: senzaEtichette(m.LicenseShortName && m.LicenseShortName.value) };
      }).filter(Boolean);
  }
  var videoMemo = {};
  function elencoVideo(s) {
    if (videoMemo[s.id]) return videoMemo[s.id];
    var commons = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*';
    var p10 = chiedi('https://www.wikidata.org/w/api.php?action=wbgetclaims&format=json&origin=*&property=P10&entity=' + s.id).then(function (d) {
      var file = ((d && d.claims && d.claims.P10) || []).map(function (c) { return c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value; }).filter(Boolean).slice(0, 5);
      if (!file.length) return [];
      return chiedi(commons + '&titles=' + encodeURIComponent(file.map(function (f) { return 'File:' + f; }).join('|')) + VIDEOINFO).then(estraiVideo);
    }).catch(function () { return []; });
    var cartella = categoriaCommons(s).then(function (categoria) {
      if (!categoria) return [];
      return sottocategorie(categoria).then(function (sotto) {
        var vc = sotto.filter(function (c) { return /^videos? (of|from) /i.test(c) && !/\b(dead|hunting|museum|zoo keepers?)\b/i.test(c); }).slice(0, 2);
        return Promise.all(vc.map(function (c) {
          return chiedi(commons + '&generator=categorymembers&gcmtype=file&gcmlimit=12&gcmtitle=' + encodeURIComponent('Category:' + c) + VIDEOINFO).then(estraiVideo).catch(function () { return []; });
        })).then(function (l) { return [].concat.apply([], l); });
      });
    }).catch(function () { return []; });
    videoMemo[s.id] = Promise.all([p10, cartella]).then(function (due) {
      var lista = due[0].concat(due[1]);
      if (lista.length >= 3) return lista;
      return chiedi(commons + '&generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch=' + encodeURIComponent('"' + s.lat + '" filetype:video') + VIDEOINFO)
        .then(function (d) {
          return lista.concat(estraiVideo(d).filter(function (v) { return v.titolo.toLowerCase().indexOf(s.lat.toLowerCase()) >= 0; }));
        }).catch(function () { return lista; });
    }).then(function (lista) {
      var visti = {};
      return lista.filter(function (v) { if (visti[v.titolo]) return false; visti[v.titolo] = true; return true; }).slice(0, 4);
    });
    videoMemo[s.id].then(function (l) { if (!l.length) delete videoMemo[s.id]; });
    return videoMemo[s.id];
  }
  function caricaVideo(s, giro) {
    if (s.st === 'EX' || s.st === 'FO') return;   /* gli estinti non hanno video */
    elencoVideo(s).then(function (lista) {
      if (giro !== giroScheda || !lista.length) return;
      var box = $('video-animale');
      if (!box) return;
      box.innerHTML = '<h3>' + A.sicuro(tr('Video')) + '</h3>' + lista.map(function (v) {
        var pagina = /^https:\/\/commons\.wikimedia\.org\//.test(v.pagina || '') ? v.pagina : 'https://commons.wikimedia.org';
        return '<figure class="video-animale"><video controls playsinline preload="none"' + (v.poster ? ' poster="' + A.sicuro(v.poster) + '"' : '') + '>' +
          (v.webm ? '<source src="' + A.sicuro(v.webm) + '" type="video/webm">' : '') + (v.mov ? '<source src="' + A.sicuro(v.mov) + '" type="video/mp4">' : '') +
          '</video><figcaption class="nota">' + (v.descrizione ? '<span class="video-nota">' + A.sicuro(v.descrizione) + '</span><br>' : '') +
          A.sicuro(v.autore || tr('autore non indicato')) + (v.licenza ? ' · ' + A.sicuro(v.licenza) : '') +
          ' · <a target="_blank" rel="noopener" href="' + A.sicuro(pagina) + '">Wikimedia Commons</a></figcaption></figure>';
      }).join('');
      /* la nota del video nella lingua dell'app (le descrizioni di Commons sono quasi sempre in inglese) */
      if (lingua() !== 'en') Array.prototype.forEach.call(box.querySelectorAll('.video-nota'), function (n) {
        traduciPezzo(n.textContent, 'en', lingua()).then(function (t) {
          if (giro === giroScheda && t) n.textContent = t + ' (' + tr('nota tradotta automaticamente') + ')';
        }).catch(function () {});
      });
    });
  }
  function caricaGalleria(s, giro) {
    elencoFoto(s).then(function (lista) {
      if (giro !== giroScheda) return;
      var box = $('galleria');
      lista = lista.slice(0, 30);
      if (!lista.length) { box.innerHTML = '<p class="nota">' + A.sicuro(tr('Non ho trovato altre fotografie libere di questo animale.')) + '</p>'; return; }
      box.innerHTML = '';
      lista.forEach(function (f, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', tr('Ingrandisci la fotografia {n}', { n: i + 1 }));
        b.innerHTML = '<img loading="lazy" alt="' + A.sicuro(nome(s)) + ' – ' + A.sicuro(tr('fotografia {n}', { n: i + 1 })) + '" src="' + A.sicuro(f.mini) + '">';
        b.addEventListener('click', function () { fotoAperte = lista; apriLente(i); });
        box.appendChild(b);
      });
      var nota = document.createElement('p');
      nota.className = 'nota';
      nota.textContent = lista.some(function (f) { return f.fonte === 'iNaturalist'; }) ?
        tr('{n} fotografie da Wikimedia Commons e iNaturalist: tocca per ingrandire e vedere autore e licenza.', { n: lista.length }) :
        tr('{n} fotografie da Wikimedia Commons: tocca per ingrandire e vedere autore e licenza.', { n: lista.length });
      box.appendChild(nota);
    });
  }
  function apriLente(i) {
    fotoIndice = (i + fotoAperte.length) % fotoAperte.length;
    var f = fotoAperte[fotoIndice];
    $('lente-foto').src = f.grande || foto(f.titolo, 1280);
    $('lente-foto').alt = (f.tipo && TIPI_FOTO[f.tipo] ? tr(TIPI_FOTO[f.tipo]) + ' – ' : '') + (notaFoto(f)[0] || f.titolo);
    var crediti = A.sicuro((fotoIndice + 1) + ' / ' + fotoAperte.length) + ' · ' + A.sicuro(f.autore || tr('autore non indicato')) +
      (f.licenza ? ' · ' + A.sicuro(f.licenza) : '') + ' · ' + (f.fonte === 'iNaturalist' ?
        '<a target="_blank" rel="noopener" href="' + A.sicuro(/^https:\/\/www\.inaturalist\.org\//.test(f.pagina || '') ? f.pagina : 'https://www.inaturalist.org') + '">iNaturalist</a>' :
        '<a target="_blank" rel="noopener" href="' + A.sicuro(/^https:\/\/commons\.wikimedia\.org\//.test(f.pagina || '') ? f.pagina : 'https://commons.wikimedia.org') + '">Wikimedia Commons</a>');
    var tipo = f.tipo && TIPI_FOTO[f.tipo] ? tr(TIPI_FOTO[f.tipo]) + (f.forma ? ': ' + f.forma : '') : '';
    function scrivi(nota, tradotta) {
      if (fotoAperte[fotoIndice] !== f || $('lente').hidden) return;
      $('lente-testo').innerHTML = (tipo ? '<strong class="lente-tipo">' + A.sicuro(tipo) + '</strong> ' : '') +
        (nota ? '<span class="lente-nota">' + A.sicuro(nota) + '</span>' + (tradotta ? ' <small>(' + A.sicuro(tr('nota tradotta automaticamente')) + ')</small>' : '') : '') +
        '<br><small>' + crediti + '</small>';
    }
    if ($('lente').hidden) { lenteDa = document.activeElement; $('lente').hidden = false; $('lente-chiudi').focus(); }
    scrivi('', false);
    didascalieCommons([f]).then(function () {
      var n = notaFoto(f);
      scrivi(n[0], false);
      if (n[0] && n[1] !== lingua()) traduciPezzo(n[0], n[1], lingua()).then(function (t) { scrivi(t, true); }).catch(function () {});
    });
  }
  var lenteDa = null;
  function chiudiLente() {
    $('lente').hidden = true; $('lente-foto').removeAttribute('src');
    if (lenteDa && lenteDa.isConnected && lenteDa.focus) lenteDa.focus();
    lenteDa = null;
  }

  /* ---------- Migrazioni ---------- */
  function nomeRotta(r) {
    var s = perLat[r.lat];
    /* in italiano, se l'animale non ha un nome comune nell'elenco, vale quello scritto nella rotta */
    if (lingua() === 'it' && (!s || !s.n[0] || s.n[0] === s.lat)) return r.nome.split(':')[0];
    return s ? nome(s) : r.nome.split(':')[0];
  }
  function sottotitolo(r) { var p = r.nome.split(':'); return p.length > 1 ? p.slice(1).join(':').trim() : ''; }
  /* calcolate una volta sola finché filtri e tipi non cambiano (l'animazione le chiede a ogni fotogramma) */
  var visibiliMemo = { chiave: '', lista: [] };
  function rotteVisibili() {
    var chiave = rotte.length + JSON.stringify(filtriRotte) + JSON.stringify(tipiAccesi);
    if (chiave !== visibiliMemo.chiave) visibiliMemo = { chiave: chiave, lista: rotte.filter(function (r) { return tipiAccesi[r.tipo] && passaFiltri(r); }) };
    return visibiliMemo.lista;
  }
  function passaFiltri(r) {
    var f = filtriRotte, s = perLat[r.lat], km = r.rotta.km / 2;
    if (f.g && (!s || s.g !== f.g)) return false;
    if (f.parte && r.parti.indexOf(f.parte) < 0) return false;
    if (f.mese && !A.inViaggio(r, Number(f.mese))) return false;
    if (f.dist === 'corta' && km >= 1000 || f.dist === 'media' && (km < 1000 || km >= 5000) || f.dist === 'lunga' && km < 5000) return false;
    if (f.sic && r.sic.livello !== f.sic) return false;
    return true;
  }
  function riempiFiltriRotte() {
    function opzioni(id, prima, voci) {
      $(id).innerHTML = '<option value="">' + A.sicuro(prima) + '</option>' + voci.map(function (v) {
        return '<option value="' + A.sicuro(v[0]) + '"' + (String(v[0]) === String(filtriRotte[$(id).getAttribute('data-f')]) ? ' selected' : '') + '>' + A.sicuro(v[1]) + '</option>';
      }).join('');
    }
    var gruppi = {};
    rotte.forEach(function (r) { var s = perLat[r.lat]; if (s) gruppi[s.g] = true; });
    opzioni('rf-gruppo', tr('Tutti i gruppi'), A.GRUPPI.filter(function (g) { return gruppi[g.id]; }).map(function (g) { return [g.id, tr(g.nome)]; }));
    opzioni('rf-parte', tr('Tutto il mondo'), A.PARTI_MONDO.map(function (p) { return [p.id, tr(p.nome)]; }));
    opzioni('rf-mese', tr('Tutto l\'anno'), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (m) { return [m, tr('In viaggio a {mese}', { mese: nomeMese(m) })]; }));
    opzioni('rf-dist', tr('Qualsiasi distanza'), [['corta', tr('Meno di 1.000 km')], ['media', tr('Da 1.000 a 5.000 km')], ['lunga', tr('Più di 5.000 km')]]);
    opzioni('rf-sic', tr('Qualsiasi sicurezza'), [['alta', tr('Molto sicura')], ['buona', tr('Sicura, con qualche mese indicativo')], ['parziale', tr('Da confermare')], ['calcolata', tr('Rotta calcolata')]]);
    var n = Object.keys(filtriRotte).filter(function (k) { return filtriRotte[k]; }).length;
    $('rf-conta').textContent = n ? '(' + n + ')' : '';
  }
  function cambiaFiltriRotte() {
    ['rf-gruppo', 'rf-parte', 'rf-mese', 'rf-dist', 'rf-sic'].forEach(function (id) { filtriRotte[$(id).getAttribute('data-f')] = $(id).value; });
    riempiFiltriRotte(); disegnaElencoRotte(); disegnaRotteSuMappa();
  }

  /* ---------- Il link di una scheda: #rotta=… o #animale=… ---------- */
  function segnaIndirizzo(h) {
    try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch (e) {}
  }
  function leggiIndirizzo() {
    var m = /^#(rotta|animale)=(.+)$/.exec(location.hash || '');
    if (!m) { if (location.hash === '#famiglie' && typeof PerScuola !== 'undefined') apriFoglio(); return; }
    var id;
    try { id = decodeURIComponent(m[2]); } catch (e) { return; }   /* link rovinato: si ignora */
    if (m[1] === 'rotta' && rottaPerId[id]) { impostaModo('migrazioni'); apriRotta(rottaPerId[id], true); }
    else if (m[1] === 'animale' && perId[id]) { impostaModo('specie'); apriSpecie(perId[id], true); }
  }
  window.addEventListener('hashchange', leggiIndirizzo); var apriFoglio = function () { apriFonti(PerScuola.foglio({ atlante: tr('Atlante della Fauna'), indirizzo: 'https://stefanokohtao.github.io/atlante-fauna/', dice: ['posizione', 'ricerca', 'traduttore', 'ia'] }, tr)); $('scheda-corpo').querySelector('.foglio-stampa').onclick = function () { PerScuola.stampa(); }; };   /* «Foglio per la scuola e le famiglie», pezzo comune (per_scuola.js): in «dice» solo ciò che è vero per la Fauna */
  function bottoneCondividi(h) {
    return '<div class="azioni"><button type="button" class="bottone-piccolo" data-condividi="' + A.sicuro(h) + '">🔗 ' + A.sicuro(tr('Condividi il link')) + '</button>' +
      '<a class="bottone-piccolo" data-segnala="' + A.sicuro(h) + '">✉️ ' + A.sicuro(tr('Segnala un errore')) + '</a></div>';
  }
  /* «Segnala un errore»: apre una mail già pronta, con il nome e il link della scheda. Dal 23/12/2026 (richiesta di Stefano)
     l'indirizzo è quello comune a tutti gli atlanti, non più il Gmail personale. */
  /* ---------- Fonti e licenze (Metodo Atlanti, punto 29): nome, indirizzo, licenza. Il dettaglio sta in LICENZE.md ---------- */
  var CREDITI = CREDITI_FAUNA;   /* l'elenco sta in crediti.js */
  function bloccoMiei(s) {
    var m = miei[s.id] || {};
    return '<div class="miei">' +
      '<button type="button" class="bottone-piccolo" data-mio="p" aria-pressed="' + !!m.p + '">' + A.sicuro(tr('⭐ Preferito')) + '</button> ' +
      '<button type="button" class="bottone-piccolo" data-mio="v" aria-pressed="' + !!m.v + '">' + A.sicuro(tr('👁 L\'ho visto')) + '</button> ' +
      '<label class="miei-data"' + (m.v ? '' : ' hidden') + '>' + A.sicuro(tr('il giorno')) + ' <input type="date" data-mio-data value="' + A.sicuro(m.v || '') + '" max="' + oggiISO() + '" min="1900-01-01"></label>' +
      '<details class="miei-note"' + (m.n ? ' open' : '') + '><summary>' + A.sicuro(tr('📝 Le mie note')) + '</summary>' +
      '<textarea data-mio-nota maxlength="' + A.MAX_NOTA + '" rows="3" aria-label="' + A.sicuro(tr('📝 Le mie note')) + '">' + A.sicuro(m.n || '') + '</textarea></details>' +
      '<p class="nota">' + A.sicuro(tr('Restano solo su questo dispositivo: non vengono mandati a nessuno.')) + '</p></div>';
  }
  function collegaMiei(s) {
    var box = $('scheda-corpo').querySelector('.miei'); if (!box) return;
    function cambia(f) { var m = miei[s.id] || {}; f(m); if (m.p || m.v || m.n) miei[s.id] = m; else delete miei[s.id]; salvaMiei(); if (filtri.miei) aggiorna(); }
    box.querySelectorAll('[data-mio]').forEach(function (b) {
      b.addEventListener('click', function () {
        var x = b.getAttribute('data-mio');
        cambia(function (m) {
          if (x === 'p') { if (m.p) delete m.p; else m.p = 1; }
          else { if (m.v) delete m.v; else m.v = oggiISO(); }
          b.setAttribute('aria-pressed', String(!!m[x]));
          if (x === 'v') { box.querySelector('.miei-data').hidden = !m.v; box.querySelector('[data-mio-data]').value = m.v || ''; }
        });
      });
    });
    box.querySelector('[data-mio-data]').addEventListener('change', function () {
      var d = this.value; if (!A.dataValida(d)) return;
      cambia(function (m) { m.v = d; });
    });
    var attesa = null, nota = box.querySelector('[data-mio-nota]');
    nota.addEventListener('input', function () {
      clearTimeout(attesa);
      attesa = setTimeout(function () { cambia(function (m) { var t = nota.value.slice(0, A.MAX_NOTA); if (t.trim()) m.n = t; else delete m.n; }); }, 400);
    });
  }
  function contaMiei() {
    var q = { p: 0, v: 0, n: 0 };
    Object.keys(miei).forEach(function (id) { if (!perId[id]) return; ['p', 'v', 'n'].forEach(function (x) { if (miei[id][x]) q[x]++; }); });
    var el = $('miei-conta'); if (el) el.textContent = tr('{p} preferiti · {v} visti · {n} con note', { p: L.numero(q.p), v: L.numero(q.v), n: L.numero(q.n) });
  }
  var ricordi = null, grandezzaTesto = null, adesso = null, percorsi = null;   // «I miei ricordi» (ricordi.js), «Aa» (testo.js)
  function importaMiei(file) {
    if (!file || file.size > 5 * 1024 * 1024) { alert(tr('Questo file non contiene animali dell\'Atlante.')); return; }
    var r = new FileReader();
    r.onload = function () {
      var x = null; try { x = JSON.parse(r.result); } catch (e) {}
      var nuovi = A.pulisciMiei(x && x.miei ? x.miei : x, function (id) { return !!perId[id]; });
      var n = Object.keys(nuovi).length;
      if (!n) { alert(tr('Questo file non contiene animali dell\'Atlante.')); return; }
      miei = A.unisciMiei(miei, nuovi); salvaMiei(); aggiorna();
      if (scelta && scelta.pieno) disegnaScheda(scelta);
      alert(tr('Caricati {n} animali dal file.', { n: L.numero(n) }));
    };
    r.readAsText(file);
  }

  /* gli animali mostrati che hanno lo stesso identico punto (spesso il centro di un'isola o di un paese) */
  function nelloStessoPunto(s) {
    return visibili.filter(function (x) { return x.la === s.la && x.lon === s.lon; });
  }
  function apriElencoPunto(lista) {
    fermaGiro();
    apriComandi(false);
    $('scheda').hidden = false; document.getElementById('app').classList.add('con-scheda'); $('scheda').scrollTop = 0;
    document.getElementById('app').classList.remove('pannello-aperto');
    giroScheda++; scelta = null; rottaScelta = null; vistaScheda = null;
    segnaIndirizzo('');
    var primo = lista[0];
    quandoPronta(function () {
      togliOsservazioni();
      if (typeof Omonimi !== 'undefined') Omonimi.togli(mappa);
      mappa.getSource('scelto').setData({ type: 'FeatureCollection', features: [
        { type: 'Feature', geometry: { type: 'Point', coordinates: [primo.lon, primo.la] }, properties: { g: primo.g } }] });
      mappa.getSource('rotta-scelta').setData(vuoto());
      mappa.getSource('tappe').setData(vuoto());
    });
    var mostrati = lista.slice(0, 200);
    $('scheda-corpo').innerHTML = '<h2 class="scheda-titolo">' + A.sicuro(tr('{n} animali in questo punto', { n: L.numero(lista.length) })) + '</h2>' +
      '<p class="nota">' + A.sicuro(tr('Hanno lo stesso punto sulla mappa: toccane uno per aprire la sua scheda.')) + '</p><ul class="elenco elenco-punto"></ul>' +
      (lista.length > mostrati.length ? '<p class="nota">' + A.sicuro(tr('…e altri {n}: scrivi un nome per trovarli.', { n: L.numero(lista.length - mostrati.length) })) + '</p>' : '');
    var ul = $('scheda-corpo').querySelector('.elenco-punto');
    mostrati.forEach(function (s) {
      var li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.className = 'voce'; b.innerHTML = voceAnimale(s, {});
      b.addEventListener('click', function () { apriSpecie(s, false); });
      li.appendChild(b); ul.appendChild(li);
    });
  }

  function apriFonti(h) {
    fermaGiro();
    $('scheda').hidden = false; document.getElementById('app').classList.add('con-scheda'); $('scheda').scrollTop = 0;
    document.getElementById('app').classList.remove('pannello-aperto');
    giroScheda++; scelta = null; vistaScheda = null;
    if (typeof h === 'string') { $('scheda-corpo').innerHTML = h; return; }   /* un pannello di un altro file (tratti.js) */
    $('scheda-corpo').innerHTML = '<h2 class="scheda-titolo">' + A.sicuro(tr('Fonti e licenze')) + '</h2>' +
      '<p>' + A.sicuro(tr('Da dove vengono i dati, le mappe e i programmi dell\'Atlante, con la licenza di ognuno.')) + '</p><ul class="crediti">' +
      CREDITI.map(function (c) {
        return '<li><a href="' + A.sicuro(c[1]) + '" target="_blank" rel="noopener">' + A.sicuro(c[0]) + '</a> — ' + A.sicuro(c[2] === '*' ? tr('licenza di ogni file') : c[2] === 'USO' ? tr('condizioni d\'uso del sito') : c[2].replace('PD', tr('pubblico dominio')).replace('NCM', tr('servizio gratuito solo per uso non commerciale'))) + (typeof PerScuola !== 'undefined' ? PerScuola.riuso(c[3], tr) : '') + '</li>';
      }).join('') + '</ul><p class="nota">' + A.sicuro(tr('Foto, versi e video: autore e licenza sono scritti accanto a ogni file.')) + '</p>';
  }

  function indirizzoSegnalazioni() { return ['earthandbeyond.problems', 'gmail.com'].join('@'); }
  function mailSegnalazione(titolo, link) {
    var oggetto = tr('Errore nell\'Atlante: {nome}', { nome: titolo });
    var corpo = tr('Scheda') + ': ' + titolo + '\n' + link + '\n' + tr('Lingua dell\'app') + ': ' + L.NOMI_LINGUE[lingua()] + '\n\n' + tr('Che cosa è sbagliato?') + '\n\n';
    return 'mailto:' + indirizzoSegnalazioni() + '?subject=' + encodeURIComponent(oggetto) + '&body=' + encodeURIComponent(corpo);
  }
  function collegaCondividi(radice, titolo) {
    Array.prototype.forEach.call(radice.querySelectorAll('[data-segnala]'), function (b) {
      b.href = mailSegnalazione(titolo, location.origin + location.pathname + '#' + b.getAttribute('data-segnala'));
    });
    Array.prototype.forEach.call(radice.querySelectorAll('[data-condividi]'), function (b) {
      b.addEventListener('click', function () {
        var u = location.origin + location.pathname + '#' + b.getAttribute('data-condividi');
        if (navigator.share) { navigator.share({ title: titolo, url: u }).catch(function () {}); return; }
        var fatto = function () { b.textContent = '✓ ' + tr('Link copiato'); };
        if (navigator.clipboard) navigator.clipboard.writeText(u).then(fatto, function () { b.insertAdjacentHTML('afterend', '<p class="nota">' + A.sicuro(u) + '</p>'); });
        else b.insertAdjacentHTML('afterend', '<p class="nota">' + A.sicuro(u) + '</p>');
      });
    });
  }

  /* ---------- Il verso dell'animale (Wikidata P51, file liberi di Wikimedia Commons) ---------- */
  /* 22/12/2026 (richiesta dell'utente: i versi anche degli animali poco noti): se l'animale non ha il verso in dati/versi.json,
     la scheda lo cerca subito su Wikimedia Commons (file audio col nome latino nel titolo, licenze libere) e fra le osservazioni
     di iNaturalist «di qualità da ricerca» con registrazione a licenza Creative Commons. Al massimo 3 registrazioni. */
  var versiCercati = {}, numeroVerso = 0;
  function versiCommons(lat) {
    return chiedi('https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=15&gsrsearch=' +
      encodeURIComponent('"' + lat + '" filetype:audio') + '&prop=videoinfo&viprop=url|mime|extmetadata|derivatives&viextmetadatafilter=Artist|LicenseShortName|Attribution')
      .then(function (d) {
        var pagine = (d && d.query && d.query.pages) || {};
        return Object.keys(pagine).map(function (k) { return pagine[k]; })
          .sort(function (a, b) { return (a.index || 0) - (b.index || 0); })
          .map(function (p) {
            var v = p.videoinfo && p.videoinfo[0], m = (v && v.extmetadata) || {};
            if (!v || !/^audio\//.test(v.mime || '') || p.title.toLowerCase().indexOf(lat.toLowerCase()) < 0) return null;
            var lic = senzaEtichette(m.LicenseShortName && m.LicenseShortName.value);
            if (!/^(cc by|cc-by|cc0|public domain)/i.test(lic) || /\b(nc|nd)\b/i.test(lic)) return null;
            var mp3 = (v.derivatives || []).filter(function (x) { return /^audio\/mpeg/.test(x.type || ''); })[0];
            if (!/^https:\/\/upload\.wikimedia\.org\//.test(v.url || '')) return null;
            var autore = senzaEtichette((m.Artist && m.Artist.value) || (m.Attribution && m.Attribution.value)).slice(0, 80);
            if (/^cc[ -]by/i.test(lic) && (!autore || /unknown|sconosciuto/i.test(autore))) return null;   /* CC BY chiede l'autore (regola comune dei versi) */
            return { u: v.url, m: v.mime === 'audio/mpeg' ? '' : (mp3 && /^https:\/\/upload\.wikimedia\.org\//.test(mp3.src) ? mp3.src : ''), p: v.descriptionurl,
              a: autore, l: lic, fonte: 'Wikimedia Commons' };
          }).filter(Boolean);
      }).catch(function () { return []; });
  }
  function versiINat(lat) {
    var s = perLat[lat] || { id: lat, lat: lat };
    return taxonINat(s).then(function (id) {
      if (!id) return [];
      return chiedi(INAT + 'observations?taxon_id=' + id + '&sounds=true&quality_grade=research&order_by=votes&per_page=10' +
        '&sound_license=cc-by,cc-by-sa,cc0').then(function (d) {   /* solo licenze libere anche per la vendita, come in versi_commons.py */
        var out = [];
        ((d && d.results) || []).forEach(function (o) {
          var nomeT = (o.taxon && o.taxon.name) || '';
          if (nomeT !== lat && nomeT.indexOf(lat + ' ') !== 0) return;
          (o.sounds || []).some(function (x) {   /* una sola registrazione per osservazione, per sentire animali diversi */
            if (!x.license_code || !/^https:\/\/static\.inaturalist\.org\/sounds\/\d+\.(mp3|m4a|wav)\b/.test(x.file_url || '')) return false;
            out.push({ u: x.file_url, m: '', p: 'https://www.inaturalist.org/observations/' + o.id, l: licenzaINat(x.license_code), fonte: 'iNaturalist',
              a: String(x.attribution || '').replace(/^\(c\)\s*/, '').replace(/,?\s*(some|no|all) rights reserved.*$/i, '').slice(0, 80),
              luogo: String(o.place_guess || '').slice(0, 100) });
            return true;
          });
        });
        return out;
      });
    }).catch(function () { return []; });
  }
  function cercaVersi(lat) {
    if (!versiCercati[lat]) versiCercati[lat] = Promise.all([versiCommons(lat), versiINat(lat)]).then(function (due) {
      return due[0].slice(0, 2).concat(due[1]).slice(0, 3);
    });
    versiCercati[lat].then(function (l) { if (!l.length) delete versiCercati[lat]; });
    return versiCercati[lat];
  }
  function lettoreVerso(v) {
    var pagina = v.fonte === 'iNaturalist' ? (/^https:\/\/www\.inaturalist\.org\//.test(v.p || '') ? v.p : 'https://www.inaturalist.org') :
      (/^https:\/\/commons\.wikimedia\.org\//.test(v.p || '') ? v.p : 'https://commons.wikimedia.org');
    return '<audio class="verso" controls preload="none">' + (v.m ? '<source src="' + A.sicuro(v.m) + '" type="audio/mpeg">' : '') +
      '<source src="' + A.sicuro(v.u) + '"></audio><p class="nota">' + A.sicuro(tr('Registrazione')) + ': ' + A.sicuro(v.a || tr('autore non indicato')) +
      (v.l ? ' · ' + A.sicuro(v.l) : '') + (v.luogo ? ' · ' + A.sicuro(v.luogo) : '') +
      ' · <a target="_blank" rel="noopener" href="' + A.sicuro(pagina) + '">' + A.sicuro(v.fonte || 'Wikimedia Commons') + '</a></p>';
  }
  var versiPronti = false;
  function bloccoVerso(lat) {
    if (!versiPronti) return '<div class="verso-in-attesa" data-lat="' + A.sicuro(lat) + '"></div>';
    var v = versi[lat];
    if (!v || !v.length) {
      var s = perLat[lat];
      if (!s || s.st === 'EX' || s.st === 'FO') return '';   /* gli estinti non hanno registrazioni */
      var id = 'verso-' + (++numeroVerso);
      setTimeout(function () {
        cercaVersi(lat).then(function (lista) {
          var box = document.getElementById(id);
          if (!box || !lista.length) return;
          box.innerHTML = '<h3>' + A.sicuro(tr('Il verso')) + '</h3>' + lista.map(lettoreVerso).join('');
        });
      }, 0);
      return '<div id="' + id + '"></div>';
    }
    /* dati/versi.json è il file comune con le Immersioni (strumenti/versi_commons.py): fino a 3 registrazioni, la copia MP3 per prima (iPhone) */
    return '<h3>' + A.sicuro(tr('Il verso')) + '</h3>' + v.map(function (x) {
      var pagina = /^https:\/\/commons\.wikimedia\.org\//.test(x.pagina || '') ? x.pagina : 'https://commons.wikimedia.org';
      return '<audio class="verso" controls preload="none">' + (x.src || []).filter(function (f) { return /^https:\/\//.test(f.url); }).map(function (f) {
        return '<source src="' + A.sicuro(f.url) + '"' + (f.tipo ? ' type="' + A.sicuro(f.tipo) + '"' : '') + '>'; }).join('') + '</audio>' +
        '<p class="nota">' + A.sicuro(tr('Registrazione')) + ': ' + A.sicuro(x.autore || tr('autore non indicato')) + (x.licenza ? ' · ' + A.sicuro(x.licenza) : '') +
        ' · <a target="_blank" rel="noopener" href="' + A.sicuro(pagina) + '">' + A.sicuro(x.fonte || 'Wikimedia Commons') + '</a></p>';
    }).join('');
  }

  /* ---------- Rotte a confronto ---------- */
  function disegnaConfronto() {
    aConfronto = aConfronto.filter(function (id) { return rottaPerId[id]; });
    $('confronto-box').hidden = !aConfronto.length;
    $('confronto-lista').innerHTML = aConfronto.map(function (id, i) {
      var r = rottaPerId[id];
      return '<li><i style="background:' + COLORI_CONFRONTO[i] + '"></i><button type="button" class="bottone-testo" data-apri="' + A.sicuro(id) + '">' + A.sicuro(nomeRotta(r)) +
        '</button> <small>' + it(sottotitolo(r), null, nomiAnimale(r)) + '</small> <button type="button" class="togli" data-togli="' + A.sicuro(id) + '" aria-label="' + A.sicuro(tr('Togli dal confronto')) + '">×</button></li>';
    }).join('');
    Array.prototype.forEach.call($('confronto-lista').querySelectorAll('[data-apri]'), function (b) {
      b.addEventListener('click', function () { apriRotta(rottaPerId[b.getAttribute('data-apri')], true); });
    });
    Array.prototype.forEach.call($('confronto-lista').querySelectorAll('[data-togli]'), function (b) {
      b.addEventListener('click', function () { cambiaConfronto(b.getAttribute('data-togli'), false); });
    });
    traduciElementi($('confronto-lista'));
    quandoPronta(function () {
      mappa.getSource('confronto').setData({ type: 'FeatureCollection', features: aConfronto.map(function (id, i) {
        return { type: 'Feature', geometry: { type: 'LineString', coordinates: rottaPerId[id].linea }, properties: { colore: COLORI_CONFRONTO[i] } };
      }) });
    });
  }
  function cambiaConfronto(id, metti) {
    aConfronto = aConfronto.filter(function (x) { return x !== id; });
    if (metti) { aConfronto.push(id); if (aConfronto.length > COLORI_CONFRONTO.length) aConfronto.shift(); }
    disegnaConfronto();
    if (rottaScelta && rottaScelta.id === id) apriRotta(rottaScelta, false);
  }
  function inquadraConfronto() {
    if (!aConfronto.length) return;
    var o = Infinity, e = -Infinity, s = Infinity, n = -Infinity;
    aConfronto.forEach(function (id) { var q = A.riquadro(rottaPerId[id].rotta); o = Math.min(o, q[0][0]); s = Math.min(s, q[0][1]); e = Math.max(e, q[1][0]); n = Math.max(n, q[1][1]); });
    inquadra([[o, s], [e, n]], 8);
  }

  /* ---------- Schede senza animale: «chi passa da qui», storie vere ---------- */
  function apriSchedaLibera(tipo) {
    if (!restoPronto) { restoPromessa.then(function () { apriSchedaLibera(tipo); }); return; }   /* «chi passa» usa foto e paesi */
    fermaGiro();
    scelta = null; rottaScelta = null; vistaScheda = tipo;
    giroScheda++;
    togliOsservazioni();
    $('scheda').hidden = false;
    document.getElementById('app').classList.add('con-scheda');
    $('scheda').scrollTop = 0;
    document.getElementById('app').classList.remove('pannello-aperto');
    segnaIndirizzo('');
    quandoPronta(function () {
      ['scelto', 'rotta-scelta', 'tappe'].forEach(function (id) { mappa.getSource(id).setData(vuoto()); });
      if (tipo !== 'qui') mappa.getSource('qui').setData(vuoto());
      aggiornaAnimali();
    });
  }
  function voceRotta(r, extra) {
    return '<li><button type="button" data-apri="' + A.sicuro(r.id) + '">' + miniatura(perLat[r.lat]) + '<span><strong>' + A.sicuro(nomeRotta(r)) + '</strong><small>' +
      it(sottotitolo(r), null, nomiAnimale(r)) + '</small>' + (extra ? '<small>' + extra + '</small>' : '') + '</span></button></li>';
  }
  function collegaApri(radice) {
    Array.prototype.forEach.call(radice.querySelectorAll('[data-apri]'), function (b) {
      b.addEventListener('click', function () { apriRotta(rottaPerId[b.getAttribute('data-apri')], true); });
    });
  }
  function impostaCercaQui(si) {
    cercaQui = si;
    $('chi-passa').classList.toggle('acceso', si);
    $('chi-passa').setAttribute('aria-pressed', String(si));
    $('nota-qui').hidden = !si;
    if (mappa) mappa.getCanvas().style.cursor = si ? 'crosshair' : '';
  }
  function mostraChiPassa(lon, lat) {
    quiPunto = [lon, lat];
    gioca(false);
    apriSchedaLibera('qui');
    quandoPronta(function () {
      mappa.getSource('qui').setData({ type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: quiPunto }, properties: {} }] });
    });
    disegnaChiPassa();
  }
  function disegnaChiPassa() {
    var m = Math.floor(mese);
    quiMese = m;
    var RAGGIO = 500, lista = A.chiPassa(rotteVisibili(), quiPunto[0], quiPunto[1], m, RAGGIO);
    var h = '<p class="etichetta" style="color:#7f5800">' + A.sicuro(tr('Chi passa da qui?')) + '</p>';
    h += '<div class="mese-qui"><button type="button" class="bottone-piccolo" data-passo="-1" aria-label="' + A.sicuro(tr('Mese prima')) + '">‹</button><h2 class="scheda-titolo">' +
      A.sicuro(nomeMese(m)) + '</h2><button type="button" class="bottone-piccolo" data-passo="1" aria-label="' + A.sicuro(tr('Mese dopo')) + '">›</button></div>';
    h += '<p class="nota">' + A.sicuro(tr('Gli animali che in questo mese passano a meno di {n} km dal punto che hai toccato, secondo le rotte dell\'Atlante (con i filtri scelti).', { n: RAGGIO })) + '</p>';
    if (!lista.length) h += '<p>' + A.sicuro(tr('In questo mese nessuna rotta dell\'Atlante passa qui vicino. Prova un altro mese o un altro punto.')) + '</p>';
    else h += '<ul class="elenco elenco-scheda">' + lista.map(function (x) { return voceRotta(x.r, A.sicuro(tr('a circa {n} km', { n: x.km.toLocaleString(L.locale()) }))); }).join('') + '</ul>';
    if (voceScheda) voceScheda.ferma(); $('scheda-corpo').innerHTML = h;
    Array.prototype.forEach.call($('scheda-corpo').querySelectorAll('[data-passo]'), function (b) {
      b.addEventListener('click', function () { gioca(false); impostaMese((m + Number(b.getAttribute('data-passo')) + 11) % 12 + 1); });
    });
    collegaApri($('scheda-corpo'));
    traduciElementi($('scheda-corpo'));
  }
  /* «Uccelli qui in questo mese» (uccelli_mese.js): le segnalazioni raccolte da GBIF con licenza CC0 o CC BY in un riquadro di circa 100 km
     intorno al centro della mappa. Si chiede dal dispositivo, al momento: senza rete lo dice. */
  var uccelliQui = null, chiaviUccelli = null;
  function apriUccelli(m, punto) {
    if (typeof UccelliMese === 'undefined' || !mappa) return;
    apriSchedaLibera('uccelli');
    if (!m) m = new Date().getMonth() + 1;
    if (!punto) { var c = mappa.getCenter().wrap(); punto = [c.lng, c.lat]; }
    uccelliQui = { m: m, punto: punto };
    var q = UccelliMese.riquadro(punto[0], punto[1], 100), giro = giroScheda;
    quandoPronta(function () { mappa.getSource('qui').setData({ type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: punto }, properties: {} }] }); });
    var testa = '<p class="etichetta" style="color:#7f5800">' + A.sicuro(tr('Uccelli qui in questo mese')) + '</p>' +
      '<div class="mese-qui"><button type="button" class="bottone-piccolo" data-passo="-1" aria-label="' + A.sicuro(tr('Mese prima')) + '">‹</button><h2 class="scheda-titolo">' +
      A.sicuro(nomeMese(m)) + '</h2><button type="button" class="bottone-piccolo" data-passo="1" aria-label="' + A.sicuro(tr('Mese dopo')) + '">›</button></div>' +
      '<p class="nota">' + A.sicuro(tr('Gli uccelli segnalati più volte in questo mese entro circa 50 km dal centro della mappa (il punto segnato). Si contano le segnalazioni di tutti gli anni, non gli animali: un uccello facile da vedere ne ha di più.')) + '</p>';
    var coda = '<p class="nota fonte">' + A.sicuro(tr('Fonti:')) + ' <a target="_blank" rel="noopener" href="' + A.sicuro(UccelliMese.pagina(q, m)) + '">GBIF.org</a> · ' +
      A.sicuro(tr('solo raccolte con licenza CC0 o CC BY, in gran parte')) + ' <a target="_blank" rel="noopener" href="' + UccelliMese.EOD + '">eBird Observation Dataset</a> (Cornell Lab of Ornithology, CC BY 4.0)</p>';
    function scrivi(corpo) {
      if (giro !== giroScheda) return;
      if (voceScheda) voceScheda.ferma(); $('scheda-corpo').innerHTML = testa + corpo + coda;
      Array.prototype.forEach.call($('scheda-corpo').querySelectorAll('[data-passo]'), function (b) {
        b.addEventListener('click', function () { apriUccelli((m + Number(b.getAttribute('data-passo')) + 11) % 12 + 1, punto); });
      });
      collegaSchede($('scheda-corpo'));
    }
    scrivi('<p class="nota">' + A.sicuro(tr('Sto chiedendo a GBIF…')) + '</p>');
    if (!chiaviUccelli) { chiaviUccelli = leggi(dato('uccelli_gbif.json')); chiaviUccelli.catch(function () { chiaviUccelli = null; }); }
    Promise.all([chiaviUccelli, leggi(UccelliMese.indirizzo(q, m, 80), 20000)]).then(function (x) {
      var e = UccelliMese.abbina(x[1], x[0]), lista = e.lista.filter(function (v) { return perId[v.id]; });
      if (!lista.length) { scrivi('<p>' + A.sicuro(tr('Nessuna segnalazione di uccelli qui in questo mese. Prova un altro mese o sposta la mappa.')) + '</p>'); return; }
      scrivi('<ul class="elenco elenco-scheda">' + lista.map(function (v) {
        var s = perId[v.id];
        return '<li><button type="button" class="voce" data-vai="' + A.sicuro(s.lat) + '">' + voceAnimale(s, { senzaGruppo: true }) +
          '<span class="distanza">' + A.sicuro(tr('{n} segnalazioni', { n: L.numero(v.n) })) + '</span></button></li>';
      }).join('') + '</ul>' + (e.altre ? '<p class="nota">' + A.sicuro(tr('Fra i più segnalati ce ne sono altri {n} che l\'Atlante non ha ancora.', { n: e.altre })) + '</p>' : ''));
    }).catch(function () {
      scrivi('<p>' + A.sicuro(tr('GBIF non risponde o manca la rete. Riprova fra poco.')) + '</p>');
    });
  }
  function apriStorie() {
    apriSchedaLibera('storie');
    var h = '<p class="etichetta" style="color:#7f5800">' + A.sicuro(tr('Storie vere')) + '</p><h2 class="scheda-titolo">' + A.sicuro(tr('Animali seguiti davvero')) + '</h2>';
    h += '<p class="nota">' + A.sicuro(tr('Viaggi di singoli animali raccontati negli studi citati dall\'Atlante. Premi «Segui il viaggio» per vederlo sulla mappa.')) + '</p>';
    storie.forEach(function (x) {
      var r = rottaPerId[x.r];
      if (!r) return;
      h += '<div class="storia">' + miniatura(perLat[r.lat]) + '<div><h3>' + it(x.t, null, nomiAnimale(r)) + '</h3><p>' + it(x.x, null, nomiAnimale(r)) + '</p><button type="button" class="bottone-piccolo" data-storia="' +
        A.sicuro(x.r) + '">▶ ' + A.sicuro(tr('Segui il viaggio')) + '</button></div></div>';
    });
    if (voceScheda) voceScheda.ferma(); $('scheda-corpo').innerHTML = h;
    Array.prototype.forEach.call($('scheda-corpo').querySelectorAll('[data-storia]'), function (b) {
      b.addEventListener('click', function () {
        apriRotta(rottaPerId[b.getAttribute('data-storia')], true);
        if (!inMoto) gioca(true);
        /* viaggi.js smette di seguire quando cambia la rotta scelta (al fotogramma dopo): si comincia a seguire subito dopo l'inquadratura */
        var giro = giroScheda;
        setTimeout(function () { if (giro === giroScheda && $('segui') && !Viaggi.inSeguito()) $('segui').click(); }, pocoMovimento ? 100 : 1900);
      });
    });
    traduciElementi($('scheda-corpo'));
  }
  function disegnaRotteSuMappa() {
    if (!pronta) return;
    mappa.getSource('rotte').setData({ type: 'FeatureCollection', features: rotteVisibili().map(function (r) {
      return { type: 'Feature', geometry: { type: 'LineString', coordinates: r.linea }, properties: { id: r.id, tipo: r.tipo, nome: nomeRotta(r) } };
    }) });
    var visibile = modo === 'migrazioni' ? 'visible' : 'none';
    ['rotte-ombra', 'rotte', 'rotte-tocco', 'confronto-ombra', 'confronto', 'qui'].forEach(function (id) { mappa.setLayoutProperty(id, 'visibility', visibile); });
    ['gruppi', 'gruppi-numero', 'punti', 'punti-nomi'].forEach(function (id) { mappa.setLayoutProperty(id, 'visibility', modo === 'specie' ? 'visible' : 'none'); });
    aggiornaAnimali();
  }
  /* Gli animali in viaggio li disegna viaggi.js, fotogramma per fotogramma. */
  function aggiornaAnimali() {
    if (!pronta) return;
    mappa.setPaintProperty('rotte', 'line-opacity', rottaScelta ? 0.07 : 0.22);
    mappa.setPaintProperty('rotte-ombra', 'line-opacity', rottaScelta ? 0 : 0.35);
    Viaggi.aggiorna();
  }
  function preparaViaggi() {
    Viaggi.prepara(mappa, {
      rotte: function () { return modo === 'migrazioni' ? rotteVisibili() : (rottaScelta ? [rottaScelta] : []); },
      scelta: function () { return rottaScelta; },
      mese: function () { return mese; },
      nome: nomeRotta,
      piana: function () { return $('vista-piana').getAttribute('aria-pressed') === 'true'; },
      cambiaSegui: function (si) { var b = document.getElementById('segui'); if (b) b.setAttribute('aria-pressed', String(si)); }
    });
    mappa.on('click', function (e) {
      if (giochi && giochi.inCaccia()) return;   /* caccia sul globo: il tocco è la risposta, non apre schede */
      if (e.originalEvent && e.originalEvent.qui) return;
      var r = Viaggi.sotto(e.point.x, e.point.y);
      if (r) { e.originalEvent.viaggio = true; apriRotta(r, false); }
    });
    mappa.on('mousemove', function (e) { if (Viaggi.quanti() && Viaggi.sotto(e.point.x, e.point.y)) mappa.getCanvas().style.cursor = 'pointer'; });
  }
  function impostaMese(m, daCursore) {
    mese = m >= 13 ? m - 12 : m;
    if (!daCursore) $('mese').value = String(mese);
    $('mese-nome').textContent = nomeMese(mese);
    aggiornaAnimali();
    if (rottaScelta) segnaTappa();
    if (vistaScheda === 'qui' && quiPunto && !$('scheda').hidden && Math.floor(mese) !== quiMese) { quiMese = Math.floor(mese); disegnaChiPassa(); }
  }
  var quiMese = 0;
  /* quanto corre il tempo: si sceglie dal calendario e resta ricordato per la volta dopo */
  var velocita = 1;
  try { velocita = Number(localStorage.getItem('fau-velocita')) || 1; } catch (e) {}
  if ([0.25, 0.5, 1, 2].indexOf(velocita) < 0) velocita = 1;
  $('velocita').value = String(velocita);
  $('velocita').addEventListener('change', function () {
    velocita = Number($('velocita').value) || 1;
    try { localStorage.setItem('fau-velocita', String(velocita)); } catch (e) {}
  });
  function gioca(avvia) {
    if (inMoto) { cancelAnimationFrame(inMoto); inMoto = null; }
    $('gioca').textContent = avvia ? '❚❚' : '▶';
    $('gioca').setAttribute('aria-pressed', String(!!avvia));
    if (!avvia) return;
    var prima = 0;
    function passo(ora) {
      inMoto = requestAnimationFrame(passo);
      var dt = prima ? Math.min(ora - prima, 400) : 16;
      prima = ora;
      impostaMese(mese + dt * velocita / (rottaScelta ? 3400 : 2600));     // a velocità normale un anno in mezzo minuto; un po' più piano se si guarda un animale solo
    }
    inMoto = requestAnimationFrame(passo);
  }

  function disegnaTipi() {
    $('tipi-rotta').innerHTML = '';
    A.TIPI_ROTTA.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (tipiAccesi[t.id] ? ' attivo' : '');
      b.setAttribute('aria-pressed', String(tipiAccesi[t.id]));
      b.innerHTML = '<i style="background:' + t.colore + '"></i>' + A.sicuro(tr(t.nome));
      b.addEventListener('click', function () {
        tipiAccesi[t.id] = !tipiAccesi[t.id];
        if (!tipiAccesi.aria && !tipiAccesi.acqua && !tipiAccesi.terra) tipiAccesi = { aria: true, acqua: true, terra: true };
        disegnaTipi(); disegnaElencoRotte(); disegnaRotteSuMappa();
      });
      $('tipi-rotta').appendChild(b);
    });
  }
  function disegnaElencoRotte() {
    var ul = $('elenco-rotte'), lista = rotteVisibili();
    ul.innerHTML = '';
    $('conta-rotte').textContent = lista.length;
    lista.slice().sort(function (a, b) { return nomeRotta(a).localeCompare(nomeRotta(b), L.locale()); }).forEach(function (r) {
      var s = perLat[r.lat], li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = miniatura(s) +
        '<span><strong>' + A.sicuro(nomeRotta(r)) + '</strong><small>' + it(sottotitolo(r), null, nomiAnimale(r)) + '</small><small><i style="background:' +
        A.TIPI_ROTTA.filter(function (t) { return t.id === r.tipo; })[0].colore + '"></i> ' + it(r.km) + '</small></span>';
      b.addEventListener('click', function () { apriRotta(r, true); });
      li.appendChild(b); ul.appendChild(li);
    });
    traduciElementi(ul);
  }

  function segnaTappa() {
    var p = A.posizione(rottaScelta.rotta, mese), lista = $('scheda-corpo').querySelectorAll('[data-tappa]');
    Array.prototype.forEach.call(lista, function (li) {
      var i = Number(li.getAttribute('data-tappa'));
      li.classList.toggle('adesso', i === p.tratto || (p.fermo && i === p.tratto - 1));
    });
  }
  /* Le fonti di una rotta: con la bandierina del paese dell'ente e il suo nome, quando si sanno (🌐 = ente internazionale). */
  function fonti(lista, paesi, enti) {
    return '<p class="nota fonte">' + A.sicuro(tr('Fonti:')) + ' ' + lista.map(function (u, i) {
      var c = paesi && paesi[i], segno = !c ? '' : c === 'INT' ? '<span class="bandiera" title="' + A.sicuro(tr('Ente internazionale')) + '" aria-hidden="true">🌐</span> ' : segnoPaese(c) + ' ';
      return segno + '<a target="_blank" rel="noopener" href="' + A.sicuro(u) + '">' + A.sicuro((enti && enti[i]) || u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]) + '</a>';
    }).join(' · ') + '</p>';
  }
  /* Il riquadro del revisore della categoria (strumenti/revisori_migrazioni.py): che cosa ha confrontato e com'è andata. */
  function revisione(r) {
    var v = A.revisioneRotta(r.rev, !!r.calc);
    if (!v || !v.righe.length) return '';
    return '<div class="confronto"><p class="confronto-titolo">' + A.sicuro(tr(v.titolo)) + '</p><ul>' + v.righe.map(function (x) {
      return '<li class="' + x[0] + '">' + A.sicuro(tr(x[1], x[2])) + '</li>';
    }).join('') + '</ul><p class="nota">' + A.sicuro(tr('Il revisore è un controllo automatico: confronta la rotta con banche dati scientifiche indipendenti.')) + '</p></div>';
  }
  function apriRotta(r, vola) {
    if (!r) return;
    fermaGiro();
    rottaScelta = r; scelta = null; vistaScheda = null;
    segnaIndirizzo('rotta=' + r.id);
    giroScheda++;
    togliOsservazioni();
    $('scheda').hidden = false;
    document.getElementById('app').classList.add('con-scheda');
    $('scheda').scrollTop = 0;
    document.getElementById('app').classList.remove('pannello-aperto');
    var s = perLat[r.lat], tipo = A.TIPI_ROTTA.filter(function (t) { return t.id === r.tipo; })[0];
    var h = '';
    if (s) h += fotoGrande(s, nome(s));
    h += '<p class="etichetta" style="color:#7f5800">' + A.sicuro(tr('Migrazione')) + ' · ' + A.sicuro(tr(tipo.nome)) + '</p>';
    h += '<h2 class="scheda-titolo">' + A.sicuro(nomeRotta(r)) + '</h2>';
    var na = nomiAnimale(r);
    if (sottotitolo(r)) h += '<p class="dove">' + it(sottotitolo(r), null, na) + '</p>';
    h += '<p class="latino"><em>' + A.sicuro(r.lat) + '</em></p>';
    if (lingua() === 'it' && (!s || !s.n[0] || s.n[0] === s.lat)) h += '<p class="nota">' + A.sicuro(tr('Nome descrittivo: non abbiamo trovato un nome italiano ufficiale per questo animale.')) + '</p>';
    h += '<dl>' + riga(tr('Distanza'), it(r.km, null, na)) + '</dl>';
    var sc = r.sic;
    h += '<div class="sicurezza ' + sc.livello + '"><strong>' + A.sicuro(tr(sc.titolo)) + '</strong><span>' +
      (sc.livello === 'calcolata' ? A.sicuro(tr('Calcolata dalle osservazioni di GBIF, non da studi su animali seguiti.')) :
        A.sicuro(tr('{n} fonti da {p} paesi', { n: sc.fonti, p: sc.paesi })) + (sc.indicativi ? ' · ' + A.sicuro(tr('mesi indicativi in {n} tappe', { n: sc.indicativi })) : '')) +
      '</span>' + (sc.metodi.length ? '<span>' + A.sicuro(tr('Metodi nominati nel testo:')) + ' ' + sc.metodi.map(function (x) { return A.sicuro(tr(x)); }).join(', ') + '</span>' : '') + '</div>';
    h += '<p>' + it(r.descr, null, na) + '</p>';
    var st = storie.filter(function (x) { return x.r === r.id; })[0];
    if (st) h += '<div class="storia sola"><div><h3>📖 ' + it(st.t, null, na) + '</h3><p>' + it(st.x, null, na) + '</p></div></div>';
    h += '<h3>' + A.sicuro(tr('Le tappe nell\'anno')) + '</h3><ol class="tappe">';
    r.rotta.punti.forEach(function (p, i) {
      if (!p.nome) return;
      h += '<li data-tappa="' + i + '"><button type="button" data-mese="' + p.mese + '"><strong>' + A.sicuro(nomeMese(p.mese)) + '</strong> ' + it(p.nome, null, na) + '</button></li>';
    });
    h += '</ol>';
    h += '<p class="nota">' + A.sicuro(tr('Tocca una tappa per portarci l\'animale, oppure premi ▶ in basso per vederlo viaggiare.')) + '</p>';
    h += '<div class="azioni"><button type="button" class="bottone-piccolo" id="segui" aria-pressed="false">' + A.sicuro(tr('Segui il viaggio')) + '</button></div>';
    if (s) h += '<div class="azioni"><button type="button" class="bottone-piccolo" id="apri-animale">' + A.sicuro(tr('Apri la scheda dell\'animale')) + '</button></div>';
    var sorelle = rotte.filter(function (x) { return x.lat === r.lat; }), dentro = aConfronto.indexOf(r.id) >= 0;
    h += '<div class="azioni"><button type="button" class="bottone-piccolo" id="metti-confronto">' + A.sicuro(tr(dentro ? 'Togli dal confronto' : 'Aggiungi al confronto')) + '</button>';
    if (sorelle.length > 1) h += '<button type="button" class="bottone-piccolo" id="confronta-sorelle">' + A.sicuro(tr('Confronta le {n} rotte di questa specie', { n: sorelle.length })) + '</button>';
    h += '</div>';
    if (s) h += bloccoVerso(s.lat);
    h += bottoneCondividi('rotta=' + r.id);
    if (lingua() !== 'it') h += '<p class="nota">' + A.sicuro(tr('I testi scritti per l\'Atlante sono tradotti automaticamente dall\'italiano: possono contenere errori.')) + '</p>';
    h += '<p class="nota">' + A.sicuro(r.calc ? tr('Rotta calcolata dalle osservazioni di GBIF: è una media di tutta la specie, i singoli animali fanno strade diverse.') : tr('Rotta indicativa: è disegnata a mano sulle tappe note dagli studi scientifici, non è il tracciato GPS di un singolo animale.')) + '</p>';
    if (r.cf) h += '<h3>' + A.sicuro(tr('Le fonti a confronto')) + '</h3><p>' + it(r.cf, null, na) + '</p>';
    h += bloccoTracce(r.lat);
    h += revisione(r);
    if (r.calc) h += fonti(['https://www.gbif.org/species/search?q=' + encodeURIComponent(r.lat), 'https://doi.org/10.1111/ele.13898']);
    else if (r.fonti && r.fonti.length) h += fonti(r.fonti, r.fp, r.fe);
    if (voceScheda) voceScheda.ferma(); $('scheda-corpo').innerHTML = h;
    attaccaTracce(r.lat);
    Array.prototype.forEach.call($('scheda-corpo').querySelectorAll('[data-mese]'), function (b) {
      b.addEventListener('click', function () { gioca(false); impostaMese((Number(b.getAttribute('data-mese')) - 1) % 12 + 1); });
    });
    $('segui').addEventListener('click', function () {
      var si = !Viaggi.inSeguito();
      Viaggi.segui(si);
      if (si && mappa) { if (!inMoto) gioca(true); mappa.easeTo({ zoom: Math.max(mappa.getZoom(), 3.2), padding: margini(), duration: 600 }); }
    });
    if (s) $('apri-animale').addEventListener('click', function () { impostaModo('specie'); apriSpecie(s, true); });
    $('metti-confronto').addEventListener('click', function () { cambiaConfronto(r.id, !dentro); });
    if ($('confronta-sorelle')) $('confronta-sorelle').addEventListener('click', function () {
      aConfronto = sorelle.slice(0, COLORI_CONFRONTO.length).map(function (x) { return x.id; });
      disegnaConfronto(); apriRotta(r, false); inquadraConfronto();
    });
    collegaCondividi($('scheda-corpo'), nomeRotta(r));
    traduciElementi($('scheda-corpo'));
    var giro = giroScheda;

    quandoPronta(function () {
      /* se intanto è stata aperta un'altra scheda (per esempio un link #animale= subito dopo #rotta=), questa rotta non va più disegnata
         (23/12/2026, trovato dalle prove dell'app vera: su iPhone dava «rottaScelta è null») */
      if (giro !== giroScheda) return;
      mappa.getSource('scelto').setData(vuoto());
      mappa.getSource('rotta-scelta').setData({ type: 'FeatureCollection', features: [
        { type: 'Feature', geometry: { type: 'LineString', coordinates: r.linea }, properties: { tipo: r.tipo } }] });
      function tappe(nomi) {
        var con = r.rotta.punti.filter(function (p) { return p.nome; });
        mappa.getSource('tappe').setData({ type: 'FeatureCollection', features: con.map(function (p, i) {
          return { type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { nome: (nomi && nomi[i]) || p.nome } };
        }) });
      }
      tappe(null);
      if (lingua() !== 'it') {
        Promise.all(r.rotta.punti.filter(function (p) { return p.nome; }).map(function (p) { return traduciPezzo(p.nome, 'it', lingua()).catch(function () { return p.nome; }); }))
          .then(function (nomi) { if (giro === giroScheda) tappe(nomi); });
      }
      aggiornaAnimali();
      segnaTappa();
      if (vola) {
        inquadra(A.riquadro(r.rotta), 11);
      }
    });
  }

  function impostaModo(nuovo) {
    modo = nuovo;
    var eraEstinti = estinti;
    estinti = modo === 'estinti';
    if (estinti) modo = 'specie';
    $('tab-specie').setAttribute('aria-selected', String(modo === 'specie' && !estinti));
    $('tab-migrazioni').setAttribute('aria-selected', String(modo === 'migrazioni'));
    $('tab-estinti').setAttribute('aria-selected', String(estinti));
    $('vista-estinti').hidden = !estinti;
    $('vista-specie').hidden = modo !== 'specie' || estinti;
    if (eraEstinti !== estinti) aggiorna();
    $('vista-migrazioni').hidden = modo !== 'migrazioni';
    $('calendario').hidden = modo !== 'migrazioni';
    $('animali-mappa').hidden = modo === 'migrazioni';
    if (modo === 'specie') { gioca(false); if (rottaScelta) chiudiScheda(); }
    else { fermaGiro(); if (scelta) chiudiScheda(); impostaMese(mese); if (!pocoMovimento && !inMoto) gioca(true); }
    disegnaRotteSuMappa();
  }

  /* ---------- Lingua ---------- */
  function traduciPagina() {
    document.documentElement.lang = lingua();
    document.title = tr('Atlante della Fauna');
    Array.prototype.forEach.call(document.querySelectorAll('[data-tr]'), function (el) { el.textContent = tr(el.getAttribute('data-tr')); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-tr-ph]'), function (el) { el.placeholder = tr(el.getAttribute('data-tr-ph')); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-tr-title]'), function (el) { el.title = tr(el.getAttribute('data-tr-title')); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-tr-aria]'), function (el) { el.setAttribute('aria-label', tr(el.getAttribute('data-tr-aria'))); });
  }
  function disegnaLingue() {
    $('lingua-app').innerHTML = '';
    L.CODICI.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = L.NOMI_LINGUE[c];
      b.setAttribute('aria-pressed', String(c === lingua()));
      b.addEventListener('click', function () {
        if (!restoPronto) { b.classList.add('in-attesa'); b.setAttribute('aria-busy', 'true'); }   /* si vede che la lingua sta arrivando */
        cambiaLingua(c);
      });
      $('lingua-app').appendChild(b);
    });
  }
  function disegnaTacche() {
    var h = '';
    for (var m = 1; m <= 12; m++) h += '<span>' + A.sicuro(nomeMese(m).slice(0, 3)) + '</span>';
    $('mesi-tacche').innerHTML = h;
  }
  /* chi installa l'atlante mentre legge in catalano ha nome e avvio in catalano (stesso id: è la stessa app) */
  function manifestoLingua() {
    var m = document.querySelector('link[rel="manifest"]');
    if (m) m.setAttribute('href', lingua() === 'ca' ? 'app.ca.webmanifest' : 'app.webmanifest');
    document.documentElement.lang = lingua();
  }
  function cambiaLingua(codice) {
    if (!restoPronto) { restoPromessa.then(function () { cambiaLingua(codice); }); return; }   /* i nomi nella lingua nuova arrivano col resto */
    L.imposta(codice);
    try { localStorage.setItem('fauna-lingua', codice); } catch (e) {}
    manifestoLingua(); giochiNellaLingua();
    giroScheda++;
    traduciPagina(); disegnaLingue(); disegnaGruppi(); riempiScelte(); disegnaTipi(); disegnaTacche();
    aggiorna(); if (rotte.length) riempiFiltriRotte(); disegnaElencoRotte(); disegnaRotteSuMappa(); linguaNomi(); disegnaConfronto();
    disegnaAnimaletti();   /* i bottoni degli animali in alto: anche i loro nomi cambiano lingua */
    if (ricordi) ricordi.disegna();
    if (grandezzaTesto) grandezzaTesto.disegna();
    if (adesso) adesso.aggiorna();
    if (globo) globo.disegna();
    if (percorsi) percorsi.disegna();
    if (typeof Testo !== 'undefined') Testo.comandiMappa($('mappa'), tr);
    alzaSuggerimento();
    setTimeout(function () { preparaIndice(false); }, 1500);   /* indice della ricerca nella lingua nuova, a pezzi */
    pesoSenzaRete();
    $('mese-nome').textContent = nomeMese(mese);
    if (scelta) { if (scelta.pieno) disegnaScheda(scelta); else apriSpecie(scelta, false); if (!$('legenda-oss').hidden) { $('legenda-oss-testo').textContent = tr('Dove è stato osservato: {nome}', { nome: nome(scelta) }); scriviLegendaArea(); } }
    else if (rottaScelta) apriRotta(rottaScelta, false);
    else if (vistaScheda === 'qui' && quiPunto && !$('scheda').hidden) disegnaChiPassa();
    else if (vistaScheda === 'storie' && !$('scheda').hidden) apriStorie();
    else if (vistaScheda === 'uccelli' && uccelliQui && !$('scheda').hidden) apriUccelli(uccelliQui.m, uccelliQui.punto);
  }

  /* ---------- Comandi ---------- */
  var attesa = null;
  $('cerca').addEventListener('input', function () {
    var app = document.getElementById('app'), pieno = !!$('cerca').value.trim();
    app.classList.toggle('cercando', pieno);
    if (!pieno) app.classList.remove('filtri-aperti');
    clearTimeout(attesa);
    attesa = setTimeout(function () { filtri.testo = $('cerca').value; aggiorna(); $('elenco').scrollTop = 0; }, 150);
  });
  /* ---------- Giochi e carte (23/12/2026): motore comune del Metodo Atlanti (giochi.js) ----------
     Carte: gli animali che hanno un nome nella lingua scelta (i bambini non giocano col latino), non estinti.
     Rarità dai dati veri: 1/(1 + paesi dove è osservato, GBIF) + 0,3 se endemico + peso della Lista Rossa IUCN (NT 0,1, VU 0,3, EN 0,6,
     CR 1, EW 1,5) + 0,5 se non c'è nessuna foto libera. Così i più osservati sono comuni, endemici e minacciati rari, i mai fotografati
     leggendari. Caccia sul globo: il punto è il centro della zona dove l'animale è più osservato (non un posto preciso); il cerchio del
     motore (250-1000 km) è abbastanza largo perché abbia senso. Il vecchio «Quiz delle migrazioni» ora è un gioco del motore. */
  var PESO_STATO = { NT: 0.1, VU: 0.3, EN: 0.6, CR: 1, EW: 1.5 }, LIVELLO = { LC: 0, NT: 1, VU: 2, EN: 3, CR: 4 }, giocabili = { chiave: '' };
  function carteDaGioco() {
    if (!restoPronto) return [];
    var k = lingua() + '|' + specie.length;
    if (giocabili.chiave !== k) {
      var i = A.LINGUE.indexOf(lingua()), lista = specie.filter(function (s) { return s.n && s.n[i] && s.n[i] !== s.lat && !s.ex; }), dentro = {};
      lista.forEach(function (s) { dentro[s.id] = 1; });
      giocabili = { chiave: k, lista: lista, dentro: dentro, perLivello: null };
    }
    return giocabili.lista;
  }
  function cartaDi(lat) { var s = perLat[lat]; return s && giocabili.dentro && giocabili.dentro[s.id] ? s.id : null; }
  function paeseDi(s) { return A.provenienza(s, 1).paesi[0] || ''; }
  /* Nomi delle tappe nei giochi (25/12/2026): le tappe sono scritte in italiano e in catalano sono già tradotte (dati/catalano/);
     nelle altre lingue le traduce il traduttore automatico solo dentro la pagina, quindi i giochi con le tappe restano in it e ca.
     Il dizionario catalano delle tappe si carica una volta sola, la prima volta che serve: finché non c'è, il gioco salta la domanda. */
  /* dal 28/12/2026 le tappe sono tradotte prima anche in inglese, castigliano e francese: un dizionario per lingua */
  var tappeTr = {}, tappeInArrivo = {};
  function tappaNellaLingua(t) {
    var l = lingua();
    if (l === 'it') return t;
    if (!tappeTr[l]) {
      if (!tappeInArrivo[l] && rotte.length) {
        tappeInArrivo[l] = true;
        /* i nomi delle tappe stanno tutti nel pezzo «elenco» (testi_catalano.py): un file solo, non i 64 pezzi */
        pezzoTradotto(l, 'elenco').then(function (d) {
          /* un dizionario quasi vuoto vuol dire che il pezzo non è arrivato: si riprova la volta dopo */
          if (d && Object.keys(d).length > 100) { tappeTr[l] = d; giochiNellaLingua(); } else tappeInArrivo[l] = false;
        }, function () { tappeInArrivo[l] = false; });
      }
      return null;
    }
    return tappeTr[l][t] || null;
  }
  var GIOCHI_FAUNA = {
    /* «Segui la migrazione» (25/12/2026, idea del Metodo per la Fauna): l'animale è in una tappa della sua rotta, dove va dopo?
       Solo rotte disegnate dagli studi (non quelle calcolate) con almeno 4 tappe col nome. Grandi: le risposte sbagliate sono altre tappe
       della stessa rotta (bisogna conoscere il viaggio); ragazzi: tappe di altre rotte. Ai piccoli no: è un gioco di geografia. */
    segui: function (voci, fascia, rng) {
      if (fascia === 'piccoli') return null;
      var lista = rotte.filter(function (r) { return !r.calc && (r.tappe || []).filter(function (q) { return q[3]; }).length >= 4; });
      if (lista.length < 4) return null;
      var quante = fascia === 'grandi' ? 4 : 3;
      for (var t = 0; t < 20; t++) {
        var r = lista[Math.floor(rng() * lista.length)], nomi = [];
        r.tappe.forEach(function (q) { if (q[3] && nomi.indexOf(q[3]) < 0) nomi.push(q[3]); });
        if (nomi.length < 4) continue;
        /* la tappa dopo deve essere in un altro posto: «Sud d'Islanda: nidifica» → «Sud d'Islanda: parte» sarebbe troppo facile */
        var posto = function (n) { return n.split(':')[0].trim(); }, i = Math.floor(rng() * (nomi.length - 1));
        if (posto(nomi[i]) === posto(nomi[i + 1])) continue;
        var qui = tappaNellaLingua(nomi[i]), dopo = tappaNellaLingua(nomi[i + 1]);
        if (!qui || !dopo) return null;
        var altri = fascia === 'grandi' ? nomi.filter(function (n, k) { return k !== i && k !== i + 1; }) : [];
        if (altri.length < quante - 1) {
          altri = [];
          lista.forEach(function (w) { if (w.lat !== r.lat) w.tappe.forEach(function (q) { if (q[3]) altri.push(q[3]); }); });
        }
        var sbagli = [], visti = {}; visti[dopo] = visti[qui] = 1;
        Giochi.mescola(altri, rng).forEach(function (n) { var x = posto(n) !== posto(nomi[i]) && tappaNellaLingua(n); if (x && !visti[x] && sbagli.length < quante - 1) { visti[x] = 1; sbagli.push(x); } });
        if (sbagli.length < quante - 1) continue;
        return { tipo: 'segui', testo: 'Dopo «{tappa}», dove va {nome}?', dati: { tappa: qui, nome: nomeRotta(r) }, soggetto: cartaDi(r.lat),
          scelte: Giochi.mescola([dopo].concat(sbagli), rng).map(function (x) { return { testo: x, giusta: x === dopo }; }),
          spiega: nomeRotta(r) + ': ' + qui + ' → ' + dopo };
      }
      return null;
    },
    /* «Chi non c'è più?» (25/12/2026, idea del Metodo: animali estinti): uno solo è estinto dal 1500 secondo la Lista Rossa IUCN (EX),
       gli altri sono vivi e dello stesso gruppo (quattro uccelli, quattro mammiferi…). Solo animali col nome nella lingua scelta.
       Gli animali conosciuti solo dai fossili non ci sono: «Il più antico» non ha senso per gli animali. Ai piccoli no. */
    estinti: function (voci, fascia, rng) {
      if (fascia === 'piccoli' || !restoPronto) return null;
      if (giocabili.estinti == null) {
        var i = A.LINGUE.indexOf(lingua());
        giocabili.estinti = specie.filter(function (s) { return s.st === 'EX' && !s.ex && s.n && s.n[i] && s.n[i] !== s.lat; });
      }
      var morti = giocabili.estinti, quante = fascia === 'grandi' ? 4 : 3;
      if (morti.length < 5) return null;
      var vivi = voci.filter(function (s) { return LIVELLO[A.statoDi(s)] != null; });
      for (var t = 0; t < 20; t++) {
        var v = morti[Math.floor(rng() * morti.length)];
        var stessi = vivi.filter(function (w) { return w.g === v.g && nome(w) !== nome(v); });
        var altri = Giochi.mescola(stessi.length >= quante - 1 ? stessi : vivi, rng).slice(0, quante - 1);
        if (altri.length < quante - 1) continue;
        var scelti = Giochi.mescola([v].concat(altri), rng);
        return { tipo: 'estinti', testo: 'Quale di questi animali non esiste più?', dati: {}, soggetto: cartaDi(v.lat),
          scelte: scelti.map(function (s) { return { testo: nome(s), giusta: s === v, id: s.id }; }),
          spiega: scelti.map(function (s) { return nome(s) + ': ' + tr(A.STATO[A.statoDi(s)].nome); }).join(' · ') + ' ' + tr('(Lista Rossa IUCN)') };
      }
      return null;
    },

    /* il vecchio quiz delle migrazioni (A.domandaQuiz): viaggio più lungo, come viaggia, in che mese è in quella tappa.
       Le tappe sono scritte in italiano: la domanda sul mese si fa solo in italiano e in catalano (tappaNellaLingua). */
    migrazioni: function (voci, fascia, rng) {
      var lista = rotte.filter(function (r) { return !r.calc; }), d = null;
      if (!lista.length) return null;
      for (var g = 0; g < 10 && (!d || (d.tipo === 'mese' && !tappaNellaLingua(d.tappa))); g++) d = A.domandaQuiz(lista, rng);
      if (!d || (d.tipo === 'mese' && !tappaNellaLingua(d.tappa))) return null;
      var r0 = d.rotte[d.tipo === 'lungo' ? d.giusta : 0];
      if (d.tipo === 'lungo') return { tipo: 'migrazioni', testo: 'Quale di questi animali fa il viaggio più lungo?', dati: {}, soggetto: cartaDi(r0.lat),
        scelte: d.rotte.map(function (r, i) { return { testo: nomeRotta(r), giusta: i === d.giusta }; }),
        spiega: d.rotte.map(function (r) { return nomeRotta(r) + ': ' + tr('circa {n} km solo andata, lungo la linea disegnata', { n: L.numero(Math.round(r.rotta.km / 2)) }); }).join(' · ') };
      if (d.tipo === 'come') return { tipo: 'migrazioni', testo: 'Come viaggia {nome}?', dati: { nome: nomeRotta(r0) }, soggetto: cartaDi(r0.lat),
        scelte: ['In volo', 'In acqua', 'Via terra'].map(function (t, i) { return { testo: tr(t), giusta: i === d.giusta }; }) };
      return { tipo: 'migrazioni', testo: 'In che mese {nome} è qui: {tappa}?', dati: { nome: nomeRotta(r0), tappa: tappaNellaLingua(d.tappa) }, soggetto: cartaDi(r0.lat),
        scelte: d.mesi.map(function (m, i) { return { testo: nomeMese(m), giusta: i === d.giusta }; }) };
    },
    /* «In che paese?» della Fauna (sostituisce quello del motore, stesso nome): un animale vive di solito in molti paesi, quindi le risposte
       sbagliate sono solo paesi dove NON è osservato, non è d'origine e non è endemico. Quello del motore segnava sbagliato,
       per esempio, il Regno Unito per il maggiolino. */
    paese: function (voci, fascia, rng) {
      /* «osservato in un paese» non vuol dire che altrove non viva (l'upupa vive anche in Ghana, ma lì non ci sono osservazioni):
         le risposte sbagliate devono essere anche lontane almeno 1.500 km da ogni paese dell'animale. Il centro di un paese è la media
         dei punti degli animali che hanno quel paese come principale. */
      var quante = fascia === 'piccoli' ? 3 : 4;
      if (!giocabili.centri) {
        var somma = {};
        carteDaGioco().forEach(function (w) { var q = paeseDi(w); if (!q || !isFinite(w.la)) return; var c = somma[q] = somma[q] || [0, 0, 0]; c[0] += w.la; c[1] += w.lon; c[2]++; });
        giocabili.centri = {}; Object.keys(somma).forEach(function (q) { var c = somma[q]; giocabili.centri[q] = { lat: c[0] / c[2], lon: c[1] / c[2] }; });
      }
      var centri = giocabili.centri, tutti = Object.keys(centri).filter(function (q) { return A.bandiera(q); });
      for (var t = 0; t < 20; t++) {
        var v = voci[Math.floor(rng() * voci.length)], giusta = v && paeseDi(v);
        if (!giusta || !A.bandiera(giusta)) continue;
        var suoi = {}; [].concat(v.p || [], v.o || [], v.en || [], [giusta]).forEach(function (q) { suoi[q] = 1; });
        var vicini = Object.keys(suoi).map(function (q) { return centri[q]; }).filter(Boolean).concat([{ lat: v.la, lon: v.lon }]);
        var lontani = tutti.filter(function (q) {
          return !suoi[q] && vicini.every(function (c) { return Vicino.km(c.lat, c.lon, centri[q].lat, centri[q].lon) >= 1500; });
        });
        var altri = Giochi.mescola(lontani, rng).slice(0, quante - 1);
        if (altri.length < quante - 1) continue;
        return { tipo: 'paese', testo: 'In che paese si trova {nome}?', dati: { nome: nome(v) }, soggetto: v.id,
          scelte: Giochi.mescola([giusta].concat(altri), rng).map(function (q) { return { testo: nomePaese(q), bandiera: A.bandiera(q), giusta: q === giusta }; }) };
      }
      return null;
    },
    /* «Indovina dal verso» (23/12/2026, richiesta di Stefano): i versi veri di dati/versi.json (Wikimedia Commons, con autore e licenza).
       Piccoli: 3 animali di gruppi diversi (un uccello, un mammifero, una rana…). Ragazzi: 4 animali, gruppi diversi se si può.
       Grandi: 4 animali dello stesso gruppo (quattro uccelli: più difficile). Il suono si scarica solo quando si tocca «Ascolta». */
    verso: function (voci, fascia, rng) {
      if (!versiPronti) return null;
      /* solo versi con la copia MP3: è quella che suona su iPhone, e un file senza copia (pochissimi) a volte non si legge nemmeno altrove */
      var conVerso = voci.filter(function (s) { var x = versi[s.lat]; return x && x[0] && (x[0].src || []).some(function (f) { return f.tipo === 'audio/mpeg'; }) && Giochi.dalVerso(x[0]); });
      if (conVerso.length < 6) return null;
      var quante = fascia === 'piccoli' ? 3 : 4;
      for (var t = 0; t < 20; t++) {
        var v = conVerso[Math.floor(rng() * conVerso.length)];
        var altri = conVerso.filter(function (w) { return w !== v && nome(w) !== nome(v); });
        if (fascia === 'grandi') { var stessi = altri.filter(function (w) { return w.g === v.g; }); if (stessi.length >= quante - 1) altri = stessi; }
        else {
          var gruppi = {}; gruppi[v.g] = 1;
          altri = Giochi.mescola(altri, rng).filter(function (w) { if (gruppi[w.g]) return false; gruppi[w.g] = 1; return true; })
            .concat(fascia === 'piccoli' ? [] : Giochi.mescola(altri, rng));   /* ai piccoli solo gruppi tutti diversi */
          var visti = {}; altri = altri.filter(function (w) { if (visti[w.id]) return false; visti[w.id] = 1; return true; });
        }
        altri = altri.slice(0, quante - 1);   /* già in ordine: prima i gruppi diversi (piccoli, ragazzi), poi gli altri */
        if (altri.length < quante - 1) continue;
        return { tipo: 'verso', testo: 'Di chi è questo verso?', dati: {}, soggetto: v.id,
          suono: Giochi.dalVerso(versi[v.lat][0]),   /* stesso verso delle Immersioni per la stessa specie */
          scelte: Giochi.mescola([v].concat(altri), rng).map(function (s) { return { testo: nome(s), giusta: s === v, id: s.id }; }) };
      }
      return null;
    },
    /* «Chi mangia chi?» (23/12/2026, richiesta di Stefano): dalle diete delle 300 schede curate (fonti nella scheda), divise a mano
       in strumenti/diete_a_mano.json: c = solo animali, p = solo piante, t = di tutto; i casi dubbi sono fuori.
       Le risposte sbagliate sono sempre del gruppo opposto (chi mangia solo piante non mangia le zebre), quindi non c'è margine di dubbio.
       Tre domande: «Cosa mangia…?», «Chi di questi mangia altri animali / solo piante?» e, solo in italiano (la dieta è scritta
       in italiano), «Chi mangia zebre, gnu, bufali e antilopi?». */
    mangia: function (voci, fascia, rng) {
      var c = [], p = [], t = [];
      voci.forEach(function (s) { var k = curati[s.lat] && curati[s.lat].mg; if (k === 'c') c.push(s); else if (k === 'p') p.push(s); else if (k === 't') t.push(s); });
      if (c.length < 4 || p.length < 4) return null;
      var quante = fascia === 'piccoli' ? 3 : 4, pesca = function (a) { return a[Math.floor(rng() * a.length)]; };
      var dieta = function (s) { return lingua() === 'it' ? nome(s) + ': ' + curati[s.lat].dieta : ''; };
      var prede = c.filter(function (s) { return /^carnivor[oa]: [^.;]{3,60}\.$/i.test(curati[s.lat].dieta); });
      var tipi = ['cosa', 'chi'].concat(lingua() === 'it' && prede.length >= 4 ? ['preda'] : []), tipo = tipi[Math.floor(rng() * tipi.length)];
      if (tipo === 'cosa') {
        var tutti = fascia === 'piccoli' ? c.concat(p) : c.concat(p, t), v = pesca(tutti), k = curati[v.lat].mg;
        var opz = fascia === 'piccoli' ? [['c', '🥩 Carne (altri animali)'], ['p', '🌿 Piante']] : [['c', '🥩 Carne (altri animali)'], ['p', '🌿 Piante'], ['t', '🍽️ Un po\' di tutto']];
        return { tipo: 'mangia', testo: 'Cosa mangia {nome}?', dati: { nome: nome(v) }, soggetto: v.id, spiega: dieta(v),
          scelte: opz.map(function (o) { return { testo: tr(o[1]), giusta: o[0] === k }; }) };
      }
      var carne = tipo === 'preda' || rng() < 0.5, giusto = pesca(tipo === 'preda' ? prede : carne ? c : p);
      var altri = Giochi.mescola((carne ? p : c).slice(), rng).slice(0, quante - 1);
      var scelti = Giochi.mescola([giusto].concat(altri), rng);
      var testo = tipo === 'preda' ? 'Chi mangia {cibo}?' : carne ? 'Chi di questi animali mangia altri animali?' : 'Chi di questi animali mangia solo piante?';
      return { tipo: 'mangia', testo: testo, dati: { cibo: tipo === 'preda' ? curati[giusto.lat].dieta.replace(/^carnivor[oa]: /i, '').replace(/\.$/, '') : '' },
        soggetto: giusto.id, spiega: lingua() === 'it' ? scelti.map(dieta).join(' · ') : '',
        scelte: scelti.map(function (s) { return { testo: nome(s), giusta: s === giusto, id: s.id }; }) };
    },
    /* Lista Rossa IUCN: quale di questi animali è più in pericolo? Livelli tutti diversi; per i piccoli molto lontani fra loro. */
    pericolo: function (voci, fascia, rng) {
      if (!giocabili.perLivello) {
        giocabili.perLivello = [[], [], [], [], []];
        voci.forEach(function (s) { var l = LIVELLO[A.statoDi(s)]; if (l != null) giocabili.perLivello[l].push(s); });
      }
      var livelli = fascia === 'piccoli' ? [0, 2, 4] : Giochi.mescola([0, 1, 2, 3, 4], rng).slice(0, 4);
      if (livelli.some(function (l) { return !giocabili.perLivello[l].length; })) return null;
      var scelti = Giochi.mescola(livelli.map(function (l) { var b = giocabili.perLivello[l]; return b[Math.floor(rng() * b.length)]; }), rng);
      var top = scelti.reduce(function (a, b) { return LIVELLO[A.statoDi(b)] > LIVELLO[A.statoDi(a)] ? b : a; });
      return { tipo: 'pericolo', testo: 'Quale di questi animali è più in pericolo?', dati: {}, soggetto: top.id,
        scelte: scelti.map(function (s) { return { testo: nome(s), bandiera: A.bandiera(paeseDi(s)), giusta: s === top, id: s.id }; }),
        spiega: scelti.map(function (s) { return nome(s) + ': ' + tr(A.STATO[A.statoDi(s)].nome); }).join(' · ') + ' ' + tr('(Lista Rossa IUCN)') };
    }
  };
  /* alla fine si rimette ogni strato com'era (i nomi delle tappe, per esempio, si vedono solo nelle Migrazioni);
     se la caccia parte prima che il globo abbia i suoi strati, si riprova quando arrivano (once('styledata'), come nel modello) */
  var nomiNascosti = false, primaDellaCaccia = {};
  function nomiCaccia() {
    if (!mappa) return;
    var manca = false;
    ['punti-nomi', 'tappe-nomi', 'scelto', 'scelto-alone'].forEach(function (id) {
      if (!mappa.getLayer(id)) { manca = true; return; }
      if (nomiNascosti) {
        if (!(id in primaDellaCaccia)) primaDellaCaccia[id] = mappa.getLayoutProperty(id, 'visibility') || 'visible';
        mappa.setLayoutProperty(id, 'visibility', 'none');
      } else if (id in primaDellaCaccia) { mappa.setLayoutProperty(id, 'visibility', primaDellaCaccia[id]); delete primaDellaCaccia[id]; }
    });
    if (manca && nomiNascosti) mappa.once('styledata', nomiCaccia);
  }
  giochi = Giochi.collega({
    bottone: $('apri-giochi'), tr: tr, lingua: lingua, prefisso: 'fauna', suoni: 'legno',   /* suoni comuni dei giochi (suoni.js), timbro della Fauna */
    voci: carteDaGioco, mappa: function () { return pronta ? mappa : null; },
    apri: function (id) { if (perId[id]) apriSpecie(perId[id], true); },
    come: {
      nome: nome, sigla: paeseDi, lat: function (s) { return s.la; }, lon: function (s) { return s.lon; },
      gruppo: function (s) { return s.g; },
      paesi: function (s) { return [].concat(s.p || [], s.o || [], s.en || []); },   /* nessuno di questi è una risposta sbagliata */
      /* nella caccia sul globo, dopo 3 sbagli: «Peccato! Era qui: Kenya.» */
      luogo: function (s) { var p = paeseDi(s); return p ? nomePaese(p) : ''; },
      disegno: function (s) { return Animaletti.svg(Animaletti.perSpecie(s)); },
      /* tre indizi dai dati: gruppo, famiglia scientifica, dove vive */
      indizi: function (s) {
        var p = paeseDi(s);
        if (!s.fa || !p) return null;
        return [tr('Appartengo a questo gruppo: {g}.', { g: tr(A.GRUPPO[s.g].nome) }), tr('La mia famiglia scientifica si chiama {f}.', { f: s.fa }),
          tr(A.provenienza(s, 1).endemico ? 'Vivo solo qui: {p}.' : 'Mi si vede soprattutto qui: {p}.', { p: nomePaese(p) })];
      }
    },
    rarita: function (s) {
      return 1 / (1 + (s.p || []).length) + (s.en && s.en.length ? 0.3 : 0) + (PESO_STATO[A.statoDi(s)] || 0) + (s.f || s.hf ? 0 : 0.5);
    },
    /* ai piccoli (6-8 anni) solo i 300 animali famosi delle schede curate a mano (curati.json: leone, koala, ornitorinco…),
       non i 17.000 «comuni» per numero di paesi, fra cui ci sono uccelli e insetti che nessun bambino conosce */
    perPiccoli: function (s) { return !!curati[s.lat]; },
    senza: ['tempo'],   /* gli animali non hanno un anno: «Il più antico» non ha senso. «In che paese?» è sostituito dall'extra «paese» (vedi sopra) */
    /* durante la caccia sul globo i nomi degli animali e l'animale scelto svelerebbero la risposta: si nascondono (modello del Metodo, 23/12/2026) */
    evento: function (tipo) {
      if (tipo !== 'caccia-inizio' && tipo !== 'caccia-fine') return;
      nomiNascosti = tipo === 'caccia-inizio'; nomiCaccia();
    },
    extra: GIOCHI_FAUNA, titoli: { migrazioni: 'Quiz delle migrazioni', pericolo: 'Il più in pericolo', verso: 'Indovina dal verso', mangia: 'Chi mangia chi?', segui: 'Segui la migrazione', estinti: 'Chi non c\'è più?', peso: 'Chi pesa di più?' },
    testi: { 'Ascolta': 'Ascolta il verso' }
  });

  /* «Segui la migrazione» si vede solo in italiano e in catalano (le tappe sono scritte in italiano e tradotte a mano solo in catalano) */
  var seguiMigrazione = GIOCHI_FAUNA.segui;
  function giochiNellaLingua() {
    /* fuori dall'italiano il gioco compare solo quando le tappe tradotte sono arrivate: prima mostrava una domanda vuota (telefono lento, 25/12/2026) */
    if (lingua() === 'it' || tappeTr[lingua()]) GIOCHI_FAUNA.segui = seguiMigrazione;
    else delete GIOCHI_FAUNA.segui;
    if (lingua() !== 'it' && !tappeTr[lingua()]) tappaNellaLingua('');
  }
  giochiNellaLingua();
  window.FaunaApp = { specie: function () { return specie; }, perId: perId, curati: function () { return curati; }, nome: nome, tr: tr, lingua: lingua, A: A, durata: durata, mese: nomeMese, dato: dato, leggi: leggi, pannello: apriFonti, aggiorna: aggiorna, giochi: GIOCHI_FAUNA, filtro: null, apri: function (id) { if (perId[id]) { impostaModo('specie'); apriSpecie(perId[id], true); } } }; if (typeof Tratti !== 'undefined') Tratti.collega(FaunaApp);

  /* «Salva per l'uso senza rete» (punto 24, pezzo comune salva.js): solo i file di dati che servono, con la stessa impronta che chiede l'app.
     I pezzi in catalano solo se la lingua è il catalano. Il peso si scrive accanto al bottone se sul dispositivo sono più di 20 MB. */
  function fileSenzaRete() {
    var l = ['specie/base.json', 'specie/resto.json', 'curati.json', 'migrazioni.json', 'etichette.json', 'storia.json', 'storie.json', 'versi.json', 'novita_mese.json', 'percorsi.json', 'tracce.json', 'tratti.json']
      .concat(L.CODICI.map(function (c) { return 'specie/nomi-' + c + '.json'; }));
    for (var i = 0; i < 256; i++) l.push('schede/' + ('00' + i).slice(-3) + '.json');
    return fileComuni(l);
  }
  /* «Salva solo questa zona» (punto 49, 26/12/2026): i file comuni e solo le schede degli animali col punto nella parte di mappa che si vede
     (le schede stanno in 256 file, per numero dell'animale). Una zona come Lisbona: 26 schede invece di 256. */
  function fileZona(z) {
    var l = ['specie/base.json', 'specie/resto.json', 'curati.json', 'migrazioni.json', 'etichette.json', 'storia.json', 'storie.json', 'versi.json', 'novita_mese.json', 'percorsi.json', 'tracce.json', 'tratti.json']
      .concat(L.CODICI.map(function (c) { return 'specie/nomi-' + c + '.json'; })), visti = {}, dentro = 0;
    var giro = z.o > z.e;   /* zona a cavallo dell'antimeridiano */
    specie.forEach(function (s) {
      if (s.la < z.s || s.la > z.n || (giro ? s.lon < z.o && s.lon > z.e : s.lon < z.o || s.lon > z.e)) return;
      dentro++; var n = ('00' + (Number(String(s.id).slice(1)) % 256)).slice(-3);
      if (!visti[n]) { visti[n] = 1; l.push('schede/' + n + '.json'); }
    });
    return dentro ? fileComuni(l) : [];
  }
  function fileComuni(l) {
    /* i testi tradotti prima: solo quelli della lingua scelta (stessi nomi dei pezzi in ogni lingua) */
    if (lingua() !== 'it') SENZA_RETE.catalano.forEach(function (n) { l.push(cartellaTesti(lingua()) + '/' + n + '.json'); });
    return l.map(dato);
  }
  function pesoSenzaRete() {
    var el = $('salva-peso'); if (!el) return;
    el.textContent = SENZA_RETE.spazio > 20 ? tr('Circa {a} MB da scaricare ({b} MB sul dispositivo).', { a: L.numero(SENZA_RETE.scarica), b: L.numero(SENZA_RETE.spazio) }) : '';
  }
  if (typeof Salva !== 'undefined') {
    var salvaRete = Salva.collega({ bottone: $('salva-rete'), stato: $('salva-stato'), prefisso: 'fauna', tr: tr, file: fileSenzaRete,
      zona: { bottone: $('salva-zona'), file: fileZona, limiti: function () { var b = mappa.getBounds(), w = b.getWest(), e = b.getEast(); return e - w >= 360 ? { o: -180, s: b.getSouth(), e: 180, n: b.getNorth() } : { o: A.inGiro(w), s: b.getSouth(), e: A.inGiro(e), n: b.getNorth() }; } } });
    if (salvaRete) setTimeout(salvaRete.rinfresca, 8000);   /* dopo un aggiornamento riprende con calma i file che mancano */
    else { var riga = document.querySelector('.senza-rete'); if (riga) riga.hidden = true; }
  }
  pesoSenzaRete();
  /* «Novità del mese» (23/12/2026): pezzo comune del Metodo Atlanti (novita.js). Il giro mensile scrive dati/novita_mese.json
     (strumenti/novita_mese.py confronta); qui si dice solo dove sono gli animali e come aprirli. I nomi si leggono quando la
     finestra si apre. Carte = come nei giochi: animali con un nome nella lingua scelta e non estinti (carteDaGioco). */
  var novita = typeof Novita === 'undefined' ? null : Novita.collega({
    bottone: $('apri-novita'), tr: tr, lingua: lingua, prefisso: 'fauna', file: dato('novita_mese.json'),
    voci: function () { return specie; }, come: { id: function (s) { return s.id; }, nome: nome },
    apri: function (id) { if (perId[id]) apriSpecie(perId[id], true); },
    giochi: function () { $('apri-giochi').click(); },
    carte: function (s) { var i = A.LINGUE.indexOf(lingua()); return !!(s.n && s.n[i] && s.n[i] !== s.lat && !s.ex); },
    testi: { 'Nuovi': 'Animali nuovi', 'Corretti': 'Animali corretti', 'Nuovi: {n}': 'Animali nuovi: {n}', 'Corretti: {n}': 'Animali corretti: {n}', 'Tolti: {n}': 'Animali tolti: {n}' }
  });

  /* «Animali vicino a me» (23/12/2026): pezzo comune del Metodo Atlanti (vicino.js). La Fauna non ha posti precisi (parchi, avvistamenti):
     ogni animale ha un solo punto, il centro della zona dove è più osservato (GBIF). L'elenco va dall'animale il cui punto è più vicino a te,
     con la distanza da quel punto; gli altri filtri restano. La posizione non lascia il telefono (niente servizi esterni per sapere il paese). */
  var vicini = null;
  var vicinoMio = Vicino.collega({
    bottone: $('vicino-a-me'), stato: $('vicino-stato'), tr: tr, lingua: function () { return L.locale(); },
    mappa: function () { return pronta ? mappa : null; }, voci: function () { return specie; },
    lat: function (s) { return s.la; }, lon: function (s) { return s.lon; }, quanti: 5, maxZoom: 8,
    mostra: function (lista) {
      fermaGiro();
      vicini = {}; lista.forEach(function (x) { vicini[x.voce.id] = x.km; });
      if (estinti) impostaModo('specie');
      $('cerca').value = ''; filtri.testo = ''; document.getElementById('app').classList.remove('cercando');
      aggiorna(); $('elenco').scrollTop = 0;
    }
  });
  /* Ricerca con bandierina (23/12/2026): pezzo comune del Metodo Atlanti (ricerca.js), al posto del vecchio Invio/freccia giù.
     Mentre scrivi, la tendina propone gli animali (nomi nelle 5 lingue e latino; dati senza sinonimi) e le città e i paesi del mondo;
     l'elenco sotto continua a filtrarsi come prima. Bandierina = il paese principale (endemico, poi d'origine, poi il più osservato). */
  var puntina = null, altriNomi = {};
  function volaSu(m) {
    /* il nome di una città non è un animale: l'elenco torna completo */
    $('cerca').value = m.nome; filtri.testo = ''; aggiorna();
    document.getElementById('app').classList.remove('cercando', 'pannello-aperto');
    quandoPronta(function () {
      fermaGiro();
      if (m.limiti) mappa.fitBounds(m.limiti, { padding: 60, maxZoom: 11.5 }); else mappa.flyTo({ center: [m.lon, m.lat], zoom: 8 });
      if (!puntina) { var el = document.createElement('div'); el.className = 'puntina'; puntina = new maplibregl.Marker({ element: el }); }
      puntina.setLngLat([m.lon, m.lat]).addTo(mappa);
    });
  }
  /* 81.000 animali sono troppi da passare tutti a ricerca.js a ogni lettera (300-800 ms): gli si passano solo i candidati, cioè gli animali
     che hanno ogni parola cercata da qualche parte fra nomi, latino, gruppo, ordine, famiglia e paesi (lo stesso testo che ricerca.js
     guarda, quindi nessun risultato si perde). Il testo di ogni animale si prepara una volta per lingua, e di nuovo quando arrivano
     i nomi nelle altre lingue. */
  var indiceRicerca = { chiave: '', testi: [] }, preparando = null;
  function testoRicerca(s) { return Ricerca.semplifica((s.n || []).concat(s.lat).join(' ')) + ' ' + Ricerca.semplifica(altroRicerca(s).join(' ')); }
  /* tutto subito (si sta cercando) oppure a pezzi da 3.000 animali, nei momenti liberi, così la prima lettera non aspetta 2 secondi */
  function preparaIndice(subito) {
    var chiave = lingua() + '|' + specie.length + '|' + restoPronto;
    if (indiceRicerca.chiave !== chiave) { indiceRicerca = { chiave: chiave, testi: [] }; clearTimeout(preparando); preparando = null; }
    var t = indiceRicerca.testi;
    if (subito) { while (t.length < specie.length) t.push(testoRicerca(specie[t.length])); return; }
    if (preparando || t.length >= specie.length) return;
    (function pezzo() {
      if (indiceRicerca.chiave !== chiave) return;
      for (var fine = Math.min(specie.length, t.length + 3000); t.length < fine;) t.push(testoRicerca(specie[t.length]));
      preparando = t.length < specie.length ? setTimeout(pezzo, 30) : null;
    })();
  }
  function candidati() {
    var parole = Ricerca.semplifica($('cerca').value).split(' ').filter(Boolean);
    if (!parole.length) return [];
    preparaIndice(true);
    var t = indiceRicerca.testi, fuori = [];
    for (var i = 0; i < specie.length; i++) {
      for (var k = 0; k < parole.length && t[i].indexOf(parole[k]) !== -1; k++);
      if (k === parole.length) fuori.push(specie[i]);
    }
    return fuori;
  }
  function altroRicerca(s) {
    if (altriNomi.lingua !== lingua()) altriNomi = { lingua: lingua(), m: new WeakMap() };
    var x = altriNomi.m.get(s);
    if (!x) {
      var pp = A.provenienza(s, 999).tutti.concat(s.p || []).filter(function (c, i, v) { return v.indexOf(c) === i; });
      x = [tr(A.GRUPPO[s.g].nome), s.or, s.fa].concat(pp.map(nomePaese));
      altriNomi.m.set(s, x);
    }
    return x;
  }
  Ricerca.collega({
    casella: $('cerca'), tr: tr, lingua: lingua, voci: candidati,
    nomi: function (s) { return (s.n || []).concat(s.lat); },
    altro: altroRicerca,   /* «lupo italia»: gruppo, ordine, famiglia e tutti i paesi dove vive */
    /* fama: più paesi dove è osservato, una foto e una scheda scritta a mano lo fanno salire */
    fama: function (s) { return (s.p || []).length + (s.f || s.hf ? 20 : 0) + (curati[s.lat] ? 50 : 0); },
    nome: nome,
    altroNome: function (s) { return nome(s) !== s.lat ? s.lat : ''; },
    sigla: function (s) { return A.provenienza(s, 1).paesi[0] || ''; },
    sotto: function (s) {
      var pr = A.provenienza(s, 4), altri = pr.paesi.slice(1).map(nomePaese), resto = pr.paesi.length + pr.altri - 1 - altri.length;
      return [tr(A.GRUPPO[s.g].nome), [nomePaese(pr.paesi[0] || '')].concat(altri).filter(Boolean).join(', ') + (resto > 0 ? ' +' + L.numero(resto) : '')]
        .filter(Boolean).join(' · ');
    },
    scegli: function (s) { apriSpecie(s, true); quandoPronta(function () { mostraOmonimi(s); }); },
    vola: volaSu, nelMondo: true
  });
  $('elenco').addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    var tutti = Array.prototype.slice.call($('elenco').querySelectorAll('button.voce')), i = tutti.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    var j = i + (e.key === 'ArrowDown' ? 1 : -1);
    if (j < 0) $('cerca').focus(); else if (tutti[j]) tutti[j].focus();
  });
  $('mostra-filtri').addEventListener('click', function () {
    document.getElementById('app').classList.toggle('filtri-aperti');
    aggiornaFiltriAttivi();
  });
  $('paese').addEventListener('change', function () {
    filtri.paese = $('paese').value; aggiorna();
    $('nota-paese').hidden = !filtri.paese;
    if (!filtri.paese || !mappa) return;
    fermaGiro();
    chiedi('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&featureType=country&countrycodes=' + filtri.paese.toLowerCase() +
      '&q=' + encodeURIComponent(new Intl.DisplayNames(['en'], { type: 'region' }).of(filtri.paese)), {}, 10000)
      .then(function (d) {
        var b = d && d[0] && d[0].boundingbox;
        if (!b) return;
        inquadra([[Number(b[2]), Number(b[0])], [Number(b[3]), Number(b[1])]], 7);
      }).catch(function () {});
  });
  $('stato').addEventListener('change', function () { filtri.stato = $('stato').value; aggiorna(); });
  $('solo-curati').addEventListener('change', function () { filtri.soloCurati = $('solo-curati').checked; aggiorna(); });
  $('solo-storia').addEventListener('change', function () { filtri.soloStoria = $('solo-storia').checked; aggiorna(); });
  $('solo-migratori').addEventListener('change', function () { filtri.soloMigratori = $('solo-migratori').checked; aggiorna(); });
  $('miei-filtro').addEventListener('change', function () { filtri.miei = this.value; aggiorna(); });
  /* «Aa», grandezza del testo (pezzo comune testo.js, 26/12/2026): dopo un tocco la mappa rifà le sue misure */
  if (typeof Testo !== 'undefined') grandezzaTesto = Testo.collega({ bottone: $('aa'), spazi: $('spazi'), tr: tr, cambiato: function () { if (mappa) mappa.resize(); } });
  /* «Qui e adesso» (pezzo comune adesso.js, 26/12/2026; punto 48): le migrazioni di quel mese, dai mesi delle tappe di migrazioni.json.
     Prima gli animali che in quel mese sono in una tappa col nome (nidi, deposizione, sosta…), poi quelli in viaggio; «mese indicativo» quando
     la tappa lo dice (fonte con il mese approssimato). «Dal più vicino a me»: dal punto dove l'animale è a metà di quel mese. */
  /* la prima fonte https della rotta, col nome del sito (adesso.js la mostra sotto la voce) */
  function fonteRotta(r) {
    var u = (r.fonti || []).filter(function (x) { return /^https:\/\//.test(x); })[0];
    return u ? { nome: u.split('/')[2].replace(/^www\./, ''), url: u } : null;
  }
  function quandoRotta(r, m) {
    if (!r.rotta) return null;
    var p = A.posizione(r.rotta, m + 0.5); r._qui = p;
    var t = (r.tappe || []).filter(function (q) { return q[3] && typeof q[2] === 'number' && Math.floor(q[2]) === m; })[0];
    if (t) {
      var ind = /indicativ/i.test(t[3]), n = tappaNellaLingua(t[3]);
      n = n ? n.replace(/\s*\((?:mese|mes) indicativ[oa]\)/i, '') : tr('In una tappa del viaggio');
      return { motivo: n + (ind ? ' · ' + tr('mese indicativo') : ''), forza: 2, fonte: fonteRotta(r) };
    }
    return A.inViaggio(r, m) ? { motivo: tr('In viaggio'), forza: 1, fonte: fonteRotta(r) } : null;
  }
  if ($('apri-uccelli') && typeof UccelliMese !== 'undefined') { $('apri-uccelli').hidden = false; $('apri-uccelli').addEventListener('click', function () { apriComandi(false); apriUccelli(); }); }
  if (typeof Adesso !== 'undefined') adesso = Adesso.collega({ bottone: $('apri-adesso'), tr: tr, lingua: lingua, frase: 'Le migrazioni di questo mese.',
    voci: function () { return rotte; }, ci: function () { return rotte.length >= 20; },
    come: { id: function (r) { return r.id; }, nome: nomeRotta, lat: function (r) { return r._qui && r._qui.lat; }, lon: function (r) { return r._qui && r._qui.lon; } },
    quando: quandoRotta, apri: function (id) { if (rottaPerId[id]) { impostaModo('migrazioni'); apriRotta(rottaPerId[id], true); } } });
  /* «Percorsi guidati» (pezzo comune percorsi.js, 26/12/2026; punto 50): le tappe sono animali (dati/percorsi.json, controllato da
     strumenti/percorsi.py; mai gli animali con la sola zona). Si leggono dopo gli animali: una tappa sconosciuta toglie il suo percorso. */
  function avviaPercorsi() {
    if (typeof Percorsi === 'undefined' || percorsi) return;
    percorsi = Percorsi.collega({ bottone: $('apri-percorsi'), tr: tr, lingua: lingua, nome: function (id) { return perId[id] ? nome(perId[id]) : id; },
      esiste: function (id) { return !!perId[id] && !perId[id].soloZona; },
      vola: function (id) { var s = perId[id]; if (s) quandoPronta(function () { fermaGiro(); mappa.flyTo({ center: [s.lon, s.la], zoom: Math.max(mappa.getZoom(), 3.4), duration: pocoMovimento ? 0 : 1800, essential: true }); }); },
      apri: function (id) { if (perId[id]) { impostaModo('specie'); apriSpecie(perId[id], true); } },
      percorsi: leggi(dato('percorsi.json')).then(function (d) { return d.percorsi; }) });
    if (percorsi) percorsi.controllaLink();
  }
  /* «I miei ricordi» (pezzo comune ricordi.js, 26/12/2026): salva e ripristina preferiti, visti, note, album e mistero del giorno.
     Ha preso il posto dei vecchi bottoni «Salva in un file / Carica da un file» (niente due bottoni uguali); le copie vecchie
     («i-miei-animali-AAAA-MM-GG.json», fino alla v108) si leggono ancora: il file con quel nome lo prende importaMiei prima del pezzo comune. */
  if (typeof Ricordi !== 'undefined') {
    ricordi = Ricordi.collega({ contenitore: $('ricordi'), prefisso: 'fauna', nome: 'Atlante della Fauna', tr: tr, lingua: lingua,
      chiavi: ['fauna-miei', 'fauna-album', 'fauna-mistero'],
      unisci: { 'fauna-miei': function (ora, copia) { return A.unisciMiei(A.pulisciMiei(ora), A.pulisciMiei(copia)); } },
      valida: { 'fauna-miei': function (x) { return Object.keys(A.pulisciMiei(x)).length > 0; },
        'fauna-album': function (x) { return !!x && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).every(function (k) { return /^Q[1-9]\d{0,11}$/.test(k) && typeof x[k] === 'number'; }); },
        'fauna-mistero': function (x) { return typeof x === 'number' && x > 0; } } });
    $('ricordi').addEventListener('change', function (e) {
      var f = e.target && e.target.files && e.target.files[0];
      if (f && /^i-miei-animali-/.test(f.name)) { e.stopPropagation(); importaMiei(f); }
    }, true);
  }
  $('a-caso').addEventListener('click', function () {
    if (visibili.length) apriSpecie(visibili[Math.floor(Math.random() * visibili.length)], true);
  });
  /* «Togli i filtri»: dal bottone grande toglie anche la ricerca; dall'avviso sopra i risultati la ricerca resta */
  function azzeraFiltri(tieniTesto) {
    filtri = { testo: tieniTesto ? filtri.testo : '', gruppi: {}, paese: '', stato: '', soloCurati: false, soloStoria: false, soloMigratori: false };
    $('miei-filtro').value = '';
    if (!tieniTesto) { $('cerca').value = ''; document.getElementById('app').classList.remove('cercando', 'filtri-aperti'); }
    $('solo-curati').checked = false; $('solo-storia').checked = false; $('solo-migratori').checked = false;
    $('nota-paese').hidden = true;
    vicini = null; if (vicinoMio) vicinoMio.togli();
    disegnaGruppi(); riempiScelte(); aggiorna();
  }
  $('azzera').addEventListener('click', function () { azzeraFiltri(false); });
  $('tab-specie').addEventListener('click', function () { impostaModo('specie'); });
  $('tab-migrazioni').addEventListener('click', function () { impostaModo('migrazioni'); });
  $('tab-estinti').addEventListener('click', function () { impostaModo('estinti'); });
  $('vista-globo').addEventListener('click', function () { impostaVista(true); });
  $('vista-piana').addEventListener('click', function () { fermaGiro(); impostaVista(false); });
  $('sfondo-sat').addEventListener('click', function () { impostaSfondo(true); });
  $('sfondo-carta').addEventListener('click', function () { impostaSfondo(false); });
  $('etichette').addEventListener('click', function () { impostaNomi(!nomiAccesi); });
  $('rilievi').addEventListener('click', function () { impostaRilievi(!rilieviAccesi); });
  $('chiudi').addEventListener('click', chiudiScheda);
  $('apri-fonti').addEventListener('click', function (e) { e.preventDefault(); apriFonti(); }); $('apri-foglio').addEventListener('click', function (e) { e.preventDefault(); apriFoglio(); });
  ['rf-gruppo', 'rf-parte', 'rf-mese', 'rf-dist', 'rf-sic'].forEach(function (id) { $(id).addEventListener('change', cambiaFiltriRotte); });
  $('rf-azzera').addEventListener('click', function () { filtriRotte = { g: '', parte: '', mese: '', dist: '', sic: '' }; riempiFiltriRotte(); disegnaElencoRotte(); disegnaRotteSuMappa(); });
  $('chi-passa').addEventListener('click', function () { impostaCercaQui(!cercaQui); if (cercaQui) document.getElementById('app').classList.remove('pannello-aperto'); });
  $('apri-storie').addEventListener('click', apriStorie);
  $('confronto-vedi').addEventListener('click', inquadraConfronto);
  $('confronto-svuota').addEventListener('click', function () { aConfronto = []; disegnaConfronto(); if (rottaScelta) apriRotta(rottaScelta, false); });
  $('togli-oss').addEventListener('click', togliOsservazioni);
  $('gioca').addEventListener('click', function () { gioca(!inMoto); });
  $('mese').addEventListener('input', function () { gioca(false); impostaMese(Number($('mese').value), true); });
  $('apri-pannello').addEventListener('click', function () { document.getElementById('app').classList.toggle('pannello-aperto'); });
  $('chiudi-pannello').addEventListener('click', function () { document.getElementById('app').classList.remove('pannello-aperto'); });
  /* Punto 21 del Metodo (25/12/2026, come l'Archeologico): sul telefono la casella di ricerca sta sempre in vista sopra la mappa
     e i comandi della mappa stanno in un solo menu «Mappa ▾», così non coprono il globo. Sul computer non cambia niente.
     Si spostano gli stessi elementi: gli ascoltatori (e la tendina di ricerca.js, che sta dentro la casella) restano attaccati. */
  var TELEFONO = window.matchMedia('(max-width: 760px)');
  var casella = document.querySelector('label.cerca'), primaDellaCasella = casella.nextElementSibling, cartellaCasella = casella.parentNode;
  function sistemaRicerca() {
    if (TELEFONO.matches) $('barra-telefono').appendChild(casella);
    else if (casella.parentNode !== cartellaCasella) cartellaCasella.insertBefore(casella, primaDellaCasella);
  }
  sistemaRicerca();
  if (TELEFONO.addEventListener) TELEFONO.addEventListener('change', sistemaRicerca); else if (TELEFONO.addListener) TELEFONO.addListener(sistemaRicerca);
  function apriComandi(si) {
    $('comandi').classList.toggle('aperti', si);
    $('apri-comandi').setAttribute('aria-expanded', String(si));
  }
  $('apri-comandi').addEventListener('click', function () { apriComandi(!$('comandi').classList.contains('aperti')); });
  /* toccando un comando del menu (non il menu stesso) il menu si richiude; toccando la mappa si richiudono menu e pannello */
  $('comandi').addEventListener('click', function (e) { if (TELEFONO.matches && e.target.closest('.gruppo button')) setTimeout(function () { apriComandi(false); }, 150); });
  $('mappa').addEventListener('pointerdown', function () { apriComandi(false); if (TELEFONO.matches) document.getElementById('app').classList.remove('pannello-aperto'); });
  $('cerca').addEventListener('focus', function () { apriComandi(false); });
  /* sul telefono Invio senza scegliere dalla tendina mostra l'elenco dei risultati nel pannello */
  $('cerca').addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || !TELEFONO.matches) return;
    setTimeout(function () { if ($('scheda').hidden && $('cerca').value.trim()) { $('cerca').blur(); document.getElementById('app').classList.add('pannello-aperto'); } }, 250);
  });
  $('lente-chiudi').addEventListener('click', chiudiLente);
  $('lente-prima').addEventListener('click', function () { apriLente(fotoIndice - 1); });
  $('lente-dopo').addEventListener('click', function () { apriLente(fotoIndice + 1); });
  /* sul telefono: dito verso sinistra = foto dopo, verso destra = foto prima */
  var lenteX = null;
  $('lente-foto').addEventListener('touchstart', function (e) { lenteX = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  $('lente-foto').addEventListener('touchend', function (e) {
    if (lenteX === null || !e.changedTouches.length) return;
    var dx = e.changedTouches[0].clientX - lenteX; lenteX = null;
    if (Math.abs(dx) > 50) apriLente(fotoIndice + (dx < 0 ? 1 : -1));
  });
  $('lente').addEventListener('click', function (e) { if (e.target === $('lente')) chiudiLente(); });
  document.addEventListener('keydown', function (e) {
    if (!$('lente').hidden) {
      if (e.key === 'Escape') chiudiLente();
      if (e.key === 'ArrowLeft') apriLente(fotoIndice - 1);
      if (e.key === 'ArrowRight') apriLente(fotoIndice + 1);
    } else if (e.key === 'Escape' && !$('scheda').hidden) chiudiScheda();
  });

  /* ---------- Animaletti ---------- */
  /* 22/12/2026: i 6 bottoni in alto sono pescati a caso fra 26 animali, diversi a ogni visita (restano gli stessi se cambi lingua) */
  var parata = A.mescola(Animaletti.PARATA.slice(), Math.random).slice(0, 6);
  function disegnaAnimaletti() {
    function apri(lat) {
      var s = perLat[lat];
      if (!s) return;
      document.getElementById('app').classList.remove('pannello-aperto');
      if (modo !== 'specie') impostaModo('specie');
      apriSpecie(s, true);
    }
    [['parata', parata]].forEach(function (g) {
      $(g[0]).innerHTML = '';
      g[1].forEach(function (n) {
        var s = perLat[Animaletti.SPECIE[n]];
        Animaletti.crea(n, $(g[0]), s ? nome(s) : n, apri);
      });
    });
    /* lontano, uno stormo che attraversa il cielo */
    $('animali-mappa').innerHTML = '<div class="stormo">' + [0, 1, 2, 3, 4, 5, 6].map(function () { return Animaletti.svg('gru'); }).join('') + '</div>';
  }
  function impostaAnimaletti(si) {
    document.getElementById('app').classList.toggle('senza-animaletti', !si);
    $('mostra-animaletti').checked = si;
    try { localStorage.setItem('fauna-animaletti', si ? '1' : '0'); } catch (e) {}
  }
  $('mostra-animaletti').addEventListener('change', function () { impostaAnimaletti($('mostra-animaletti').checked); });
  try { if (localStorage.getItem('fauna-animaletti') === '0') impostaAnimaletti(false); } catch (e) {}
  disegnaAnimaletti();

  /* ---------- Musica: spenta finché non la accendi; la scelta resta per la prossima visita ---------- */
  function impostaMusica(si) {
    if (si) si = Musica.accendi(); else Musica.spegni();
    $('musica').setAttribute('aria-pressed', String(!!si));
    $('musica').classList.toggle('prepara', !!si && !Musica.pronta());   /* la prima volta il brano va preparato: un paio di secondi */
    try { localStorage.setItem('fauna-musica', si ? '1' : '0'); } catch (e) {}
  }
  if (!Musica.disponibile()) $('musica').hidden = true;
  else {
    $('musica').addEventListener('click', function () { impostaMusica(!Musica.accesa()); });
    Musica.quandoCambia(function () {
      $('musica').classList.remove('prepara');
      $('musica').setAttribute('aria-pressed', String(Musica.accesa()));
    });
    var volevaMusica = false;
    try { volevaMusica = localStorage.getItem('fauna-musica') === '1'; } catch (e) {}
    if (volevaMusica) {      /* il browser lascia partire il suono solo dopo un tocco */
      var alPrimoTocco = function (e) {
        document.removeEventListener('pointerdown', alPrimoTocco, true);
        if (e.target !== $('musica') && !Musica.accesa()) impostaMusica(true);
      };
      document.addEventListener('pointerdown', alPrimoTocco, true);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && Musica.accesa()) { Musica.spegni(); $('musica').setAttribute('data-ripresa', '1'); }
      else if (!document.hidden && $('musica').getAttribute('data-ripresa') === '1') {
        $('musica').removeAttribute('data-ripresa');
        Musica.accendi();
      }
    });
  }

  /* Copia di riserva sul dispositivo (sw.js): l'app si può installare, riparte in fretta e si apre anche senza rete. */
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () {});
  /* una scheda lasciata aperta a lungo si aggiorna da sola (versione.js, Metodo Atlanti 26/12/2026), ma mai mentre suona qualcosa:
     la musica (che riparte da sola al ritorno), un verso o un video, o mentre è aperto un percorso guidato */
  if (typeof Versione !== 'undefined') Versione.collega({ occupato: function () {
    if (typeof Musica !== 'undefined' && Musica.accesa && Musica.accesa()) return true;
  if (voceScheda && voceScheda.parla()) return true;
    if ([].some.call(document.querySelectorAll('audio, video'), function (e) { return !e.paused && !e.ended; })) return true;
    return [].some.call(document.querySelectorAll('.percorsi'), function (e) { return !e.hidden && e.getClientRects().length > 0; });
  } });

  /* ---------- Avvio ---------- */
  /* lingua: quella scelta l'ultima volta; alla prima apertura quella del telefono, se è una delle nostre; altrimenti italiano (Metodo Atlanti, punto 1) */
  /* dal 25/12/2026 anche il link ?lingua=ca (si ricorda) e l'app installata in catalano (?avvio=ca): A.linguaIniziale in logica.js */
  (function () {
    var salvata = null; try { salvata = localStorage.getItem('fauna-lingua'); } catch (e) {}
    var l = A.linguaIniziale(location.search, salvata, [].concat(navigator.languages || [], navigator.language || []));
    L.imposta(l);
    if (/[?&]lingua=[a-z]{2}(?:&|$)/.test(location.search)) { try { localStorage.setItem('fauna-lingua', l); } catch (e) {} }
    manifestoLingua();
  })();
  traduciPagina(); disegnaLingue(); disegnaTacche(); disegnaElenco();
  /* questi pezzi nascono prima che la lingua sia scelta: si ridisegnano nella lingua giusta (l'etichetta di «Aa» restava in italiano) */
  if (globo) globo.disegna();
  if (grandezzaTesto) grandezzaTesto.disegna();
  if (ricordi) ricordi.disegna();
  if (typeof Testo !== 'undefined' && mappa) Testo.comandiMappa($('mappa'), tr);
  $('mese-nome').textContent = nomeMese(mese);

  function leggi(f, quanto) {
    var c = new AbortController(), timer = setTimeout(function () { c.abort(); }, quanto || 120000);
    return fetch(f, { signal: c.signal }).then(function (r) { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); })
      .finally(function () { clearTimeout(timer); });
  }
  /* 22/12/2026: all'avvio solo la base degli animali e i nomi nella lingua dell'app (circa 1,9 MB compressi invece di 7):
     mappa, elenco e ricerca partono subito. Foto, paesi e nomi nelle altre lingue (il «resto», circa 3 MB) arrivano subito dopo:
     chi apre una scheda, un quiz o cambia lingua prima, aspetta quel momento (restoPromessa). */
  var restoPronto = false, paesiBase = [], linguaAvvio = lingua(), finitoResto;
  var restoPromessa = new Promise(function (ok) { finitoResto = ok; });
  function caricaResto() {
    var altre = A.LINGUE.filter(function (l) { return l !== linguaAvvio; });
    Promise.all([leggi(dato('specie/resto.json'))].concat(altre.map(function (l) { return leggi(dato('specie/nomi-' + l + '.json')); })))
      .then(function (d) {
        var nomi = {};
        altre.forEach(function (l, i) { nomi[l] = d[i + 1]; });
        A.completaSpecie(specie, d[0], nomi);
        restoPronto = true;
        setTimeout(function () { preparaIndice(false); }, 1500);   /* indice della ricerca, a pezzi */
        if (giochi) giochi.sfidaPronta();   /* link #sfida=… di un amico */
        riempiScelte(); aggiorna();
        finitoResto();
        avviaPercorsi();   /* «Percorsi guidati»: ora ci sono i nomi in tutte le lingue */
      }).catch(function () { setTimeout(caricaResto, 8000); });   /* rete caduta: si riprova */
  }
  Promise.all([leggi(dato('specie/base.json')), leggi(dato('specie/nomi-' + linguaAvvio + '.json')), leggi(dato('curati.json')).catch(function () { return {}; }),
    leggi(dato('migrazioni.json')), leggi(dato('etichette.json')).catch(function () { return {}; }), leggi(dato('storia.json')).catch(function () { return {}; })])
    .then(function (d) {
      specie = A.scompattaBase(d[0], linguaAvvio, d[1]); paesiBase = d[0].pz || [];
      d.splice(0, 1);   /* da qui d[0] è di nuovo «specie», come prima */
      curati = d[1]; etichette = d[3] || {}; storia = d[4] || {};
      specie.forEach(function (s) { perId[s.id] = s; if (!perLat[s.lat]) perLat[s.lat] = s; s.curato = !!curati[s.lat]; s.storia = !!storia[s.lat]; });
      /* chi conosce l'animale col vecchio nome scientifico lo trova lo stesso */
      specie.forEach(function (s) { (s.si || []).forEach(function (n) { if (!perLat[n]) perLat[n] = s; }); });
      rotte = d[2].map(function (r) {
        r.rotta = A.preparaRotta(r.tappe);
        r.parti = A.partiRotta(r.tappe);
        r.sic = A.sicurezzaRotta(r);
        r.linea = A.lineaRotta(r.rotta);
        r.sagoma = Animaletti.perSpecie(perLat[r.lat] || { lat: r.lat, g: r.tipo === 'acqua' ? 'p' : r.tipo === 'aria' ? 'u' : 'm' });
        rottaPerId[r.id] = r;
        if (perLat[r.lat]) perLat[r.lat].migra = true;
        return r;
      });
      disegnaAnimaletti(); giochiNellaLingua();   /* in catalano carica subito i nomi delle tappe per i giochi */
      if (adesso) adesso.aggiorna();   /* «Qui e adesso»: ora ci sono le rotte */
      disegnaGruppi(); riempiScelte(); disegnaTipi(); riempiFiltriRotte(); aggiorna(); disegnaElencoRotte(); disegnaRotteSuMappa();
      leggiIndirizzo();
      caricaResto();
      /* versi e storie arrivano dopo: non servono per aprire l'atlante */
      leggi(dato('storie.json')).then(function (x) {
        storie = x || [];
        if (rottaScelta && storie.some(function (st) { return st.r === rottaScelta.id; })) apriRotta(rottaScelta, false);   /* la storia arriva dopo la scheda */
        else if (vistaScheda === 'storie' && !$('scheda').hidden) apriStorie();
      }).catch(function () {});
      if (VENDIBILE) leggi(dato('foto_nc.json')).then(function (x) { (x.nc || []).forEach(function (q) { idNC[q] = 1; }); disegnaElenco(); }, function () {});
      leggi(dato('tracce.json')).then(function (x) {
        viaggiVeri = (x && x.viaggi) || {};   /* i viaggi veri arrivano dopo: se la scheda aperta ne ha uno, si ridisegna */
        if (rottaScelta && viaggiVeri[rottaScelta.lat]) apriRotta(rottaScelta, false);
        else if (scelta && scelta.pieno && viaggiVeri[scelta.lat]) disegnaScheda(scelta);
      }).catch(function () {});
      leggi(dato('versi.json')).then(function (x) {
        versi = (x && x.versi) || {};   /* formato comune con le Immersioni: {nome scientifico: [registrazioni]} */
      }).catch(function () {}).then(function () {
        versiPronti = true;
        Array.prototype.forEach.call(document.querySelectorAll('.verso-in-attesa'), function (el) {
          var lat = el.getAttribute('data-lat'), nuovo = document.createElement('div');
          nuovo.innerHTML = bloccoVerso(lat);
          el.replaceWith.apply(el, Array.prototype.slice.call(nuovo.childNodes));
        });
      });
    }).catch(function (e) {
      $('carica-errore').hidden = false;
      $('carica-errore').textContent = tr('Non riesco a caricare i dati degli animali.') + ' (' + e.message + ')';
    });
})();
