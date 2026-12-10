// MathMatrix Pro++ Live Service Worker — V231 Welcome screen offline instructions.
// Main keeps its own cache prefix and preserves the separate Beta cache.
const CACHE_VERSION = 'mathmatrix-live-v231-welcome-offline';

const ASSETS = [
  './index.html',
  './mathmatrix-recover.html',
  './KidsMathsMatrixPuzzle.html',
  './category-chooser.css?v=229',
  './category-chooser.js',
  './navigation-shell.css',
  './navigation-shell.js',
  './game-layout.css',
  './ui-tuning.css',
  './game-layout.js',
  './criss-cross.html',
  './tic-tac-toe.html',
  './tunnels-of-sana-maze.html',
  './cave-treasure-hunt.html',
  './treasure-hunt-landscape-prototype/index.html',
  './treasure-hunt-landscape-prototype/assets/interactive-treasure-hunt-maze-original/14-explorers-tired.webp',
  './treasure-hunt-landscape-prototype/assets/interactive-treasure-hunt-maze-original/16-explorers-tired-at-decoy.png',
  './MultiplyMagic3.html',
  './sound-lab.html',
  './qrcode.min.js',
  './bgm-beyond-stone-gate.mp3',
  './manifest.json',
  './cheat-3x3.png',
  './cheat-4x4.png',
  './cheat-5x5.png',
  './cheat-6x6.png',
  './cheat-8x8.png',
  './cheat-10x10.png',
  './cheat-3cube.png',
  './cheat-ramanujan.jpg',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(ASSETS.map((asset) => new Request(asset, { cache: 'reload' }))))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('mathmatrix-live-') && key !== CACHE_VERSION)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  // SaNa is a separate app: never cache or substitute MathMatrix at its URLs.
  if (url.origin === self.location.origin &&
      (url.pathname === '/toddler-games-' || url.pathname.startsWith('/toddler-games-/'))) return;
  const isPage =
    req.mode === 'navigate' ||
    req.destination === 'document' ||
    /\.html(\?|$)/.test(req.url);

  if (isPage) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_VERSION);
        // Board size lives in the query string; the cached game handles every size.
        const boardPage = new URL(req.url).pathname === new URL('./tic-tac-toe.html', self.location).pathname;
        const cached =
          await cache.match(req) ||
          (boardPage ? await cache.match('./tic-tac-toe.html') : null) ||
          await cache.match('./index.html') ||
          await cache.match('./KidsMathsMatrixPuzzle.html');

        const controller =
          typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = setTimeout(() => {
          try { if (controller) controller.abort(); } catch (e) {}
        }, 2500);

        try {
          const response = await fetch(
            req,
            controller ? { signal: controller.signal } : undefined
          );
          clearTimeout(timer);
          if (response && response.ok) {
            cache.put(req, response.clone()).catch(() => {});
          }
          return response;
        } catch (e) {
          clearTimeout(timer);
          return cached || Response.error();
        }
      })()
    );
    return;
  }

  // v219: scripts, styles and the manifest are CODE. Serve them network-first (like pages) so a
  // phone never runs new HTML with old cached scripts. Pictures and sound stay cache-first below.
  if (/\.(js|css|json)(\?|$)/.test(req.url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_VERSION);
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = setTimeout(() => { try { if (controller) controller.abort(); } catch (e) {} }, 2500);
        try {
          const response = await fetch(req, controller ? { signal: controller.signal } : undefined);
          clearTimeout(timer);
          if (response && response.ok) cache.put(req, response.clone()).catch(() => {});
          return response;
        } catch (e) {
          clearTimeout(timer);
          return (await cache.match(req)) || Response.error();
        }
      })()
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_VERSION);
      const cached = await cache.match(req);
      const networkFetch = fetch(req)
        .then((response) => {
          if (response && response.ok) {
            cache.put(req, response.clone()).catch(() => {});
          }
          return response;
        })
        .catch(() => cached || Response.error());
      return cached || networkFetch;
    })()
  );
});
