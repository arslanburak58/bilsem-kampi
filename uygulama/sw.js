/* sw.js — çevrimdışı önbellek: önce ağ, yoksa önbellek. Sürüm değişince eski önbellek silinir. */
const V = 'bilsem-kampi-v6';
const FILES = ['./', './index.html', './css/app.css', './js/core.js', './js/yazi.js', './js/audio.js', './js/app.js',
  './js/gen/muzik.js', './js/gen/muzik-sinav.js', './js/gen/bireysel.js', './js/gen/gy-sekil.js', './js/gen/gy-uzamsal.js',
  './js/gen/gy-kavram.js', './js/gen/resim.js', './js/gen/resim-algi.js', './js/plan.js', './js/sync.js',
  './fonts/fonts.css', './fonts/Baloo2-latin-wXKrE3kTpo.woff2', './fonts/Baloo2-latin-ext-wXKrE3kTpo.woff2', './fonts/Nunito-latin-XRXV3I6Li0.woff2', './fonts/Nunito-latin-ext-XRXV3I6Li0.woff2', './manifest.webmanifest', './icon.svg', './icon-192.png', './ses/dizin.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// Önce ağ (güncel sürüm gelsin), ağ yoksa önbellek (çevrimdışı çalışsın)
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(e.request, cp)); }
    return res;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
