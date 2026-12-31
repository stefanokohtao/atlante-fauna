/* Copia di riserva dell'Atlante della Fauna sul dispositivo.
   - Pagina, programma e lib/: le regole stanno nel pezzo comune rete_o_copia.js (Metodo Atlanti, COMPITO-RETE-LENTA.md):
     con poca linea si apre subito la copia salvata (rete con un limite di 3 s), mai una pagina nuova con file vecchi.
   - Dati degli animali (dati/, con ?h=<impronta>, vedi strumenti/impronte.py): raccolta propria «fauna-dati», che non si butta mai
     (ci sono anche gli 81.415 animali salvati con «Salva per l'uso senza rete»). Prima la copia, perché a parità di impronta non cambiano;
     con un'impronta nuova si scarica il file nuovo e si butta solo la copia vecchia dello stesso file; senza rete, la copia di prima.
   - Se cambia un file del programma: alzare NOME (e ?v= in index.html). Se si aggiunge un file: metterlo in BASE.
   - Niente skipWaiting e clients.claim: la versione nuova entra alla prossima apertura e non toglie i file a una pagina aperta.
   Mappa, foto e Wikipedia non passano di qui. */
importScripts('rete_o_copia.js');
var NOME = 'fauna-app-62', DATI = 'fauna-dati';
var BASE = ['./', 'index.html', 'stile.css', 'app.js', 'logica.js', 'lingue.js', 'musica.js', 'animaletti.js', 'viaggi.js', 'lib/sagome.js', 'lib/caratteri/Chewy.ttf', 'app.webmanifest', 'app.ca.webmanifest', 'lib/maplibre-gl.js', 'lib/scritture.js', 'ricerca.js', 'vicino.js', 'collegamenti.js', 'affidabilita.js', 'omonimi.js', 'ponte.js', 'posto.js', 'salva.js', 'suoni.js', 'giochi.js', 'novita.js', 'nomi_mappa.js', 'ricordi.js', 'testo.js', 'adesso.js', 'percorsi.js', 'globo.js', 'voce.js', 'aree.js', 'uccelli_mese.js', 'misure.js', 'tratti.js', 'quando.js', 'per_scuola.js', 'tracce.js', 'crediti.js', 'spazio.js', 'versione.js', 'avvertenze.js', 'lib/maplibre-gl.css',
  'icone/icona.svg', 'icone/icona-192.png'];
var AMBIENTE = { caches: caches, fetch: function (r) { return fetch(r); }, Request: Request, nome: NOME, attesa: function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }, errore: function () { return Response.error(); } };

self.addEventListener('install', function (e) { e.waitUntil(ReteOCopia.installa(AMBIENTE, NOME, BASE)); });
/* si buttano solo le copie vecchie del programma di questo atlante: «fauna-dati» resta sempre */
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (nomi) {
    return Promise.all(nomi.filter(function (n) { return n.indexOf('fauna-') === 0 && n !== NOME && n !== DATI; }).map(function (n) { return caches.delete(n); }));
  }));
});
function datoDiCasa(r, u) {
  return caches.open(DATI).then(function (c) {
    return c.match(r.url).then(function (salvata) {
      if (salvata) return salvata;
      return fetch(r).then(function (risposta) {
        if (risposta && risposta.ok) {
          c.put(r.url, risposta.clone()).catch(function () {});
          /* le copie vecchie dello stesso file (altra impronta) non servono più */
          c.keys().then(function (chiavi) {
            chiavi.forEach(function (k) { var x = new URL(k.url); if (x.pathname === u.pathname && x.search !== u.search) c.delete(k); });
          }).catch(function () {});
        }
        return risposta;
      }).catch(function () {
        /* senza rete: la copia di prima dello stesso file, se c'è (meglio dati un po' vecchi che niente) */
        return c.keys().then(function (chiavi) {
          var k = chiavi.filter(function (k) { return new URL(k.url).pathname === u.pathname; })[0];
          return k ? c.match(k) : Response.error();
        });
      });
    });
  });
}
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;
  if (u.pathname.indexOf('/dati/') !== -1) { e.respondWith(datoDiCasa(r, u)); return; }
  e.respondWith(ReteOCopia.rispondi(r, Object.assign({}, AMBIENTE, { waitUntil: function (p) { e.waitUntil(p); } })));
});
