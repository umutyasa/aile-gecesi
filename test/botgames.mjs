// Bilgisayar oyuncularla tam oyun: her bot oyunu 1 insan + botlarla sonuna kadar oynanmalı (insan da süresi dolunca otomatik oynar).
import { newRoom, apply, tick } from '../web/js/engine.js';
import { GAMES } from '../web/js/games/index.js';
let off = 0; const real = Date.now; Date.now = () => real() + off;
let bad = 0;
for (const G of Object.values(GAMES).filter(G => G.bots)) {
  for (const nb of [1, 3]) {
    off = 0;
    const S = newRoom('1', 'h', 'f');
    apply(S, 'h', { t: 'join', name: 'İnsan' });
    apply(S, 'h', { t: 'turnlimit', v: 20 });
    for (let i = 0; i < nb; i++) { off += 5; apply(S, 'h', { t: 'addbot' }); }
    apply(S, 'h', { t: 'start', game: G.id, opts: { min: 30, rounds: 1, hands: 1 } });
    if (S.phase !== 'game') { console.log('NOSTART', G.id, nb, S.banner?.text); continue; }
    let n = 0;
    while (S.phase === 'game' && n < 30000) {
      n++; off += 700; tick(S);
      // tables'da "sonraki el" gibi insan butonları
      if (S.g?.tabs) S.g.tabs.forEach(t => { if (t.phase === 'over' && !t.done) apply(S, 'h', { t: 'g', x: 'nexthand' }); });
      if (S.g?.phase === 'over' && G.id === 'sonkart') apply(S, 'h', { t: 'g', x: 'next' });
      if (S.g?.phase === 'rev' && G.id === 'otuzbir') apply(S, 'h', { t: 'g', x: 'next' });
      if (S.g?.phase === 'rev' && G.id === 'sayi') apply(S, 'h', { t: 'g', x: 'next' });
      JSON.stringify(S);
    }
    const ok = S.phase === 'result';
    if (!ok) bad++;
    console.log(ok ? 'OK  ' : 'STUCK', G.id, 'bots:' + nb, 'ticks:' + n, S.last?.title || '');
  }
}
console.log('bad', bad);
process.exit(bad ? 1 : 0);
