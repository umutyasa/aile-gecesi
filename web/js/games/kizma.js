import { A, chip, die } from './common.js';
import { tables } from './tables.js';
import { range, esc } from '../util.js';

const PATH = [
  [4, 0],
  [4, 1],
  [4, 2],
  [4, 3],
  [4, 4],
  [3, 4],
  [2, 4],
  [1, 4],
  [0, 4],
  [0, 5],
  [0, 6],
  [1, 6],
  [2, 6],
  [3, 6],
  [4, 6],
  [4, 7],
  [4, 8],
  [4, 9],
  [4, 10],
  [5, 10],
  [6, 10],
  [6, 9],
  [6, 8],
  [6, 7],
  [6, 6],
  [7, 6],
  [8, 6],
  [9, 6],
  [10, 6],
  [10, 5],
  [10, 4],
  [9, 4],
  [8, 4],
  [7, 4],
  [6, 4],
  [6, 3],
  [6, 2],
  [6, 1],
  [6, 0],
  [5, 0],
];
const HOME = [
  [
    [5, 1],
    [5, 2],
    [5, 3],
    [5, 4],
  ],
  [
    [1, 5],
    [2, 5],
    [3, 5],
    [4, 5],
  ],
  [
    [5, 9],
    [5, 8],
    [5, 7],
    [5, 6],
  ],
  [
    [9, 5],
    [8, 5],
    [7, 5],
    [6, 5],
  ],
];
const BASE = [
  [
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
  ],
  [
    [0, 9],
    [0, 10],
    [1, 9],
    [1, 10],
  ],
  [
    [9, 9],
    [9, 10],
    [10, 9],
    [10, 10],
  ],
  [
    [9, 0],
    [9, 1],
    [10, 0],
    [10, 1],
  ],
];
const COL = ['#ff4d4d', '#4aa8ff', '#3ddc84', '#ffd23f'];
const abs = (seat, r) => (seat * 10 + r) % 40;

export function legalK(t, seat, d) {
  const pcs = t.pc[seat],
    out = [];
  pcs.forEach((r, k) => {
    let nr;
    if (r < 0) {
      if (d !== 6) return;
      nr = 0;
    } else nr = r + d;
    if (nr > 43) return;
    if (pcs.some((o, j) => j !== k && o === nr)) return;
    out.push([k, nr]);
  });
  return out;
}

export const kizma = tables({
  id: 'kizma',
  ongor: (g, a) => a.x === 'mv',
  name: 'Kızma Birader',
  icon: '🎲',
  cat: 'masa',
  min: 2,
  size: 4,
  minT: 2,
  badge: 'Kızmayan Birader',
  desc: 'Zarı at, taşlarını eve götür, rakibi kırıp başa gönder. 5+ kişide 2 masa.',
  initT(ps) {
    return {
      seat: Object.fromEntries(ps.map((p, i) => [p, ps.length === 2 ? i * 2 : i])),
      pc: [
        [-1, -1, -1, -1],
        [-1, -1, -1, -1],
        [-1, -1, -1, -1],
        [-1, -1, -1, -1],
      ],
      ti: 0,
      die: null,
      phase: 'roll',
      tries: 0,
      log: '',
    };
  },
  actT(t, p, a, ctx) {
    const cur = t.ps[t.ti];
    if (p !== cur) return;
    const seat = t.seat[p];
    if (a.x === 'roll' && t.phase === 'roll') {
      let d = 1 + Math.floor(Math.random() * 6);
      if (ctx.S.g?.forceDice) {
        d = Math.max(1, Math.min(6, +ctx.S.g.forceDice));
        ctx.S.g.forceDice = null;
      }
      t.die = d;
      t.rollAt = Date.now();
      ctx.fx('sound', 'dice');
      const lg = legalK(t, seat, d);
      if (!lg.length) {
        const allBase = t.pc[seat].every(r => r < 0 || r >= 40);
        if (allBase && t.tries < 2) {
          t.tries++;
          t.log = `${ctx.name(p)} 6 arıyor (${t.tries}/3)`;
          return;
        }
        t.log = `${ctx.name(p)} oynayamadı`;
        return this.next(t);
      }
      t.phase = 'move';
      t.lg = lg;
      if (lg.length === 1) this.actT(t, p, { x: 'mv', k: lg[0][0] }, ctx);
      return;
    }
    if (a.x === 'mv' && t.phase === 'move') {
      const m = t.lg.find(x => x[0] === a.k);
      if (!m) return;
      const [k, nr] = m;
      t.pc[seat][k] = nr;
      if (nr < 40) {
        const A_ = abs(seat, nr);
        for (const q of t.ps) {
          const s2 = t.seat[q];
          if (s2 === seat) continue;
          t.pc[s2].forEach((r, j) => {
            if (r >= 0 && r < 40 && abs(s2, r) === A_) {
              t.pc[s2][j] = -1;
              t.log = `💥 ${ctx.name(p)}, ${ctx.name(q)}'i kırdı! KIZMA BİRADER!`;
              ctx.fx('sound', 'boom');
              ctx.fx('shake');
            }
          });
        }
      }
      if (t.pc[seat].every(r => r >= 40)) {
        const sc = {};
        t.ps.forEach(q => (sc[q] = t.pc[t.seat[q]].reduce((a, r) => a + Math.max(0, r + 1), 0)));
        sc[p] += 1000;
        t.done = sc;
        t.winner = p;
        ctx.fx('confetti');
        return;
      }
      t.lg = null;
      t.tries = 0;
      if (t.die === 6) {
        t.phase = 'roll';
        t.log = `${ctx.name(p)} 6 attı, tekrar!`;
        return;
      }
      this.next(t);
    }
  },
  next(t) {
    t.ti = (t.ti + 1) % t.ps.length;
    t.phase = 'roll';
    t.tries = 0;
    t.lg = null;
  },
  scoreT(t) {
    const sc = {};
    t.ps.forEach(q => (sc[q] = t.pc[t.seat[q]].reduce((a, r) => a + Math.max(0, r + 1), 0)));
    return sc;
  },
  viewT(t, v, ti) {
    const cur = t.ps[t.ti],
      me = v.me,
      mine = me === cur && !t.done,
      seat = t.seat[me];
    const cells = {};
    PATH.forEach(
      ([r, c], i) => (cells[r + ',' + c] = { cls: 'trk' + ([0, 10, 20, 30].includes(i) ? ' st s' + i / 10 : '') }),
    );
    HOME.forEach((h, s) => h.forEach(([r, c]) => (cells[r + ',' + c] = { cls: 'hm', col: COL[s] })));
    BASE.forEach((b, s) => b.forEach(([r, c]) => (cells[r + ',' + c] = { cls: 'bs', col: COL[s] })));
    const movable = mine && t.phase === 'move' ? t.lg.map(x => x[0]) : [];
    // hamle önizlemesi: oynanabilir taşların varacağı kareler
    if (mine && t.phase === 'move')
      t.lg.forEach(([, nr]) => {
        const [rr, cc] = nr >= 40 ? HOME[seat][nr - 40] : PATH[abs(seat, nr)];
        const key = rr + ',' + cc;
        cells[key] = { ...(cells[key] || {}), tgt: 1 };
      });
    cells['5,5'] = { cls: 'ctr' };
    for (const q of t.ps) {
      const s = t.seat[q];
      t.pc[s].forEach((r, k) => {
        const [rr, cc] = r < 0 ? BASE[s][k] : r >= 40 ? HOME[s][r - 40] : PATH[abs(s, r)];
        const key = rr + ',' + cc;
        cells[key] = { ...(cells[key] || {}), pc: { col: COL[s], q, k, can: q === me && movable.includes(k) } };
      });
    }
    const curCol = COL[t.seat[cur]];
    let h = `<div class="kz-head" style="--c:${curCol}">${
      t.winner
        ? `<b>🏆 ${esc(v.name(t.winner))} kazandı!</b>`
        : `<span class="kz-turn">${v.av(cur)} <b>${esc(v.name(cur))}</b><small>${mine ? (t.phase === 'roll' ? 'zar at' : 'taşını seç') : 'oynuyor'}</small></span><span class="dice roll" data-k="${t.rollAt || 0}">${t.die ? die(t.die) : ''}</span>`
    }</div><div class="small center muted kz-log">${t.log || '&nbsp;'}</div>`;
    h += `<div class="ludo" style="--turn:${curCol}">${range(121)
      .map(i => {
        const r = Math.floor(i / 11),
          c = i % 11,
          x = cells[r + ',' + c];
        if (!x) return '<i></i>';
        return `<b class="${x.cls || ''} ${x.tgt ? 'tgt' : ''}" style="${x.col ? `--c:${x.col}` : ''}">${x.pc ? `<button class="lp ${x.pc.can ? 'can' : ''}" data-k="${x.pc.q}-${x.pc.k}" style="--p:${x.pc.col}" ${x.pc.can ? A({ t: 'g', x: 'mv', k: x.pc.k }) : ''}>${v.av(x.pc.q)}</button>` : ''}</b>`;
      })
      .join('')}</div>`;
    h += `<div class="kz-seats">${t.ps
      .map(q => {
        const pcs = t.pc[t.seat[q]];
        const home = pcs.filter(r => r >= 40).length,
          out = pcs.filter(r => r >= 0 && r < 40).length;
        return `<div class="kz-seat ${q === cur ? 'cur' : ''}" style="--c:${COL[t.seat[q]]}">${v.av(q)}<b>${esc(v.name(q))}</b><small>${home}/4 evde${out ? `, ${out} yolda` : ''}</small></div>`;
      })
      .join('')}</div>`;
    if (mine && t.phase === 'roll') h += `<button class="btn big" ${A({ t: 'g', x: 'roll' })}>🎲 Zar at</button>`;
    if (mine && t.phase === 'move')
      h += `<div class="center small">Parlayan taşına dokun. Noktalı kareler varacağı yerler.</div>`;
    return h;
  },
});
