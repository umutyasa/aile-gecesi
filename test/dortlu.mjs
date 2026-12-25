// Dört telefon, gerçek SDK ve kurallarla seçilen oyunları baştan sona oynar (zaman hızlandırılmış).
// node test/dortlu.mjs [oyun,oyun] [hız]
import { site, tarayici, telefon, bekle } from './yardimci/site.mjs';
import { rtdb } from './yardimci/rtdb.mjs';
import { grup, dogru, bitir } from './yardimci/dene.mjs';
import { baslat } from './yardimci/arayuz.mjs';

const OYUN = (process.argv[2] || 'okey,vampir,ciz,emlak').split(',');
const hiz = +(process.argv[3] || 12),
  bas = Date.now();
const srv = await rtdb({ hiz, bas });
const w = await site({ ek: 'ws://localhost:*' });
const b = await tarayici();
const hatalar = [];
const AD = ['Umut', 'Omer', 'Ayse', 'Elif'];
const T = [];
for (const ad of AD)
  T.push(
    await telefon(b, w.adres, {
      ad,
      q: `deneme&sunucu=${await srv.hat(ad)}&kimlik=${ad.toLowerCase().padEnd(28, 'x')}`,
      hatalar,
      hiz,
      bas,
    }),
  );
const [A] = T;
const st = (p, f) => p.evaluate(`(() => { const app = window.__app, S = app.S; return (${f}); })()`);
const olur = (p, f, ms) => bekle(p, `(() => { const app = window.__app, S = app.S; return !!(${f}); })()`, null, ms);
await A.click('[data-ui=create]');
await olur(A, `S?.phase === 'lobby'`);
const kod = await st(A, 'app.code');
for (const p of T.slice(1)) {
  await p.fill('input[name=c]', kod);
  await p.click('form[data-join] button');
}
dogru('dört telefon odada', await olur(A, 'S?.order.length === 4'));
/** Ekranda görünen düğmelerden birine basar; insan gibi yalnız kendi ekranını kullanır */
const oyna = p =>
  p.evaluate(() => {
    const app = window.__app,
      S = app.S;
    if (!S || S.phase !== 'game') return;
    const kok = document.querySelector('main.room'),
      sec = a => a[Math.floor(Math.random() * a.length)];
    if (S.gameId === 'okey' && !kok.querySelector('.okey-alt .btn.big')) {
      const at = kok.querySelector('[data-taslat]');
      if (at) {
        const t = sec([...kok.querySelectorAll('.istaka [data-t]')]);
        const o = { bubbles: true, pointerId: 1, clientX: 1, clientY: 1 };
        t?.dispatchEvent(new PointerEvent('pointerdown', o));
        t?.dispatchEvent(new PointerEvent('pointerup', o));
        return kok.querySelector('[data-taslat]')?.click();
      }
    }
    if (S.gameId === 'ciz' && S.g.phase === 'draw' && S.g.drawer !== app.me.pid) {
      const i = kok.querySelector('form[data-f] input');
      if (i && Math.random() < 0.15) {
        i.value = Math.random() < 0.3 && window.__kelime ? window.__kelime : 'deneme';
        i.form.requestSubmit();
      }
      return;
    }
    const L = [...kok.querySelectorAll('[data-a]')].filter(x => !x.disabled && x.offsetParent);
    const zor = L.filter(x =>
      /"x":"(end|roll|buy|auction|bid|vote|ready|night|next|nexthand|draw|finish|bitir)"/.test(x.dataset.a),
    );
    sec(zor.length && Math.random() < 0.9 ? zor : L)?.click();
  });
for (const oyun of OYUN) {
  grup(oyun);
  await baslat(A, oyun, { okey: 'hands:1', emlak: 'min:15', ciz: 'tur:1' }[oyun]?.split(':'));
  dogru(
    'başladı',
    (await Promise.all(T.map(p => olur(p, `S.phase === 'game' && S.gameId === '${oyun}'`)))).every(Boolean),
  );
  const t0 = Date.now();
  let n = 0;
  while (Date.now() - t0 < 240000) {
    if (oyun === 'ciz') {
      const k = (await Promise.all(T.map(p => st(p, `S.g?.word && !S.g.word.includes('·') ? S.g.word : ''`)))).find(
        Boolean,
      );
      if (k) await Promise.all(T.map(p => p.evaluate(k => (window.__kelime = k), k)));
    }
    await Promise.all(T.map(p => oyna(p).catch(() => {})));
    n++;
    if (n % 5 === 0 && (await st(A, 'S.phase')) !== 'game') break;
    await A.waitForTimeout(60);
  }
  dogru(
    `bitti (${Math.round((Date.now() - t0) / 1000)} sn, ${n} tur)`,
    (await Promise.all(T.map(p => olur(p, `S.phase === 'result'`, 5000)))).every(Boolean),
    await st(A, 'S.phase'),
  );
  const son = await Promise.all(T.map(p => st(p, 'JSON.stringify([S.last?.raw, S.tot])')));
  dogru('sonuç dört telefonda da aynı', new Set(son).size === 1, son);
  await A.click('[data-oy=devam]').catch(() => {});
  await olur(A, `S.phase === 'lobby'`);
}
grup('Genel');
dogru(
  'ev sahibi hiç değişmedi, kimse kopmadı',
  (await st(A, 'app.isHost')) && (await st(A, 'S.order.every(p => !S.players[p].off)')),
);
dogru(
  'geçmişe yalnız sonuçlar yazıldı',
  Object.values(srv.oku('ag/deneme/gecmis') || {}).length === OYUN.length,
  srv.oku('ag/deneme/gecmis'),
);
// hızlandırılmış saatte ev sahibi geç kalmış gibi görünebilir; devralma denemesini kural zaten geri çevirir
const red = srv.kayit.red.filter(r => !r.includes('/meta/ev '));
dogru('kurallar hiçbir işlemi yanlışlıkla engellemedi', !red.length, red.slice(0, 5));
dogru('sayfa hatası yok', !hatalar.length, hatalar.slice(0, 5));
await b.close();
w.kapat();
await srv.kapat();
bitir('dört telefon');
