// Servis çalışanı: açılışta yalnız küçük sayfa dosyası ağdan sorulur, içeriği değişmeyen dosyalar telefondan açılır.
// Çevrimdışıyken ve ağ yavaşken elde olan son sürüm çalışır. Dosya listesini sayfanın "dosyalar" etiketi verir
// (araclar/paketle.mjs yazar); etiketi olmayan geliştirme sayfasında her şey ağ önceliklidir.
const GRUP = self.registration.scope.includes('/onizleme/') ? 'ag-onizleme' : 'ag-canli';
const C = GRUP + '-4';
const OZETLI = /-[0-9A-Z]{8}\.\w+$/;
const SAYFA = /\/(\w+\.html)?$/;
const YAVAS = 2500;

const adres = f => new URL(f, self.registration.scope).href;
const yol = r => new URL(r.url).pathname;
const liste = html =>
  (html.match(/<meta name="dosyalar" content="([^"]*)"/)?.[1] || '').split(' ').filter(Boolean).map(adres);

/**
 * Sayfayı ve istediği bütün dosyaları indirir; biri bile inmezse hata verir ve eski sürüm yerinde kalır.
 * Bir önceki sürümün dosyaları durur: o sırada açık olan sayfa onları istemeye devam edebilir.
 */
async function sayfayiAl(c, url) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error('sayfa ' + r.status);
  const html = await r.clone().text(),
    L = liste(html),
    eski = await c.match(url);
  const varOlan = new Set((await c.keys()).map(k => k.url));
  await c.addAll(L.filter(u => !varOlan.has(u)));
  if (eski && (await eski.clone().text()) === html) return r;
  if (eski) await c.put(url + '?onceki', eski);
  await c.put(url, r.clone());
  const gerekli = new Set(),
    duran = await c.keys();
  for (const k of duran) if (SAYFA.test(yol(k))) liste(await (await c.match(k)).text()).forEach(u => gerekli.add(u));
  for (const k of duran) if (OZETLI.test(yol(k)) && !gerekli.has(k.url)) await c.delete(k);
  return r;
}
async function sayfa(e) {
  const u = new URL(e.request.url),
    url = u.origin + u.pathname,
    c = await caches.open(C),
    eski = await c.match(url);
  const yeni = sayfayiAl(c, url);
  if (!eski) return yeni.catch(() => c.match(adres('./')).then(r => r || Response.error()));
  e.waitUntil(yeni.catch(() => {}));
  return Promise.race([yeni.catch(() => eski), new Promise(t => setTimeout(t, YAVAS, eski))]);
}
async function dosya(req) {
  const c = await caches.open(C),
    eski = await c.match(req);
  if (eski && OZETLI.test(yol(req))) return eski;
  try {
    const r = await fetch(req, { cache: 'no-cache' });
    if (r.ok) await c.put(req, r.clone());
    return r;
  } catch (h) {
    if (eski) return eski;
    throw h;
  }
}
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k !== C && (k.startsWith(GRUP) || (GRUP === 'ag-canli' && /^ag-v\d/.test(k)))) await caches.delete(k);
      await self.clients.claim();
      // ilk ziyarette sayfa servis çalışanından önce açılmıştı: bir sonraki açılış çevrimdışı da çalışsın
      const c = await caches.open(C);
      if (!(await c.match(adres('./')))) await sayfayiAl(c, adres('./')).catch(() => {});
    })(),
  ),
);
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return;
  // canlının servis çalışanı önizlemeye karışmaz
  if (GRUP === 'ag-canli' && u.pathname.includes('/onizleme/')) return;
  e.respondWith(e.request.mode === 'navigate' ? sayfa(e) : dosya(e.request));
});
