// Yayın paketi: tek dosyaya inen sürüm gerçekten açılıyor mu, ikinci açılış telefondan mı geliyor,
// yeni sürüm yarım kalmadan geçiyor mu, çevrimdışı çalışıyor mu.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { site, tarayici, telefon, bekle } from './yardimci/site.mjs';
import { baslat } from './yardimci/arayuz.mjs';
import { bitir, dogru, grup } from './yardimci/dene.mjs';

const KOK = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-yapi-'));
const paketle = (kaynak, hedef) =>
  execFileSync('node', ['araclar/paketle.mjs', kaynak, hedef], { cwd: path.resolve(import.meta.dirname, '..') });
const S1 = path.join(KOK, 's1');
paketle('web', S1);

grup('Paket');
const dosyalar = d => fs.readdirSync(d, { recursive: true }).map(String);
dogru('kaynak klasörleri pakete girmedi', !dosyalar(S1).some(f => /^(js|css|lib)\b/.test(f)));
const agirlik = dosyalar(S1).filter(f => /^oyun-.*\.(js|css)$/.test(f)).length;
dogru('oyun tek kod ve tek stil dosyası', agirlik === 2, agirlik);

// ikinci sürüm: yalnız sürüm numarası değişmiş
const K2 = path.join(KOK, 'kaynak2'),
  S2 = path.join(KOK, 's2');
fs.cpSync('web', K2, { recursive: true });
const cfg = path.join(K2, 'js/config.js');
fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace(/APP_VERSION = '[\d.]+'/, "APP_VERSION = '9.9.9'"));
paketle(K2, S2);

const w = await site({ kok: S1 });
const b = await tarayici();
const hatalar = [];

grup('Oyun');
const A = await telefon(b, w.adres, { ad: 'Umut', q: 'yerel&tab=1', hatalar });
await A.click('[data-ui=create]');
dogru('oda kuruluyor', await bekle(A, () => window.__app.S?.phase === 'lobby'));
for (let i = 0; i < 3; i++) await A.click('[data-ui=addbot]');
for (const oyun of ['emlak', 'okey', 'pisti', 'dama', 'tombala']) {
  await baslat(A, oyun);
  const ok = await bekle(A, id => document.body.dataset.game === id && document.querySelector('.room .orta'), oyun);
  dogru(`${oyun} açılıyor`, ok);
  await A.click('.ust [data-ui=menu]');
  await A.click('.modal [data-oy=kapat]');
  await A.click('.pencere .btn:not([data-hayir])');
  await bekle(A, () => window.__app.S?.phase === 'lobby');
}
const kart = await A.evaluate(() =>
  [...document.styleSheets].flatMap(s => [...s.cssRules]).some(r => /kartlar-\w+\.svg/.test(r.cssText)),
);
dogru('kart resimleri özetli adla bağlı', kart);
await A.context().close();

grup('Açılış ve güncelleme');
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'allow' });
const p = await ctx.newPage();
p.on('pageerror', e => hatalar.push(e.message));
let ag = [];
w.izle = u => ag.push(u);
const surum = () => p.evaluate(() => window.__app?.surum || document.querySelector('meta[name=dosyalar]').content);
const ac = async (ek = '') => {
  ag = [];
  await p.goto(w.adres + '?yerel&tab=5' + ek, { waitUntil: 'load' });
  await bekle(p, () => window.__app);
  await p.waitForTimeout(250);
  return ag.slice();
};
const resim = u => /\.webp$/.test(u),
  ozetli = u => /-[0-9A-Z]{8}\.\w+$/.test(u);
const ilk = await ac(),
  resimKB = Math.round(ilk.filter(resim).reduce((t, u) => t + fs.statSync(path.join(S1, u)).size, 0) / 1024);
dogru('ilk açılışta resim dışında en çok 14 istek', ilk.filter(u => !resim(u)).length <= 14, ilk);
dogru('ilk açılışta inen resimler 300 KB altında', resimKB > 30 && resimKB < 300, resimKB);
await p.evaluate(() => navigator.serviceWorker.register('sw.js'));
dogru(
  'servis çalışanı bütün dosyaları kaydetti',
  await bekle(p, async () => {
    const ad = (await caches.keys()).find(k => k.startsWith('ag-'));
    if (!ad) return false;
    const c = await caches.open(ad);
    const L = document.querySelector('meta[name=dosyalar]').content.split(' ');
    const k = (await c.keys()).map(r => r.url);
    return !!navigator.serviceWorker.controller && L.every(f => k.some(u => u.endsWith(f)));
  }),
);
const ikinci = await ac();
dogru('ikinci açılışta kod, stil ve yazı sorulmaz', !ikinci.some(u => ozetli(u) && !resim(u)), ikinci);
dogru(
  'oyun parçalarının resimleri arka planda iniyor',
  await bekle(
    p,
    async () => {
      const c = await caches.open((await caches.keys())[0]),
        k = (await c.keys()).map(r => r.url),
        L = document.querySelector('meta[name=resimler]').content.split(' ');
      return L.length > 90 && L.every(f => k.some(u => u.endsWith(`varlik/${f}.webp`)));
    },
    null,
    25000,
  ),
);
const ucuncu = await ac();
dogru('üçüncü açılışta yalnız sayfa sorulur', !ucuncu.some(u => ozetli(u) || resim(u)), ucuncu);
await ctx.setOffline(true);
w.kapali = true;
await ac();
dogru('çevrimdışı açılıyor', (await p.locator('#app').innerText()).length > 20);
await ctx.setOffline(false);
w.kapali = false;

const s1 = await surum();
// yeni sürüm yarım: sayfa var, kod dosyası henüz yok → eski sürüm çalışmaya devam eder
w.kok = S2;
w.engel = /oyun-\w+\.js$/;
await ac();
dogru('yarım yayımlanan sürüme geçilmez', (await surum()) === s1);
w.engel = null;
await ac();
const s2 = await surum();
dogru('yeni sürüm bir sonraki açılışta gelir', s2 !== s1);
// ağ yavaş: elde olan sürüm beklemeden açılır
w.gecikme = 6000;
const t0 = Date.now();
await ac();
dogru('yavaş ağda 4 saniyeden önce açılır', Date.now() - t0 < 4000, Date.now() - t0);
w.gecikme = 0;
const kalan = await p.evaluate(
  async () => (await (await caches.open((await caches.keys())[0])).keys()).filter(r => !r.url.endsWith('.webp')).length,
);
dogru('eski dosyalar birikmiyor', kalan < 26, kalan);
dogru('sayfa hatası yok', !hatalar.length, hatalar);
await b.close();
w.kapat();
fs.rmSync(KOK, { recursive: true, force: true });
bitir('yayın paketi');
