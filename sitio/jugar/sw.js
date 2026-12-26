// Network first, cache as fallback: always the newest game, still playable offline.
const C = 'pokehuevo-14';
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(['./', 'game.js', 'games.js', 'scene.js', 'paseo.js', 'sound.js', 'battle.js', 'online.js', 'train.js', 'explore.js', 'musica.wav', 'logic.js', 'cloud.js', 'config.js', 'data.json', 'fonts/nunito.woff2', 'fonts/pixelify.woff2'])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, k))); } return r; }).catch(async () => (await caches.match(e.request)) || Response.error()));
});
