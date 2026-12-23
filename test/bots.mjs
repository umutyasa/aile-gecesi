import { newRoom, apply, tick } from '../web/js/engine.js';
import { GAMES } from '../web/js/games/index.js';
let off = 0;
const realNow = Date.now;
Date.now = () => realNow() + off;
const unesc = s =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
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
const WORDS = [
  'ELMA',
  'ARABA',
  'KEDİ',
  'ANKARA',
  'ASLAN',
  'AMASYA',
  'KALEM',
  'MASA',
  'ELMAS',
  'SANDALYE',
  'AYVA',
  'ÇAY',
  'kedi',
];
const rnd = a => a[Math.floor(Math.random() * a.length)];
function botMoves(G, S, me) {
  const g = S.g;
  const out = [];
  const h = G.view(g, vctx(S, me));
  for (const m of h.matchAll(/data-a="([^"]*)"/g)) out.push(JSON.parse(unesc(m[1])));
  for (const m of h.matchAll(/data-f="([^"]*)"((?:(?!<\/form>).)*)<\/form>/gs)) {
    const a = JSON.parse(unesc(m[1]));
    const f = {};
    for (const n of m[2].matchAll(/<input([^>]*)>/g)) {
      const nm = n[1].match(/name="([^"]+)"/)?.[1];
      if (nm) f[nm] = /type="number"/.test(n[1]) ? String(Math.floor(Math.random() * 100)) : rnd(WORDS);
    }
    out.push({ ...a, f });
  }
  for (const m of h.matchAll(/data-live="([^"]*)"/g)) {
    const a = JSON.parse(unesc(m[1]));
    out.push({ ...a, v: (g.letter || 'A') + 'LMA' + Math.floor(Math.random() * 3) });
  }
  if (/data-reflex/.test(h) && !/disabled>/.test(h.match(/<button class="reflex[^>]*>/)?.[0] || ''))
    out.push({ t: 'g', x: 'tap', ms: 200 + Math.random() * 300, early: g.phase !== 'go' });
  const dm = h.match(/data-dama="([^"]*)"/);
  if (dm) {
    const mv = JSON.parse(unesc(dm[1]));
    if (mv.length) {
      const m = rnd(mv);
      out.push({ t: 'g', x: 'mv', f: m.f, to: m.to });
      out.push({ t: 'g', x: 'mv', f: m.f, to: m.to });
    }
  }
  if (G.id === 'okey') {
    const t = g.tabs.find(t => t.ps.includes(me));
    if (t && t.ps[t.ti] === me && t.drew) {
      const r = t.racks[me];
      out.push({ t: 'g', x: 'disc', c: rnd(r) });
    }
  }
  if (G.id === 'yalanci' && g.ps[g.ti] === me && !g.reveal) out.push({ t: 'g', x: 'play', cs: [g.hands[me][0]] });
  if (G.id === 'avi' && g.phase === 'play') {
    const w = g.grid.slice(0, 3).join('');
    out.push({ t: 'g', x: 'w', w });
  }
  return out;
}
const results = {};
async function run(id, n, maxSteps = +(process.argv[3] || 60000)) {
  off = 0;
  const S = newRoom('1', 'p0', 'f');
  for (let i = 0; i < n; i++) apply(S, 'p' + i, { t: 'join', name: 'O' + i });
  apply(S, 'p0', { t: 'start', game: id, opts: {} });
  const G = GAMES[id];
  let steps = 0;
  while (S.phase === 'game' && steps < maxSteps) {
    steps++;
    const me = rnd(S.order);
    const mv = botMoves(G, S, me);
    if (mv.length && Math.random() < 0.9) apply(S, me, rnd(mv));
    if (Math.random() < 0.3) {
      off += 1000 + Math.random() * 4000;
    }
    tick(S);
    JSON.stringify(S);
  }
  return [S.phase, steps, S.last?.title || ''];
}
let bad = 0;
const only = process.argv[2]?.split(',');
for (const id of Object.keys(GAMES).filter(x => !only || only.includes(x)))
  for (const n of [2, 4, 7]) {
    if (n < GAMES[id].min) continue;
    try {
      const r = await run(id, n);
      if (r[0] !== 'result') {
        bad++;
        console.log('STUCK', id, n, r);
      }
    } catch (e) {
      bad++;
      console.log('ERR', id, n, e.stack.split('\n').slice(0, 4).join(' | '));
    }
  }
console.log('bad', bad);
process.exit(bad ? 1 : 0);
