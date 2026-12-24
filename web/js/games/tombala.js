import { A, timer, chip, board, hostBtn, title } from './common.js';
import { esc, pick, shuffle, range } from '../util.js';

function card() {
  for (let tries = 0; tries < 50; tries++) {
    const rows = range(3).map(() => shuffle(range(9)).slice(0, 5));
    const colCount = range(9).map(c => rows.filter(r => r.includes(c)).length);
    if (colCount.some(x => x === 0)) continue;
    const grid = range(3).map(() => Array(9).fill(null));
    for (let c = 0; c < 9; c++) {
      const lo = c === 0 ? 1 : c * 10,
        hi = c === 8 ? 90 : c * 10 + 9;
      const rs = range(3).filter(r => rows[r].includes(c));
      const nums = shuffle(range(hi - lo + 1).map(x => x + lo))
        .slice(0, rs.length)
        .sort((a, b) => a - b);
      rs.forEach((r, i) => (grid[r][c] = nums[i]));
    }
    return grid;
  }
}
const rowDone = (row, has) => row.filter(n => n !== null).every(has);

export const tombala = {
  id: 'tombala',
  name: 'Tombala',
  icon: '🎱',
  cat: 'grup',
  min: 2,
  max: 8,
  badge: 'Tombala Kralı',
  desc: 'Kartın telefonuna gelir, sayıları uygulama çeker. Çinko ve tombala otomatik.',
  options: [{ k: 'speed', l: 'Çekiliş', v: ['Elle', 5, 8, 12], d: 8 }],
  init(ctx, o) {
    const ps = ctx.ids();
    const g = {
      ps,
      cards: {},
      bag: shuffle(range(90).map(x => x + 1)),
      drawn: [],
      wins: { c1: [], c2: [], t: [] },
      phase: 'play',
      speed: o.speed ?? 8,
      last: null,
      bonus: {},
      score: Object.fromEntries(ps.map(p => [p, 0])),
    };
    ps.forEach(p => (g.cards[p] = card()));
    g.nextAt = typeof g.speed === 'number' ? Date.now() + 4000 : null;
    return g;
  },
  draw(g, ctx) {
    if (g.phase !== 'play' || !g.bag.length) return;
    let n;
    if (g.force) {
      n = g.force;
      g.bag = g.bag.filter(x => x !== n);
      g.force = null;
    } else n = g.bag.pop();
    g.drawn.push(n);
    g.last = n;
    ctx.fx('sound', 'pop');
    const has = p => x => g.drawn.includes(x) || (g.bonus[p] || []).includes(x);
    const stage = !g.wins.c1.length ? 'c1' : !g.wins.c2.length ? 'c2' : 't';
    const hit = [];
    for (const p of g.ps) {
      const done = g.cards[p].filter(r => rowDone(r, has(p))).length;
      if ((stage === 'c1' && done >= 1) || (stage === 'c2' && done >= 2) || (stage === 't' && done >= 3)) hit.push(p);
    }
    if (hit.length) {
      g.wins[stage] = hit;
      const pts = { c1: 5, c2: 10, t: 20 }[stage];
      hit.forEach(p => (g.score[p] += pts));
      const nm = { c1: '1. ÇİNKO', c2: '2. ÇİNKO', t: 'TOMBALA' }[stage];
      ctx.say(`${nm}! ${hit.map(ctx.name).join(', ')}`, stage === 't' ? '🎉' : '🔔');
      ctx.fx('confetti');
      if (stage === 't') {
        g.phase = 'done';
        g.doneAt = Date.now();
      }
    }
    if (typeof g.speed === 'number') g.nextAt = Date.now() + g.speed * 1000;
  },
  act(g, p, a, ctx) {
    if (a.x === 'draw' && p === ctx.S.host && g.speed === 'Elle') return this.draw(g, ctx);
    if (a.x === 'mark') {
      if (!g.cards[p]?.flat().includes(a.n) || a.n === null) return;
      const m = ((g.mk ||= {})[p] ||= {});
      m[a.n] ? delete m[a.n] : (m[a.n] = 1);
      return;
    }
    if (a.x === 'pause' && p === ctx.S.host) {
      g.paused = !g.paused;
      if (!g.paused && typeof g.speed === 'number') g.nextAt = Date.now() + 2000;
      return;
    }
    if (a.x === 'end' && p === ctx.S.host && g.phase === 'done')
      ctx.end(g.score, { album: `Tombala: ${g.wins.t.map(ctx.name).join(', ')} tombala yaptı` });
  },
  tick(g, ctx) {
    if (g.phase === 'play' && !g.paused && g.nextAt && Date.now() > g.nextAt) this.draw(g, ctx);
    if (g.phase === 'done' && Date.now() - g.doneAt > 8000)
      ctx.end(g.score, { album: `Tombala: ${g.wins.t.map(ctx.name).join(', ')} tombala yaptı` });
  },
  items: [
    { id: 'sans', n: 'Şans Sayısı (kartından 1 sayı işaretlenir)' },
    { id: 'sonraki', n: 'Sonraki sayı onun kartından gelsin' },
  ],
  item(g, id, pid, ctx) {
    const nums = (g.cards[pid] || [])
      .flat()
      .filter(n => n && !g.drawn.includes(n) && !(g.bonus[pid] || []).includes(n));
    if (!nums.length) return;
    if (id === 'sans') {
      (g.bonus[pid] ||= []).push(pick(nums));
      ctx.say(`${ctx.name(pid)} gizli bir şans sayısı buldu! 🍀`, '🍀');
    }
    if (id === 'sonraki') g.force = pick(nums);
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    const me = v.me,
      c = g.cards[me];
    let h = title(tombala, `${g.drawn.length}/90`);
    h += `<div class="ball pop" data-k="${g.last}">${g.last ?? '?'}</div>`;
    h += `<div class="center small">${g.nextAt && g.phase === 'play' && !g.paused ? `Sonraki sayı: ${timer(g.nextAt)} sn` : g.paused ? '⏸ Durduruldu' : ''}</div>`;
    h += `<div class="drawn">${g.drawn
      .slice(-12)
      .reverse()
      .map((n, i) => `<span data-k="${n}" class="${i ? '' : 'new'}">${n}</span>`)
      .join('')}</div>`;
    const W = g.wins;
    h += `<div class="wins small">🔔 1. Çinko: ${W.c1.map(p => v.av(p)).join('') || '—'} · 🔔🔔 2. Çinko: ${W.c2.map(p => v.av(p)).join('') || '—'} · 🎉 Tombala: ${W.t.map(p => v.av(p)).join('') || '—'}</div>`;
    const showCard = (p, mine) => {
      const cc = g.cards[p];
      const has = n => g.drawn.includes(n) || (g.bonus[p] || []).includes(n);
      return `<div class="tcardg ${mine ? '' : 'mini'}" style="--c:${v.col(p)}">${cc.map(r => r.map(n => (n === null ? '<i></i>' : `<b class="${has(n) ? 'hit' : ''} ${g.mk?.[p]?.[n] ? 'mk' : ''}" ${mine ? A({ t: 'g', x: 'mark', n }) : ''}>${n}</b>`)).join('')).join('')}</div>`;
    };
    if (c) h += showCard(me, true);
    if (v.isScreen || !c)
      h += `<div class="grid2">${g.ps.map(p => `<div>${chip(v, p)}${showCard(p, false)}</div>`).join('')}</div>`;
    if (v.isHost)
      h += `<div class="row">${g.speed === 'Elle' && g.phase === 'play' ? `<button class="btn big" ${A({ t: 'g', x: 'draw' })}>🎱 Sayı çek</button>` : ''}${typeof g.speed === 'number' && g.phase === 'play' ? `<button class="btn ghost" ${A({ t: 'g', x: 'pause' })}>${g.paused ? '▶ Devam' : '⏸ Durdur'}</button>` : ''}${g.phase === 'done' ? `<button class="btn" ${A({ t: 'g', x: 'end' })}>Sonuçlar</button>` : ''}</div>`;
    h += board(v, g.score);
    return h;
  },
};
