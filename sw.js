const CACHE_NAME = 'games-hub-v3';

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './algorithm-arena/',
  './algorithm-arena/index.html',
  './algorithm-arena/styles/base.css',
  './algorithm-arena/styles/theme.css',
  './algorithm-arena/ui/app.js',
  './algorithm-arena/ui/svgBoard.js',
  './algorithm-arena/ui/replay.js',
  './algorithm-arena/engine/index.js',
  './algorithm-arena/engine/rng.js',
  './algorithm-arena/engine/generators.js',
  './algorithm-arena/engine/solvers.js',
  './algorithm-arena/engine/validators.js',
  './algorithm-arena/engine/rules.js',
  './crucible/',
  './crucible/index.html',
  './crucible/style.css',
  './crucible/main.js',
  './crucible/sim.js',
  './crucible/levels.js',
  './crucible/renderer.js',
  './crucible/audio.js',
  './prism/',
  './prism/index.html',
  './prism/style.css',
  './prism/main.js',
  './prism/optics.js',
  './prism/levels.js',
  './prism/renderer.js',
  './prism/audio.js',
  './prism/sandbox.js',
  './aegis-vector/',
  './aegis-vector/index.html',
  './aegis-vector/style.css',
  './aegis-vector/main.js',
  './aegis-vector/engine.js',
  './aegis-vector/ai.js',
  './aegis-vector/renderer.js',
  './aegis-vector/audio.js',
  './pulse-dodge/',
  './pulse-dodge/index.html',
  './pulse-dodge/style.css',
  './pulse-dodge/game.js',
  './pulse-dodge/audio.js',
  './matrix-fall/',
  './matrix-fall/index.html'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let reqUrl;
  try {
    reqUrl = new URL(req.url);
  } catch {
    return;
  }

  // Only handle same-origin HTTP(S) requests
  if (reqUrl.origin !== self.location.origin) return;
  if (reqUrl.protocol !== 'http:' && reqUrl.protocol !== 'https:') return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      let cached = await cache.match(req);

      // Support offline navigation with query params (e.g., prism/?custom=...)
      if (!cached && (req.mode === 'navigate' || reqUrl.search)) {
        cached = await cache.match(req, { ignoreSearch: true });
      }

      const networkPromise = fetch(req)
        .then(async (networkRes) => {
          if (networkRes && networkRes.ok && networkRes.type === 'basic') {
            await cache.put(req, networkRes.clone());
          }
          return networkRes;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(networkPromise);
        return cached;
      }

      const fresh = await networkPromise;
      if (fresh) return fresh;

      // Offline fallback to cached hub if an uncached navigation fails while offline
      if (req.mode === 'navigate') {
        const hubFallback = await cache.match('./index.html');
        if (hubFallback) return hubFallback;
      }

      return new Response('Offline', { status: 503, statusText: 'Offline' });
    })()
  );
});
