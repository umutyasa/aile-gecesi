// Gerçek tarayıcıda açılış denemesi: sayfa açılır, oda kurulur, ikinci sekme katılır, bir oyun oynanır.
// Yerel test modunda (?yerel) çalışır, Firebase'e bağlanmaz. Bir sayfa hatası bile olsa kırmızı çıkar.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const root = path.resolve(import.meta.dirname, '../web');
const T = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, path.normalize(p));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return s.writeHead(404).end();
  s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f));
});
await new Promise(r => srv.listen(0, r));
const U = `http://localhost:${srv.address().port}/`;

const b = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
await ctx.route(u => u.hostname !== 'localhost', r => r.abort());
const hata = [];
const sayfa = async (i, ad) => {
  const x = await ctx.newPage();
  x.on('pageerror', e => hata.push(`${ad}: ${e.message}`));
  x.on('dialog', d => d.accept());
  await x.goto(`${U}?yerel&tab=${i}`, { waitUntil: 'domcontentloaded' });
  await x.fill('#nm', ad);
  await x.click('[data-ui=onbdone]');
  return x;
};
const bekle = (x, f, ne) => x.waitForFunction(f, null, { timeout: 15000 }).catch(() => hata.push(`Zaman aşımı: ${ne}`));
const a = await sayfa(1, 'Umut'),
  c = await sayfa(2, 'Ömer');
await a.click('[data-ui=create]');
await bekle(a, () => window.__app?.S?.phase === 'lobby', 'oda kurulması');
const kod = await a.evaluate(() => window.__app.code);
await c.fill('input[name=c]', kod);
await c.click('form[data-join] button');
await bekle(c, () => window.__app?.S?.order?.length === 2, 'ikinci oyuncunun katılması');
await a.click('[data-game=xox]');
await a.click('[data-ui=startsel]');
await bekle(c, () => window.__app?.S?.phase === 'game', 'oyunun başlaması');
await a.waitForTimeout(3300);
const oynadi = await Promise.all(
  [a, c].map(async x => {
    const n = await x.$$eval('main.room [data-a*=\'"t":"g"\']', e => e.length);
    if (n) await x.click('main.room [data-a*=\'"t":"g"\']');
    return n;
  }),
);
if (!oynadi.some(Boolean)) hata.push('XOX tahtasında oynanabilir kare yok');
await a.waitForTimeout(600);
await b.close();
srv.close();
if (hata.length) {
  console.error('AÇILIŞ TESTİ KIRMIZI\n' + hata.join('\n'));
  process.exit(1);
}
console.log('açılış testi yeşil: oda, katılma, oyun, hamle');
