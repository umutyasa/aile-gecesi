// Servis çalışanı: açılışta yalnız küçük sayfa dosyası ağdan sorulur, içeriği değişmeyen dosyalar telefondan açılır.
// Çevrimdışıyken ve ağ yavaşken elde olan son sürüm çalışır. Dosya listesini sayfanın "dosyalar" etiketi verir
// (araclar/paketle.mjs yazar); etiketi olmayan geliştirme sayfasında her şey ağ önceliklidir.
// "resimler" etiketindeki oyun parçaları sayfa açıldıktan sonra arka planda, bir kez indirilir.
const GRUP = self.registration.scope.includes('/onizleme/') ? 'ag-onizleme' : 'ag-canli';
const C = GRUP + '-4';
const OZETLI = /-[0-9A-Z]{8}\.\w+$/;
const EMOJI = /\/img\/e\/[\w-]+\.webp$/; // adı kodudur, içeriği değişmez
const SAYFA = /\/(\w+\.html)?$/;
const YAVAS = 2500;

const adres = f => new URL(f, self.registration.scope).href;
const yol = r => new URL(r.url).pathname;
const etiket = (html, ad) =>
  (html.match(new RegExp(`<meta name="${ad}" content="([^"]*)"`))?.[1] || '').split(' ').filter(Boolean);
const liste = html => etiket(html, 'dosyalar').map(adres);
const resimler = html => etiket(html, 'resimler').map(f => adres(`varlik/${f}.webp`));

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
  for (const k of duran.filter(k => SAYFA.test(yol(k)))) {
    const h = await (await c.match(k)).text();
    for (const u of [...liste(h), ...resimler(h)]) gerekli.add(u);
  }
  for (const k of duran) if (OZETLI.test(yol(k)) && !gerekli.has(k.url)) await c.delete(k);
  return r;
}
/** Sayfa açılıp ağ boşaldıktan sonra eksik parçalar indirilir; veri tasarrufu açıksa yalnız gerektikçe iner */
async function resimleriAl(url) {
  if (self.navigator.connection?.saveData) return;
  await new Promise(t => setTimeout(t, 3000));
  const c = await caches.open(C),
    s = await c.match(url);
  if (!s) return;
  const eksik = [];
  for (const u of resimler(await s.text())) if (!(await c.match(u))) eksik.push(u);
  while (eksik.length) await Promise.all(eksik.splice(0, 4).map(u => c.add(u).catch(() => {})));
}
async function sayfa(e) {
  const u = new URL(e.request.url),
    url = u.origin + u.pathname,
    c = await caches.open(C),
    eski = await c.match(url);
  const yeni = sayfayiAl(c, url);
  e.waitUntil(yeni.then(() => resimleriAl(url)).catch(() => {}));
  if (!eski) return yeni.catch(() => c.match(adres('./')).then(r => r || Response.error()));
  return Promise.race([yeni.catch(() => eski), new Promise(t => setTimeout(t, YAVAS, eski))]);
}
async function dosya(req) {
  const c = await caches.open(C),
    eski = await c.match(req);
  if (eski && (OZETLI.test(yol(req)) || EMOJI.test(yol(req)))) return eski;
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
