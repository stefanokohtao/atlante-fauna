/* Atlante della Fauna: mappa, schede degli animali e migrazioni. La logica pura sta in logica.js, i testi in lingue.js. */
(function () {
  'use strict';
  var A = Fauna, L = Lingue, tr = L.t;
  var $ = function (id) { return document.getElementById(id); };

  var MAX_ELENCO = 150, VERSIONE = 19;
  var specie = [], perId = {}, perLat = {}, curati = {}, storia = {}, etichette = {}, rotte = [], rottaPerId = {};
  var visibili = [];
  var filtri = { testo: '', gruppi: {}, paese: '', stato: '', soloCurati: false, soloStoria: false, soloMigratori: false };
  var tipiAccesi = { aria: true, acqua: true, terra: true };
  var modo = 'specie';            // 'specie' oppure 'migrazioni'
  var estinti = false;            // linguetta «Estinti» (la mappa resta quella degli animali)
  var filtroEx = { tipo: 'tutti', g: '' };
  var scelta = null;              // animale con la scheda aperta
  var rottaScelta = null;         // migrazione con la scheda aperta
  var mese = 1, inMoto = null;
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
  function miniatura(s) {
    return s && s.f ? '<img loading="lazy" alt="" src="' + A.sicuro(foto(s.f, 120)) + '">' : '<span class="senza-foto"></span>';
  }
  function fotoGrande(s, testo) {
    if (!s.f) return '<div class="foto foto-manca">' + Animaletti.svg(Animaletti.perSpecie(s)) + '<p class="nota">' + A.sicuro(tr('Non c\'è ancora una fotografia libera e sicura di questa specie.')) + '</p></div>';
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
    return '<span class="bollo-stato' + (st.id === 'VU' ? ' scuro' : '') + '" style="background:' + st.colore + '" title="' + A.sicuro(tr(st.nome)) + '">' +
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
    }).finally(function () { clearTimeout(timer); });
  }

  /* ---------- Nomi, confini, fiumi, laghi, monti e mari sopra il satellite ----------
     Disegnati dai dati di OpenStreetMap (OpenFreeMap): nella lingua dell'app quando esistono. */
  function nomeLuogo() {
    return ['coalesce', ['get', 'name:' + lingua()], ['get', 'name:latin'], ['get', 'name']];
  }
  function stratiNomi() {
    var ALONE = 'rgba(8, 14, 24, .85)';
    function z(a) { return ['interpolate', ['linear'], ['zoom']].concat(a); }
    function classe(elenco) { return ['in', ['get', 'class'], ['literal', elenco]]; }
    function confine(livelli) {
      return ['all', ['in', ['get', 'admin_level'], ['literal', livelli]], ['!=', ['get', 'maritime'], 1]];
    }
    function scritta(id, strato, minzoom, filtro, layout, paint, maxzoom) {
      var l = { id: id, type: 'symbol', source: 'nomi', 'source-layer': strato, minzoom: minzoom, filter: filtro,
        layout: Object.assign({ 'text-field': nomeLuogo(), 'text-font': ['Noto Sans Regular'], 'text-size': 12,
          'text-max-width': 8, 'text-padding': 3 }, layout),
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
        { 'text-field': ['case', ['has', 'ele'], ['concat', '▲ ', nomeLuogo(), '\n', ['to-string', ['get', 'ele']], ' m'], nomeLuogo()],
          'text-size': 10.5, 'symbol-sort-key': ['get', 'rank'] },
        { 'text-color': '#f6e4c0' }),
      scritta('ov-paesi', 'place', 9, classe(['village']),
        { 'text-size': z([9, 10.5, 14, 13.5]), 'symbol-sort-key': ['get', 'rank'] }, {}),
      scritta('ov-cittadine', 'place', 6.5, classe(['town']),
        { 'text-size': z([6.5, 10.5, 12, 15]), 'symbol-sort-key': ['get', 'rank'] }, {}),
      scritta('ov-citta', 'place', 3.2, classe(['city']),
        { 'text-font': ['Noto Sans Bold'], 'text-size': z([3.2, 10.5, 8, 15, 13, 20]), 'symbol-sort-key': ['get', 'rank'] }, {}),
      scritta('ov-regioni', 'place', 4.5, classe(['state', 'province']),
        { 'text-size': z([4.5, 10, 8, 13]), 'text-transform': 'uppercase', 'text-letter-spacing': 0.12,
          'symbol-sort-key': ['get', 'rank'] }, { 'text-color': '#ffe9a8' }, 9),
      scritta('ov-stati', 'place', 1.2, classe(['country']),
        { 'text-font': ['Noto Sans Bold'], 'text-size': z([1.2, 10, 5, 17]), 'symbol-sort-key': ['get', 'rank'] }, {}, 7.5),
      scritta('ov-continenti', 'place', 0, classe(['continent']),
        { 'text-font': ['Noto Sans Bold'], 'text-size': 14, 'text-transform': 'uppercase', 'text-letter-spacing': 0.2 },
        { 'text-color': '#ffe9a8' }, 1.6)
    ];
  }
  var STRATI_NOMI = stratiNomi().map(function (l) { return l.id; });
  var nomiAccesi = true, sfondoSatellite = true, rilieviAccesi = false;

  /* ---------- Mappa ---------- */
  var mappa;
  try {
    mappa = new maplibregl.Map({
      container: 'mappa',
      style: {
        version: 8,
        projection: { type: 'globe' },
        sources: {
          sat: {
            type: 'raster', tileSize: 256, maxzoom: 14,
            tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'],
            attribution: 'Satellite: <a href="https://s2maps.eu" target="_blank" rel="noopener">Sentinel-2 cloudless</a> di EOX (dati Copernicus Sentinel 2016–2017, CC BY 4.0)'
          },
          osm: {
            type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 19,
            attribution: 'Carta: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
          },
          nomi: {
            type: 'vector', url: 'https://tiles.openfreemap.org/planet',
            attribution: 'Nomi e confini: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> (OpenFreeMap)'
          },
          rilievo: {
            type: 'raster-dem', tileSize: 256, maxzoom: 12, encoding: 'terrarium',
            tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
            attribution: 'Rilievi: Mapzen / AWS · animali: <a href="https://www.wikidata.org" target="_blank" rel="noopener">Wikidata</a> e <a href="https://www.gbif.org" target="_blank" rel="noopener">GBIF</a> · testi e foto: Wikipedia e Wikimedia Commons'
          }
        },
        glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
        layers: [
          { id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-saturation': 0.12, 'raster-contrast': 0.08 } },
          { id: 'osm', type: 'raster', source: 'osm', layout: { visibility: 'none' } }
        ].concat(stratiNomi()),
        sky: {
          'sky-color': '#0b1a33', 'horizon-color': '#9cc4ff', 'fog-color': '#cfe3ff', 'sky-horizon-blend': 0.6,
          'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.4,
          'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0]
        }
      },
      center: [15, 20], zoom: window.innerWidth > 760 ? 1.7 : 0.9, minZoom: 0.5, maxZoom: 16, maxPitch: 75,
      attributionControl: { compact: true }
    });
    mappa.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
  } catch (e) {
    $('mappa-errore').hidden = false;
    $('mappa-errore').textContent = tr('Questo dispositivo non riesce a disegnare la mappa 3D. L\'elenco e le schede funzionano lo stesso.');
  }

  function vuoto() { return { type: 'FeatureCollection', features: [] }; }
  function quandoPronta(azione) {
    if (!mappa) return;
    if (pronta) azione(); else mappa.once('load', azione);
  }
  function margini() {
    var largo = window.innerWidth > 760, aperta = !$('scheda').hidden;
    return { top: 60, left: 20, right: largo && aperta ? 440 : 20, bottom: largo ? (modo === 'migrazioni' ? 110 : 30) : Math.round(window.innerHeight * (aperta ? 0.5 : 0.1)) };
  }

  /* Porta la mappa su un riquadro [[ovest, sud], [est, nord]] lasciando libero lo spazio coperto dalla scheda.
     Il calcolo è fatto a mano perché sul globo quello della libreria a volte non riesce. */
  function inquadra(q, zoomMassimo) {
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
    ['specie', 'scelto', 'rotte', 'rotta-scelta', 'tappe'].forEach(function (id) {
      mappa.addSource(id, { type: 'geojson', data: vuoto() });
    });
    /* da lontano solo i più conosciuti (r = posto in classifica fra quelli filtrati) */
    var QUANTI = ['step', ['zoom'], 450, 2.2, 900, 3, 1800, 4, 4000, 5, 100000];
    mappa.addLayer({ id: 'punti', type: 'circle', source: 'specie', filter: ['<=', ['get', 'r'], QUANTI],
      paint: {
        'circle-color': COLORE_GRUPPO,
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 3, 3, 4.5, 6, 7, 10, 9],
        'circle-stroke-color': '#ffffff', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 0, 0.6, 5, 1.4],
        'circle-opacity': 0.95
      } });
    mappa.addLayer({ id: 'punti-nomi', type: 'symbol', source: 'specie', minzoom: 4.5, filter: ['<=', ['get', 'r'], QUANTI],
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
      var s = perId[e.features[0].properties.id];
      if (s) apriSpecie(s, false);
    });
    preparaViaggi();
    function toccoRotta(e) {
      if (e.originalEvent && e.originalEvent.viaggio) return;
      var r = rottaPerId[e.features[0].properties.id];
      if (r) apriRotta(r, false);
    }
    mappa.on('click', 'rotte-tocco', toccoRotta);
  }

  if (mappa) {
    mappa.on('load', function () {
      /* sul telefono i crediti partono chiusi nella ⓘ: aperti coprirebbero le scritte in basso */
      if (window.innerWidth <= 760) {
        var crediti = document.querySelector('.maplibregl-ctrl-attrib');
        if (crediti) { crediti.classList.remove('maplibregl-compact-show'); crediti.removeAttribute('open'); }
      }
      preparaStrati();
      pronta = true;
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
      mappa.setLayoutProperty('osm', 'visibility', satellite ? 'none' : 'visible');
    });
    $('etichette').hidden = !satellite;   // la carta ha già i suoi nomi
    impostaNomi(nomiAccesi);
  }
  function impostaNomi(accesi) {
    nomiAccesi = accesi;
    $('etichette').setAttribute('aria-pressed', String(accesi));
    quandoPronta(function () {
      STRATI_NOMI.forEach(function (id) {
        if (mappa.getLayer(id)) mappa.setLayoutProperty(id, 'visibility', accesi && sfondoSatellite ? 'visible' : 'none');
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
  function togliOsservazioni() {
    $('legenda-oss').hidden = true;
    if (!pronta) return;
    if (mappa.getLayer('oss')) mappa.removeLayer('oss');
    if (mappa.getSource('oss')) mappa.removeSource('oss');
  }
  function mostraOsservazioni(s) {
    quandoPronta(function () {
      togliOsservazioni();
      var filtro = s.mu ? '' : '&basisOfRecord=HUMAN_OBSERVATION&basisOfRecord=MACHINE_OBSERVATION';
      mappa.addSource('oss', { type: 'raster', tileSize: 512, maxzoom: 12,
        tiles: ['https://api.gbif.org/v2/map/occurrence/density/{z}/{x}/{y}@1x.png?srs=EPSG:3857&taxonKey=' + s.k +
          '&bin=hex&hexPerTile=46&style=classic.poly' + filtro],
        attribution: 'Osservazioni: <a href="https://www.gbif.org/species/' + s.k + '" target="_blank" rel="noopener">GBIF.org</a>' });
      mappa.addLayer({ id: 'oss', type: 'raster', source: 'oss', paint: { 'raster-opacity': 0.78 } }, STRATI_NOMI[0]);
      $('legenda-oss-testo').textContent = tr('Dove è stato osservato: {nome}', { nome: nome(s) });
      $('legenda-oss').hidden = false;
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
    specie.forEach(function (s) { (s.p || []).concat(s.en || []).forEach(function (c) { paesi[c] = true; }); });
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
      .sort(function (a, b) { return (b.f ? 1 : 0) - (a.f ? 1 : 0) || nome(a).localeCompare(nome(b), L.locale()); }) : A.filtra(specie, filtri);
    var cercato = estinti ? '' : A.semplifica(filtri.testo).trim();
    if (cercato) {
      /* prima chi si chiama proprio così, poi chi ha le lettere cercate all'inizio di una parola, ultimi chi le ha dentro una parola */
      visibili = visibili.map(function (s, i) {
        return { s: s, k: A.pertinenza(s, cercato, nome(s)) * 1e6 + i };
      }).sort(function (a, b) { return a.k - b.k; }).map(function (x) { return x.s; });
    }
    if (estinti) disegnaEstinti();
    else { $('conta').textContent = L.numero(visibili.length); disegnaElenco(); }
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
      bandiere(s) + '</span>' + bolloStato(s);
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
  function traduciPezzo(testo, da, a) {
    if (da === a || !testo) return Promise.resolve(testo);
    var chiave = 'fau-tr:' + da + ':' + a + ':' + testo;
    if (memoriaTrad[chiave]) return Promise.resolve(memoriaTrad[chiave]);
    try { var salvata = localStorage.getItem(chiave); if (salvata) { memoriaTrad[chiave] = salvata; return Promise.resolve(salvata); } } catch (e) {}
    return chiedi(TRADUTTORE, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source_language: da, target_language: a, format: 'text', content: testo }) }, 45000)
      .then(function (d) {
        if (!d || typeof d.translation !== 'string' || !d.translation.trim()) throw new Error('risposta vuota');
        memoriaTrad[chiave] = d.translation.trim();
        try { localStorage.setItem(chiave, memoriaTrad[chiave]); } catch (e) {}
        return memoriaTrad[chiave];
      });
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
  function traduciElementi(radice) {
    if (lingua() === 'it') return;
    var a = lingua(), giro = giroScheda;
    Array.prototype.reduce.call(radice.querySelectorAll('[data-it]'), function (prima, el) {
      return prima.then(function () { return traduciPezzo(el.getAttribute('data-it'), 'it', a); }).then(function (t) {
        if (giro === giroScheda && lingua() === a) { el.textContent = t; el.removeAttribute('data-it'); }
      }).catch(function () {});
    }, Promise.resolve());
  }
  function it(testo, etichetta) {
    return '<' + (etichetta || 'span') + ' data-it="' + A.sicuro(testo) + '">' + A.sicuro(testo) + '</' + (etichetta || 'span') + '>';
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
    scelta = s; rottaScelta = null;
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
    scelta = null; rottaScelta = null; giroScheda++;
    quandoPronta(function () {
      mappa.getSource('scelto').setData(vuoto());
      mappa.getSource('rotta-scelta').setData(vuoto());
      mappa.getSource('tappe').setData(vuoto());
      togliOsservazioni();
      aggiornaAnimali();
    });
  }

  /* I dettagli di una specie stanno in 256 file (dati/schede/NNN.json): si legge solo quello che serve. */
  var mazzi = {};
  function dettagli(s) {
    if (s.pieno) return Promise.resolve(s);
    var n = ('00' + (Number(String(s.id).slice(1)) % 256)).slice(-3);
    if (!mazzi[n]) {
      mazzi[n] = leggi('dati/schede/' + n + '.json?v=' + VERSIONE);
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

  function disegnaScheda(s) {
    if (!s.pieno) return;
    var l = lingua(), g = A.GRUPPO[s.g], c = curati[s.lat], st = A.STATO[A.statoDi(s)];
    var nomi = [['Italiano', s.n[0]], ['Castellano', s.n[2]], ['English', s.n[1]], ['Français', s.n[3]]];
    var paesi = s.p || [], rotteSue = rotte.filter(function (r) { return r.lat === s.lat; });
    var h = '';
    h += fotoGrande(s, nome(s));
    h += '<p class="etichetta" style="color:' + g.colore + '">' + A.sicuro(tr(g.nome)) + (c ? ' · ' + A.sicuro(tr('scheda dell\'Atlante')) : '') +
      (storia[s.lat] ? ' · ' + A.sicuro(tr('nella storia dell\'uomo')) : '') + '</p>';
    h += '<h2 class="scheda-titolo">' + A.sicuro(nome(s)) + '</h2>' + nomeAltrove(s, 'p');
    h += '<p class="latino"><em>' + A.sicuro(s.lat) + '</em>' + (s.au ? ' <span class="autore">' + A.sicuro(s.au) + '</span>' : '') + '</p>';
    var madre = specieMadre(s);
    if (madre) h += '<p class="madre">' + A.sicuro(tr('Sottospecie di')) + ' <button type="button" class="bottone-piccolo" data-vai="' + A.sicuro(madre.lat) + '">' +
      A.sicuro(nome(madre) || madre.lat) + '</button></p>';
    h += '<p class="stato"><span class="bollo" style="background:' + st.colore + '">' + (st.id === 'FO' ? '†' : st.id) + '</span> ' + A.sicuro(tr(st.nome)) + ' <small>(' +
      A.sicuro(tr(st.id === 'FO' ? 'Wikidata e GBIF' : st.id === 'FE' || st.id === 'PE' ? 'WWF' : st.id === 'NE' ? 'la Lista Rossa IUCN non l\'ha ancora studiata' :
        st.id === 'RT' ? 'la Lista Rossa IUCN la dà ancora per estinta' : 'Lista Rossa IUCN')) + ')</small></p>';
    if (s.fe || s.qd || s.fw) {
      h += '<p class="nota">' + (s.fe ? A.sicuro(tr(s.fe === 'funzionale' ? 'Secondo il WWF è funzionalmente estinto: ne restano pochissimi e non possono più salvare la specie da soli.' :
        'Secondo il WWF è probabilmente estinto: in natura non viene visto da molti anni.')) + ' ' : '') +
        (s.qd ? '<strong>' + A.sicuro(tr(s.rt ? 'Ritrovata:' : s.fe ? 'Situazione:' : 'Scomparsa:')) + '</strong> ' +
          (s.rt ? '<span data-it="' + A.sicuro(s.qd) + '">' + A.sicuro(s.qd) + '</span>' : A.sicuro(s.qd)) + ' ' : '') +
        (s.fw ? '<small>(' + A.sicuro(tr('fonti')) + ': ' + s.fw.map(function (u, i) { return '<a href="' + A.sicuro(u) + '" target="_blank" rel="noopener">' + (i + 1) + '</a>'; }).join(', ') + ')</small>' : '') + '</p>';
    }

    h += confronto(s, c);

    var sto = storia[s.lat];
    if (sto && sto.t && sto.t.length) {
      h += '<section class="storia"><h3>' + A.sicuro(tr('Nella storia dell\'uomo')) + '</h3><ul class="curiosita">' + sto.t.map(function (x) { return it(x, 'li'); }).join('') + '</ul>' +
        '<p class="nota">' + A.sicuro(tr('Fonti:')) + ' ' + sto.f.map(function (u, i) {
          return '<a href="' + A.sicuro(u) + '" target="_blank" rel="noopener">' + A.sicuro(decodeURIComponent(u.split('/wiki/')[1] || String(i + 1)).replace(/_/g, ' ')) + '</a>';
        }).join(' · ') + ' <small>(Wikipedia)</small></p></section>';
    }

    h += '<h3>' + A.sicuro(tr('I nomi')) + '</h3><dl class="nomi">';
    nomi.forEach(function (n) { h += riga(n[0], n[1] ? A.sicuro(n[1]) : '<span class="manca">' + A.sicuro(tr('nessun nome comune trovato')) + '</span>'); });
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
      h += '<div class="azioni">' + rotteSue.map(function (r) {
        return '<button type="button" class="bottone-piccolo" data-rotta="' + A.sicuro(r.id) + '">↝ ' + A.sicuro(tr('Vedi la migrazione sulla mappa')) + '</button>';
      }).join(' ') + '</div>';
    }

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
    if (c && c.misure && Object.keys(c.misure).length) {
      h += '<p class="sottotitolo">' + A.sicuro(tr('Misure trovate nelle fonti lette per l\'Atlante')) + '</p><dl>' + Object.keys(c.misure).map(function (k) {
        return riga(tr(MISURE[k] || 'Altro dato'), '<span lang="it">' + A.sicuro(String(c.misure[k])) + '</span>');
      }).join('') + '</dl>' + (l === 'it' ? '' : '<p class="nota">' + A.sicuro(tr('Queste misure sono in italiano: la traduzione automatica le sbagliava.')) + '</p>');
    }
    if (s.ps || s.lu || s.vi) h += '<p class="nota">' + A.sicuro(tr('Misure registrate su Wikidata: sono valori massimi o tipici, non medie precise.')) + '</p>';
    if (s.vs) h += '<p class="verso"><strong>' + A.sicuro(tr('Ascolta il verso')) + '</strong><audio controls preload="none" src="' + A.sicuro('https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(s.vs)) + '"></audio></p>';

    h += '<h3>' + A.sicuro(tr('Maschio e femmina')) + '</h3>';
    if (c && c.mf) h += '<p>' + it(c.mf) + '</p>';
    var misureSesso = [[tr('Peso'), s.ps, A.peso], [tr('Lunghezza'), s.lu, A.lunghezza], [tr('Altezza'), s.al, A.lunghezza]].filter(function (x) { return x[1] && x[1].m && x[1].f; });
    if (misureSesso.length) h += '<ul class="sessi">' + misureSesso.map(function (x) {
      return '<li>' + A.sicuro(x[0]) + ': ♂ ' + x[2](x[1].m, l) + ' · ♀ ' + x[2](x[1].f, l) + '</li>';
    }).join('') + '</ul>';
    h += '<div id="sesso-wiki"><p class="nota">' + A.sicuro(tr('Cerco nella voce di Wikipedia…')) + '</p></div>';

    h += '<h3>' + A.sicuro(tr('Piccoli e adulti')) + '</h3>';
    if (c && c.gio) h += '<p>' + it(c.gio) + '</p>';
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
    h += '<div id="eta-wiki"><p class="nota">' + A.sicuro(tr('Cerco nella voce di Wikipedia…')) + '</p></div>';

    if (s.sn) h += '<h3>' + A.sicuro(tr('Sottospecie')) + '</h3><div id="sottospecie"><p class="nota">' + A.sicuro(tr('Sto caricando le sottospecie…')) + '</p></div>';

    if (c && c.cur && c.cur.length) {
      h += '<h3>' + A.sicuro(tr('Curiosità')) + '</h3><ul class="curiosita">' + c.cur.map(function (x) { return it(x, 'li'); }).join('') + '</ul>';
    }

    h += '<h3>' + A.sicuro(tr('Galleria di foto')) + '</h3><div id="galleria" class="galleria"><p class="nota">' + A.sicuro(tr('Sto cercando le fotografie…')) + '</p></div>';
    h += '<h3>' + A.sicuro(tr('Tutto quello che si sa')) + '</h3><div id="wiki"><p class="nota">' + A.sicuro(tr('Sto leggendo la voce di Wikipedia…')) + '</p></div>';

    h += '<p class="fonte">' + A.sicuro(tr('Fonti:')) + ' <a target="_blank" rel="noopener" href="https://www.wikidata.org/wiki/' + A.sicuro(s.id) + '">Wikidata</a> · ' +
      '<a target="_blank" rel="noopener" href="https://www.gbif.org/species/' + s.k + '">GBIF</a> · ' +
      '<a target="_blank" rel="noopener" href="https://commons.wikimedia.org/wiki/Special:Search?search=' + encodeURIComponent(s.lat) + '">Wikimedia Commons</a>' +
      ' · ' + collegamento('https://www.iucnredlist.org/search?query=' + encodeURIComponent(s.lat) + '&searchType=species', 'IUCN Red List') +
      (s.an ? ' · ' + collegamento('https://genomics.senescence.info/species/', 'AnAge') : '') +
      (s.el ? ' · ' + collegamento('https://doi.org/10.1890/13-1917.1', 'EltonTraits 1.0') : '') +
      (c ? ' · ' + A.sicuro(tr('differenze fra i sessi e curiosità scritte per l\'Atlante')) : '') + '</p>';
    if ((c || sto) && l !== 'it') h += '<p class="nota">' + A.sicuro(tr('I testi scritti per l\'Atlante sono tradotti automaticamente dall\'italiano: possono contenere errori.')) + '</p>';
    $('scheda-corpo').innerHTML = h;
    collegaSchede($('scheda-corpo'));

    Array.prototype.forEach.call($('scheda-corpo').querySelectorAll('[data-rotta]'), function (b) {
      b.addEventListener('click', function () { impostaModo('migrazioni'); apriRotta(rottaPerId[b.getAttribute('data-rotta')], true); });
    });
    traduciElementi($('scheda-corpo'));
    caricaWikipedia(s, giroScheda);
    caricaGalleria(s, giroScheda);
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

  /* Mette in un riquadro le frasi trovate nella voce, con il bottone per tradurle se sono in un'altra lingua. */
  function mostraFrasi(box, trovate, usata, straniera, seVuoto) {
    if (!box) return;
    if (!trovate.length) { box.innerHTML = seVuoto ? '<p class="nota">' + A.sicuro(seVuoto) + '</p>' : ''; return; }
    var l = lingua();
    box.innerHTML = '<p class="nota">' + A.sicuro(tr('Frasi trovate nella voce di Wikipedia:')) + '</p><ul class="sessi">' +
      trovate.map(function (f) { return '<li>' + A.sicuro(f) + '</li>'; }).join('') + '</ul>' + (straniera ? bottoneTraduci(usata) : '');
    var b = box.querySelector('.traduci');
    if (b) b.addEventListener('click', function () {
      b.disabled = true; b.textContent = tr('Sto traducendo…');
      Promise.all(trovate.map(function (f) { return traduciPezzo(f, usata, l); })).then(function (t) {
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
        var comune = x[3] ? (x[3][i] || x[3][1] || x[3][0] || x[3][2] || x[3][3]) : '';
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
      var nomi = [['Italiano', x[3][0]], ['Castellano', x[3][2]], ['English', x[3][1]], ['Français', x[3][3]]].filter(function (n) { return n[1]; });
      if (nomi.length) h += '<dl class="nomi">' + nomi.map(function (n) { return riga(n[0], A.sicuro(n[1])); }).join('') + '</dl>';
    }
    var sua = perLat[x[0]];
    if (sua && sua.lat === x[0]) h += '<p><button type="button" class="bottone-piccolo" data-vai="' + A.sicuro(x[0]) + '">' + A.sicuro(tr('Apri la sua scheda')) + '</button></p>';
    h += '<p class="fonte">' + collegamento('https://www.gbif.org/species/' + x[2], 'GBIF') + '</p>';
    var ordine = [l].concat(['en', 'it', 'es', 'fr'].filter(function (y) { return y !== l; })), usata = null;
    ordine.forEach(function (y) { if (!usata && w[A.LINGUE.indexOf(y)]) usata = y; });
    if (!usata) { box.innerHTML = h + '<p class="nota">' + A.sicuro(tr('Nessuna voce di Wikipedia per questa sottospecie.')) + '</p>'; collegaSchede(box); return; }
    box.innerHTML = h + '<div class="sotto-wiki"><p class="nota">' + A.sicuro(tr('Sto leggendo la voce di Wikipedia…')) + '</p></div>';
    collegaSchede(box);
    var titolo = w[A.LINGUE.indexOf(usata)], dentro = box.querySelector('.sotto-wiki'), straniera = usata !== l;
    voce(usata, titolo).then(function (testo) {
      var sez = A.sezioni(testo), intro = sez.length ? sez[0].testo : '';
      dentro.innerHTML = '<div class="testo-wiki">' + paragrafi(intro) + '</div>' +
        '<p><strong>' + A.sicuro(tr('Maschio e femmina')) + '</strong></p><div class="s-sesso"></div>' +
        '<p><strong>' + A.sicuro(tr('Piccoli e adulti')) + '</strong></p><div class="s-eta"></div>' +
        '<p class="fonte">' + A.sicuro(tr('Testo di')) + ' ' + collegamento('https://' + usata + '.wikipedia.org/wiki/' + encodeURIComponent(titolo.replace(/ /g, '_')), 'Wikipedia') + ' (CC BY-SA)</p>';
      mostraFrasi(dentro.querySelector('.s-sesso'), A.frasiSesso(testo, usata, 4), usata, straniera, tr('Nella voce di Wikipedia non ho trovato frasi sulle differenze fra maschio e femmina.'));
      mostraFrasi(dentro.querySelector('.s-eta'), A.frasiEta(testo, usata, 4), usata, straniera, tr('Nella voce di Wikipedia non ho trovato frasi sulle differenze fra piccoli e adulti.'));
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
  function caricaWikipedia(s, giro) {
    var l = lingua(), i = A.LINGUE.indexOf(l);
    var ordine = [l].concat(['en', 'it', 'es', 'fr'].filter(function (x) { return x !== l; }));
    var usata = null;
    ordine.forEach(function (x) { if (!usata && s.w[A.LINGUE.indexOf(x)]) usata = x; });
    var box = $('wiki'), boxSesso = $('sesso-wiki');
    if (!usata) {
      box.innerHTML = '<p class="nota">' + A.sicuro(tr('Non c\'è una voce di Wikipedia in queste quattro lingue.')) + '</p>';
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
          Promise.all(x.testo.split(/\n+/).filter(function (p) { return p.trim(); }).map(function (p) { return traduciTesto(p, usata, l); }))
            .then(function (pezzi) { div.innerHTML = pezzi.map(function (p) { return '<p>' + A.sicuro(p) + '</p>'; }).join(''); b.remove(); })
            .catch(function () { b.disabled = false; b.textContent = tr('Traduzione non riuscita: riprova'); });
        });
      });

      mostraFrasi(boxSesso, A.frasiSesso(testo, usata, 6), usata, straniera,
        curati[s.lat] && curati[s.lat].mf ? '' : tr('Nella voce di Wikipedia non ho trovato frasi sulle differenze fra maschio e femmina.'));
      mostraFrasi($('eta-wiki'), A.frasiEta(testo, usata, 6), usata, straniera,
        curati[s.lat] && curati[s.lat].gio ? '' : tr('Nella voce di Wikipedia non ho trovato frasi sulle differenze fra piccoli e adulti.'));
    }).catch(function () {
      if (giro !== giroScheda) return;
      box.innerHTML = '<p class="nota">' + A.sicuro(tr('Non riesco a leggere Wikipedia in questo momento. Riprova fra poco.')) + '</p>';
      boxSesso.innerHTML = '';
      if ($('eta-wiki')) $('eta-wiki').innerHTML = '';
    });
  }

  /* ---------- Galleria di foto (Wikimedia Commons) ---------- */
  var COMMONS = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=url|mime|extmetadata' +
    '&iiurlwidth=330&iiextmetadatafilter=Artist|LicenseShortName';
  var fotoAperte = [], fotoIndice = 0;
  function senzaEtichette(t) { return String(t || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim(); }
  function estraiFoto(d) {
    var pagine = (d && d.query && d.query.pages) || {};
    return Object.keys(pagine).map(function (k) { return pagine[k]; })
      .sort(function (a, b) { return (a.index || 0) - (b.index || 0) || String(a.title).localeCompare(b.title); })
      .map(function (p) {
        var i = p.imageinfo && p.imageinfo[0];
        if (!i || !/^image\/(jpeg|png|webp)$/.test(i.mime || '') || !/^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(i.thumburl || '')) return null;
        if (/\b(map|range|distribution|mapa|carte|karte|skull|skeleton|logo|icon|stamp)\b/i.test(p.title)) return null;
        var m = i.extmetadata || {};
        return { titolo: p.title.replace(/^File:/, ''), mini: i.thumburl, pagina: i.descriptionurl,
          autore: senzaEtichette(m.Artist && m.Artist.value).slice(0, 80), licenza: senzaEtichette(m.LicenseShortName && m.LicenseShortName.value) };
      }).filter(Boolean);
  }
  function elencoFoto(s) {
    return chiedi('https://www.wikidata.org/w/api.php?action=wbgetclaims&format=json&origin=*&property=P373&entity=' + s.id)
      .then(function (d) {
        var c = d && d.claims && d.claims.P373 && d.claims.P373[0];
        return c && c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value;
      }).catch(function () { return null; })
      .then(function (categoria) {
        if (!categoria) return [];
        return chiedi(COMMONS + '&generator=categorymembers&gcmtype=file&gcmlimit=60&gcmtitle=' + encodeURIComponent('Category:' + categoria))
          .then(estraiFoto).catch(function () { return []; });
      }).then(function (lista) {
        if (lista.length >= 12) return lista;
        return chiedi(COMMONS + '&generator=search&gsrnamespace=6&gsrlimit=40&gsrsearch=' + encodeURIComponent('"' + s.lat + '" filetype:bitmap'))
          .then(function (d) {
            var visti = {};
            lista.forEach(function (f) { visti[f.titolo] = true; });
            return lista.concat(estraiFoto(d).filter(function (f) { return !visti[f.titolo]; }));
          }).catch(function () { return lista; });
      });
  }
  function caricaGalleria(s, giro) {
    elencoFoto(s).then(function (lista) {
      if (giro !== giroScheda) return;
      var box = $('galleria');
      lista = lista.slice(0, 30);
      if (!lista.length) { box.innerHTML = '<p class="nota">' + A.sicuro(tr('Non ho trovato altre fotografie libere di questo animale.')) + '</p>'; return; }
      fotoAperte = lista;
      box.innerHTML = '';
      lista.forEach(function (f, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', tr('Ingrandisci la fotografia {n}', { n: i + 1 }));
        b.innerHTML = '<img loading="lazy" alt="' + A.sicuro(nome(s)) + ' – ' + A.sicuro(tr('fotografia {n}', { n: i + 1 })) + '" src="' + A.sicuro(f.mini) + '">';
        b.addEventListener('click', function () { apriLente(i); });
        box.appendChild(b);
      });
      var nota = document.createElement('p');
      nota.className = 'nota';
      nota.textContent = tr('{n} fotografie da Wikimedia Commons: tocca per ingrandire e vedere autore e licenza.', { n: lista.length });
      box.appendChild(nota);
    });
  }
  function apriLente(i) {
    fotoIndice = (i + fotoAperte.length) % fotoAperte.length;
    var f = fotoAperte[fotoIndice];
    $('lente-foto').src = foto(f.titolo, 1280);
    $('lente-foto').alt = f.titolo;
    $('lente-testo').innerHTML = A.sicuro((fotoIndice + 1) + ' / ' + fotoAperte.length) + ' · ' + A.sicuro(f.autore || tr('autore non indicato')) +
      (f.licenza ? ' · ' + A.sicuro(f.licenza) : '') + ' · <a target="_blank" rel="noopener" href="' + A.sicuro(/^https:\/\/commons\.wikimedia\.org\//.test(f.pagina || '') ? f.pagina : 'https://commons.wikimedia.org') + '">Wikimedia Commons</a>';
    $('lente').hidden = false;
    $('lente-chiudi').focus();
  }
  function chiudiLente() { $('lente').hidden = true; $('lente-foto').removeAttribute('src'); }

  /* ---------- Migrazioni ---------- */
  function nomeRotta(r) {
    var s = perLat[r.lat];
    /* in italiano, se l'animale non ha un nome comune nell'elenco, vale quello scritto nella rotta */
    if (lingua() === 'it' && (!s || !s.n[0] || s.n[0] === s.lat)) return r.nome.split(':')[0];
    return s ? nome(s) : r.nome.split(':')[0];
  }
  function sottotitolo(r) { var p = r.nome.split(':'); return p.length > 1 ? p.slice(1).join(':').trim() : ''; }
  function rotteVisibili() { return rotte.filter(function (r) { return tipiAccesi[r.tipo]; }); }

  function disegnaRotteSuMappa() {
    if (!pronta) return;
    mappa.getSource('rotte').setData({ type: 'FeatureCollection', features: rotteVisibili().map(function (r) {
      return { type: 'Feature', geometry: { type: 'LineString', coordinates: r.linea }, properties: { id: r.id, tipo: r.tipo, nome: nomeRotta(r) } };
    }) });
    var visibile = modo === 'migrazioni' ? 'visible' : 'none';
    ['rotte-ombra', 'rotte', 'rotte-tocco'].forEach(function (id) { mappa.setLayoutProperty(id, 'visibility', visibile); });
    ['punti', 'punti-nomi'].forEach(function (id) { mappa.setLayoutProperty(id, 'visibility', modo === 'specie' ? 'visible' : 'none'); });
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
  }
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
        '<span><strong>' + A.sicuro(nomeRotta(r)) + '</strong><small>' + it(sottotitolo(r)) + '</small><small><i style="background:' +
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
  function fonti(lista) {
    return '<p class="nota fonte">' + A.sicuro(tr('Fonti:')) + ' ' + lista.map(function (u) { return '<a target="_blank" rel="noopener" href="' + A.sicuro(u) + '">' + A.sicuro(u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]) + '</a>'; }).join(' · ') + '</p>';
  }
  function apriRotta(r, vola) {
    if (!r) return;
    fermaGiro();
    rottaScelta = r; scelta = null;
    giroScheda++;
    togliOsservazioni();
    $('scheda').hidden = false;
    document.getElementById('app').classList.add('con-scheda');
    $('scheda').scrollTop = 0;
    document.getElementById('app').classList.remove('pannello-aperto');
    var s = perLat[r.lat], tipo = A.TIPI_ROTTA.filter(function (t) { return t.id === r.tipo; })[0];
    var h = '';
    if (s) h += fotoGrande(s, nome(s));
    h += '<p class="etichetta" style="color:#9a6a00">' + A.sicuro(tr('Migrazione')) + ' · ' + A.sicuro(tr(tipo.nome)) + '</p>';
    h += '<h2 class="scheda-titolo">' + A.sicuro(nomeRotta(r)) + '</h2>';
    if (sottotitolo(r)) h += '<p class="dove">' + it(sottotitolo(r)) + '</p>';
    h += '<p class="latino"><em>' + A.sicuro(r.lat) + '</em></p>';
    h += '<dl>' + riga(tr('Distanza'), it(r.km)) + '</dl>';
    h += '<p>' + it(r.descr) + '</p>';
    h += '<h3>' + A.sicuro(tr('Le tappe nell\'anno')) + '</h3><ol class="tappe">';
    r.rotta.punti.forEach(function (p, i) {
      if (!p.nome) return;
      h += '<li data-tappa="' + i + '"><button type="button" data-mese="' + p.mese + '"><strong>' + A.sicuro(nomeMese(p.mese)) + '</strong> ' + it(p.nome) + '</button></li>';
    });
    h += '</ol>';
    h += '<p class="nota">' + A.sicuro(tr('Tocca una tappa per portarci l\'animale, oppure premi ▶ in basso per vederlo viaggiare.')) + '</p>';
    h += '<div class="azioni"><button type="button" class="bottone-piccolo" id="segui" aria-pressed="false">' + A.sicuro(tr('Segui il viaggio')) + '</button></div>';
    if (s) h += '<div class="azioni"><button type="button" class="bottone-piccolo" id="apri-animale">' + A.sicuro(tr('Apri la scheda dell\'animale')) + '</button></div>';
    if (lingua() !== 'it') h += '<p class="nota">' + A.sicuro(tr('I testi scritti per l\'Atlante sono tradotti automaticamente dall\'italiano: possono contenere errori.')) + '</p>';
    h += '<p class="nota">' + A.sicuro(r.calc ? tr('Rotta calcolata dalle osservazioni di GBIF: è una media di tutta la specie, i singoli animali fanno strade diverse.') : tr('Rotta indicativa: è disegnata a mano sulle tappe note dagli studi scientifici, non è il tracciato GPS di un singolo animale.')) + '</p>';
    if (r.oss) h += '<p class="nota">' + A.sicuro(tr('Tappe in cui GBIF registra davvero la specie, in quel posto e in quella stagione: {a} su {b}.', { a: r.oss[0], b: r.oss[1] })) + '</p>';
    if (r.calc) h += fonti(['https://www.gbif.org/species/search?q=' + encodeURIComponent(r.lat), 'https://doi.org/10.1111/ele.13898']);
    else if (r.fonti && r.fonti.length) h += fonti(r.fonti);
    $('scheda-corpo').innerHTML = h;
    Array.prototype.forEach.call($('scheda-corpo').querySelectorAll('[data-mese]'), function (b) {
      b.addEventListener('click', function () { gioca(false); impostaMese(Number(b.getAttribute('data-mese')) % 12 || 12); });
    });
    $('segui').addEventListener('click', function () {
      var si = !Viaggi.inSeguito();
      Viaggi.segui(si);
      if (si) { if (!inMoto) gioca(true); mappa.easeTo({ zoom: Math.max(mappa.getZoom(), 3.2), padding: margini(), duration: 600 }); }
    });
    if (s) $('apri-animale').addEventListener('click', function () { impostaModo('specie'); apriSpecie(s, true); });
    traduciElementi($('scheda-corpo'));
    var giro = giroScheda;

    quandoPronta(function () {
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
      b.addEventListener('click', function () { cambiaLingua(c); });
      $('lingua-app').appendChild(b);
    });
  }
  function disegnaTacche() {
    var h = '';
    for (var m = 1; m <= 12; m++) h += '<span>' + A.sicuro(nomeMese(m).slice(0, 3)) + '</span>';
    $('mesi-tacche').innerHTML = h;
  }
  function cambiaLingua(codice) {
    L.imposta(codice);
    try { localStorage.setItem('fauna-lingua', codice); } catch (e) {}
    giroScheda++;
    traduciPagina(); disegnaLingue(); disegnaGruppi(); riempiScelte(); disegnaTipi(); disegnaTacche();
    aggiorna(); disegnaElencoRotte(); disegnaRotteSuMappa(); linguaNomi();
    $('mese-nome').textContent = nomeMese(mese);
    if (scelta) { disegnaScheda(scelta); if (!$('legenda-oss').hidden) $('legenda-oss-testo').textContent = tr('Dove è stato osservato: {nome}', { nome: nome(scelta) }); }
    else if (rottaScelta) apriRotta(rottaScelta, false);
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
  /* Da tastiera: freccia giù per scendere nei risultati, Invio (col mouse, non sul telefono) apre il primo */
  $('cerca').addEventListener('keydown', function (e) {
    var primo = $('elenco').querySelector('button.voce');
    if (e.key === 'ArrowDown' && primo) { e.preventDefault(); primo.focus(); }
    else if (e.key === 'Enter' && window.matchMedia('(pointer: fine)').matches && $('cerca').value.trim()) {
      clearTimeout(attesa);
      if (filtri.testo !== $('cerca').value) { filtri.testo = $('cerca').value; aggiorna(); primo = $('elenco').querySelector('button.voce'); }
      if (primo) { e.preventDefault(); primo.click(); }
    }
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
  $('a-caso').addEventListener('click', function () {
    if (visibili.length) apriSpecie(visibili[Math.floor(Math.random() * visibili.length)], true);
  });
  /* «Togli i filtri»: dal bottone grande toglie anche la ricerca; dall'avviso sopra i risultati la ricerca resta */
  function azzeraFiltri(tieniTesto) {
    filtri = { testo: tieniTesto ? filtri.testo : '', gruppi: {}, paese: '', stato: '', soloCurati: false, soloStoria: false, soloMigratori: false };
    if (!tieniTesto) { $('cerca').value = ''; document.getElementById('app').classList.remove('cercando', 'filtri-aperti'); }
    $('solo-curati').checked = false; $('solo-storia').checked = false; $('solo-migratori').checked = false;
    $('nota-paese').hidden = true;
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
  $('togli-oss').addEventListener('click', togliOsservazioni);
  $('gioca').addEventListener('click', function () { gioca(!inMoto); });
  $('mese').addEventListener('input', function () { gioca(false); impostaMese(Number($('mese').value), true); });
  $('apri-pannello').addEventListener('click', function () { document.getElementById('app').classList.toggle('pannello-aperto'); });
  $('chiudi-pannello').addEventListener('click', function () { document.getElementById('app').classList.remove('pannello-aperto'); });
  $('lente-chiudi').addEventListener('click', chiudiLente);
  $('lente-prima').addEventListener('click', function () { apriLente(fotoIndice - 1); });
  $('lente-dopo').addEventListener('click', function () { apriLente(fotoIndice + 1); });
  $('lente').addEventListener('click', function (e) { if (e.target === $('lente')) chiudiLente(); });
  document.addEventListener('keydown', function (e) {
    if (!$('lente').hidden) {
      if (e.key === 'Escape') chiudiLente();
      if (e.key === 'ArrowLeft') apriLente(fotoIndice - 1);
      if (e.key === 'ArrowRight') apriLente(fotoIndice + 1);
    } else if (e.key === 'Escape' && !$('scheda').hidden) chiudiScheda();
  });

  /* ---------- Animaletti ---------- */
  function disegnaAnimaletti() {
    function apri(lat) {
      var s = perLat[lat];
      if (!s) return;
      document.getElementById('app').classList.remove('pannello-aperto');
      if (modo !== 'specie') impostaModo('specie');
      apriSpecie(s, true);
    }
    [['parata', ['elefante', 'giraffa', 'leone', 'zebra', 'aquila', 'tartaruga']]].forEach(function (g) {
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

  /* ---------- Avvio ---------- */
  try { var salvata = localStorage.getItem('fauna-lingua'); if (salvata && L.CODICI.indexOf(salvata) !== -1) L.imposta(salvata); } catch (e) {}
  traduciPagina(); disegnaLingue(); disegnaTacche(); disegnaElenco();
  $('mese-nome').textContent = nomeMese(mese);

  function leggi(f) { return fetch(f).then(function (r) { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); }); }
  Promise.all([leggi('dati/specie.json?v=' + VERSIONE), leggi('dati/curati.json?v=' + VERSIONE).catch(function () { return {}; }), leggi('dati/migrazioni.json?v=' + VERSIONE),
    leggi('dati/etichette.json?v=' + VERSIONE).catch(function () { return {}; }), leggi('dati/storia.json?v=' + VERSIONE).catch(function () { return {}; })])
    .then(function (d) {
      specie = d[0]; curati = d[1]; etichette = d[3] || {}; storia = d[4] || {};
      specie.forEach(function (s) { perId[s.id] = s; if (!perLat[s.lat]) perLat[s.lat] = s; s.curato = !!curati[s.lat]; s.storia = !!storia[s.lat]; });
      /* chi conosce l'animale col vecchio nome scientifico lo trova lo stesso */
      specie.forEach(function (s) { (s.si || []).forEach(function (n) { if (!perLat[n]) perLat[n] = s; }); });
      rotte = d[2].map(function (r) {
        r.rotta = A.preparaRotta(r.tappe);
        r.linea = A.lineaRotta(r.rotta);
        r.sagoma = Animaletti.perSpecie(perLat[r.lat] || { lat: r.lat, g: r.tipo === 'acqua' ? 'p' : r.tipo === 'aria' ? 'u' : 'm' });
        rottaPerId[r.id] = r;
        if (perLat[r.lat]) perLat[r.lat].migra = true;
        return r;
      });
      disegnaAnimaletti();
      disegnaGruppi(); riempiScelte(); disegnaTipi(); aggiorna(); disegnaElencoRotte(); disegnaRotteSuMappa();
    }).catch(function (e) {
      $('carica-errore').hidden = false;
      $('carica-errore').textContent = tr('Non riesco a caricare i dati degli animali.') + ' (' + e.message + ')';
    });
})();
