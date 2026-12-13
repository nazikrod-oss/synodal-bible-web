const CACHE_NAME = 'synodal-bible-pwa-v15';
const CORE_ASSETS = [
  './',
  './index.html',
  './study.css', './study.js', './data/dictionary.json',
  './styles.css?v=15',
  './themes.js?v=15',
  './app.js?v=15',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './fonts/pt_serif_regular.ttf',
  './fonts/lora_regular.ttf',
  './fonts/philosopher_regular.ttf',
  './fonts/pt_sans_regular.ttf',
  './fonts/pt_sans_narrow_regular.ttf',
  './fonts/pt_mono_regular.ttf',
  './data/bible_synodal.json',
  './data/songs.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      await cache.addAll(CORE_ASSETS);
      // Preserve previously downloaded optional translations during the upgrade.
      for (const file of ['bible_rbo','bible_nrt','bible_crtb','cross_references']) {
        const url = './data/'+file+'.json';
        const prior = await caches.match(url);
        if (prior) await cache.put(url,prior);
      }
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('synodal-bible-pwa-v') && k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isStaticData = /\/(data|fonts|icons)\//.test(url.pathname);

  if (isStaticData) {
    // Cache-first for heavy static Bible/songs/fonts assets
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        });
      })
    );
    return;
  }

  // Network-first with offline cache fallback for HTML / CSS / JS
  event.respondWith(
    fetch(event.request).then((response) => {
      if (response && response.ok && response.type === 'basic') {
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
      }
      return response;
    }).catch(() =>
      caches.match(event.request).then((cached) =>
        cached || (event.request.mode === 'navigate' ? caches.match('./index.html') : new Response('Offline', { status: 503 }))
      )
    )
  );
});
