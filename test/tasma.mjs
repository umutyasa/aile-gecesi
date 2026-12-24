// Ekran taşması: 33 oyun, dört telefon boyu ve iki televizyon boyu.
// Bugünkü bilinen taşmalar taban-tasma.json'da durur; yeni taşma eklenirse kırmızı olur.
// Düzeltme yapılınca `node test/tasma.mjs yaz` ile taban daraltılır.
import fs from 'node:fs';
import path from 'node:path';
import { site, tarayici, telefon, bekle } from './yardimci/site.mjs';
import { bitir, dogru, grup } from './yardimci/dene.mjs';

const TABAN = path.resolve(import.meta.dirname, 'taban-tasma.json');
const taban = fs.existsSync(TABAN) ? JSON.parse(fs.readFileSync(TABAN)) : {};
const yazdir = process.argv[2] === 'yaz';
const w = await site();
const b = await tarayici();
const hatalar = [];
const A = await telefon(b, w.adres, { ad: 'Umut', q: 'yerel&tab=1', hatalar });
await A.click('[data-ui=create]');
await bekle(A, () => window.__app.S?.phase === 'lobby');
const kod = await A.evaluate(() => window.__app.code);
await A.evaluate(async () => {
  const { apply } = await import('/js/engine.js');
  ['Mehmet Ali', 'Ayşegül', 'Zeynep Nur'].forEach((ad, i) =>
    apply(window.__app.T, 'oyuncu' + i, { t: 'join', name: ad, av: '🐼' }),
  );
});
const TV = await telefon(b, w.adres, { ad: 'TV', q: `yerel&tab=1&ekran=${kod}`, hatalar, ctx: A.context() });
dogru('ortak ekran bağlandı', await bekle(TV, () => window.__app.S?.order.length === 4));
const oyunlar = await A.evaluate(async () => Object.keys((await import('/js/games/index.js')).GAMES));
/** Yatayda ekrandan taşan öğe sayısı (kendi içinde kaydırılan alanlar sayılmaz) */
const yatay = p =>
  p.evaluate(() => {
    const kayar = e => {
      for (let x = e.parentElement; x; x = x.parentElement)
        if (
          /(auto|scroll|hidden)/.test(getComputedStyle(x).overflowX) &&
          x !== document.body &&
          x !== document.documentElement
        )
          return true;
      return false;
    };
    return [...document.querySelectorAll('#app *')].filter(e => {
      const r = e.getBoundingClientRect();
      return r.width && (r.right > innerWidth + 1.5 || r.left < -1.5) && !kayar(e);
    }).length;
  });
const dikey = p =>
  p.evaluate(() => {
    const m = document.querySelector('main.room');
    return Math.max(
      0,
      Math.round(Math.max(m.scrollHeight - m.clientHeight, m.getBoundingClientRect().bottom - innerHeight)),
    );
  });
const sonuc = Object.fromEntries(oyunlar.map(id => [id, {}]));
const ekle = (id, k, n) => (sonuc[id][k] = Math.max(sonuc[id][k] || 0, n));
// oyunlar rastgele dağıtıldığı için taban birkaç turun en büyüğüdür
for (const id of Array(yazdir ? 4 : 1)
  .fill(oyunlar)
  .flat()) {
  await A.evaluate(async id => {
    const { apply } = await import('/js/engine.js');
    apply(window.__app.T, window.__app.me.pid, { t: 'lobby' });
    apply(window.__app.T, window.__app.me.pid, { t: 'start', game: id, opts: {} });
  }, id);
  for (const p of [A, TV]) {
    await bekle(
      p,
      id => window.__app.S?.phase === 'game' && window.__app.S.gameId === id && document.body.dataset.game === id,
      id,
    );
    await p.addStyleTag({ content: '.cd{display:none!important}' }).catch(() => {});
  }
  for (const [g, y] of [
    [320, 568],
    [360, 740],
    [412, 892],
    [740, 360],
  ]) {
    await A.setViewportSize({ width: g, height: y });
    await A.waitForTimeout(40);
    const n = await yatay(A);
    if (n) ekle(id, 't' + g, n);
  }
  for (const [g, y] of [
    [1280, 720],
    [1920, 1080],
  ]) {
    await TV.setViewportSize({ width: g, height: y });
    await TV.waitForTimeout(40);
    const n = await dikey(TV);
    if (n > 8) ekle(id, 'tv' + y, n);
  }
}
if (yazdir) {
  fs.writeFileSync(TABAN, JSON.stringify(sonuc, null, 1) + '\n');
  console.log('taban yazıldı');
}
grup('Ekran taşması');
const yeni = [];
for (const [id, s] of Object.entries(sonuc))
  for (const [k, n] of Object.entries(s)) {
    const t = taban[id]?.[k] || 0;
    if (n > t * 1.15 + (k.startsWith('tv') ? 24 : 1)) yeni.push(`${id} ${k}: ${t} → ${n}`);
  }
const say = o => Object.values(o).reduce((n, s) => n + Object.keys(s).length, 0);
dogru('yeni taşma yok', yazdir || !yeni.length, yeni);
console.log(`    bilinen taşma (Aşama 4-6'da düzeltilecek): ${say(taban)} → şimdi ${say(sonuc)}`);
dogru('sayfa hatası yok', !hatalar.length, hatalar);
await b.close();
w.kapat();
bitir('ekran taşması');
