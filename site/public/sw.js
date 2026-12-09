// Yeşil Hat sitesi: ana ekrandan ve zayıf çekimde anında açılış (sürümü build.mjs yazar; sürüm değişince eski kopyalar silinir).
// Sayfa: son kopya hemen gösterilir, arkadan yenisi alınır (yeni sürüm bir sonraki açılışta). Sürümlü dosya ve görsel: kopya varsa ağa gitmez.
// Katalog, fiyat ve sipariş Firestore'dan (başka adres): bu dosya onlara karışmaz.
const CACHE = 'yh-45814863';
const CORE = ['/', '/siparis', '/siparislerim', '/style.css?v=45814863', '/site.js?v=45814863', '/img/logo-144.webp', '/manifest.webmanifest'];
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}));   // olmazsa sayfalar gezildikçe kopyalanır
});
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/__/')) return;
  const key = req.mode === 'navigate' ? url.pathname : req;   // /siparis?utm_source=… da /siparis kopyasını kullanır
  const net = () => fetch(req).then(res => {
    if (res.ok && !res.redirected) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); }
    return res;
  });
  // Görsel tarayıcıda da 1 yıl saklanır (firebase.json): içeriği değişen görsele yeni ad verilir, yoksa eskisi görünür
  if (url.searchParams.has('v') || url.pathname.startsWith('/img/')) return e.respondWith(caches.match(key).then(hit => hit || net()));
  const fresh = net();
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.match(key).then(hit => hit || fresh));
});
