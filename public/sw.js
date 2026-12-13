/**
 * Le jeu sans réseau. On prend toujours la version en ligne si elle répond vite ; sinon, celle gardée sur le téléphone.
 * Rien à changer ici quand le jeu change : la page tient en un seul fichier, remplacé à chaque visite.
 */
const CACHE = 'ground-and-roll', PAGE = './', PATIENCE = 3000;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([PAGE, 'manifest.webmanifest', 'icone-180.png', 'icone-192.png', 'icone-512.png'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const quoi = e.request.mode === 'navigate' ? PAGE : e.request.url;
  const reseau = fetch(quoi, { cache: 'no-cache' }).then(async (r) => {
    if (r.ok) await (await caches.open(CACHE)).put(quoi, r.clone());
    return r;
  });
  e.waitUntil(reseau.catch(() => { /* hors connexion : la version gardée suffit */ }));
  e.respondWith((async () => {
    const garde = await (await caches.open(CACHE)).match(quoi);
    if (!garde) return reseau;
    return Promise.race([reseau.then((r) => (r.ok ? r : garde), () => garde), new Promise((f) => { setTimeout(f, PATIENCE, garde); })]);
  })());
});
