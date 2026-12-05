// Offline support: keeps a copy of the library itself on the device.
const VERSION = 'myapps-v2';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/favicon-32.png'
];
const EXTRA = 'myapps-extra'; // things your apps load from the internet, kept for offline use

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('myapps-') && k !== VERSION && k !== EXTRA).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    // Library files: answer from the device straight away, refresh in the background.
    const key = req.mode === 'navigate' ? './index.html' : req;
    e.respondWith(
      caches.open(VERSION).then(async c => {
        const hit = await c.match(key, { ignoreSearch: true });
        const net = fetch(req).then(r => {
          if (r && r.ok) c.put(key, r.clone());
          return r;
        }).catch(() => null);
        if (hit) { e.waitUntil(net); return hit; }
        return (await net) || new Response('Offline', { status: 503 });
      })
    );
    return;
  }

  // Files from other sites (fonts, libraries an app uses): use the internet when there,
  // fall back to the saved copy when offline.
  e.respondWith(
    fetch(req).then(r => {
      if (r && (r.ok || r.type === 'opaque')) {
        const copy = r.clone();
        caches.open(EXTRA).then(c => c.put(req, copy)).catch(() => {});
      }
      return r;
    }).catch(() => caches.match(req).then(hit => hit || Response.error()))
  );
});
