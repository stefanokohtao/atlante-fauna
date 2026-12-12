/* Copia di riserva dell'Atlante della Fauna sul dispositivo.
   - Pagina e programma: con la rete si prende sempre la versione fresca, senza rete la copia.
   - Dati degli animali (hanno ?v=N nell'indirizzo): prima la copia, perche' a parita' di N non cambiano; cosi' non si riscaricano ogni volta.
   Mappa, foto e Wikipedia non passano di qui. Se si alza VERSIONE in app.js alzare anche DATI. */
var APP = 'fauna-app-2', DATI = 'fauna-dati-10';
var BASE = ['./', 'index.html', 'stile.css', 'app.js', 'logica.js', 'lingue.js', 'musica.js', 'animaletti.js', 'viaggi.js', 'lib/sagome.js', 'lib/caratteri/Chewy.ttf', 'app.webmanifest', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css',
  'icone/icona.svg', 'icone/icona-192.png'];

function senzaDomanda(u) { var x = new URL(u); x.search = ''; x.hash = ''; return x.href; }

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(APP).then(function (c) {
    return Promise.all(BASE.map(function (f) { return c.add(f).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (nomi) {
    return Promise.all(nomi.filter(function (n) { return n.indexOf('fauna-') === 0 && n !== APP && n !== DATI; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;
  if (u.pathname.indexOf('/dati/') !== -1) {
    e.respondWith(caches.open(DATI).then(function (c) {
      return c.match(r.url).then(function (salvata) {
        return salvata || fetch(r).then(function (risposta) {
          if (risposta && risposta.ok) c.put(r.url, risposta.clone()).catch(function () {});
          return risposta;
        });
      });
    }));
    return;
  }
  e.respondWith(fetch(r).then(function (risposta) {
    if (risposta && risposta.ok) {
      var copia = risposta.clone();
      caches.open(APP).then(function (c) { return c.put(senzaDomanda(r.url), copia); }).catch(function () {});
    }
    return risposta;
  }).catch(function () {
    return caches.open(APP).then(function (c) {
      return c.match(senzaDomanda(r.url)).then(function (salvata) {
        return salvata || (r.mode === 'navigate' ? c.match(new URL('index.html', self.location.href).href) : undefined) || Response.error();
      });
    });
  }));
});
