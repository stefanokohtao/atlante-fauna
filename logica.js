/* Logica pura dell'Atlante della Fauna (niente mappa, niente rete): così si può provare in automatico. */
var Fauna = (function () {
  'use strict';

  var LINGUE = ['it', 'en', 'es', 'fr'];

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
    var ordine = ['en', 'it', 'es', 'fr'];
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

  /* Riquadro che contiene tutta la rotta: [[ovest, sud], [est, nord]]. */
  function riquadro(rotta) {
    var o = Infinity, e = -Infinity, s = Infinity, n = -Infinity;
    rotta.punti.forEach(function (p) { o = Math.min(o, p.lon); e = Math.max(e, p.lon); s = Math.min(s, p.lat); n = Math.max(n, p.lat); });
    return [[o, s], [e, n]];
  }

  return {
    LINGUE: LINGUE, GRUPPI: GRUPPI, GRUPPO: GRUPPO, STATI: STATI, STATO: STATO, TIPI_ROTTA: TIPI_ROTTA,
    sicuro: sicuro, semplifica: semplifica, nomeDi: nomeDi, altroNome: altroNome, nomeCercato: nomeCercato, paesiDi: paesiDi, filtra: filtra, statoDi: statoDi, estinta: estinta,
    bandiera: bandiera, provenienza: provenienza, specieDi: specieDi, raggruppa: raggruppa, evidenzia: evidenzia, pertinenza: pertinenza,
    cifra: cifra, peso: peso, lunghezza: lunghezza, sezioni: sezioni, frasi: frasi, frasiSesso: frasiSesso, frasiEta: frasiEta,
    distanzaKm: distanzaKm, sulCerchio: sulCerchio, inGiro: inGiro, preparaRotta: preparaRotta,
    lineaRotta: lineaRotta, posizione: posizione, riquadro: riquadro
  };
})();
if (typeof module !== 'undefined') module.exports = Fauna;
