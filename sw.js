// Motomondiale in numeri: funzionamento offline.
// Pagine e dati: prima la rete (così sono sempre aggiornati), se manca la connessione l'ultima copia salvata.
// Caratteri, librerie e icone: prima la copia salvata.
// Notifiche: arrivano dal workflow di GitHub dopo ogni turno; toccandole si apre il turno sul sito.
const VERSIONE = 'v4';
const BASE = 'base-' + VERSIONE, DATI = 'dati-' + VERSIONE;
const GUSCIO = ['./', 'index.html', 'info.html', 'manifest.webmanifest', 'js/dash.js', 'js/d3.min.js', 'js/chiedi.js',
  'fonts/archivo-wdth-normal.woff2', 'fonts/archivo-wdth-italic.woff2', 'icona-192.png', 'icona-512.png',
  'data/risultati_motogp.csv', 'data/qualifiche_motogp.csv', 'data/prove_motogp.csv', 'data/passo_motogp.csv'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(BASE).then((c) => c.addAll(GUSCIO)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== BASE && n !== DATI).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

const primaRete = async (req) => {
  try {
    const r = await fetch(req, { cache: 'no-cache' });
    if (r.ok) (await caches.open(DATI)).put(req, r.clone());
    return r;
  } catch (e) {
    return (await caches.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? caches.match('index.html') : Response.error());
  }
};

const primaCopia = async (req) => {
  const c = await caches.match(req);
  if (c) return c;
  try {
    const r = await fetch(req);
    if (r.ok) (await caches.open(BASE)).put(req, r.clone());
    return r;
  } catch (e) {
    return fetch(req.url);
  }
};

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const statico = /\.(woff2|png|svg|jpg)$/.test(u.pathname) || /\/js\/(d3|jspdf)/.test(u.pathname);
  e.respondWith(statico ? primaCopia(e.request) : primaRete(e.request));
});

self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch (err) { m = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(m.title || 'Motomondiale in numeri', {
    body: m.body || 'Nuovi risultati disponibili', icon: 'icona-192.png', badge: 'icona-192.png',
    tag: m.tag, data: { url: m.url || './' }, lang: 'it',
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((lista) => {
    const c = lista.find((x) => x.url.startsWith(self.registration.scope));
    return c ? c.navigate(url).then((x) => (x || c).focus()) : self.clients.openWindow(url);
  }));
});
