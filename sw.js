/* sw.js — Service worker Revalita: tampilan terbuka instan & tetap jalan saat sinyal lemah.
 * Ubah VERSI setiap kali mengirim perubahan frontend agar HP pelanggan memperbarui cache. */
const VERSI = 'revalita-v2.0.0';
const SHELL = VERSI + '-shell';
const RUNTIME = 'revalita-runtime';
const GAMBAR = 'revalita-gambar';
const MAKS_GAMBAR = 80;
const ASET = [
  './', './index.html', './css/style.css', './js/app.js', './js/config.js', './manifest.json',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(ASET)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.map((k) => {
    if (k.startsWith('revalita-v') && k !== SHELL) return caches.delete(k);
    return null;
  }))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Data dari Google Apps Script TIDAK pernah diambil dari cache service worker
  if (url.hostname.endsWith('script.google.com') || url.hostname.endsWith('script.googleusercontent.com')) return;

  if (url.origin === location.origin) {
    // Halaman & config: coba jaringan dulu (maks 3 detik), lalu cadangan dari cache
    if (req.mode === 'navigate' || url.pathname.endsWith('/js/config.js')) {
      e.respondWith(jaringanDulu(req, req.mode === 'navigate' ? './index.html' : null));
      return;
    }
    // Aset statis: dari cache seketika, diperbarui di latar belakang
    e.respondWith(cacheDulu(req, SHELL));
    return;
  }

  if (req.destination === 'image') { e.respondWith(gambar(req)); return; }

  // Font & ikon CDN
  if (/fonts\.(googleapis|gstatic)\.com$|cdnjs\.cloudflare\.com$/.test(url.hostname)) {
    e.respondWith(cacheDulu(req, RUNTIME));
  }
});

async function jaringanDulu(req, cadangan) {
  const cache = await caches.open(SHELL);
  try {
    const res = await Promise.race([
      fetch(req),
      new Promise((_, tolak) => setTimeout(() => tolak(new Error('timeout')), 3000))
    ]);
    if (res && res.ok) cache.put(cadangan || req, res.clone());
    return res;
  } catch (err) {
    return (await cache.match(cadangan || req, { ignoreSearch: true })) || (await cache.match(req)) || Response.error();
  }
}

async function cacheDulu(req, nama) {
  const cache = await caches.open(nama);
  const ada = await cache.match(req);
  const segar = fetch(req).then((res) => {
    if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
    return res;
  }).catch(() => null);
  return ada || (await segar) || Response.error();
}

async function gambar(req) {
  const cache = await caches.open(GAMBAR);
  const ada = await cache.match(req);
  if (ada) return ada;
  try {
    const res = await fetch(req);
    if (res && (res.ok || res.type === 'opaque')) {
      await cache.put(req, res.clone());
      const keys = await cache.keys();
      if (keys.length > MAKS_GAMBAR) await Promise.all(keys.slice(0, keys.length - MAKS_GAMBAR).map((k) => cache.delete(k)));
    }
    return res;
  } catch (err) {
    return Response.error();
  }
}
