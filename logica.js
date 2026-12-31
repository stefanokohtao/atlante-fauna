/* Logica pura dell'Atlante della Fauna (niente mappa, niente rete): così si può provare in automatico. */
var Fauna = (function () {
  'use strict';

  var LINGUE = ['it', 'en', 'es', 'fr', 'ca'];

  /* I grandi gruppi di animali: ognuno ha un colore sulla mappa. */
  var GRUPPI = [
    { id: 'm', nome: 'Mammiferi', colore: '#d2691e' },
    { id: 'u', nome: 'Uccelli', colore: '#2e86c1' },
    { id: 'r', nome: 'Rettili', colore: '#5d8a2f' },
    { id: 'a', nome: 'Anfibi', colore: '#16a085' },
    { id: 'p', nome: 'Pesci', colore: '#5b6ee1' },
    { id: 'i', nome: 'Insetti', colore: '#c0392b' },
    { id: 'x', nome: 'Altri invertebrati', colore: '#8e44ad' }
  ];
  var GRUPPO = {};
  GRUPPI.forEach(function (g) { GRUPPO[g.id] = g; });

  /* Stato di conservazione secondo la Lista Rossa IUCN. */
  var STATI = [
    { id: 'LC', nome: 'Rischio minimo', colore: '#3c8d40' },
    { id: 'NT', nome: 'Quasi minacciata', colore: '#8fae2b' },
    { id: 'VU', nome: 'Vulnerabile', colore: '#d9a400' },
    { id: 'EN', nome: 'In pericolo', colore: '#e07b00' },
    { id: 'CR', nome: 'In pericolo critico', colore: '#c62828' },
    { id: 'EW', nome: 'Estinta in natura', colore: '#5d4037' },
    { id: 'EX', nome: 'Estinta', colore: '#212121' },
    { id: 'DD', nome: 'Dati insufficienti', colore: '#7a7f87' },
    { id: 'NE', nome: 'Non ancora valutata', colore: '#a3a8ae' },
    { id: 'FO', nome: 'Estinta: nota da fossili e resti', colore: '#6d4c41' },
    { id: 'FE', nome: 'Funzionalmente estinta', colore: '#4e342e' },
    { id: 'PE', nome: 'Probabilmente estinta', colore: '#795548' },
    { id: 'RT', nome: 'Ritrovata dopo essere stata data per estinta', colore: '#00897b' }
  ];
  /* NE: la IUCN non l'ha ancora studiata; FO: estinta, si conosce da fossili e resti (Wikidata e GBIF). */
  /* FE / PE: liste del WWF, solo se la IUCN non dà uno stato (per esempio le sottospecie) */
  /* RT: la Lista Rossa la dà per estinta, ma è stata ritrovata viva dopo la sua valutazione (estinti_spiegati.json) */
  function statoDi(s) {
    if (s.ex) return 'FO';
    if (s.rt) return 'RT';
    if (s.st && s.st !== 'NE') return s.st;
    return s.fe === 'funzionale' ? 'FE' : s.fe === 'forse' ? 'PE' : 'NE';
  }
  /* estinta: «storici» = Lista Rossa IUCN (dopo il 1500, anche estinte in natura), «fossili» = epoca preistorica */
  function estinta(s, tipo) {
    var storica = (s.st === 'EX' || s.st === 'EW') && !s.rt;
    return tipo === 'storici' ? storica : tipo === 'fossili' ? !!s.ex : tipo === 'forse' ? !!s.fe && !storica : storica || !!s.ex || !!s.fe;
  }
  var STATO = {};
  STATI.forEach(function (s) { STATO[s.id] = s; });

  var TIPI_ROTTA = [
    { id: 'aria', nome: 'In volo', colore: '#ffd54a' },
    { id: 'acqua', nome: 'In acqua', colore: '#5fd0ff' },
    { id: 'terra', nome: 'Via terra', colore: '#ff8a5c' }
  ];

  /* Colori leggibili (26/12/2026, COMPITO-ACCESSIBILITA B): i colori dei gruppi e degli stati sono fatti per la mappa; come testo
     o come fondo di una scritta piccola servono almeno 4,5:1 (WCAG AA). contrasto() come WCAG; leggibile() scurisce il colore
     verso il nero finché basta; bollo() → { fondo, testo }: testo scuro sui colori chiari, bianco sugli altri (scurendo il fondo se serve). */
  function luce(h) {
    var c = [1, 3, 5].map(function (i) { var x = parseInt(h.substr(i, 2), 16) / 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrasto(a, b) { var x = luce(a), y = luce(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function scurisci(h, f) { return '#' + [1, 3, 5].map(function (i) { var v = Math.round(parseInt(h.substr(i, 2), 16) * f); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  function leggibile(h, fondo, min) {
    min = min || 4.5; var c = h;
    for (var f = 1; f > 0.05 && contrasto(c, fondo) < min; f -= 0.03) c = scurisci(h, f);
    return c;
  }
  var TESTO_SCURO = '#2b2300';
  function bollo(h) {
    if (contrasto(TESTO_SCURO, h) >= 4.5 && contrasto(TESTO_SCURO, h) > contrasto('#ffffff', h)) return { fondo: h, testo: TESTO_SCURO };
    return { fondo: leggibile(h, '#ffffff'), testo: '#ffffff' };
  }
  function sicuro(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function semplifica(testo) {
    return String(testo || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  /* Nome dell'animale nella lingua scelta; se manca, il nome scientifico. */
  function nomeDi(s, lingua) {
    var i = LINGUE.indexOf(lingua);
    return (s.n && s.n[i < 0 ? 0 : i]) || s.lat;
  }
  /* Se l'animale non ha un nome nella lingua scelta: il suo nome in un'altra lingua, con il codice di quella lingua. */
  function altroNome(s, lingua) {
    var i = LINGUE.indexOf(lingua), n = s.n || [];
    if (n[i < 0 ? 0 : i]) return null;
    /* per chi legge in catalano viene prima il castellano */
    var ordine = lingua === 'ca' ? ['es', 'en', 'fr', 'it'] : ['en', 'it', 'es', 'fr', 'ca'];
    for (var k = 0; k < ordine.length; k++) {
      var v = n[LINGUE.indexOf(ordine[k])];
      if (v && v.toLowerCase() !== String(s.lat).toLowerCase()) return { lingua: ordine[k], nome: v };
    }
    return s.a ? { lingua: s.a[0], nome: s.a[1] } : null;
  }
  function chiaveRicerca(s) {
    return semplifica((s.n || []).join(' ') + ' ' + (s.a ? s.a[1] + ' ' : '') + (s.ai || []).join(' ') + ' ' + s.lat + ' ' + (s.si || []).join(' ') + ' ' + (s.or || '') + ' ' + (s.fa || ''));
  }
  /* «Procione» cercato: l'altro nome italiano che corrisponde alla ricerca, se non corrisponde già il nome mostrato */
  function nomeCercato(s, testo, mostrato) {
    var parole = semplifica(testo || '').split(/\s+/).filter(Boolean);
    if (!parole.length || !s.ai) return '';
    function tutte(x) { var k = semplifica(x); return parole.every(function (p) { return k.indexOf(p) !== -1; }); }
    if (tutte(mostrato || '')) return '';
    for (var i = 0; i < s.ai.length; i++) if (tutte(s.ai[i])) return s.ai[i];
    return '';
  }
  /* Paesi in cui la specie vive: quelli di cui è endemica, se si sanno, altrimenti quelli con più osservazioni. */
  function paesiDi(s) { return (s.en && s.en.length ? s.en : s.p) || []; }

  /* ---------- Bandierine e risultati della ricerca (13/12/2026) ---------- */
  /* «IT» -> bandiera italiana: le due lettere del paese diventano i due «indicatori regionali» che il sistema disegna come bandiera. */
  function bandiera(codice) {
    var c = String(codice || '').toUpperCase();
    if (!/^[A-Z]{2}$/.test(c) || c === 'ZZ' || c === 'XX') return '';
    return String.fromCodePoint(0x1F1E6 + c.charCodeAt(0) - 65, 0x1F1E6 + c.charCodeAt(1) - 65);
  }
  /* Da dove viene l'animale, per le bandierine. tipo:
     'endemico' i paesi di cui è endemico (en); 'origine' i paesi d'origine secondo una fonte scientifica (o: i primi 5, on: quanti in tutto);
     'natura' i paesi dove è osservato, senza quelli dove è stato portato dall'uomo (o con os = 1); 'osservato' i paesi delle osservazioni (p). */
  function provenienza(s, quanti) {
    var n = quanti || 5, base, tipo;
    if (s.en && s.en.length) { base = s.en; tipo = 'endemico'; }
    else if (s.o && s.o.length) { base = s.o; tipo = s.os ? 'natura' : 'origine'; }
    else { base = s.p || []; tipo = 'osservato'; }
    var tutti = base.filter(function (c) { return bandiera(c); });
    var totale = Math.max(tipo === 'origine' || tipo === 'natura' ? (s.on || 0) - (base.length - tutti.length) : 0, tutti.length);
    return { paesi: tutti.slice(0, n), altri: Math.max(0, totale - Math.min(n, tutti.length)), tutti: tutti, tipo: tipo, endemico: tipo === 'endemico' };
  }
  /* «Canis lupus arctos» -> «Canis lupus»; '' se il nome non è di una sottospecie. */
  function specieDi(lat) {
    var p = String(lat || '').split(' ');
    return p.length === 3 && /^[a-z]/.test(p[2]) ? p[0] + ' ' + p[1] : '';
  }
  /* Risultati divisi per gruppo (nell'ordine in cui compare il primo animale di ciascun gruppo),
     con le sottospecie subito sotto la loro specie quando c'è anche lei fra i risultati. */
  function raggruppa(lista) {
    var perLat = {}, figli = {}, gruppi = [], perGruppo = {};
    lista.forEach(function (s) { perLat[s.lat] = s; });
    lista.forEach(function (s) {
      var m = specieDi(s.lat);
      if (m && perLat[m] && perLat[m] !== s) (figli[m] = figli[m] || []).push(s);
    });
    var fatti = {};
    lista.forEach(function (s) {
      /* una sottospecie che viene prima della sua specie porta su tutta la famigliola */
      var m = specieDi(s.lat), capo = m && perLat[m] && perLat[m] !== s ? perLat[m] : s;
      if (fatti[capo.lat]) return;
      fatti[capo.lat] = true;
      var g = perGruppo[capo.g];
      if (!g) { g = perGruppo[capo.g] = { g: capo.g, voci: [] }; gruppi.push(g); }
      g.voci.push({ s: capo, sotto: false });
      (figli[capo.lat] || []).forEach(function (f) { g.voci.push({ s: f, sotto: true }); });
    });
    return gruppi;
  }
  /* Quanto un animale corrisponde alla ricerca, per metterlo in ordine (più basso = prima):
     0 il nome mostrato comincia con le lettere cercate, 1 le comincia un altro suo nome,
     2 ogni parola cercata è l'inizio di una parola del nome («lupo» in «Pesce lupo»), 3 le lettere sono dentro una parola («orso» in «dorsorosso»). */
  function pertinenza(s, testo, mostrato) {
    var q = semplifica(testo).trim().replace(/\s+/g, ' '), parole = q.split(' ');
    if (!q) return 0;
    if (semplifica(mostrato || '').indexOf(q) === 0) return 0;
    var nomi = (s.n || []).concat([s.lat], s.ai || [], s.si || []).filter(Boolean).map(semplifica);
    if (nomi.some(function (n) { return n.indexOf(q) === 0; })) return 1;
    if (nomi.some(function (n) {
      var w = n.split(/[^a-z0-9]+/);
      return parole.every(function (p) { return w.some(function (x) { return x.indexOf(p) === 0; }); });
    })) return 2;
    return 3;
  }
  /* Divide un nome in pezzi [testo, trovato] secondo le parole cercate, senza badare ad accenti e maiuscole. */
  function evidenzia(nome, testo) {
    var parole = semplifica(testo).split(/\s+/).filter(Boolean), lettere = Array.from(String(nome || ''));
    var piatto = '', pos = [], segna = lettere.map(function () { return false; }), pezzi = [];
    lettere.forEach(function (ch, i) { var x = semplifica(ch); for (var k = 0; k < x.length; k++) pos.push(i); piatto += x; });
    parole.forEach(function (p) {
      for (var da = 0, j; (j = piatto.indexOf(p, da)) !== -1; da = j + p.length) {
        for (var k = j; k < j + p.length; k++) segna[pos[k]] = true;
      }
    });
    lettere.forEach(function (ch, i) {
      var u = pezzi[pezzi.length - 1];
      if (u && u[1] === segna[i]) u[0] += ch; else pezzi.push([ch, segna[i]]);
    });
    return pezzi;
  }

  /* filtri: { testo, gruppi: {id: true/false}, paese: 'IT', stato: 'EN', soloCurati, soloStoria, soloMigratori } */
  function filtra(specie, filtri) {
    var parole = semplifica(filtri.testo).split(/\s+/).filter(Boolean);
    return specie.filter(function (s) {
      if (filtri.gruppi && filtri.gruppi[s.g] === false) return false;
      if (filtri.paese && (s.p || []).indexOf(filtri.paese) === -1 && (s.en || []).indexOf(filtri.paese) === -1) return false;
      if (filtri.stato && statoDi(s) !== filtri.stato) return false;
      if (filtri.soloCurati && !s.curato) return false;
      if (filtri.soloStoria && !s.storia) return false;
      if (filtri.soloMigratori && !s.migra && !s.mi) return false;
      if (parole.length) {
        var k = s.chiave || (s.chiave = chiaveRicerca(s));
        for (var i = 0; i < parole.length; i++) if (k.indexOf(parole[i]) === -1) return false;
      }
      return true;
    });
  }

  /* ---------- Numeri leggibili ---------- */
  function cifra(x, lingua) {
    var t = x >= 100 ? String(Math.round(x)) : x >= 10 ? String(Math.round(x * 10) / 10) : String(Math.round(x * 100) / 100);
    t = t.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return lingua === 'en' ? t.replace(/ /g, ',') : t.replace('.', ',').replace(/ /g, lingua === 'fr' ? ' ' : '.');
  }
  function peso(kg, lingua) {
    if (kg >= 1000) return cifra(kg / 1000, lingua) + ' t';
    if (kg >= 1) return cifra(kg, lingua) + ' kg';
    if (kg >= 0.001) return cifra(kg * 1000, lingua) + ' g';
    return cifra(kg * 1e6, lingua) + ' mg';
  }
  function lunghezza(m, lingua) {
    if (m >= 1) return cifra(m, lingua) + ' m';
    if (m >= 0.01) return cifra(m * 100, lingua) + ' cm';
    return cifra(m * 1000, lingua) + ' mm';
  }

  /* ---------- Testi di Wikipedia ---------- */
  var SALTA = /^(note|bibliografia|voci correlate|altri progetti|collegamenti esterni|references?|external links|see also|further reading|notes?|citations|sources|bibliography|footnotes|referencias|enlaces externos|v[eé]ase tambi[eé]n|bibliograf[ií]a|notas|notes et r[eé]f[eé]rences|voir aussi|liens externes|annexes|bibliographie|r[eé]f[eé]rences|articles connexes)$/i;

  /* Divide il testo semplice di una voce («== Titolo ==») in sezioni. La prima è l'introduzione (titolo vuoto). */
  function sezioni(testo) {
    var out = [], corrente = { titolo: '', livello: 1, testo: '' }, saltaFino = 0;
    String(testo || '').split('\n').forEach(function (riga) {
      var m = /^(={2,5})\s*(.+?)\s*\1\s*$/.exec(riga);
      if (m) {
        if (corrente.testo.trim() && !corrente.salta) out.push(corrente);
        var livello = m[1].length;
        if (saltaFino && livello > saltaFino) { corrente = { salta: true, testo: '' }; return; }
        saltaFino = SALTA.test(m[2]) ? livello : 0;
        corrente = { titolo: m[2], livello: livello, testo: '', salta: !!saltaFino };
      } else if (!corrente.salta) {
        corrente.testo += riga + '\n';
      }
    });
    if (corrente.testo.trim() && !corrente.salta) out.push(corrente);
    out.forEach(function (s) { s.testo = s.testo.trim(); delete s.salta; });
    return out;
  }

  var PAROLE_SESSO = {
    it: [/\bmaschi[oe]?\b/i, /\bfemmin[ae]\b/i, /dimorfismo/i],
    en: [/\bmales?\b/i, /\bfemales?\b/i, /dimorphi/i],
    es: [/\bmachos?\b/i, /\bhembras?\b/i, /dimorfismo/i],
    fr: [/\bm[aâ]les?\b/i, /\bfemelles?\b/i, /dimorphisme/i]
  };
  /* Parole che parlano dei piccoli: [forti, deboli (ambigue), adulti] per ogni lingua. */
  function parole(elenco) { return new RegExp('(?:^|[^a-zà-ÿ])(?:' + elenco + ')(?![a-zà-ÿ])', 'i'); }
  var PAROLE_ETA = {
    it: [parole('cucciol[oi]|pulcin[oi]|nidiace[oi]|larv[ae]|girin[oi]|neonat[oi]|avannott[oi]|ninf[ae]|bruch[oi]|alla nascita|appena nat[oi]|giovanil[ei]|immatur[oi]|piccoli|giovani'),
      parole('adult[oi]|maturità sessuale|svezzament[oi]|svezzat[oi]'),
      parole('marron[ei]|bianc\\w+|ner[oi]|grig\\w+|giall\\w+|ross\\w+|brun\\w+|nasc\\w+|pes\\w+|mantello|pelliccia|pelo|piumaggio|piumino|colore|colorazione|macchi\\w+|strisc\\w+|simil[ei]|divers[oi]|rispetto|più (?:chiar|scur|piccol|grand)\\w+|ciechi|occhi|metamorfosi|muta|indipendent[ei]|allatta\\w+|latte|crescono|cresce|raggiung\\w+|chili|kg|grammi|cm|mesi|settimane|anni')],
    en: [parole('cubs?|pups?|calf|calves|chicks?|hatchlings?|juveniles?|larvae?|tadpoles?|fledglings?|newborns?|nestlings?|at birth|foals?|kittens?|fawns?|joeys?|nymphs?|caterpillars?|immatures?|young|offspring'),
      parole('adults?|adulthood|sexual maturity|sexually mature|weaned|weaning'),
      parole('brown|white|black|gr[ae]y|yellow|red|born|weigh\\w*|coat|fur|plumage|downy?|colou?r\\w*|spots?|spotted|stripe[sd]?|resemble\\w*|similar|unlike|differ\\w*|paler|darker|duller|smaller|blind|eyes|metamorphosis|moult\\w*|molt\\w*|independen\\w+|nurs\\w+|milk|grow\\w*|reach\\w*|kg|grams?|cm|months|weeks|years')],
    es: [parole('crías?|cachorros?|polluelos?|juveniles?|larvas?|renacuajos?|recién nacid[oa]s?|al nacer|pichones?|alevines?|ninfas?|orugas?|inmadur[oa]s?|jóvenes'),
      parole('adult[oa]s?|madurez sexual|destete'),
      parole('marrón|pard\\w+|blanc\\w+|negr\\w+|gris(?:es)?|amarill\\w+|roj\\w+|nac\\w+|pes\\w+|pelaje|plumaje|plumón|color\\w*|manchas?|rayas?|parecid[oa]s?|similar(?:es)?|diferent\\w+|más (?:clar|oscur|pequeñ|grand)\\w+|ciegos?|ojos|metamorfosis|muda|independ\\w+|leche|amamant\\w+|crecen|alcanzan?|kg|gramos|cm|meses|semanas|años')],
    fr: [parole('juvéniles?|poussins?|larves?|têtards?|nouveau-nés?|à la naissance|oisillons?|alevins?|chenilles?|nymphes?|immatures?|petits|jeunes'),
      parole('adultes?|maturité sexuelle|sevrage|sevrés?'),
      parole('brun\\w*|blanc\\w*|noir\\w*|gris\\w*|jaune\\w*|rouge\\w*|naiss\\w+|pès\\w+|pelage|fourrure|plumage|duvet|couleur\\w*|taches?|tacheté\\w*|rayures?|ressembl\\w+|semblables?|différ\\w+|plus (?:clair|sombre|foncé|petit|grand)\\w*|aveugles?|yeux|métamorphose|mue|indépend\\w+|lait|allait\\w+|grandissent|atteign\\w+|kg|grammes|cm|mois|semaines|ans')]
  };
  /* Dalle frasi di una voce sceglie quelle che parlano delle differenze fra piccoli e adulti:
     devono nominare i piccoli e, insieme, gli adulti oppure l'aspetto, la nascita o la crescita. */
  function frasiEta(testo, lingua, quante) {
    var p = PAROLE_ETA[lingua] || PAROLE_ETA.en, scelte = [], viste = {};
    frasi(testo).forEach(function (f, i) {
      if (f.length < 30 || f.length > 380 || viste[f] || !p[0].test(f)) return;
      var descr = f.match(new RegExp(p[2].source, 'gi')) || [];
      var punti = (p[1].test(f) ? 2 : 0) + Math.min(descr.length, 3);
      if (punti >= 2 && descr.length) { viste[f] = true; scelte.push({ f: f, punti: punti, i: i }); }
    });
    scelte.sort(function (a, b) { return b.punti - a.punti || a.i - b.i; });
    return scelte.slice(0, quante || 6).sort(function (a, b) { return a.i - b.i; }).map(function (x) { return x.f; });
  }
  function frasi(testo) {
    var out = [];
    String(testo || '').split('\n').forEach(function (riga) {
      riga = riga.replace(/\s+/g, ' ').trim();
      if (!riga || /^=+.*=+$/.test(riga)) return;          // i titoli delle sezioni non sono frasi
      riga.split(/(?<=[.!?])\s+(?=[A-ZÀ-ÝÉ«"“(])/).forEach(function (f) { if (f.trim()) out.push(f.trim()); });
    });
    return out;
  }
  /* Dalle frasi di una voce sceglie quelle che parlano delle differenze fra maschio e femmina. */
  function frasiSesso(testo, lingua, quante) {
    var p = PAROLE_SESSO[lingua] || PAROLE_SESSO.en, scelte = [], viste = {};
    frasi(testo).forEach(function (f, i) {
      if (f.length < 30 || f.length > 420 || viste[f]) return;
      var m = p[0].test(f), fe = p[1].test(f), d = p[2].test(f);
      var punti = (d ? 3 : 0) + (m && fe ? 2 : 0);
      if (punti >= 2) { viste[f] = true; scelte.push({ f: f, punti: punti, i: i }); }
    });
    scelte.sort(function (a, b) { return b.punti - a.punti || a.i - b.i; });
    return scelte.slice(0, quante || 6).sort(function (a, b) { return a.i - b.i; }).map(function (x) { return x.f; });
  }

  /* ---------- Migrazioni ---------- */
  var RAD = Math.PI / 180;
  function distanzaKm(a, b) {
    var dla = (b[1] - a[1]) * RAD, dlo = (b[0] - a[0]) * RAD;
    var h = Math.sin(dla / 2) * Math.sin(dla / 2) + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(dlo / 2) * Math.sin(dlo / 2);
    return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  /* Punto a metà strada (frazione f) lungo l'arco di cerchio massimo fra a e b. */
  function sulCerchio(a, b, f) {
    var d = distanzaKm(a, b) / 6371;
    if (d < 1e-9) return [a[0], a[1]];
    var A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
    var x = A * Math.cos(a[1] * RAD) * Math.cos(a[0] * RAD) + B * Math.cos(b[1] * RAD) * Math.cos(b[0] * RAD);
    var y = A * Math.cos(a[1] * RAD) * Math.sin(a[0] * RAD) + B * Math.cos(b[1] * RAD) * Math.sin(b[0] * RAD);
    var z = A * Math.sin(a[1] * RAD) + B * Math.sin(b[1] * RAD);
    return [Math.atan2(y, x) / RAD, Math.atan2(z, Math.sqrt(x * x + y * y)) / RAD];
  }
  function inGiro(lon) { return ((lon + 180) % 360 + 360) % 360 - 180; }
  /* Porta la longitudine vicino a quella precedente, così la linea non salta da un lato all'altro della carta. */
  function vicinoA(lon, prima) { return prima + inGiro(lon - prima); }

  /* tappe: [[lon, lat, mese o null, etichetta]]. Il giro si chiude tornando alla prima tappa un anno dopo.
     -> { punti: [{lon, lat, mese}], km } con i mesi sempre crescenti e tutti riempiti. */
  function preparaRotta(tappe) {
    var punti = tappe.map(function (t) { return { lon: t[0], lat: t[1], mese: typeof t[2] === 'number' ? t[2] : null, nome: t[3] || '' }; });
    punti.push({ lon: punti[0].lon, lat: punti[0].lat, mese: null, nome: '', chiusura: true });
    var ultimo = null, i;
    for (i = 0; i < punti.length - 1; i++) {
      if (punti[i].mese === null) continue;
      if (ultimo !== null) while (punti[i].mese < ultimo) punti[i].mese += 12;
      ultimo = punti[i].mese;
    }
    punti[punti.length - 1].mese = punti[0].mese + 12;
    var cumul = [0], km = 0;
    for (i = 1; i < punti.length; i++) {
      km += distanzaKm([punti[i - 1].lon, punti[i - 1].lat], [punti[i].lon, punti[i].lat]);
      cumul.push(km);
      punti[i].lon = vicinoA(punti[i].lon, punti[i - 1].lon);
    }
    /* i punti senza mese lo ricevono in proporzione alla strada fatta fra i due vicini che ce l'hanno */
    for (i = 1; i < punti.length; i++) {
      if (punti[i].mese !== null) continue;
      var a = i - 1, b = i;
      while (punti[b].mese === null) b++;
      var tratto = cumul[b] - cumul[a];
      punti[i].mese = punti[a].mese + (tratto > 0 ? (cumul[i] - cumul[a]) / tratto : 0) * (punti[b].mese - punti[a].mese);
    }
    return { punti: punti, km: Math.round(km) };
  }

  /* Un punto del tratto che finisce alla tappa i (f da 0 a 1): una curva morbida sulla sfera che passa per tutte le tappe, senza spigoli. */
  function versore(p) { var c = Math.cos(p.lat * RAD); return [c * Math.cos(p.lon * RAD), c * Math.sin(p.lon * RAD), Math.sin(p.lat * RAD)]; }
  function diff(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function lungo(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); }
  function tangente(prima, qui, dopo) {
    var t = diff(dopo, prima), l = lungo(t), max = Math.min(lungo(diff(qui, prima)), lungo(diff(dopo, qui))), k = l > 1e-9 ? Math.min(l / 2, max) / l : 0;
    return [t[0] * k, t[1] * k, t[2] * k];
  }
  function sullaCurva(p, i, f) {
    var n = p.length - 1;
    if (!p[0].v) p.forEach(function (x) { x.v = versore(x); });
    var a = p[i - 1].v, b = p[i].v;
    var ta = tangente(p[i - 2 >= 0 ? i - 2 : n - 1].v, a, b), tb = tangente(a, b, p[i + 1 <= n ? i + 1 : 1].v);
    var f2 = f * f, f3 = f2 * f, h = [2 * f3 - 3 * f2 + 1, f3 - 2 * f2 + f, 3 * f2 - 2 * f3, f3 - f2], r = [0, 1, 2].map(function (c) { return h[0] * a[c] + h[1] * ta[c] + h[2] * b[c] + h[3] * tb[c]; });
    return [Math.atan2(r[1], r[0]) / RAD, Math.atan2(r[2], Math.sqrt(r[0] * r[0] + r[1] * r[1])) / RAD];
  }

  /* Coordinate della linea da disegnare: un punto ogni 150 km circa. */
  function lineaRotta(rotta) {
    var p = rotta.punti, linea = [[p[0].lon, p[0].lat]];
    for (var i = 1; i < p.length; i++) {
      var a = [p[i - 1].lon, p[i - 1].lat], b = [p[i].lon, p[i].lat];
      var passi = Math.max(1, Math.min(60, Math.round(distanzaKm(a, b) / 120)));
      for (var k = 1; k <= passi; k++) {
        var q = sullaCurva(p, i, k / passi), prima = linea[linea.length - 1];
        linea.push([vicinoA(q[0], prima[0]), q[1]]);
      }
    }
    return linea;
  }

  /* Dove si trova l'animale in un certo momento dell'anno (mese: 1 = inizio gennaio … 12,99 = fine dicembre). */
  function posizione(rotta, mese) {
    var p = rotta.punti, t = mese;
    while (t < p[0].mese) t += 12;
    while (t >= p[0].mese + 12) t -= 12;
    for (var i = 1; i < p.length; i++) {
      if (t <= p[i].mese) {
        var durata = p[i].mese - p[i - 1].mese, f = durata > 0 ? (t - p[i - 1].mese) / durata : 1;
        var q = sullaCurva(p, i, f);
        return { lon: inGiro(q[0]), lat: q[1], fermo: distanzaKm([p[i - 1].lon, p[i - 1].lat], [p[i].lon, p[i].lat]) < 1, tratto: i };
      }
    }
    return { lon: inGiro(p[0].lon), lat: p[0].lat, fermo: true, tratto: 0 };
  }

  /* ---------- I revisori delle migrazioni: uno per categoria di animali (strumenti/revisori_migrazioni.py) ---------- */
  var REVISORI_ROTTE = {
    m: 'Controllata dal revisore dei mammiferi', u: 'Controllata dal revisore degli uccelli', r: 'Controllata dal revisore dei rettili',
    a: 'Controllata dal revisore degli anfibi', p: 'Controllata dal revisore dei pesci', i: 'Controllata dal revisore degli insetti',
    x: 'Controllata dal revisore degli altri invertebrati'
  };
  var TIPI_PESCE = {
    o: 'FishBase la classifica come specie che migra in mare (oceanodroma).',
    a: 'FishBase la classifica come specie che dal mare risale i fiumi per deporre le uova (anadroma).',
    c: 'FishBase la classifica come specie che dai fiumi scende al mare per deporre le uova (catadroma).',
    f: 'FishBase la classifica come specie che si sposta fra fiume e mare (anfidroma).',
    p: 'FishBase la classifica come specie che migra lungo i fiumi (potamodroma).'
  };
  /* Le righe del riquadro del revisore nella scheda di una migrazione: { titolo, righe: [[classe, testo, parametri]] }.
     «si» = confermato, «avviso» = confermato solo in parte. */
  function revisioneRotta(rev, calcolata) {
    if (!rev || !REVISORI_ROTTE[rev.r]) return null;
    var righe = [];
    function conta(v, testo, par) {
      var q = par || {}; q.a = v[0]; q.b = v[1];
      righe.push([v[0] >= v[1] ? 'si' : 'avviso', testo, q]);
    }
    if (rev.t && TIPI_PESCE[rev.t]) righe.push(['si', TIPI_PESCE[rev.t], {}]);
    if (rev.av) righe.push(['si', rev.av === 3 ? 'AVONET la classifica come specie migratrice.' : 'AVONET la classifica come migratrice parziale: una parte degli animali non si sposta.', {}]);
    if (rev.cms) righe.push(['si', 'Specie migratrice elencata dalla Convenzione CMS (appendice {n}).', { n: String(rev.cms).split('+').join(' + ') }]);
    if (rev.fao) conta(rev.fao, 'Tappe dentro le zone di mare dove {fonte} dà la specie: {a} su {b}.', { fonte: rev.zb === 'F' ? 'FishBase' : 'SeaLifeBase' });
    if (rev.pa) conta(rev.pa, 'Tappe in paesi dove {fonte} dà la specie: {a} su {b}.', { fonte: rev.pb || '' });
    if (rev.ob) conta(rev.ob, 'Tappe in cui OBIS registra la specie, in quel posto e in quella stagione: {a} su {b}.');
    if (rev.gb) conta(rev.gb, 'Tappe in cui GBIF registra davvero la specie, in quel posto e in quella stagione: {a} su {b}.');
    if (rev.tp) righe.push(['si', 'Tappe dove quasi nessuno raccoglie avvistamenti, confermate da uno studio che nomina quel posto o quel periodo: {n}.', { n: rev.tp }]);
    if (!calcolata && rev.f) {
      if (rev.f[2]) righe.push([rev.f[0] >= 3 && rev.f[2] >= 2 ? 'si' : 'avviso', 'Fonti confrontate: {n}, di {e} enti e {p} paesi.', { n: rev.f[0], e: rev.f[1], p: rev.f[2] }]);
      else if (rev.f[0]) righe.push([rev.f[0] >= 3 ? 'si' : 'avviso', 'Fonti scritte: {n}.', { n: rev.f[0] }]);
      else righe.push(['avviso', 'Questa rotta non ha ancora fonti scritte da confrontare.', {}]);
    }
    if (rev.nr > 1 && rev.pm > 1) righe.push(['si', 'L\'Atlante ha {n} rotte di questa specie: le loro fonti vengono da {p} parti del mondo.', { n: rev.nr, p: rev.pm }]);
    return { titolo: REVISORI_ROTTE[rev.r], righe: righe };
  }

  /* ---------- Strumenti delle migrazioni (dicembre 2026): filtri, «chi passa da qui», sicurezza, quiz ---------- */
  /* Parti del mondo, approssimative: si guardano le coordinate delle tappe. */
  var PARTI_MONDO = [
    { id: 'eu', nome: 'Europa' }, { id: 'af', nome: 'Africa' }, { id: 'as', nome: 'Asia' },
    { id: 'na', nome: 'Nord America' }, { id: 'sa', nome: 'Centro e Sud America' },
    { id: 'oc', nome: 'Oceania e Pacifico' }, { id: 'an', nome: 'Antartide e mari del sud' }
  ];
  function parteDelMondo(lon, lat) {
    lon = inGiro(lon);
    if (lat < -55) return 'an';
    if ((lon > 170 || lon < -140) && lat < 30) return 'oc';
    if (lon < -30 || lon > 170) return lat >= 13 ? 'na' : 'sa';
    if (lon < 60 && lat >= 36) return lon >= 40 && lat < 42 ? 'as' : 'eu';
    if (lon >= 11 && lon < 33 && lat >= 34.5) return 'eu';   // Mediterraneo centrale e orientale: Malta, Creta, mar Ionio
    if (lon < 52 && lat >= -40) {
      if (lat >= 12 && lon >= 39) return 'as';          // penisola arabica
      if (lat > 29.5 && lon >= 34) return 'as';         // Levante
      return 'af';
    }
    if (lon >= 110 && lat < -8) return 'oc';
    if (lat < -25) return 'an';
    return lat < -10 && lon < 110 ? 'af' : 'as';
  }
  function partiRotta(tappe) {
    var v = {};
    tappe.forEach(function (t) { v[parteDelMondo(t[0], t[1])] = true; });
    return PARTI_MONDO.map(function (p) { return p.id; }).filter(function (id) { return v[id]; });
  }

  /* Quanto è sicura una rotta: dai dati che l'Atlante ha già (fonti, paesi, mesi provati) e dai metodi nominati nei testi. */
  var METODI = [
    [/satellit|gps|trasmittent|collar/i, 'satellite o GPS'],
    [/geolocalizzator/i, 'geolocalizzatori'],
    [/\banell|inanellat/i, 'anelli'],
    [/marcat|targhett|ripres[oaie]|ripescat|ricattur|ritrovat/i, 'animali marcati e ritrovati'],
    [/acustic|ricevitor/i, 'ricevitori sott\'acqua'],
    [/radar/i, 'radar'],
    [/censiment|contegg|conteggi|avvistament|cattur|pesca\b|pescator|osservazion/i, 'conteggi, avvistamenti o catture'],
    [/genetic|isotop|\bdna\b/i, 'analisi genetiche o chimiche']
  ];
  function sicurezzaRotta(r) {
    if (r.calc) return { livello: 'calcolata', titolo: 'Rotta calcolata', metodi: ['conteggi, avvistamenti o catture'] };
    var f = (r.rev && r.rev.f) || [((r.fonti || []).length), 0, 0];
    var indicativi = (r.tappe || []).filter(function (t) { return /indicativ/i.test(t[3] || ''); }).length;
    var testo = [r.descr, r.km, r.cf, (r.fe || []).join(' ')].join(' ');
    var metodi = METODI.filter(function (m) { return m[0].test(testo); }).map(function (m) { return m[1]; });
    var piena = !!r.cf && f[0] >= 3 && f[2] >= 2;
    var livello = piena && !indicativi ? 'alta' : piena ? 'buona' : 'parziale';
    var titolo = livello === 'alta' ? 'Molto sicura' : livello === 'buona' ? 'Sicura, con qualche mese indicativo' : 'Da confermare';
    return { livello: livello, titolo: titolo, metodi: metodi, fonti: f[0], paesi: f[2], indicativi: indicativi };
  }

  /* Chi passa vicino a un punto in un certo mese: [{ r, km }] dal più vicino. */
  /* Prima della traduzione automatica: il traduttore storpia i nomi degli animali («sterna» → «stern», «squirrel»…),
     quindi nel testo italiano il nome dell'animale (anche al plurale) è sostituito dal nome giusto nella lingua scelta. */
  function radiceParola(p) {
    p = p.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (/(ca|ga)$/.test(p)) return p.slice(0, -1) + '(?:a|he)';
    if (/(co|go)$/.test(p)) return p.slice(0, -1) + '(?:o|hi|i)';
    if (/[aeio]$/.test(p)) return p.slice(0, -1) + '[aeio]';
    return p;
  }
  function maiuscole(n) { return n.split(/(\s+)/).map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(''); }
  /* Dopo la traduzione: rimette il nome scritto giusto (le iniziali maiuscole servivano solo al traduttore). */
  /* Il plurale del nome nella lingua scelta: in inglese l'ultima parola, in francese ogni parola fino a «de/d'…»
     (in francese il traduttore lascia stare «Sternes Arctiques» ma traduce «Sterne» come una parola italiana). */
  function pluraleNome(n, lingua) {
    if (lingua === 'en') {
      if (/(bison|fish|deer|sheep|salmon|trout|moose|tuna|cod|squid|caribou|elk|reindeer|series|species|s)$/i.test(n) && !/(us|ss)$/i.test(n)) return n;
      if (/(x|z|ch|sh|us|ss)$/i.test(n)) return n + 'es';
      return n.replace(/([^aeiou])y$/i, '$1ie') + 's';
    }
    if (lingua === 'es') {
      var basta = false, senza = { 'á': 'a', 'é': 'e', 'í': 'i', 'ó': 'o', 'ú': 'u' };
      return n.split(' ').map(function (w) {
        if (basta || /^(de|del|y)$/i.test(w)) { basta = true; return w; }
        if (/[sx]$/i.test(w)) return w;
        if (/[aeiouáéó]$/i.test(w)) return w + 's';
        if (/z$/i.test(w)) return w.slice(0, -1) + 'ces';
        return w.replace(/([áéíóú])([nls])$/i, function (t, v, c) { return senza[v.toLowerCase()] + c; }) + 'es';
      }).join(' ');
    }
    if (lingua === 'ca') {
      var stop = false, accentate = { 'ó': 'o', 'í': 'i', 'à': 'a', 'é': 'e', 'è': 'e', 'ú': 'u' };
      return n.split(' ').map(function (w) {
        if (stop || /^(de|del|dels|i)$|^d['’]/i.test(w)) { stop = true; return w; }
        if (/^[oó]s$/i.test(w)) return w.charAt(0).replace('ó', 'o').replace('Ó', 'O') + 'ssos';         // os (ós prima del 2016) → ossos
        if (/[óíàéú]$/i.test(w)) return w.slice(0, -1) + accentate[w.slice(-1).toLowerCase()] + 'ns';   // lleó → lleons, dofí → dofins
        if (/(s|x|ç|tx|ig)$/i.test(w)) return /(s|x|ç|tx)$/i.test(w) ? w.replace(/ç$/i, 'c') + 'os' : w + 's';   // gris → grisos, peix → peixos
        if (/a$/i.test(w)) return w.slice(0, -1).replace(/(gu|qu|c|g|ç|j)$/, function (c) { return { gu: 'gü', qu: 'qü', c: 'qu', g: 'gu', 'ç': 'c', j: 'g' }[c]; }) + 'es';
        return w + 's';
      }).join(' ');
    }
    if (lingua === 'fr') {
      var fermo = false;
      return n.split(' ').map(function (w) {
        if (fermo || /^(de|du|des|à|au|aux)$|^d['’]/i.test(w)) { fermo = true; return w; }
        return /[sxz]$/i.test(w) ? w : /(al)$/i.test(w) ? w.slice(0, -2) + 'aux' : /(eau|eu)$/i.test(w) ? w + 'x' : w + 's';
      }).join(' ');
    }
    return n;
  }
  /* Catalano: il genere del nome dell'animale (per gli articoli rimessi dopo la traduzione automatica).
     Di solito femminile se la prima parola finisce in «a», ma ci sono eccezioni nei due sensi. */
  var MASCHILI_IN_A = ' goril·la panda coala koala puma suricata capibara equidna tuatara ara dia mapa colobus ';
  var FEMMINILI_NON_IN_A = ' guineu perdiu serp llebre au calàndria sèpia ';
  function genereCatalano(nome) {
    var testa = String(nome || '').toLowerCase().split(' ')[0];
    if (testa.indexOf('-') > 0) return 'm';           // pica-soques, trencalòs, menjagrà: composti maschili
    if (MASCHILI_IN_A.indexOf(' ' + testa + ' ') >= 0) return 'm';
    if (FEMMINILI_NON_IN_A.indexOf(' ' + testa + ' ') >= 0) return 'f';
    return /a$/.test(testa) ? 'f' : 'm';
  }
  var ARTICOLI_CA = {
    /* [maschile singolare, femminile singolare, davanti a vocale, maschile plurale, femminile plurale] */
    '': ['el', 'la', "l'", 'els', 'les'], 'de': ['del', 'de la', "de l'", 'dels', 'de les'], 'a': ['al', 'a la', "a l'", 'als', 'a les'],
    'per': ['pel', 'per la', "per l'", 'pels', 'per les'], 'un': ['un', 'una', null, 'uns', 'unes'],
    'aquest': ['aquest', 'aquesta', null, 'aquests', 'aquestes'], 'aquell': ['aquell', 'aquella', null, 'aquells', 'aquelles']
  };
  var FORME_ARTICOLI = {};
  Object.keys(ARTICOLI_CA).forEach(function (k) { ARTICOLI_CA[k].forEach(function (f) { if (f) FORME_ARTICOLI[f.replace("'", '’')] = FORME_ARTICOLI[f] = k; }); });
  /* Gli articoli davanti al nome messi al genere del nome catalano: il traduttore li accorda al genere italiano («la xatrac»). */
  function articoliCatalani(testo, nome, plurale) {
    var g = genereCatalano(nome), lettere = '0-9A-Za-zÀ-ÖØ-öø-ÿ·';
    var forme = Object.keys(FORME_ARTICOLI).sort(function (a, b) { return b.length - a.length; })
      .map(function (f) { return f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(' ', '\\s+'); });
    [[nome, false], [plurale, true]].forEach(function (c) {
      if (!c[0]) return;
      var n = c[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      var re = new RegExp('(^|[^' + lettere + "'’])(" + forme.join('|') + ")(\\s*)(" + n + ')(?![' + lettere + '])', 'gi');
      testo = testo.replace(re, function (tutto, prima, art, spazio, parola) {
        var tipo = FORME_ARTICOLI[art.toLowerCase().replace(/\s+/g, ' ')];
        if (tipo === undefined) return tutto;
        var t = ARTICOLI_CA[tipo], vocale = /^h?[aeiouàèéíòóú]/i.test(parola), iu = /^h?[iu][^·]/i.test(parola) && !/^h?[íú]/i.test(parola);
        /* niente apostrofo davanti a i/u seguite da vocale («el iac», «la iuca») e, al femminile, davanti a i/u atone («la iguana») */
        var semivocale = /^h?[iu][aeiouàèéíòóú]/i.test(parola);
        /* nomi uguali al singolare e al plurale («l'albatros», «els albatros», «els tallahams»): il numero lo dice l'articolo trovato */
        var invariabile = /[sx]$/i.test(String(nome).split(' ')[0]), plurArt = t.indexOf(art.toLowerCase().replace(/\s+/g, ' ').replace('’', "'")) >= 3;
        var giusto = c[1] || (invariabile && plurArt) ? t[g === 'f' ? 4 : 3] : (vocale && t[2] && !semivocale && !(g === 'f' && iu) ? t[2] : t[g === 'f' ? 1 : 0]);
        if (/^[A-ZÀ-Ö]/.test(art)) giusto = giusto.charAt(0).toUpperCase() + giusto.slice(1);
        return prima + giusto + (/'$/.test(giusto) ? '' : ' ') + parola;
      });
    });
    return testo;
  }
  function ripristinaNomi(tradotto, nomeGiusto, lingua) {
    if (!tradotto || !nomeGiusto) return tradotto;
    [pluraleNome(nomeGiusto, lingua), nomeGiusto].forEach(function (n) {
      var m = maiuscole(n);
      if (m !== n) tradotto = tradotto.split(m).join(n);
      /* fuori dall'inglese, a metà frase il nome va con la minuscola («de 2 a 40 lleons», «la sterne arctique») */
      if (lingua !== 'en' && n.charAt(0) !== n.charAt(0).toLowerCase()) {
        var piccolo = n.charAt(0).toLowerCase() + n.slice(1);
        tradotto = tradotto.replace(new RegExp('([^.!?:;\\s«“"(\\n][\\s«“"(]*\\s|[,;] )' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![0-9A-Za-zÀ-ÖØ-öø-ÿ])', 'g'),
          function (tutto, prima) { return prima + piccolo; });
      }
    });
    if (lingua === 'ca') {
      var pl = pluraleNome(nomeGiusto, 'ca'), minuscolo = function (n) { return n.charAt(0).toLowerCase() + n.slice(1); };
      tradotto = articoliCatalani(articoliCatalani(tradotto, nomeGiusto, pl), minuscolo(nomeGiusto), minuscolo(pl));
    }
    return tradotto;
  }
  /* In inglese, spagnolo e francese: la parola, anche con la «s» o la «x» del plurale («terns», «charranes», «oiseaux»). */
  function radiceStraniera(p) {
    p = p.toLowerCase();
    function pr(w) {
      return w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        /* al plurale lo spagnolo toglie l'accento («charrán» → «charranes») */
        .replace(/[aá]/g, '[aá]').replace(/[eéè]/g, '[eéè]').replace(/[ií]/g, '[ií]').replace(/[oó]/g, '[oó]').replace(/[uú]/g, '[uú]');
    }
    /* le desinenze si guardano sulla parola vera, prima di trasformarla in espressione */
    if (/[^aeiou]y$/.test(p)) return pr(p.slice(0, -1)) + '(?:y|ies)';
    if (/y$/.test(p)) return pr(p) + 's?';
    if (/al$/.test(p)) return pr(p) + '(?:s|es)?|' + pr(p.slice(0, -2)) + 'aux';
    if (/f$/.test(p)) return pr(p) + 's?|' + pr(p.slice(0, -1)) + 'ves';
    /* catalano: «garsa» → «garses», «lleó» → «lleons» */
    if (/a$/.test(p)) return pr(p) + 's?|' + pr(p.slice(0, -1)) + 'es';
    if (/[óíé]$/.test(p)) return pr(p) + '(?:s|ns)?';
    return pr(p) + '(?:s|es|x|os)?';
  }
  /* «da» è la lingua del testo da tradurre (di solito l'italiano; per le voci di Wikipedia anche le altre). */
  /* Parole che da sole indicano un gruppo intero e non l'animale della scheda («gli uccelli», «i pesci», «le tartarughe»). */
  var TESTE_GENERICHE = { uccell: 1, pesc: 1, tartarug: 1, squal: 1, balen: 1, balenotter: 1, scimmi: 1, serpent: 1, ran: 1, farfall: 1, formic: 1,
    ragn: 1, granchi: 1, gamber: 1, lucertol: 1, top: 1, ratt: 1, pipistrell: 1, antilop: 1, gazzell: 1, delfin: 1, fo: 1, foc: 1, cervi: 1, cerv: 1,
    pinguin: 1, aquil: 1, falc: 1, gufi: 1, guf: 1, rinocer: 1, rinoceront: 1, elefant: 1, scoiattol: 1, pand: 1, orsi: 1, ors: 1, lup: 1, volp: 1,
    cavall: 1, zebr: 1, giraff: 1, cammell: 1, capr: 1, pecor: 1, bov: 1, bue: 1, maial: 1, cinghial: 1, gatt: 1, can: 1, anatr: 1, oc: 1, cign: 1,
    passer: 1, rondin: 1, pettiross: 1, gabbian: 1, airon: 1, cicogn: 1, gru: 1, polp: 1, calamar: 1, medus: 1, stell: 1, ap: 1, vesp: 1, mosc: 1,
    zanzar: 1, coleotter: 1, scarabe: 1, cavallett: 1, grill: 1, lumac: 1, chiocciol: 1, verm: 1, anguill: 1, salmon: 1, tonn: 1, trot: 1, sardin: 1,
    aring: 1, merluzz: 1, razz: 1, mant: 1, iguan: 1, coccodrill: 1, alligator: 1, vipere: 1, viper: 1, cobr: 1, pitone: 1, piton: 1, geco: 1, gec: 1, camaleont: 1 };
  /* «opz.primaParola»: anche il solo primo nome («la sterna»), solo nei testi scritti per l'Atlante (non nelle voci di Wikipedia);
     «opz.indice»: indice dei nomi italiani, per non toccare il primo nome quando fa parte del nome di un altro animale («squalo tigre»). */
  function proteggiNomi(testo, nomiIt, nomeGiusto, lingua, da, opz) {
    if (!testo || !nomeGiusto) return testo;
    opz = opz || {};
    var italiano = !da || da === 'it', primaParola = italiano && opz.primaParola !== false;
    var radice = italiano ? radiceParola : function (w) { return '(?:' + radiceStraniera(w) + ')'; };
    var lettere = '0-9A-Za-zÀ-ÖØ-öø-ÿ', forme = [], viste = {}, segnati = [];
    var nomi = (nomiIt || []).filter(Boolean).map(function (n) { return n.trim().split(/\s+/); })
      .sort(function (a, b) { return b.join(' ').length - a.join(' ').length; });
    /* prima i nomi interi («sterna artica», «sterne artiche»), poi il solo primo nome («la sterna»), se è una parola lunga */
    nomi.forEach(function (pz) { forme.push(pz.map(radice).join('\\s+')); });
    /* solo nei testi italiani scritti per l'Atlante: anche la prima parola da sola («la sterna»). Nelle voci di Wikipedia in altre
       lingue no: parole come «flycatcher» compaiono anche nei nomi di altri animali e di famiglie («monarch flycatcher family»). */
    var interi = forme.length;
    if (primaParola) nomi.forEach(function (pz) {
      if (pz.length > 1 && pz[0].length >= 5 && !TESTE_GENERICHE[chiaveParola(pz[0], 'it')]) forme.push(radice(pz[0]));
    });
    forme.forEach(function (f, nf) {
      if (viste[f]) return; viste[f] = 1;
      var re = new RegExp('(^|[^' + lettere + '])(' + f + ')(?![' + lettere + '])', 'gi');
      testo = testo.replace(re, function (tutto, prima, trovato, dove, intero) {
        /* il solo primo nome seguito da altre parole che insieme fanno il nome di un altro animale: resta com'è */
        if (nf >= interi && opz.indice) {
          var dopo = intero.slice(dove + tutto.length).match(/^\s+([0-9A-Za-zÀ-ÖØ-öø-ÿ'’-]+)(?:\s+([0-9A-Za-zÀ-ÖØ-öø-ÿ'’-]+))?/);
          if (dopo) {
            var k1 = chiaveParola(trovato, 'it') + ' ' + chiaveParola(dopo[1], 'it');
            if (opz.indice.nomi[k1] || (dopo[2] && opz.indice.nomi[k1 + ' ' + chiaveParola(dopo[2], 'it')])) return tutto;
          }
        }
        /* plurale: l'ultima parola finisce come un plurale italiano (sterne, artiche, squali, bianchi) */
        var ultima = trovato.toLowerCase().split(/\s+/).pop();
        var singolari = nomi.map(function (pz) { return pz[pz.length - 1].toLowerCase(); }).concat(nomi.map(function (pz) { return pz[0].toLowerCase(); }));
        var plurale = singolari.indexOf(ultima) < 0 && (italiano ? /[ei]$/ : /[sx]$/).test(ultima);
        /* iniziali maiuscole: così il traduttore lascia stare il nome (in francese «Sterne» è anche una parola italiana) */
        var g = maiuscole(plurale ? pluraleNome(nomeGiusto, lingua) : nomeGiusto);
        segnati.push(g);
        return prima + '\u0001' + (segnati.length - 1) + '\u0002';
      });
    });
    /* i nomi inseriti restano segnati fino alla fine, così non vengono sostituiti una seconda volta */
    return testo.replace(/\u0001(\d+)\u0002/g, function (t, i) { return segnati[Number(i)]; });
  }

  /* I nomi in grassetto all'inizio di una voce di Wikipedia (HTML dell'introduzione): sono i nomi dell'animale, anche quelli
     che l'Atlante non conosce («blue-crested flycatcher»). Il nome latino (grassetto in corsivo) è lasciato fuori. */
  function nomiInGrassetto(html) {
    var visti = {}, nomi = [];
    String(html || '').replace(/(<i>\s*)?<b>([\s\S]*?)<\/b>/gi, function (t, corsivo, dentro) {
      var n = dentro.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
      if (!corsivo && n.length >= 3 && n.length <= 60 && !visti[n.toLowerCase()]) { visti[n.toLowerCase()] = 1; nomi.push(n); }
      return t;
    });
    return nomi;
  }
  /* Nomi senza traduzione conosciuta: restano nella lingua originale. Prima di tradurre diventano segnaposto «XQZ1», «XQZ2»…
     (il traduttore li lascia intatti; le iniziali maiuscole non bastano se il nome è nella lingua del testo),
     dopo sono rimessi come erano, fra virgolette. */
  function conservaNomi(testo, nomi, da) {
    var lettere = '0-9A-Za-zÀ-ÖØ-öø-ÿ', trovati = [];
    var radice = !da || da === 'it' ? radiceParola : function (w) { return '(?:' + radiceStraniera(w) + ')'; };
    (nomi || []).filter(Boolean).sort(function (a, b) { return b.length - a.length; }).forEach(function (n) {
      var re = new RegExp('(^|[^' + lettere + '\u0001])(' + n.trim().split(/\s+/).map(radice).join('\\s+') + ')(?![' + lettere + '])', 'gi');
      testo = testo.replace(re, function (tutto, prima, trovato) {
        trovati.push(trovato);
        return prima + '\u0001' + (trovati.length - 1) + '\u0002';
      });
    });
    return {
      testo: testo.replace(/\u0001(\d+)\u0002/g, function (t, i) { return 'XQZ' + (Number(i) + 1); }),
      trovati: trovati
    };
  }
  function rimettiNomi(tradotto, trovati, lingua) {
    var ap = lingua === 'en' ? '“' : '«', ch = lingua === 'en' ? '”' : '»';
    if (!trovati || !trovati.length) return tradotto;
    return tradotto.replace(/XQZ\s?(\d+)/gi, function (t, i) { var n = trovati[Number(i) - 1]; return n ? ap + n + ch : t; });
  }

  /* ---------- Altri animali citati nei testi da tradurre ----------
     I nomi di altri animali che l'Atlante conosce sono messi da parte con un segnaposto «XQY1»… e, dopo la traduzione,
     sostituiti dal loro nome nella lingua scelta. Nomi di più parole: tutti gli animali. Nomi di una sola parola: solo gli
     animali con la scheda scritta per l'Atlante, tolte le parole che hanno anche un altro significato. */
  var PAROLE_AMBIGUE = {
    it: 'gru tasso vulcano siluro codone proteo atlante testa serra naso razza argentina montana incerta lama girino spatola sula tonno cefalo',
    en: 'adder pike rook sable roach marlo peacock hornet olm',
    es: 'atún albacora marta lucio reno cuco gamo mola morena numerada paña lota aluda albur cardera graja proteo baula mariquita',
    fr: 'morse monarque lotte cabot vulcain élan môle casseron chaus ratel'
  };
  function senzaAccenti(t) { return t.normalize ? t.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : t; }
  /* la parola senza plurale (e, in italiano, senza la vocale finale): «sterne artiche» e «sterna artica» danno la stessa chiave */
  function chiaveParola(w, lingua) {
    w = w.toLowerCase().replace(/[’]/g, "'");
    /* in italiano la vocale finale si toglie solo se non è accentata: «piuì» non deve diventare «più» */
    if (lingua === 'it') return senzaAccenti(w.length <= 3 ? w : w.replace(/[aeio]$/, '').replace(/h$/, ''));
    w = senzaAccenti(w);
    if (w.length <= 3) return w;
    if (lingua === 'en') return w.replace(/(l|r)ves$/, '$1f').replace(/ies$/, 'y').replace(/(ch|sh|x|s)es$/, '$1').replace(/([^s])s$/, '$1');
    if (lingua === 'es') return w.replace(/([^aeiou])es$/, '$1').replace(/s$/, '');
    /* catalano: «oques» → «oca», «garses» → «garsa», «lleons» → «lleo», «grisos» → «gris» (gli accenti sono già tolti) */
    if (lingua === 'ca') return w.replace(/(qu|gu|g)es$/, function (t, c) { return { qu: 'c', gu: 'g', 'g': 'j' }[c] + 'a'; })
      .replace(/([^aeiou])es$/, '$1a').replace(/ns$/, '').replace(/os$/, '').replace(/s$/, '').replace(/[ae]$/, '');
    return w.replace(/[sx]$/, '');
  }
  var PAROLA = /[0-9A-Za-zÀ-ÖØ-öø-ÿ'’-]+/g;
  function indiceNomi(lista, lingua, famosi) {
    var i = LINGUE.indexOf(lingua), indice = {}, doppi = {}, ambigue = {}, lunghezza = 1;
    (PAROLE_AMBIGUE[lingua] || '').split(' ').forEach(function (w) { ambigue[chiaveParola(w, lingua)] = 1; });
    lista.forEach(function (s) {
      var n = s.n && s.n[i];
      if (!n || n === s.lat) return;
      var parole = n.match(PAROLA) || [];
      if (!parole.length) return;
      var k = parole.map(function (w) { return chiaveParola(w, lingua); }).join(' ');
      if (parole.length === 1 && (!famosi || !famosi[s.lat] || ambigue[k] || k.length < 3)) return;
      if (indice[k] && indice[k].lat !== s.lat) doppi[k] = 1;
      indice[k] = s;
      if (parole.length > lunghezza) lunghezza = parole.length;
    });
    Object.keys(doppi).forEach(function (k) { delete indice[k]; });
    return { lingua: lingua, nomi: indice, lunghezza: Math.min(lunghezza, 8) };
  }
  /* «escludi»: nomi scientifici da lasciare stare (l'animale della scheda, già protetto a parte). */
  function altriAnimali(testo, indice, a, escludi) {
    var j = LINGUE.indexOf(a), parole = [], m, trovati = [];
    if (!testo || !indice) return { testo: testo, trovati: trovati };
    PAROLA.lastIndex = 0;
    while ((m = PAROLA.exec(testo))) parole.push({ w: m[0], da: m.index, a: m.index + m[0].length });
    var pezzi = [], fin = 0;
    for (var p = 0; p < parole.length; p++) {
      for (var n = Math.min(indice.lunghezza, parole.length - p); n >= 1; n--) {
        var ok = true;
        for (var q = p; q < p + n - 1; q++) if (!/^\s+$/.test(testo.slice(parole[q].a, parole[q + 1].da)) && testo.slice(parole[q].a, parole[q + 1].da) !== ' ') { ok = false; break; }
        if (!ok) continue;
        var chiave = parole.slice(p, p + n).map(function (x) { return chiaveParola(x.w, indice.lingua); }).join(' ');
        var s = indice.nomi[chiave];
        if (!s) continue;
        /* l'animale stesso della scheda: il suo nome intero resta com'è, senza cercarne dentro altri («squalo tigre» non è la tigre) */
        if (escludi && escludi.indexOf(s.lat) >= 0) { p += n - 1; break; }
        var giusto = s.n[j], orig = s.n[LINGUE.indexOf(indice.lingua)], visto = testo.slice(parole[p].da, parole[p + n - 1].a);
        /* una parola sola con la maiuscola a metà frase è parte di un nome proprio («Sariska Tiger Reserve»): resta com'è */
        if (n === 1 && /^[A-ZÀ-Ý]/.test(visto) && !/(^|[.!?:;\n«"“(]\s*)$/.test(testo.slice(0, parole[p].da))) break;
        if (!giusto || senzaAccenti(giusto.toLowerCase()) === senzaAccenti(visto.toLowerCase())) break;
        var plurale = senzaAccenti(visto.toLowerCase()) !== senzaAccenti(orig.toLowerCase());
        var g = plurale ? pluraleNome(giusto, a) : giusto;
        /* a metà frase, in italiano, spagnolo e francese, la minuscola come nel testo («le loup», non «le Loup») */
        if ((a !== 'en' || !/\s/.test(g)) && /^[a-zà-ÿ]/.test(visto)) g = g.charAt(0).toLowerCase() + g.slice(1);
        trovati.push(g);
        pezzi.push(testo.slice(fin, parole[p].da), 'XQY' + trovati.length);
        fin = parole[p + n - 1].a;
        p += n - 1;
        break;
      }
    }
    pezzi.push(testo.slice(fin));
    return { testo: pezzi.join(''), trovati: trovati };
  }
  function rimettiAnimali(tradotto, trovati) {
    if (!trovati || !trovati.length) return tradotto;
    return tradotto.replace(/XQY\s?(\d+)/gi, function (t, i) { return trovati[Number(i) - 1] || t; });
  }

  /* Virgolette per il traduttore automatico: «» non le conosce (le rende «⁇»), “” sì. Dopo, in italiano, spagnolo e francese
     tornano «», e i «⁇» rimasti (se il traduttore li produce lo stesso) si tolgono. */
  function virgoletteVia(t) { return String(t).replace(/«\s?/g, '“').replace(/\s?»/g, '”').replace(/‹\s?/g, '‘').replace(/\s?›/g, '’'); }
  /* ---------- Foto speciali (22/12/2026): maschio, femmina, piccoli, colori ----------
     Su Wikimedia Commons ogni specie ha spesso sottocategorie con nomi fissi: «Panthera leo (male)», «… (female)», «… (juvenile)»,
     «… (caterpillar)», «… eggs», «… color variants»; a volte passano da «… by sex» / «… by age». Qui si capisce che tipo è una categoria. */
  var NO_FOTO_VERE = /\b(dead|museum|specimens?|skulls?|skeletons?|bones?|illustrations?|drawings?|paintings?|art|anatomy|maps?|videos?|audio|stamps?|hybrids?|sculptures?|statues?|coins?|heraldry|in culture|taxidermy|mounted|photographs of|x-rays?|diseases?|disorders?|tracks?|scat|feces|nests? boxes?)\b/i;
  function tipoCategoria(categoria, lat) {
    var c = String(categoria || '').replace(/^Category:/i, '');
    var resto = c.split(String(lat || '')).join(' ').toLowerCase().replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!resto || NO_FOTO_VERE.test(resto)) return null;
    if (/^(featured pictures|quality images|valued images) of\b/.test(c.toLowerCase())) return 'belle';
    if (/\bby (sex|gender|age|life stages?|stages?|colou?rs?|morphs?|plumage)\b/.test(resto)) return 'apri';
    if (/\bfemales?\b/.test(resto) && /\bmales?\b/.test(resto)) return null;      // «males and females», «pairs»: non dicono chi è chi
    if (/\b(pairs?|couples?|mating|copulation|mixed)\b/.test(resto)) return null;
    if (/\bfemales?\b/.test(resto)) return 'femmina';
    if (/\bmales?\b/.test(resto)) return 'maschio';
    if (/\b(caterpillars?)\b/.test(resto)) return 'bruco';
    if (/\b(pupae?|chrysalis|chrysalides|cocoons?)\b/.test(resto)) return 'crisalide';
    if (/\b(tadpoles?)\b/.test(resto)) return 'girino';
    if (/\b(larvae?|larval)\b/.test(resto)) return 'larva';
    if (/\b(nymphs?)\b/.test(resto)) return 'ninfa';
    if (/\beggs?\b/.test(resto)) return 'uova';
    if (/\b(juveniles?|immatures?|young|subadults?|cubs?|calf|calves|chicks?|nestlings?|fledglings?|kittens?|pups?|puppies|foals?|fawns?|hatchlings?|neonates?|babies|baby|joeys?|piglets?|lambs?|goslings?|ducklings?|cygnets?|eyas|kits?)\b/.test(resto)) return 'piccoli';
    /* colori: parole sicure ovunque («melanistic», «color variants»); un colore semplice solo se è tutto il nome («Panthera leo (white)») */
    if (/\b(colou?r (variants?|variations?|morphs?|forms?|phases?)|colou?r morphs?|melanistic|melanism|leucistic|leucism|albinos?|albinism|erythristic|erythrism|xanthistic|xanthochromism|piebald)\b/.test(resto)) return 'colori';
    if (/^(white|black|blue|golden|silver|dark|pale|light|red|rufous|grey|gray|brown|yellow|cross fox)( (forms?|morphs?|phases?|variants?|individuals?))?$/.test(resto)) return 'colori';
    return null;
  }
  /* Nota breve di una foto: la didascalia di Commons senza HTML, senza codici di macchina fotografica, al massimo una frase lunga. */
  /* Che cosa mostra una foto di iNaturalist, dalle etichette («annotations») messe dagli osservatori:
     [[attributo, valore], ...] -> 'scarta' (animale morto, ossa, tracce, escrementi, piume, peli, mute, nidi…),
     un tipo di TIPI_FOTO oppure null. ordine: l'ordine dell'animale (Lepidoptera, Anura…). Codici: api.inaturalist.org/v1/controlled_terms */
  function tipoINat(annotazioni, ordine) {
    var a = {};
    (annotazioni || []).forEach(function (x) { if (x && x.length === 2) a[x[0]] = x[1]; });
    if (a[17] === 19) return 'scarta';
    if ([23, 25, 26, 27, 28, 29, 31, 32, 35].indexOf(a[22]) >= 0) return 'scarta';
    var farfalla = ordine === 'Lepidoptera', rana = ordine === 'Anura';
    if (a[1] === 7 || a[22] === 30) return 'uova';
    if (a[1] === 6) return farfalla ? 'bruco' : rana ? 'girino' : 'larva';
    if (a[1] === 4) return farfalla ? 'crisalide' : null;
    if (a[1] === 5) return 'ninfa';
    if (a[1] === 8) return 'piccoli';
    if (a[9] === 11) return 'maschio';
    if (a[9] === 10) return 'femmina';
    return null;
  }

  /* 22/12/2026: rifà l'elenco degli animali da dati/specie-c.json (forma compatta scritta da strumenti/compatta.py),
     uguale a dati/specie.json oggetto per oggetto (lo controlla prove/prova_compatto.py). */
  var INAT_FOTO = 'https://inaturalist-open-data.s3.amazonaws.com/photos/';
  var PAESI_RARI = { p: 1, o: 1, en: 1 };
  function coppie(t) { var out = []; for (var i = 0; i < t.length; i += 2) out.push(t.substr(i, 2)); return out; }
  /* Dal 22/12/2026 (secondo passo) i pezzi sono tre (cartella dati/specie/, strumenti/compatta.py):
     base (mappa, elenco, filtri, ricerca), nomi di una lingua, resto (foto, paesi, campi della scheda).
     scompattaBase fa gli animali con la base e i nomi della lingua dell'app: hf dice se c'è una foto (arriva col resto).
     completaSpecie aggiunge agli stessi oggetti il resto e i nomi delle altre lingue. */
  function scompattaBase(c, lingua, nomi) {
    var out = new Array(c.N), li = LINGUE.indexOf(lingua), senza = {};
    (c.sf || []).forEach(function (r) { senza[r] = true; });
    for (var i = 0; i < c.N; i++) {
      var n = ['', '', '', '', ''];
      if (li >= 0 && nomi) n[li] = nomi[i];
      out[i] = {
        id: 'Q' + c.id[i], lat: c.lat[i], g: c.g_d[c.g[i]], lon: c.lon[i] / 1000, la: c.la[i] / 1000, n: n,
        st: c.st_d[c.st[i]], or: c.or_d[c.or[i]], fa: c.fa_d[c.fa[i]], hf: !senza[i]
      };
    }
    aggiungiRari(out, c.rari);
    return out;
  }
  function aggiungiRari(out, rari) {
    Object.keys(rari || {}).forEach(function (k) {
      Object.keys(rari[k]).forEach(function (r) {
        var v = rari[k][r];
        if (k === 'F') out[r].f = v; else out[r][k] = PAESI_RARI[k] ? coppie(v) : v;
      });
    });
  }
  /* nomiPerLingua: { it: [...], en: [...] } (anche solo alcune lingue) */
  function completaSpecie(out, resto, nomiPerLingua) {
    Object.keys(nomiPerLingua || {}).forEach(function (l) {
      var li = LINGUE.indexOf(l), nomi = nomiPerLingua[l];
      if (li < 0 || !nomi) return;
      for (var i = 0; i < out.length; i++) out[i].n[li] = nomi[i];
    });
    if (resto) {
      for (var i = 0; i < out.length; i++) {
        var s = out[i], f = resto.f[i];
        s.f = f.charAt(0) === '^' ? INAT_FOTO + f.slice(1) : /^https?:/.test(f) ? f : f.split('*').join(s.lat);
        s.p = coppie(resto.p[i]);
        delete s.hf;
      }
      aggiungiRari(out, resto.rari);
    }
    for (var k = 0; k < out.length; k++) delete out[k].chiave;   /* la chiave di ricerca si rifà con i nomi nuovi */
    return out;
  }
  function scompatta(base, resto, nomiPerLingua) {
    return completaSpecie(scompattaBase(base, null, null), resto, nomiPerLingua);
  }

  function didascaliaBreve(testo) {
    var t = String(testo || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();
    if (!t || t.length < 8 || /^(DSC|IMG|P\d{6,}|_?MG_)\S*$/i.test(t) || /^[\d\s_.:-]+$/.test(t)) return '';
    if (t.length > 180) {
      var punto = t.slice(0, 180).search(/[.!?;](\s|$)(?![\s\S]*[.!?;](\s|$))/);
      t = punto > 40 ? t.slice(0, punto + 1) : t.slice(0, 177).replace(/\s+\S*$/, '') + '…';
    }
    return t;
  }

  /* Pezzo del dizionario catalano dove sta un testo (dati/catalano/NN.json): stesso calcolo di codice() in strumenti/testi_catalano.py. */
  var PEZZI_CATALANO = 64;
  function codiceTesto(t) {
    var h = 0;
    for (var i = 0; i < t.length; i++) h = (Math.imul(h, 31) + t.charCodeAt(i)) >>> 0;
    return h % PEZZI_CATALANO;
  }
  function virgoletteDi(t, lingua) {
    t = String(t).replace(/\s?⁇\s?/g, function (x) { return /^\s/.test(x) && /\s$/.test(x) ? ' ' : ''; });
    return lingua === 'en' ? t : t.replace(/“\s?/g, '«').replace(/\s?”/g, '»');
  }

  function chiPassa(lista, lon, lat, mese, raggio) {
    var m = Math.floor(mese), dentro = [];
    lista.forEach(function (r) {
      var minimo = Infinity;
      for (var k = 0; k < 4; k++) {
        var p = posizione(r.rotta, m + k / 4);
        minimo = Math.min(minimo, distanzaKm([lon, lat], [p.lon, p.lat]));
      }
      if (minimo <= raggio) dentro.push({ r: r, km: Math.round(minimo) });
    });
    return dentro.sort(function (a, b) { return a.km - b.km; });
  }
  /* L'animale si sta spostando in quel mese? (almeno 150 km fra inizio e fine mese, o in movimento a metà mese) */
  function inViaggio(r, mese) {
    var m = Math.floor(mese), a = posizione(r.rotta, m), b = posizione(r.rotta, m + 0.98), c = posizione(r.rotta, m + 0.5);
    return distanzaKm([a.lon, a.lat], [b.lon, b.lat]) > 150 || !c.fermo && distanzaKm([a.lon, a.lat], [c.lon, c.lat]) > 75;
  }

  /* Il quiz: domande fatte con i dati delle rotte. caso() dà un numero fra 0 e 1. */
  function mescola(v, caso) {
    v = v.slice();
    for (var i = v.length - 1; i > 0; i--) { var j = Math.floor(caso() * (i + 1)), t = v[i]; v[i] = v[j]; v[j] = t; }
    return v;
  }
  function domandaQuiz(lista, caso) {
    var tipo = Math.floor(caso() * 3);
    if (tipo === 0) {
      /* chi fa il viaggio più lungo: tre animali diversi, con distanze ben diverse */
      for (var g = 0; g < 40; g++) {
        var tre = mescola(lista, caso).slice(0, 3), km = tre.map(function (r) { return r.rotta.km; });
        var specie = {}; tre.forEach(function (r) { specie[r.lat] = true; });
        if (Object.keys(specie).length < 3) continue;
        var ord = km.slice().sort(function (a, b) { return b - a; });
        if (ord[0] < ord[1] * 1.6) continue;
        return { tipo: 'lungo', rotte: tre, giusta: km.indexOf(ord[0]) };
      }
    }
    if (tipo === 1) {
      var r = lista[Math.floor(caso() * lista.length)];
      return { tipo: 'come', rotte: [r], giusta: ['aria', 'acqua', 'terra'].indexOf(r.tipo) };
    }
    for (var h = 0; h < 40; h++) {
      var q = lista[Math.floor(caso() * lista.length)];
      var buone = q.tappe.filter(function (t) { return typeof t[2] === 'number' && t[3] && !/indicativ/i.test(t[3]); });
      if (!buone.length) continue;
      var t = buone[Math.floor(caso() * buone.length)], giusto = Math.floor(t[2] - 1) % 12 + 1;
      var altri = mescola([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter(function (x) { var d = Math.abs(x - giusto); return Math.min(d, 12 - d) >= 3; }), caso).slice(0, 2);
      var mesi = mescola([giusto].concat(altri), caso);
      return { tipo: 'mese', rotte: [q], tappa: t[3], mesi: mesi, giusta: mesi.indexOf(giusto) };
    }
    var x = lista[0];
    return { tipo: 'come', rotte: [x], giusta: ['aria', 'acqua', 'terra'].indexOf(x.tipo) };
  }

  /* Lingua all'apertura (Metodo Atlanti, 25/12/2026, come linguaIniziale del modello): prima ?lingua=xx nel link, poi quella scelta
     l'ultima volta, poi ?avvio=xx (l'app installata in catalano parte con ?avvio=ca: su iPhone ha una memoria separata da Safari),
     poi le lingue del telefono, infine l'italiano. Il resto del link (#animale=…) non conta. */
  function linguaIniziale(domanda, salvata, dispositivo) {
    var m = String(domanda || '').match(/[?&]lingua=([a-z]{2})(?:[&#]|$)/);
    var a = String(domanda || '').match(/[?&]avvio=([a-z]{2})(?:[&#]|$)/);
    var tel = [].concat(dispositivo || []).map(function (x) { return String(x || '').slice(0, 2).toLowerCase(); });
    return [m && m[1], salvata, a && a[1]].concat(tel, 'it').filter(function (l) { return LINGUE.indexOf(l) >= 0; })[0];
  }

  /* «I miei animali» (punto 20 del Metodo, 25/12/2026): preferiti, visti con la data, note. Restano solo sul dispositivo.
     Forma: { id Wikidata: { p: 1 preferito, v: 'AAAA-MM-GG' visto, n: 'note' } }. pulisciMiei tiene solo ciò che è valido
     (id che l'atlante conosce, data vera non nel futuro, note di testo al massimo 1000 caratteri): serve anche per i file importati. */
  var MAX_NOTA = 1000, MAX_MIEI = 20000;
  function dataValida(d, oggi) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || ''));
    if (!m) return false;
    var t = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return !isNaN(t) && t.getUTCMonth() === +m[2] - 1 && +m[1] >= 1900 && t <= (oggi || new Date());
  }
  function pulisciMiei(x, conosciuto, oggi) {
    var fuori = {}, quanti = 0;
    if (!x || typeof x !== 'object' || Array.isArray(x)) return fuori;
    Object.keys(x).forEach(function (id) {
      var v = x[id];
      if (quanti >= MAX_MIEI || !/^Q[1-9]\d{0,11}$/.test(id) || (conosciuto && !conosciuto(id)) || !v || typeof v !== 'object') return;
      var o = {};
      if (v.p === 1 || v.p === true) o.p = 1;
      if (dataValida(v.v, oggi)) o.v = v.v;
      if (typeof v.n === 'string' && v.n.trim()) o.n = v.n.slice(0, MAX_NOTA);
      if (o.p || o.v || o.n) { fuori[id] = o; quanti++; }
    });
    return fuori;
  }
  /* unisce un file importato ai miei: preferito se lo è in uno dei due, la data di visto più vecchia, note diverse messe una dopo l'altra */
  function unisciMiei(a, b) {
    var fuori = {};
    [a || {}, b || {}].forEach(function (x) { Object.keys(x).forEach(function (id) { fuori[id] = fuori[id] || {}; }); });
    Object.keys(fuori).forEach(function (id) {
      var x = (a || {})[id] || {}, y = (b || {})[id] || {}, o = {};
      if (x.p || y.p) o.p = 1;
      if (x.v || y.v) o.v = !x.v ? y.v : !y.v ? x.v : (x.v < y.v ? x.v : y.v);
      if (x.n && y.n && x.n !== y.n) o.n = (x.n + '\n' + y.n).slice(0, MAX_NOTA); else if (x.n || y.n) o.n = x.n || y.n;
      fuori[id] = o;
    });
    return fuori;
  }
  /* quale filtro: '' tutti, 'miei' qualunque segno, 'p' preferiti, 'v' visti, 'n' con note */
  function deiMiei(miei, id, filtro) {
    var v = miei && miei[id];
    if (!filtro) return true;
    if (!v) return false;
    return filtro === 'miei' ? !!(v.p || v.v || v.n) : !!v[filtro];
  }

  /* Riquadro che contiene tutta la rotta: [[ovest, sud], [est, nord]]. */
  function riquadro(rotta) {
    var o = Infinity, e = -Infinity, s = Infinity, n = -Infinity;
    rotta.punti.forEach(function (p) { o = Math.min(o, p.lon); e = Math.max(e, p.lon); s = Math.min(s, p.lat); n = Math.max(n, p.lat); });
    return [[o, s], [e, n]];
  }

  return {
    LINGUE: LINGUE, GRUPPI: GRUPPI, GRUPPO: GRUPPO, STATI: STATI, STATO: STATO, TIPI_ROTTA: TIPI_ROTTA,
    sicuro: sicuro, contrasto: contrasto, leggibile: leggibile, bollo: bollo, semplifica: semplifica, nomeDi: nomeDi, altroNome: altroNome, nomeCercato: nomeCercato, paesiDi: paesiDi, filtra: filtra, statoDi: statoDi, estinta: estinta,
    bandiera: bandiera, provenienza: provenienza, specieDi: specieDi, raggruppa: raggruppa, evidenzia: evidenzia, pertinenza: pertinenza,
    cifra: cifra, peso: peso, lunghezza: lunghezza, sezioni: sezioni, frasi: frasi, frasiSesso: frasiSesso, frasiEta: frasiEta,
    distanzaKm: distanzaKm, sulCerchio: sulCerchio, inGiro: inGiro, preparaRotta: preparaRotta,
    lineaRotta: lineaRotta, posizione: posizione, riquadro: riquadro, proteggiNomi: proteggiNomi, ripristinaNomi: ripristinaNomi, nomiInGrassetto: nomiInGrassetto, conservaNomi: conservaNomi, rimettiNomi: rimettiNomi, indiceNomi: indiceNomi, altriAnimali: altriAnimali, rimettiAnimali: rimettiAnimali, pluraleNome: pluraleNome, chiaveParola: chiaveParola, genereCatalano: genereCatalano, articoliCatalani: articoliCatalani, virgoletteVia: virgoletteVia, virgoletteDi: virgoletteDi, codiceTesto: codiceTesto, tipoCategoria: tipoCategoria, tipoINat: tipoINat, scompatta: scompatta, scompattaBase: scompattaBase, completaSpecie: completaSpecie, didascaliaBreve: didascaliaBreve, PARTI_MONDO: PARTI_MONDO, parteDelMondo: parteDelMondo, partiRotta: partiRotta,
    linguaIniziale: linguaIniziale, dataValida: dataValida, pulisciMiei: pulisciMiei, unisciMiei: unisciMiei, deiMiei: deiMiei, MAX_NOTA: MAX_NOTA,
    sicurezzaRotta: sicurezzaRotta, METODI: METODI, chiPassa: chiPassa, inViaggio: inViaggio, domandaQuiz: domandaQuiz, mescola: mescola, revisioneRotta: revisioneRotta, REVISORI_ROTTE: REVISORI_ROTTE, TIPI_PESCE: TIPI_PESCE
  };
})();
if (typeof module !== 'undefined') module.exports = Fauna;
