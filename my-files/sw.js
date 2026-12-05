// Offline support: keeps a copy of the app itself on the device.
// Your files are not stored here; they live in the app's own database on each iPad.
const VERSION = 'myfiles-v1';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/favicon-32.png',
  './lib/pdfjs/pdf.min.mjs',
  './lib/pdfjs/pdf.worker.min.mjs',
  './lib/pdfjs/standard_fonts/FoxitDingbats.pfb',
  './lib/pdfjs/standard_fonts/FoxitFixed.pfb',
  './lib/pdfjs/standard_fonts/FoxitFixedBold.pfb',
  './lib/pdfjs/standard_fonts/FoxitFixedBoldItalic.pfb',
  './lib/pdfjs/standard_fonts/FoxitFixedItalic.pfb',
  './lib/pdfjs/standard_fonts/FoxitSerif.pfb',
  './lib/pdfjs/standard_fonts/FoxitSerifBold.pfb',
  './lib/pdfjs/standard_fonts/FoxitSerifBoldItalic.pfb',
  './lib/pdfjs/standard_fonts/FoxitSerifItalic.pfb',
  './lib/pdfjs/standard_fonts/FoxitSymbol.pfb',
  './lib/pdfjs/standard_fonts/LiberationSans-Bold.ttf',
  './lib/pdfjs/standard_fonts/LiberationSans-BoldItalic.ttf',
  './lib/pdfjs/standard_fonts/LiberationSans-Italic.ttf',
  './lib/pdfjs/standard_fonts/LiberationSans-Regular.ttf',
];
const SHELL_URLS = new Set(SHELL.map(s => new URL(s, self.location).pathname));
const LAZY = 'myfiles-lazy'; // extra PDF helpers, saved the first time a PDF needs them

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('myfiles-') && k !== VERSION && k !== LAZY).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // The app's pages: answer from the device straight away, refresh in the background.
  const shellKey = req.mode === 'navigate' ? './index.html' : null;
  e.respondWith((async () => {
    const hit = await caches.match(shellKey || req, { ignoreSearch: true });
    const net = fetch(req).then(async r => {
      if (r && r.ok) {
        const c = await caches.open(shellKey || SHELL_URLS.has(url.pathname) ? VERSION : LAZY);
        await c.put(shellKey || req, r.clone());
      }
      return r;
    }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || new Response('Offline', { status: 503 });
  })());
});
