/* Musica di sottofondo dell'Atlante della Fauna: una passeggiata allegra nella savana, scritta nota per nota qui sotto.
   Strumenti (tutti sintetizzati, nessuna registrazione): una marimba che canta il tema, una kalimba che dondola sotto,
   un flauto di legno nella parte di mezzo, tamburi e shaker leggeri, un tappeto morbido, e ogni tanto uccellini e ranocchie.
   Il brano dura due minuti, in tre parti: il tema; una parte più quieta col flauto e gli uccellini; il tema con tutti insieme.
   Il brano viene preparato in memoria una parte alla volta e poi solo riprodotto: mentre suona non pesa sul telefono.
   Parte solo se la accendi tu. (Il motore che lo suona è quello dell'Atlante Archeologico.) */
var Musica = (function () {
  'use strict';
  var BPM = 96, TEMPO = 60 / BPM, PER_PARTE = 16, PARTI = 3, BATTUTE = PER_PARTE * PARTI;
  var LUNGA = PER_PARTE * 4 * TEMPO, DURATA = BATTUTE * 4 * TEMPO, CODA = 5, VOLUME = 0.55;
  /* Do maggiore (numeri MIDI: 60 = do centrale) */
  var DO = { nome: 'Do', basso: 48, note: [55, 60, 64, 67] }, FA = { nome: 'Fa', basso: 41, note: [53, 57, 60, 65] },
    SOL = { nome: 'Sol', basso: 43, note: [55, 59, 62, 67] }, LA = { nome: 'La m', basso: 45, note: [57, 60, 64, 69] }, RE = { nome: 'Re m', basso: 50, note: [57, 62, 65, 69] };
  var ACCORDI = [
    DO, DO, FA, DO, DO, LA, FA, SOL,  FA, DO, FA, LA, DO, LA, SOL, DO,
    LA, LA, FA, DO, FA, DO, RE, SOL,  LA, FA, DO, FA, SOL, LA, FA, SOL,
    DO, DO, FA, DO, DO, LA, FA, SOL,  FA, DO, FA, LA, DO, FA, SOL, DO
  ];
  /* Il tema: per ogni battuta, coppie [nota, quanti tempi]; 0 = pausa. Ogni battuta dura quattro tempi. */
  var A1 = [[67, 0.5], [69, 0.5], [72, 1], [69, 0.5], [67, 0.5], [64, 1]], A2 = [[67, 1], [64, 0.5], [62, 0.5], [60, 2]],
    A3 = [[69, 0.5], [72, 0.5], [74, 1], [72, 0.5], [69, 0.5], [67, 1]], A4 = [[69, 1], [67, 0.5], [64, 0.5], [67, 2]],
    A6 = [[67, 0.5], [69, 0.5], [72, 1], [74, 1], [76, 1]], A7 = [[74, 0.5], [72, 0.5], [69, 1], [67, 0.5], [69, 0.5], [72, 1]];
  var MELODIA = [
    A1, A2, A3, A4, A1, A6, A7, [[74, 2], [71, 1], [67, 1]],
    [[76, 1], [74, 0.5], [72, 0.5], [74, 1], [69, 1]], [[72, 0.5], [74, 0.5], [72, 0.5], [69, 0.5], [67, 2]],
    [[69, 0.5], [69, 0.5], [72, 0.5], [74, 0.5], [76, 1], [74, 1]], [[72, 1], [69, 0.5], [67, 0.5], [69, 2]],
    A1, A6, [[79, 1], [76, 0.5], [74, 0.5], [71, 0.5], [69, 0.5], [67, 1]], [[72, 2], [0, 2]],
    // seconda parte: il flauto, più quieto; per due battute tace e lascia gli uccellini
    [[69, 2], [72, 1], [74, 1]], [[76, 3], [74, 1]], [[72, 2], [69, 2]], [[67, 4]],
    [[69, 1], [72, 1], [74, 2]], [[76, 1], [79, 1], [76, 2]], [[74, 2], [72, 1], [69, 1]], [[67, 3], [0, 1]],
    [[0, 4]], [[0, 4]], [[76, 2], [79, 2]], [[81, 3], [79, 1]], [[74, 2], [71, 2]], [[72, 1], [74, 1], [76, 2]], [[74, 2], [69, 2]], [[67, 3], [0, 1]],
    // terza parte: il tema con tutti, poi si saluta
    A1, A2, A3, A4, A1, A6, A7, [[74, 1], [76, 1], [79, 2]],
    [[81, 1], [79, 0.5], [76, 0.5], [74, 1], [72, 1]], [[76, 0.5], [74, 0.5], [72, 0.5], [69, 0.5], [67, 2]],
    [[69, 0.5], [72, 0.5], [74, 0.5], [76, 0.5], [79, 1], [76, 1]], [[72, 1], [69, 0.5], [67, 0.5], [69, 2]],
    A1, A3, [[74, 1], [71, 1], [67, 2]], [[72, 4]]
  ];
  var KALIMBA = [0, 2, 1, 3, 0, 2, 3, 1];                                   // quale nota dell'accordo a ogni mezzo tempo
  var TAMBURO = [[0, 1, 'g'], [1.5, 0.5, 'a'], [2, 0.75, 'g'], [3, 0.6, 'a'], [3.5, 0.45, 'a']];   // a che tempo, quanto forte, grave o acuto
  function hz(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

  function scrivi(c, parte) {
    var asciutto = c.createGain(), sala = c.createConvolver(), quantaSala = c.createGain();
    asciutto.connect(c.destination);
    var lungo = Math.floor(c.sampleRate * 2.2), coda = c.createBuffer(2, lungo, c.sampleRate);
    for (var canale = 0; canale < 2; canale++) {
      var d = coda.getChannelData(canale);
      for (var i = 0; i < lungo; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / lungo, 3);
    }
    sala.buffer = coda; quantaSala.gain.value = 0.28;
    sala.connect(quantaSala); quantaSala.connect(c.destination);
    var n = Math.floor(c.sampleRate * 0.5), rumore = c.createBuffer(1, n, c.sampleRate), r = rumore.getChannelData(0);
    for (var j = 0; j < n; j++) r[j] = Math.random() * 2 - 1;
    function manda(nodo, diretto, inSala, dove) {
      var a = c.createGain(); a.gain.value = diretto;
      var p = c.createStereoPanner ? c.createStereoPanner() : null;
      if (p) { p.pan.value = dove || 0; nodo.connect(p); p.connect(a); } else nodo.connect(a);
      a.connect(asciutto);
      var b = c.createGain(); b.gain.value = inSala; nodo.connect(b); b.connect(sala);
    }
    /* un colpo: un'onda che parte subito e si spegne (marimba, kalimba, tamburi sono fatti così) */
    function colpo(freq, quando, forza, spegne, tipo, scende) {
      var o = c.createOscillator(), g = c.createGain();
      o.type = tipo || 'sine'; o.frequency.setValueAtTime(freq, quando);
      if (scende) o.frequency.exponentialRampToValueAtTime(scende, quando + spegne * 0.5);
      g.gain.setValueAtTime(0.0001, quando);
      g.gain.linearRampToValueAtTime(forza, quando + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, quando + spegne);
      o.connect(g); o.start(quando); o.stop(quando + spegne + 0.05);
      return g;
    }
    function marimba(midi, quando, forza) {
      var f = hz(midi);
      manda(colpo(f, quando, 0.17 * forza, 0.75), 0.9, 0.5, 0.1);
      manda(colpo(f * 3.98, quando, 0.045 * forza, 0.16), 0.9, 0.4, 0.1);
    }
    function kalimba(midi, quando, forza, dove) {
      var f = hz(midi);
      manda(colpo(f, quando, 0.055 * forza, 0.9, 'triangle'), 0.8, 0.5, dove);
      manda(colpo(f * 5.4, quando, 0.008 * forza, 0.12), 0.8, 0.3, dove);
    }
    function flauto(midi, quando, durata, forza) {
      var f0 = hz(midi), o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain(), vib = c.createOscillator(), qv = c.createGain(), fine = quando + durata;
      o.frequency.value = f0; o2.frequency.value = f0 * 2; g2.gain.value = 0.14;
      vib.frequency.value = 5; qv.gain.setValueAtTime(0, quando); qv.gain.linearRampToValueAtTime(f0 * 0.006, quando + Math.min(0.5, durata * 0.6));
      vib.connect(qv); qv.connect(o.frequency); qv.connect(o2.frequency);
      g.gain.setValueAtTime(0.0001, quando); g.gain.linearRampToValueAtTime(0.1 * forza, quando + 0.06);
      g.gain.setValueAtTime(0.085 * forza, Math.max(quando + 0.07, fine - 0.06)); g.gain.linearRampToValueAtTime(0.0001, fine + 0.18);
      o.connect(g); o2.connect(g2); g2.connect(g); manda(g, 0.8, 0.8, -0.15);
      [o, o2, vib].forEach(function (x) { x.start(quando); x.stop(fine + 0.25); });
    }
    function tappeto(accordo, quando, durata) {
      var g = c.createGain(), f = c.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 900;
      g.gain.setValueAtTime(0.0001, quando); g.gain.linearRampToValueAtTime(0.022, quando + 0.6);
      g.gain.setValueAtTime(0.022, quando + durata - 0.2); g.gain.linearRampToValueAtTime(0.0001, quando + durata + 0.7);
      accordo.note.forEach(function (x) { [-4, 4].forEach(function (s) { var o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(x); o.detune.value = s; o.connect(f); o.start(quando); o.stop(quando + durata + 0.8); }); });
      f.connect(g); manda(g, 0.8, 0.8, 0);
    }
    function soffio(quando, forza, spegne, freq, dove) {
      var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = rumore; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.9;
      g.gain.setValueAtTime(0.0001, quando); g.gain.linearRampToValueAtTime(forza, quando + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, quando + spegne);
      s.connect(f); f.connect(g); manda(g, 0.9, 0.3, dove); s.start(quando); s.stop(quando + spegne + 0.02);
    }
    function tamburo(quando, forza, tipo) {
      if (tipo === 'g') manda(colpo(125, quando, 0.2 * forza, 0.38, 'sine', 62), 0.9, 0.35, -0.2);
      else { manda(colpo(255, quando, 0.085 * forza, 0.16, 'sine', 190), 0.9, 0.35, 0.25); soffio(quando, 0.02 * forza, 0.06, 1800, 0.25); }
    }
    /* uccellino: tre o quattro «cip» che scivolano in alto */
    function uccellino(quando, base, quanti, dove) {
      for (var k = 0; k < quanti; k++) manda(colpo(base, quando + k * 0.15, 0.02, 0.11, 'sine', base * (k % 2 ? 0.78 : 1.3)), 0.6, 0.9, dove);
    }
    /* ranocchia: un «cra» fatto di colpetti bassi e fitti */
    function rana(quando, dove) {
      for (var k = 0; k < 9; k++) manda(colpo(k < 4 ? 320 : 270, quando + k * 0.022 + (k > 3 ? 0.07 : 0), 0.022, 0.03, 'square'), 0.5, 0.5, dove);
    }

    for (var b = 0; b < PER_PARTE; b++) {
      var t0 = b * 4 * TEMPO, vera = parte * PER_PARTE + b, accordo = ACCORDI[vera], ultima = parte === 2 && b === PER_PARTE - 1;
      tappeto(accordo, t0, 4 * TEMPO);
      manda(colpo(hz(accordo.basso), t0, 0.15, 1.5), 0.9, 0.2, 0);
      if (!ultima) manda(colpo(hz(accordo.basso), t0 + 2.5 * TEMPO, 0.1, 0.9), 0.9, 0.2, 0);
      for (var m = 0; m < 8 && !ultima; m++) {
        if (parte === 1 && m % 2) continue;                                // nella parte quieta la kalimba suona rada
        kalimba(accordo.note[KALIMBA[m]] + 12, t0 + m * TEMPO / 2, m === 0 ? 1 : 0.7, m % 2 ? 0.35 : -0.35);
      }
      if (!ultima && !(parte === 0 && b < 2) && !(parte === 1 && (b < 4 || b === 8 || b === 9))) TAMBURO.forEach(function (x) { tamburo(t0 + x[0] * TEMPO, x[1] * (parte === 1 ? 0.55 : 1), x[2]); });
      if (!ultima && parte !== 1 && !(parte === 0 && b < 4)) for (var h = 0; h < 8; h++) soffio(t0 + h * TEMPO / 2, h % 2 ? 0.014 : 0.026, 0.07, 6500, 0.4);
      if (parte === 1 && b % 2 === 0 || b % 8 === 7) uccellino(t0 + (b % 4 ? 2.2 : 1.1) * TEMPO, 2600 + (b * 317) % 1400, 3 + b % 2, b % 4 ? 0.6 : -0.6);
      if (b === 9 && parte === 1 || b === 3 && parte === 2) rana(t0 + 2 * TEMPO, -0.5);
      var t = t0;
      MELODIA[vera].forEach(function (x) {
        if (x[0]) {
          if (parte !== 1) marimba(x[0], t, 1);
          if (parte === 1) flauto(x[0], t, x[1] * TEMPO * 0.94, 1);
          if (parte === 2 && b >= 8) flauto(x[0], t, x[1] * TEMPO * 0.9, 0.5);
        }
        t += x[1] * TEMPO;
      });
    }
  }

  /* Prepara in memoria una parte del brano, con la sua coda di riverbero: le parti poi si suonano una dopo l'altra,
     ognuna parte mentre la coda della precedente sta ancora sfumando, così non si sente nessuno stacco. */
  function prepara(parte, frequenza) {
    var Fuori = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    var c = new Fuori(2, Math.floor((LUNGA + CODA) * frequenza), frequenza);
    scrivi(c, parte);
    return new Promise(function (fatto, errore) {
      c.oncomplete = function (e) { fatto(e.renderedBuffer); };
      var p;
      try { p = c.startRendering(); } catch (err) { errore(err); return; }
      if (p && p.then) p.then(fatto, errore);
    }).then(function (pezzo) {
      /* porto il punto più forte a un livello sicuro: così non può mai distorcere, nemmeno quando due parti si accavallano */
      var picco = 0, canale, i, v;
      for (canale = 0; canale < 2; canale++) {
        v = pezzo.getChannelData(canale);
        for (i = 0; i < v.length; i++) if (Math.abs(v[i]) > picco) picco = Math.abs(v[i]);
      }
      var scala = picco > 0 ? 0.6 / picco : 1;
      for (canale = 0; canale < 2; canale++) {
        v = pezzo.getChannelData(canale);
        for (i = 0; i < v.length; i++) v[i] *= scala;
      }
      return pezzo;
    });
  }

  /* ----- accensione e spegnimento ----- */
  var ctx = null, uscita = null, misura = null, pezzi = [], inPreparazione = false, sorgenti = [], accesa = false, statoCambiato = null;
  var timer = null, prossima = 0, prossimoInizio = 0, FREQUENZA = 24000;
  function avvisa() { if (statoCambiato) statoCambiato(); }
  function preparaTutto() {
    if (inPreparazione) return;
    inPreparazione = true;
    (function avanti(parte) {
      if (parte >= PARTI) { inPreparazione = false; return; }
      if (pezzi[parte]) { avanti(parte + 1); return; }
      prepara(parte, FREQUENZA).catch(function () { FREQUENZA = 44100; return prepara(parte, FREQUENZA); }).then(function (pezzo) {
        pezzi[parte] = pezzo;
        if (parte === 0) suona();
        avanti(parte + 1);
      }).catch(function () { inPreparazione = false; if (!pezzi[0]) { accesa = false; avvisa(); } });
    })(0);
  }
  /* Mette in fila la parte che viene dopo, qualche secondo prima che tocchi a lei. Se non è ancora pronta, ripete la prima. */
  function programma() {
    if (!accesa || !pezzi[0]) return;
    while (prossimoInizio - ctx.currentTime < 4) {
      var pezzo = pezzi[prossima] || pezzi[0], s = ctx.createBufferSource();
      s.buffer = pezzo; s.connect(uscita);
      s.start(Math.max(prossimoInizio, ctx.currentTime + 0.05));
      sorgenti.push(s);
      if (sorgenti.length > 3) sorgenti.shift();
      prossimoInizio = Math.max(prossimoInizio, ctx.currentTime + 0.05) + LUNGA;
      prossima = (prossima + 1) % PARTI;
    }
  }
  function suona() {
    if (!accesa || !pezzi[0]) return;
    fermaSorgenti();
    prossima = 0; prossimoInizio = ctx.currentTime + 0.1;
    uscita.gain.cancelScheduledValues(ctx.currentTime);
    uscita.gain.setValueAtTime(0.0001, ctx.currentTime);
    uscita.gain.exponentialRampToValueAtTime(VOLUME, ctx.currentTime + 2.5);
    programma();
    clearInterval(timer);
    timer = setInterval(programma, 700);
    avvisa();
  }
  function fermaSorgenti() {
    sorgenti.forEach(function (s) { try { s.stop(); } catch (e) {} });
    sorgenti = [];
  }
  function accendi() {
    if (accesa) return true;
    var Tipo = window.AudioContext || window.webkitAudioContext;
    if (!Tipo || !(window.OfflineAudioContext || window.webkitOfflineAudioContext)) return false;
    if (!ctx) {
      ctx = new Tipo();
      uscita = ctx.createGain(); uscita.gain.value = 0.0001;
      misura = ctx.createAnalyser(); misura.fftSize = 2048;
      uscita.connect(ctx.destination); uscita.connect(misura);
    }
    if (ctx.state === 'suspended') ctx.resume();
    accesa = true;
    if (pezzi[0]) suona();
    preparaTutto();
    return true;
  }
  function spegni() {
    if (!accesa) return;
    accesa = false;
    clearInterval(timer);
    if (!ctx || !sorgenti.length) return;
    uscita.gain.cancelScheduledValues(ctx.currentTime);
    uscita.gain.setValueAtTime(Math.max(uscita.gain.value, 0.0001), ctx.currentTime);
    uscita.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.2);
    setTimeout(function () {
      if (accesa) return;
      fermaSorgenti();
      if (ctx.state === 'running') ctx.suspend();
    }, 1400);
  }
  /* Quanto è forte il suono in questo istante (0 = silenzio, 1 = massimo): serve a controllare che suoni e non distorca. */
  function livello() {
    if (!misura) return 0;
    var d = new Float32Array(misura.fftSize), picco = 0;
    misura.getFloatTimeDomainData(d);
    for (var i = 0; i < d.length; i++) if (Math.abs(d[i]) > picco) picco = Math.abs(d[i]);
    return picco;
  }

  return { accendi: accendi, spegni: spegni, accesa: function () { return accesa; },
    pronta: function () { return !!pezzi[0]; }, partiPronte: function () { return pezzi.filter(Boolean).length; }, quandoCambia: function (f) { statoCambiato = f; },
    disponibile: function () {
      return typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext) &&
        !!(window.OfflineAudioContext || window.webkitOfflineAudioContext);
    },
    livello: livello, ACCORDI: ACCORDI, MELODIA: MELODIA, TAMBURO: TAMBURO, BATTUTE: BATTUTE, PARTI: PARTI, DURATA: DURATA };
})();
if (typeof module !== 'undefined') module.exports = Musica;
