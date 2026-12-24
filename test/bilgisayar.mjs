// Bilgisayar oyuncularla tam oyun: her bot oyunu 1 insan + botlarla sonuna kadar gitmeli
// (insan hiç dokunmaz; süresi dolunca onun yerine de otomatik oynanır).
import { newRoom, apply, tick } from '../web/js/engine.js';
import { GAMES } from '../web/js/games/index.js';
let kayma = 0;
const saat = Date.now;
Date.now = () => saat() + kayma;
let kirmizi = 0;
const SONRAKI = { sonkart: ['over', 'next'], otuzbir: ['rev', 'next'], sayi: ['rev', 'next'] };
const oyunlar = Object.values(GAMES).filter(G => G.bots);
for (const G of oyunlar)
  for (const [botlar, zorluk] of [
    [Math.max(1, G.min - 1), 1],
    [3, 3],
  ]) {
    kayma = 0;
    const S = newRoom('1', 'h');
    apply(S, 'h', { t: 'join', name: 'İnsan', av: '🐼' });
    apply(S, 'h', { t: 'turnlimit', v: 20 });
    for (let i = 0; i < botlar; i++) {
      kayma += 5;
      apply(S, 'h', { t: 'addbot', lvl: zorluk });
    }
    apply(S, 'h', { t: 'start', game: G.id, opts: { min: 30, rounds: 1, hands: 1 } });
    let n = 0;
    for (; S.phase === 'game' && n < 30000; n++) {
      kayma += 700;
      tick(S);
      S.g?.tabs?.forEach(t => t.phase === 'over' && !t.done && apply(S, 'h', { t: 'g', x: 'nexthand' }));
      const [asama, x] = SONRAKI[G.id] || [];
      if (asama && S.g?.phase === asama) apply(S, 'h', { t: 'g', x });
    }
    if (S.phase !== 'result') {
      kirmizi++;
      console.log(`KIRMIZI ${G.id} ${botlar} bot: bitmedi (${n} adım, ${S.banner?.text || S.phase})`);
    }
  }
console.log(`bilgisayar oyunları: ${oyunlar.length} oyun, ${kirmizi} kırmızı`);
if (kirmizi) process.exit(1);
