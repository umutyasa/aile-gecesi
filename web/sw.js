// Ağ öncelikli önbellek: çevrimiçiyken her zaman en yeni sürüm, çevrimdışıyken son kopya.
const GRUP = self.registration.scope.includes('/onizleme/') ? 'ag-onizleme' : 'ag-canli';
const C = GRUP + '-3';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e =>
  e.waitUntil(
    caches
      .keys()
      .then(ks => Promise.all(ks.filter(k => k !== C && (k.startsWith(GRUP) || (GRUP === 'ag-canli' && /^ag-v\d/.test(k)))).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-store' })
      .then(r => {
        if (r.ok) {
          const c = r.clone();
          caches.open(C).then(x => x.put(e.request, c));
        }
        return r;
      })
      .catch(async h => (await caches.match(e.request, { ignoreSearch: e.request.mode === 'navigate' })) || Promise.reject(h)),
  );
});
