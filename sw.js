/*
 * Service worker de Porta Fracta : Manipulus Fortis.
 * Coquille locale mise en cache à l'installation, la page demandée au réseau d'abord (nouvelle version dès
 * qu'elle existe), le reste servi depuis le cache. Pour forcer une mise à jour, changer VERSION.
 */
const VERSION = 'v1.2.0';
const CACHE = `porta-fracta-manipulus-${VERSION}`;
const SHELL = [
  './',
  'index.html',
  'css/style.css',
  'js/intro.js',
  'js/bande.js', 'js/affiche.js', 'img/bande/2.jpg', 'img/bande/3.jpg', 'img/bande/4.jpg', 'img/bande/5.jpg', 'img/bande/6.jpg', 'img/bande/7.jpg', 'js/socle.js',
  'js/tactile.js',
  'js/donnees.js',
  'js/missions.js',
  'js/niveaux.js',
  'js/sauvegarde.js',
  'js/audio.js',
  'js/moteur.js',
  'js/ia.js',
  'js/rendu.js',
  'js/entrees.js',
  'js/recit.js',
  'js/interface.js',
  'js/aide.js',
  'js/extras.js',
  'manifest.webmanifest',
  'icons/icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('porta-fracta-manipulus-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('index.html', copy)); }
          return res;
        })
        .catch(() => caches.match('index.html'))
    );
    return;
  }
  event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
