import { newRoom, apply, tick } from '../web/js/engine.js';
import { GAMES } from '../web/js/games/index.js';
const mk = n => {
  const S = newRoom('1234', 'p0', 'f');
  for (let i = 0; i < n; i++) apply(S, 'p' + i, { t: 'join', name: 'Oyuncu' + i, av: '🐼' });
  return S;
};
const vctx = (S, me) => ({
  me,
  S,
  isHost: me === S.host,
  isScreen: !me,
  now: Date.now(),
  name: p => S.players[p]?.name || '?',
  av: p => S.players[p]?.av || '?',
  col: p => S.players[p]?.color || '#888',
  ids: S.order,
});
let fails = 0;
for (const n of [2, 3, 4, 5, 8]) {
  for (const G of Object.values(GAMES)) {
    if (n < G.min) continue;
    const S = mk(n);
    try {
      apply(S, 'p0', { t: 'start', game: G.id, opts: {} });
      if (S.phase !== 'game') throw new Error('not started: ' + JSON.stringify(S.banner));
      for (let k = 0; k < 3; k++) tick(S);
      for (const me of [...S.order, null]) {
        const h = G.view(S.g, vctx(S, me));
        if (typeof h !== 'string' || h.includes('undefined'))
          throw new Error('view issue for ' + me + ': ' + (h.match(/.{40}undefined.{20}/) || [''])[0]);
      }
      JSON.parse(JSON.stringify(S));
    } catch (e) {
      fails++;
      console.log('FAIL', G.id, n, e.stack.split('\n').slice(0, 3).join(' | '));
    }
  }
}
console.log('done, fails:', fails);
process.exit(fails ? 1 : 0);
