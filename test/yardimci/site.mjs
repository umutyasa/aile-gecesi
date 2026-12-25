// Testler için küçük dosya sunucusu ve tarayıcı yardımcıları.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const KOK = path.resolve(import.meta.dirname, '../../web');
const T = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
};

/**
 * csp: içerik güvenlik kuralını sayfaya olduğu gibi bırakır; test sunucusuna bağlanılacaksa onun adresi eklenir.
 * Dönen nesnenin kok, engel (düzenli ifade), gecikme (ms), kapali ve izle alanları çalışırken değiştirilebilir.
 */
export async function site({ ek = '', kok = KOK } = {}) {
  const o = { kok };
  const srv = http.createServer(async (q, s) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    o.izle?.(p);
    if (o.kapali) return q.socket.destroy();
    if (o.gecikme) await new Promise(r => setTimeout(r, o.gecikme));
    const f = path.join(o.kok, path.normalize(p));
    if (o.engel?.test(p) || !f.startsWith(o.kok) || !fs.existsSync(f) || fs.statSync(f).isDirectory())
      return s.writeHead(404).end();
    let b = fs.readFileSync(f);
    if (ek && f.endsWith('.html')) b = String(b).replace("connect-src 'self'", `connect-src 'self' ${ek}`);
    s.writeHead(200, {
      'content-type': T[path.extname(f)] || 'application/octet-stream',
      'cache-control': 'no-store',
    }).end(b);
  });
  await new Promise(r => srv.listen(0, r));
  return Object.assign(o, { adres: `http://localhost:${srv.address().port}/`, kapat: () => srv.close() });
}

export const tarayici = (args = []) => chromium.launch({ channel: 'chrome', args: ['--no-sandbox', ...args] });

/** Koşul gerçekleşene kadar yoklar (sayfanın güvenlik kuralı eval'i engellediği için waitForFunction kullanılmaz) */
export async function bekle(x, f, arg, ms = 12000) {
  const son = Date.now() + ms;
  for (;;) {
    const v = await x.evaluate(f, arg).catch(() => false);
    if (v) return true;
    if (Date.now() > son) return false;
    await new Promise(r => setTimeout(r, 60));
  }
}

/** Sayfada zamanı hızlandırır: uzun oyunlar baştan sona kısa sürede denenir */
const hizli = ([hiz, bas]) => {
  const D = Date.now.bind(Date),
    P = performance.now.bind(performance),
    p0 = P(),
    so = setTimeout.bind(window),
    si = setInterval.bind(window);
  Date.now = () => Math.round(bas + (D() - bas) * hiz);
  performance.now = () => p0 + (P() - p0) * hiz;
  window.setTimeout = (f, t = 0, ...a) => so(f, t / hiz, ...a);
  window.setInterval = (f, t = 0, ...a) => si(f, t / hiz, ...a);
};

/** Yeni oyuncu: ayrı bağlam (ayrı telefon). hatalar: sayfa hataları ve CSP engelleri buraya yazılır */
export async function telefon(b, adres, { ad, q = 'yerel', hatalar = [], ctx, boy = [390, 844], ...sec } = {}) {
  const { hiz, bas, ...bag } = sec;
  ctx ||= await b.newContext({ viewport: { width: boy[0], height: boy[1] }, hasTouch: true, isMobile: true, ...bag });
  await ctx.route(
    u => u.hostname !== 'localhost',
    r => r.abort(),
  );
  if (sec.hiz) await ctx.addInitScript(hizli, [sec.hiz, sec.bas]);
  const p = await ctx.newPage();
  p.on('pageerror', e => hatalar.push(`${ad}: ${e.message}`));
  p.on(
    'console',
    m => /Content Security Policy|\[kayıt\]/.test(m.text()) && hatalar.push(`${ad}: ${m.text().slice(0, 300)}`),
  );
  p.on('dialog', d => d.accept());
  await p.goto(`${adres}?${q}`, { waitUntil: 'domcontentloaded' });
  if (
    !q.includes('ekran=') &&
    (await p
      .locator('#nm')
      .isVisible()
      .catch(() => false))
  ) {
    await p.fill('#nm', ad);
    await p.click('[data-ui=onbdone]');
    await p.waitForSelector('[data-ui=create]');
  }
  p.ad = ad;
  return p;
}
export const S = (p, f = 's => s') => p.evaluate(new Function('return (' + f + ')(window.__app.S, window.__app)'));
