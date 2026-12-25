// Bütün ekranların görüntüsü: node test/gorsel.mjs <klasör> [genişlik] [yükseklik] [oyun,oyun | -]
// Karşılaştırma ve göz kontrolü içindir; testlerde çalışmaz.
import fs from 'node:fs';
import { site, tarayici, telefon, bekle } from './yardimci/site.mjs';

const [klasor = '/tmp/g', G = 390, Y = 844, secim = '-'] = process.argv.slice(2);
fs.mkdirSync(klasor, { recursive: true });
const w = await site();
const b = await tarayici();
const hatalar = [];
const A = await telefon(b, w.adres, { ad: 'Umut', q: 'yerel&tab=1', hatalar, boy: [+G, +Y] });
const cek = ad => A.screenshot({ path: `${klasor}/${ad}.png` });
if (secim === '-') await cek('_ana');
await A.click('[data-ui=create]');
await bekle(A, () => window.__app.S?.phase === 'lobby');
if (secim === '-') await cek('_lobi1');
const oyunlar = await A.evaluate(async () =>
  Object.values((await import('/js/games/index.js')).GAMES).map(g => [g.id, !!g.bots]),
);
for (const [id, bot] of oyunlar.filter(([id]) => secim === '-' || secim.split(',').includes(id))) {
  await A.evaluate(
    async ([id, bot]) => {
      const { apply } = await import('/js/engine.js');
      const T = window.__app.T,
        ben = window.__app.me.pid;
      apply(T, ben, { t: 'lobby' });
      for (const p of T.order.filter(p => p !== ben)) apply(T, ben, { t: 'kick', pid: p });
      if (bot) {
        T.turnLimit = 0;
        for (let i = 0; i < 3; i++) {
          apply(T, ben, { t: 'addbot', lvl: 2 });
          const p = T.order.at(-1);
          T.players['bot' + i] = T.players[p];
          delete T.players[p];
          T.order[T.order.length - 1] = 'bot' + i;
        }
      } else
        ['Mehmet Ali', 'Ayşegül', 'Zeynep Nur'].forEach((ad, i) =>
          apply(T, 'oyuncu' + i, { t: 'join', name: ad, av: ['🦊', '🐼', '🦄'][i] }),
        );
      apply(T, ben, { t: 'start', game: id, opts: {} });
    },
    [id, bot],
  );
  await bekle(A, id => document.body.dataset.game === id, id);
  await A.waitForTimeout(bot ? 5200 : 3300);
  await cek(id);
}
if (secim === '-') {
  await A.evaluate(async () => {
    const { apply } = await import('/js/engine.js');
    const T = window.__app.T,
      ben = window.__app.me.pid;
    apply(T, ben, { t: 'start', game: 'bilgi', opts: {} });
    apply(T, ben, { t: 'dev', dev: true, op: 'endgame' });
  });
  await A.waitForTimeout(2600);
  await cek('_sonuc');
}
if (hatalar.length) console.log('HATA', hatalar);
await b.close();
w.kapat();
