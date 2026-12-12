/* Le migrazioni in movimento: animali, scie luminose e stormi disegnati su un velo trasparente sopra la mappa.
   Un velo solo, ridisegnato a ogni fotogramma, resta fluido anche con centinaia di animali. */
var Viaggi = (function () {
  'use strict';
  var mappa, o, velo, c, figure = {}, stati = {}, moto = null, ultimo = 0, sulloSchermo = [], segui = false, aperta = null, apertaDa = 0;
  var GIORNO = { aria: '255,214,92', acqua: '110,214,255', terra: '255,150,96' };
  var pochi = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function figura(nome, tipo) {
    var id = nome + tipo;
    if (figure[id]) return figure[id];
    var s = Sagome[nome], q = s[0].split(' ').map(Number), L = 104, scala = L / Math.max(q[2], q[3]), l = q[2] * scala, a = q[3] * scala, t = document.createElement('canvas');
    t.width = t.height = 144;
    var f = figure[id] = { tela: t, verso: s[2], pronta: false, lunga: Math.max(l, a) / 144 }, img = new Image();
    img.onload = function () {
      var x = t.getContext('2d');
      x.shadowColor = 'rgba(4,10,20,.95)'; x.shadowBlur = 5;
      for (var i = 0; i < 3; i++) x.drawImage(img, 72 - l / 2, 72 - a / 2, l, a);
      f.pronta = true;
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + s[0] + '" width="' + l + '" height="' + a + '">' + s[1].replace(/currentColor/g, tipo === 'aria' ? '#fff3cf' : tipo === 'acqua' ? '#dcf5ff' : '#ffe2cf') + '</svg>');
    return f;
  }
  function nascosto(lon, lat) {
    var t = mappa.transform;
    try { return !!(t.isLocationOccluded && t.isLocationOccluded(new maplibregl.LngLat(lon, lat))); } catch (e) { return false; }
  }
  function punto(p) {
    if (nascosto(p.lon, p.lat)) return null;
    /* sulla mappa piana il mondo si ripete: si prende la copia più vicina al centro */
    var lon = p.lon, cx = mappa.getCenter().lng;
    if (o.piana()) while (lon - cx > 180) lon -= 360;
    if (o.piana()) while (lon - cx < -180) lon += 360;
    return mappa.project([lon, p.lat]);
  }
  function misura() {
    var b = mappa.getContainer().getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    if (velo.width !== Math.round(b.width * d) || velo.height !== Math.round(b.height * d)) { velo.width = Math.round(b.width * d); velo.height = Math.round(b.height * d); }
    c.setTransform(d, 0, 0, d, 0, 0);
    return { w: b.width, h: b.height };
  }
  function animale(f, x, y, g, ang, alfa, tempo, fase, tipo) {
    if (!f.pronta) return;
    var lato = g / f.lunga, sx = 1, sy = 1, gira = 0;
    if (f.verso === 'su') {
      gira = ang + Math.PI / 2;
      if (tipo === 'aria') sx = 0.8 + 0.2 * Math.cos(tempo * 7 + fase);              /* battito d'ali */
      else gira += 0.12 * Math.sin(tempo * 3 + fase);                                /* nuota ondeggiando */
    } else {
      var destra = Math.cos(ang) >= 0;
      sx = (f.verso === 'dx') === destra ? 1 : -1;
      gira = (destra ? 1 : -1) * Math.max(-0.5, Math.min(0.5, Math.atan2(Math.sin(ang), Math.abs(Math.cos(ang)) + 0.001))) * (tipo === 'terra' ? 0.25 : 0.8);
      if (tipo === 'terra') { y -= Math.abs(Math.sin(tempo * 6 + fase)) * g * 0.07; gira += 0.05 * Math.sin(tempo * 6 + fase); }   /* passo */
      else if (tipo === 'acqua') { gira += 0.1 * Math.sin(tempo * 2.6 + fase); y += Math.sin(tempo * 1.8 + fase) * g * 0.05; }
      else sy = 0.9 + 0.1 * Math.cos(tempo * 8 + fase);
    }
    c.save(); c.globalAlpha = alfa; c.translate(x, y); c.rotate(gira); c.scale(sx, sy);
    c.drawImage(f.tela, -lato / 2, -lato / 2, lato, lato); c.restore();
  }
  /* dove stanno i compagni di viaggio rispetto al primo: a V in cielo, in banco nell'acqua, in mandria a terra */
  function compagni(tipo, quanti) {
    var r = [], i;
    for (i = 1; i < quanti; i++) {
      if (tipo === 'aria') r.push([-Math.ceil(i / 2) * 0.5, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.42]);
      else r.push([-0.45 - 0.5 * Math.floor(i / 2) + 0.3 * Math.sin(i * 12.9), (i % 2 ? 1 : -1) * (0.35 + 0.5 * Math.abs(Math.sin(i * 7.3)))]);
    }
    return r;
  }
  var STORMO = { aria: compagni('aria', 9), acqua: compagni('acqua', 7), terra: compagni('terra', 11) };

  function scia(r, mese, forte, stretto) {
    var N = forte ? 18 : stretto ? 7 : 10, passo = (forte ? 1.6 : 0.9) / N, prima = null, col = GIORNO[r.tipo];
    c.lineCap = 'round';
    for (var i = N; i >= 0; i--) {
      var p = punto(Fauna.posizione(r.rotta, ((mese - i * passo - 1 + 24) % 12) + 1));
      if (p && prima && Math.abs(p.x - prima.x) + Math.abs(p.y - prima.y) < 400) {
        var k = 1 - i / N;
        c.strokeStyle = 'rgba(' + col + ',' + (k * k * (forte ? 0.28 : 0.16)) + ')'; c.lineWidth = (forte ? 13 : 7) * k;
        c.beginPath(); c.moveTo(prima.x, prima.y); c.lineTo(p.x, p.y); c.stroke();
        c.strokeStyle = 'rgba(' + col + ',' + (k * k * 0.95) + ')'; c.lineWidth = (forte ? 4 : 2.2) * k + 0.3;
        c.beginPath(); c.moveTo(prima.x, prima.y); c.lineTo(p.x, p.y); c.stroke();
      }
      prima = p;
    }
  }
  /* la rotta aperta: si disegna da sola la prima volta, poi una corrente di luce ne mostra il verso */
  function corrente(r, tempo) {
    var quanto = pochi ? 1 : Math.min(1, (tempo - apertaDa) / 2), n = Math.max(2, Math.ceil(r.linea.length * quanto)), su = false;
    c.beginPath();
    for (var i = 0; i < n; i++) {
      var p = punto({ lon: Fauna.inGiro(r.linea[i][0]), lat: r.linea[i][1] });
      if (!p) { su = false; continue; }
      if (su) c.lineTo(p.x, p.y); else c.moveTo(p.x, p.y);
      su = true;
    }
    c.strokeStyle = 'rgba(' + GIORNO[r.tipo] + ',.9)'; c.lineWidth = 3; c.setLineDash([2, 13]); c.lineDashOffset = -tempo * 26; c.lineCap = 'round'; c.stroke(); c.setLineDash([]);
    r.rotta.punti.forEach(function (t, j) {
      if (!t.nome) return;
      var q = punto({ lon: Fauna.inGiro(t.lon), lat: t.lat });
      if (!q) return;
      var f = pochi ? 0.4 : (tempo * 0.55 + j * 0.23) % 1;
      c.strokeStyle = 'rgba(255,255,255,' + (0.8 * (1 - f)) + ')'; c.lineWidth = 2; c.beginPath(); c.arc(q.x, q.y, 6 + 18 * f, 0, 6.3); c.stroke();
    });
  }

  function disegna(ora) {
    var tempo = pochi ? 0 : ora / 1000, b = misura(), lista = o.rotte(), scelta = o.scelta(), mese = o.mese(), stretto = b.w < 700, z = mappa.getZoom();
    c.clearRect(0, 0, b.w, b.h); sulloSchermo = [];
    if (scelta !== aperta) { aperta = scelta; apertaDa = tempo; segui = false; if (o.cambiaSegui) o.cambiaSegui(false); }
    c.globalCompositeOperation = 'lighter';
    lista.forEach(function (r) { if (!scelta || r === scelta) scia(r, mese, r === scelta, stretto); });
    c.globalCompositeOperation = 'source-over';
    if (scelta) corrente(scelta, tempo);
    var scritte = [];
    lista.slice().sort(function (x, y) { return (x === scelta) - (y === scelta); }).forEach(function (r) {
      var mio = r === scelta, qui = Fauna.posizione(r.rotta, mese), p = punto(qui);
      if (!p || p.x < -40 || p.y < -40 || p.x > b.w + 40 || p.y > b.h + 40) return;
      var s = stati[r.id] || (stati[r.id] = { ang: -Math.PI / 2, fase: Math.random() * 6.28 });
      var poi = punto(Fauna.posizione(r.rotta, ((mese + 0.06 - 1) % 12) + 1));
      if (poi && Math.abs(poi.x - p.x) + Math.abs(poi.y - p.y) > 0.4) {
        var v = Math.atan2(poi.y - p.y, poi.x - p.x), d = Math.atan2(Math.sin(v - s.ang), Math.cos(v - s.ang));
        s.ang += d * 0.14;
      }
      var f = figura(r.sagoma, r.tipo), x = p.x, y = p.y;
      if (qui.fermo && !pochi) { x += Math.cos(tempo * 0.7 + s.fase) * 5; y += Math.sin(tempo * 0.9 + s.fase) * 4; }        /* dove si ferma, gironzola */
      var g = mio ? (stretto ? 40 : 50) : ((stretto ? 21 : 25) + Math.min(10, Math.max(0, z - 2) * 3)) * (r.calc ? (lista.length > 150 && z < 4 ? 0.55 : 0.66) : lista.length > 60 ? 0.85 : 1), alfa = scelta && !mio ? 0.13 : 1;
      if (mio || z > 3.6) {
        var dx = Math.cos(s.ang), dy = Math.sin(s.ang), largo = g * (mio ? 1 : 0.8);
        (mio ? STORMO[r.tipo] : STORMO[r.tipo].slice(0, 2)).forEach(function (k, i) {
          var dietro = k[0] * largo, lato = k[1] * largo + (pochi ? 0 : Math.sin(tempo * 1.3 + i) * 2);
          animale(f, x + dx * dietro - dy * lato, y + dy * dietro + dx * lato, g * 0.56, s.ang, alfa * 0.85, tempo, s.fase + i * 1.7, r.tipo);
        });
      }
      animale(f, x, y, g, s.ang, alfa, tempo, s.fase, r.tipo);
      sulloSchermo.push({ r: r, x: x, y: y, g: g });
      if (mio || (!scelta && (z > 2.4 || lista.length < 30))) scritte.push([r, x, mio ? y - g * 0.5 - 12 : y + g * 0.5 + 13, mio]);
    });
    /* i nomi: prima quello scelto, gli altri solo dove c'è posto */
    var presi = [];
    c.textAlign = 'center'; c.lineJoin = 'round';
    scritte.reverse().forEach(function (w) {
      var t = o.nome(w[0]); c.font = (w[3] ? '700 15px' : '600 11.5px') + ' -apple-system, Arial, sans-serif';
      var l = c.measureText(t).width / 2 + 5, q = [w[1] - l, w[2] - 13, w[1] + l, w[2] + 5];
      if (!w[3] && presi.some(function (k) { return q[0] < k[2] && q[2] > k[0] && q[1] < k[3] && q[3] > k[1]; })) return;
      presi.push(q); c.strokeStyle = 'rgba(6,12,24,.9)'; c.lineWidth = 3.5; c.strokeText(t, w[1], w[2]); c.fillStyle = '#fff'; c.fillText(t, w[1], w[2]);
    });
    if (segui && scelta) {
      var dove = Fauna.posizione(scelta.rotta, mese), cen = mappa.getCenter(), dl = ((dove.lon - cen.lng + 540) % 360) - 180;
      mappa.jumpTo({ center: [cen.lng + dl * 0.07, cen.lat + (Math.max(-78, Math.min(78, dove.lat)) - cen.lat) * 0.07] });
    }
  }
  function giro(ora) {
    moto = requestAnimationFrame(giro);
    if (ora - ultimo < (mappa.getContainer().clientWidth < 700 ? 30 : 15)) return;       /* sul telefono bastano 30 immagini al secondo */
    ultimo = ora;
    disegna(ora);
  }
  return {
    prepara: function (m, opzioni) {
      mappa = m; o = opzioni;
      velo = document.createElement('canvas'); velo.id = 'velo-viaggi'; velo.setAttribute('aria-hidden', 'true');
      mappa.getCanvasContainer().appendChild(velo); c = velo.getContext('2d');
      mappa.on('dragstart', function () { if (segui) { segui = false; if (o.cambiaSegui) o.cambiaSegui(false); } });
    },
    /* parte o si ferma secondo che ci sia qualcosa da mostrare */
    aggiorna: function () {
      if (!velo) return;
      var serve = o.rotte().length > 0;
      if (serve && !moto) moto = requestAnimationFrame(giro);
      else if (!serve && moto) { cancelAnimationFrame(moto); moto = null; aperta = null; sulloSchermo = []; c.clearRect(0, 0, velo.width, velo.height); }
    },
    /* l'animale che sta sotto il dito */
    sotto: function (x, y) {
      var meglio = null, d0 = 1e9;
      sulloSchermo.forEach(function (s) { var d = Math.hypot(s.x - x, s.y - y); if (d < Math.max(18, s.g * 0.6) && d < d0) { d0 = d; meglio = s.r; } });
      return meglio;
    },
    segui: function (si) { segui = si; if (o.cambiaSegui) o.cambiaSegui(si); },
    inSeguito: function () { return segui; },
    quanti: function () { return sulloSchermo.length; }
  };
})();
