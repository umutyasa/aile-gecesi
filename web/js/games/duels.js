import { A, chip, duel } from './common.js';
import { esc, shuffle, range } from '../util.js';

const turnLine = (m, v) =>
  `<div class="center">${m.win ? '' : `Sıra: ${chip(v, m.p[m.t])}${m.p[m.t] === v.me ? ' <b class="ok">(sen)</b>' : ''}`}</div>`;

/* ───────── XOX ───────── */
const L3 = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];
export const xox = duel({
  id: 'xox',
  ongor: (g, a) => a.x === 'mv',
  bot: (m, me, lvl) => BOT.xox(m, me, lvl),
  name: 'XOX',
  icon: '❌',
  badge: 'XOX Ustası',
  desc: 'Klasik üçlü. 3+ kişide turnuva olur, şampiyon çıkar.',
  init2: () => ({ b: Array(9).fill(0), t: 0 }),
  act2(m, p, a) {
    if (a.x !== 'mv' || m.p[m.t] !== p || m.b[a.i] !== 0) return;
    m.b[a.i] = m.t + 1;
    const l = L3.find(l => l.every(i => m.b[i] === m.t + 1));
    if (l) {
      m.line = l;
      m.win = p;
    } else if (m.b.every(Boolean)) m.win = 'draw';
    else m.t = 1 - m.t;
  },
  view2(m, v) {
    const mine = m.p[m.t] === v.me && !m.win;
    return (
      turnLine(m, v) +
      `<div class="xox">${m.b.map((c, i) => `<button class="cell ${m.line?.includes(i) ? 'wl' : ''} ${c === 1 ? 'x' : c === 2 ? 'o' : ''}" ${mine && !c ? A({ t: 'g', x: 'mv', i }) : ''}>${c === 1 ? '✕' : c === 2 ? '◯' : ''}</button>`).join('')}</div><div class="center small">${v.av(m.p[0])} ✕ · ${v.av(m.p[1])} ◯</div>`
    );
  },
});

/* ───────── DÖRT TAŞ ───────── */
export const dort = duel({
  id: 'dort',
  ongor: (g, a) => a.x === 'mv',
  bot: (m, me, lvl) => BOT.dort(m, me, lvl),
  name: 'Dört Taş',
  icon: '🔴',
  badge: 'Dört Taş Ustası',
  desc: 'Taşı bırak, aynı renkten 4 tanesini yan yana getir.',
  init2: () => ({ b: Array(42).fill(0), t: 0, lastI: -1 }),
  act2(m, p, a) {
    if (a.x !== 'mv' || m.p[m.t] !== p || !(Number.isInteger(a.c) && a.c >= 0 && a.c < 7)) return;
    let i = -1;
    for (let r = 5; r >= 0; r--)
      if (!m.b[r * 7 + a.c]) {
        i = r * 7 + a.c;
        break;
      }
    if (i < 0) return;
    const me = m.t + 1;
    m.b[i] = me;
    m.lastI = i;
    const R = Math.floor(i / 7),
      C = i % 7;
    for (const [dr, dc] of [
      [0, 1],
      [1, 0],
      [1, 1],
      [1, -1],
    ]) {
      const line = [i];
      for (const s of [1, -1]) {
        let r = R + dr * s,
          c = C + dc * s;
        while (r >= 0 && r < 6 && c >= 0 && c < 7 && m.b[r * 7 + c] === me) {
          line.push(r * 7 + c);
          r += dr * s;
          c += dc * s;
        }
      }
      if (line.length >= 4) {
        m.line = line;
        m.win = p;
        return;
      }
    }
    if (m.b.every(Boolean)) m.win = 'draw';
    else m.t = 1 - m.t;
  },
  view2(m, v) {
    const mine = m.p[m.t] === v.me && !m.win;
    return (
      turnLine(m, v) +
      `<div class="c4">${range(7)
        .map(
          c =>
            `<button class="c4col" ${mine ? A({ t: 'g', x: 'mv', c }) : ''}>${range(6)
              .map(r => {
                const i = r * 7 + c,
                  x = m.b[i];
                return `<i class="${x === 1 ? 'r' : x === 2 ? 'y' : ''} ${m.line?.includes(i) ? 'wl' : ''} ${i === m.lastI ? 'last' : ''}"></i>`;
              })
              .join('')}</button>`,
        )
        .join('')}</div><div class="center small">${v.av(m.p[0])} 🔴 · ${v.av(m.p[1])} 🟡</div>`
    );
  },
});

/* ───────── TAŞ KAĞIT MAKAS ───────── */
const TKM = { t: '✊', k: '✋', m: '✌️' },
  BEATS = { t: 'm', k: 't', m: 'k' };
export const tkm = duel({
  id: 'tkm',
  bot: (m, me, lvl) => BOT.tkm(m, me, lvl),
  name: 'Taş Kağıt Makas',
  icon: '✊',
  badge: 'Makas Eli',
  desc: 'İki galibiyete ilk ulaşan maçı alır. Herkes turnuvada!',
  init2: () => ({ ch: {}, w: [0, 0], hist: [] }),
  act2(m, p, a) {
    if (a.x !== 'ch' || m.rev || m.ch[p] || !TKM[a.c]) return;
    m.ch[p] = a.c;
    if (m.ch[m.p[0]] && m.ch[m.p[1]]) {
      const [x, y] = [m.ch[m.p[0]], m.ch[m.p[1]]];
      const r = x === y ? -1 : BEATS[x] === y ? 0 : 1;
      if (r >= 0) m.w[r]++;
      m.hist.push([x, y, r]);
      m.rev = Date.now();
      if (m.w[0] >= 2) m.win = m.p[0];
      else if (m.w[1] >= 2) m.win = m.p[1];
    }
  },
  tick2(m) {
    if (m.rev && !m.win && Date.now() - m.rev > 2200) {
      m.rev = 0;
      m.ch = {};
    }
  },
  view2(m, v) {
    const me = v.me,
      last = m.hist.at(-1);
    let h = `<div class="center big">${v.av(m.p[0])} ${m.w[0]} - ${m.w[1]} ${v.av(m.p[1])}</div>`;
    if (m.rev && last)
      h += `<div class="tkm pop"><span>${TKM[last[0]]}</span><b>${last[2] < 0 ? '=' : 'vs'}</b><span>${TKM[last[1]]}</span></div><div class="center">${last[2] < 0 ? 'Berabere!' : `${chip(v, m.p[last[2]])} aldı!`}</div>`;
    else if (m.p.includes(me) && !m.win)
      h += m.ch[me]
        ? `<div class="card center">Seçimin: ${TKM[m.ch[me]]} · Rakip bekleniyor…</div>`
        : `<div class="tkm-btns">${Object.entries(TKM)
            .map(([k, e]) => `<button ${A({ t: 'g', x: 'ch', c: k })}>${e}</button>`)
            .join('')}</div>`;
    else h += `<div class="card center">${m.p.map(p => `${v.av(p)} ${m.ch[p] ? '✔️' : '🤔'}`).join(' · ')}</div>`;
    return h;
  },
});

/* ───────── HAFIZA ───────── */
const MEM = ['🍎', '🐶', '🚗', '⚽', '🌙', '🎈', '🍕', '🦋', '🎸', '🐢', '🍉', '🚀'];
export const hafiza = duel({
  id: 'hafiza',
  bot: (m, me, lvl) => BOT.hafiza(m, me, lvl),
  name: 'Hafıza',
  icon: '🃏',
  badge: 'Fil Hafızası',
  desc: 'Kartları çevir, eşleri bul. Bulursan tekrar oynarsın.',
  init2: () => {
    const set = shuffle(MEM).slice(0, 8);
    return { cards: shuffle([...set, ...set]), open: [], got: {}, t: 0, sc: [0, 0] };
  },
  act2(m, p, a) {
    if (
      a.x !== 'flip' ||
      m.p[m.t] !== p ||
      !Number.isInteger(a.i) ||
      !m.cards[a.i] ||
      m.hide ||
      m.got[a.i] !== undefined ||
      m.open.includes(a.i) ||
      m.open.length >= 2
    )
      return;
    m.open.push(a.i);
    if (m.open.length === 2) {
      const [x, y] = m.open;
      if (m.cards[x] === m.cards[y]) {
        m.got[x] = m.got[y] = m.t;
        m.sc[m.t]++;
        m.open = [];
        if (Object.keys(m.got).length === 16) m.win = m.sc[0] > m.sc[1] ? m.p[0] : m.sc[1] > m.sc[0] ? m.p[1] : 'draw';
      } else m.hide = Date.now();
    }
  },
  tick2(m) {
    if (m.hide && Date.now() - m.hide > 1300) {
      m.hide = 0;
      m.open = [];
      m.t = 1 - m.t;
    }
  },
  view2(m, v) {
    const mine = m.p[m.t] === v.me && !m.win && !m.hide;
    return (
      `<div class="center">${v.av(m.p[0])} ${m.sc[0]} - ${m.sc[1]} ${v.av(m.p[1])}</div>` +
      turnLine(m, v) +
      `<div class="mem">${m.cards
        .map((c, i) => {
          const up = m.open.includes(i) || m.got[i] !== undefined;
          return `<button class="mc ${up ? 'up' : ''} ${m.got[i] !== undefined ? 'got g' + m.got[i] : ''}" ${mine && !up ? A({ t: 'g', x: 'flip', i }) : ''}>${up ? c : '❓'}</button>`;
        })
        .join('')}</div>`
    );
  },
});

/* ───────── AMİRAL BATTI ───────── */
const N = 8,
  SHIPS = [4, 3, 3, 2, 2];
function placeShips() {
  const occ = Array(N * N).fill(-1);
  SHIPS.forEach((len, si) => {
    for (let t = 0; t < 500; t++) {
      const hor = Math.random() < 0.5,
        r = Math.floor(Math.random() * (hor ? N : N - len + 1)),
        c = Math.floor(Math.random() * (hor ? N - len + 1 : N));
      const cells = range(len).map(k => (hor ? r * N + c + k : (r + k) * N + c));
      const near = cells.some(i => {
        const R = Math.floor(i / N),
          C = i % N;
        for (let dr = -1; dr <= 1; dr++)
          for (let dc = -1; dc <= 1; dc++) {
            const rr = R + dr,
              cc = C + dc;
            if (rr >= 0 && rr < N && cc >= 0 && cc < N && occ[rr * N + cc] >= 0) return true;
          }
        return false;
      });
      if (!near) {
        cells.forEach(i => (occ[i] = si));
        break;
      }
    }
  });
  return occ;
}
const sunkAll = (occ, shots) => occ.every((s, i) => s < 0 || shots[i]);
const shipSunk = (occ, shots, si) => occ.every((s, i) => s !== si || shots[i]);
// rakibin telefonuna gemilerin yeri gitmez: 99 batmış, 50 yalnız isabet (bkz. gizle.js)
const batti = (occ, shots, i) => occ[i] === 99 || (occ[i] < 50 && shipSunk(occ, shots, occ[i]));
export const amiral = duel({
  id: 'amiral',
  bot: (m, me, lvl) => BOT.amiral(m, me, lvl),
  name: 'Amiral Battı',
  icon: '🚢',
  badge: 'Amiral',
  desc: 'Gemilerini yerleştir, rakibin filosunu batır.',
  init2: () => ({ occ: [placeShips(), placeShips()], shots: [{}, {}], ready: [0, 0], t: 0, last: null }),
  act2(m, p, a) {
    const me = m.p.indexOf(p);
    if (a.x === 'shuffle' && !m.ready[me]) {
      m.occ[me] = placeShips();
      return;
    }
    if (a.x === 'ready') {
      m.ready[me] = 1;
      return;
    }
    if (a.x === 'fire' && m.ready[0] && m.ready[1] && me === m.t) {
      const op = 1 - me,
        s = m.shots[op];
      if (s[a.i] || !Number.isInteger(a.i) || a.i < 0 || a.i >= N * N) return;
      s[a.i] = 1;
      const hit = m.occ[op][a.i] >= 0;
      m.last = { by: me, i: a.i, hit, sunk: hit && shipSunk(m.occ[op], s, m.occ[op][a.i]) };
      if (hit && sunkAll(m.occ[op], s)) {
        m.win = p;
        return;
      }
      if (!hit) m.t = op;
    }
  },
  view2(m, v) {
    const me = m.p.indexOf(v.me);
    const grid = (side, own, clickable) =>
      `<div class="bs">${range(N * N)
        .map(i => {
          const sh = m.occ[side][i] >= 0,
            shot = m.shots[side][i];
          const cls = shot
            ? sh
              ? 'hit' + (batti(m.occ[side], m.shots[side], i) ? ' sunk' : '')
              : 'miss'
            : own && sh
              ? 'ship'
              : '';
          return `<button class="${cls}" ${clickable && !shot ? A({ t: 'g', x: 'fire', i }) : ''}>${shot ? (sh ? '💥' : '·') : ''}</button>`;
        })
        .join('')}</div>`;
    if (!(m.ready[0] && m.ready[1])) {
      if (me < 0)
        return `<div class="card center">Kaptanlar gemilerini yerleştiriyor… ${m.p.map((p, i) => `${v.av(p)} ${m.ready[i] ? '✔️' : '⏳'}`).join(' ')}</div>`;
      return `<div class="center">Filon: ${SHIPS.join(', ')} uzunlukta gemiler</div>${grid(me, true, false)}${m.ready[me] ? '<div class="card center">Rakip bekleniyor…</div>' : `<div class="row"><button class="btn ghost" ${A({ t: 'g', x: 'shuffle' })}>🔀 Karıştır</button><button class="btn" ${A({ t: 'g', x: 'ready' })}>✔️ Hazırım</button></div>`}`;
    }
    const lastTxt = m.last
      ? `<div class="center small">${m.last.hit ? (m.last.sunk ? '💥 BATTI!' : '🔥 İsabet!') : '💦 Karavana'}</div>`
      : '';
    if (me < 0)
      return (
        turnLine(m, v) +
        lastTxt +
        `<div class="grid2"><div>${chip(v, m.p[0])}${grid(0, false, false)}</div><div>${chip(v, m.p[1])}${grid(1, false, false)}</div></div>`
      );
    return (
      turnLine(m, v) +
      lastTxt +
      `<div class="small center">Rakip denizi (ateş et)</div>${grid(1 - me, false, me === m.t && !m.win)}<div class="small center">Senin filon</div><div class="mini">${grid(me, true, false)}</div>`
    );
  },
});

/* ───────── DAMA (Türk daması) ───────── */
const D = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];
const inB = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
// taş: 1/2 = beyaz/siyah adam, 3/4 = beyaz/siyah dama
const side = x => (x === 1 || x === 3 ? 0 : x === 2 || x === 4 ? 1 : -1);
const king = x => x >= 3;
const fwd = s => (s === 0 ? -1 : 1); // beyaz yukarı gider
function caps(b, i) {
  const x = b[i],
    s = side(x),
    R = Math.floor(i / 8),
    C = i % 8,
    out = [];
  for (const [dr, dc] of D) {
    if (!king(x) && dr === -fwd(s)) continue;
    if (king(x)) {
      let r = R + dr,
        c = C + dc;
      while (inB(r, c) && !b[r * 8 + c]) {
        r += dr;
        c += dc;
      }
      if (inB(r, c) && side(b[r * 8 + c]) === 1 - s) {
        const ov = r * 8 + c;
        r += dr;
        c += dc;
        while (inB(r, c) && !b[r * 8 + c]) {
          out.push([r * 8 + c, ov]);
          r += dr;
          c += dc;
        }
      }
    } else {
      const r1 = R + dr,
        c1 = C + dc,
        r2 = R + 2 * dr,
        c2 = C + 2 * dc;
      if (inB(r2, c2) && side(b[r1 * 8 + c1]) === 1 - s && !b[r2 * 8 + c2]) out.push([r2 * 8 + c2, r1 * 8 + c1]);
    }
  }
  return out;
}
function maxChain(b, i) {
  let best = 0;
  for (const [to, ov] of caps(b, i)) {
    const nb = b.slice();
    nb[to] = nb[i];
    nb[i] = 0;
    nb[ov] = 0;
    best = Math.max(best, 1 + maxChain(nb, to));
  }
  return best;
}
function legal(b, s, only = null) {
  const pcs = only !== null ? [only] : range(64).filter(i => side(b[i]) === s);
  let mx = 0;
  const capMoves = [];
  for (const i of pcs)
    for (const [to, ov] of caps(b, i)) {
      const nb = b.slice();
      nb[to] = nb[i];
      nb[i] = 0;
      nb[ov] = 0;
      const n = 1 + maxChain(nb, to);
      if (n > mx) {
        mx = n;
        capMoves.length = 0;
      }
      if (n === mx) capMoves.push({ f: i, to, ov });
    }
  if (mx > 0) return capMoves;
  if (only !== null) return [];
  const mv = [];
  for (const i of pcs) {
    const x = b[i],
      R = Math.floor(i / 8),
      C = i % 8;
    for (const [dr, dc] of D) {
      if (!king(x) && dr === -fwd(s)) continue;
      let r = R + dr,
        c = C + dc;
      while (inB(r, c) && !b[r * 8 + c]) {
        mv.push({ f: i, to: r * 8 + c });
        if (!king(x)) break;
        r += dr;
        c += dc;
      }
    }
  }
  return mv;
}
export const dama = duel({
  id: 'dama',
  ongor: (g, a) => a.x === 'mv',
  bot: (m, me, lvl) => BOT.dama(m, me, lvl),
  name: 'Dama',
  icon: '⚫',
  badge: 'Dama Ustası',
  desc: 'Türk daması: düz ve yana gidilir, alma zorunlu, en çok alan hamle seçilir.',
  init2: () => {
    const b = Array(64).fill(0);
    for (let i = 8; i < 24; i++) b[i] = 2;
    for (let i = 40; i < 56; i++) b[i] = 1;
    return { b, t: 0, chain: null, quiet: 0, last: null };
  },
  act2(m, p, a) {
    if (a.x !== 'mv' || m.p[m.t] !== p) return;
    const s = m.t,
      mv = legal(m.b, s, m.chain).find(x => x.f === a.f && x.to === a.to);
    if (!mv) return;
    m.b[mv.to] = m.b[mv.f];
    m.b[mv.f] = 0;
    m.last = [mv.f, mv.to];
    m.lastOv = mv.ov ?? null;
    if (mv.ov !== undefined) {
      m.b[mv.ov] = 0;
      m.quiet = 0;
      if (legal(m.b, s, mv.to).some(x => x.ov !== undefined)) {
        m.chain = mv.to;
        return;
      }
    } else m.quiet++;
    m.chain = null;
    const R = Math.floor(mv.to / 8);
    if ((s === 0 && R === 0 && m.b[mv.to] === 1) || (s === 1 && R === 7 && m.b[mv.to] === 2)) m.b[mv.to] += 2;
    const op = 1 - s;
    if (!m.b.some(x => side(x) === op) || !legal(m.b, op).length) {
      m.win = p;
      return;
    }
    if (m.quiet >= 80) {
      m.win = 'draw';
      return;
    }
    m.t = op;
  },
  view2(m, v) {
    const me = m.p.indexOf(v.me),
      mine = me === m.t && !m.win;
    const mv = mine ? legal(m.b, m.t, m.chain) : [];
    const flip = me === 1;
    const order = flip ? range(64).reverse() : range(64);
    const from = [...new Set(mv.map(x => x.f))];
    const left = s2 => m.b.filter(x => x && side(x) === s2).length;
    // her oyuncunun aldığı taşlar: rakibin eksik taşları
    const tray = s2 => {
      const lost = 16 - left(1 - s2);
      return `<div class="dm-tray ${m.t === s2 && !m.win ? 'cur' : ''}">${v.av(m.p[s2])}<b>${esc(v.name(m.p[s2]))}</b><span class="dm-caps">${Array.from({ length: lost }, () => `<i class="pc ${s2 ? 'w' : 'b'}"></i>`).join('')}</span><small>${lost} aldı</small></div>`;
    };
    const top = flip ? 0 : 1,
      bot = 1 - top;
    return (
      turnLine(m, v) +
      (mv.some(x => x.ov !== undefined) && mine
        ? `<div class="center small warn">${m.chain !== null ? 'Almaya devam et!' : 'Alma zorunlu!'}</div>`
        : '') +
      tray(top) +
      `<div class="dama ${m.t ? 'tb' : 'tw'}" data-dama="${esc(JSON.stringify(mv))}">${order
        .map(i => {
          const x = m.b[i];
          return `<button data-i="${i}" class="${(Math.floor(i / 8) + i) % 2 ? 'dk' : 'lt'} ${m.last?.includes(i) ? 'last' : ''} ${from.includes(i) ? 'can' : ''} ${m.lastOv === i ? 'ov' : ''}">${x ? `<i class="pc ${side(x) ? 'b' : 'w'} ${king(x) ? 'k' : ''}" data-k="p${i}"></i>` : ''}</button>`;
        })
        .join('')}</div>` +
      tray(bot)
    );
  },
  mount(root, v, send) {
    const el = root.querySelector('[data-dama]');
    if (!el) return;
    const mv = JSON.parse(el.dataset.dama || '[]');
    let sel = null;
    const mark = () =>
      el.querySelectorAll('button').forEach(x => {
        const j = +x.dataset.i;
        x.classList.toggle('sel', j === sel);
        x.classList.toggle('dest', sel !== null && mv.some(m => m.f === sel && m.to === j));
      });
    // tek oynanabilir taş varsa (ya da zincirleme almada) kendiliğinden seçili gelsin
    const fs = [...new Set(mv.map(x => x.f))];
    if (fs.length === 1) {
      sel = fs[0];
      mark();
    }
    el.querySelectorAll('button').forEach(
      b =>
        (b.onclick = () => {
          const i = +b.dataset.i;
          if (sel !== null) {
            const m = mv.find(x => x.f === sel && x.to === i);
            if (m) {
              send({ t: 'g', x: 'mv', f: sel, to: i });
              sel = null;
              return;
            }
          }
          sel = mv.some(x => x.f === i) ? i : null;
          el.querySelectorAll('button').forEach(x => {
            const j = +x.dataset.i;
            x.classList.toggle('sel', j === sel);
            x.classList.toggle('dest', sel !== null && mv.some(m => m.f === sel && m.to === j));
          });
        }),
    );
    const forced = [...new Set(mv.map(x => x.f))];
    if (forced.length === 1 && mv[0]?.ov !== undefined) el.querySelector(`[data-i="${forced[0]}"]`)?.click();
  },
});

/* ───────── BİLGİSAYAR RAKİPLER ───────── */
const winLine = (b, v) => L3.find(l => l.every(i => b[i] === v));
function minimax(b, me, turn) {
  const w1 = winLine(b, me + 1),
    w2 = winLine(b, 2 - me);
  if (w1) return 10;
  if (w2) return -10;
  if (b.every(Boolean)) return 0;
  let best = turn === me ? -99 : 99;
  for (let i = 0; i < 9; i++)
    if (!b[i]) {
      b[i] = turn + 1;
      const v = minimax(b, me, 1 - turn);
      b[i] = 0;
      best = turn === me ? Math.max(best, v) : Math.min(best, v);
    }
  return best;
}
function c4Drop(b, c) {
  for (let r = 5; r >= 0; r--) if (!b[r * 7 + c]) return r * 7 + c;
  return -1;
}
function c4Wins(b, i, v) {
  const R = Math.floor(i / 7),
    C = i % 7;
  return [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ].some(([dr, dc]) => {
    let n = 1;
    for (const s of [1, -1]) {
      let r = R + dr * s,
        c = C + dc * s;
      while (r >= 0 && r < 6 && c >= 0 && c < 7 && b[r * 7 + c] === v) {
        n++;
        r += dr * s;
        c += dc * s;
      }
    }
    return n >= 4;
  });
}
// Seviye: 1 Kolay, 2 Orta, 3 Zor
const RAND = a => a[Math.floor(Math.random() * a.length)];
function c4Score(b, my) {
  // basit konum puanı: merkez sütun + 2/3'lü açık diziler
  let sc = 0;
  for (let r = 0; r < 6; r++) if (b[r * 7 + 3] === my) sc += 3;
  const lines = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < 6; r++)
    for (let c = 0; c < 7; c++)
      for (const [dr, dc] of lines) {
        const cells = [0, 1, 2, 3].map(k => [r + dr * k, c + dc * k]);
        if (cells.some(([rr, cc]) => rr < 0 || rr > 5 || cc < 0 || cc > 6)) continue;
        const v = cells.map(([rr, cc]) => b[rr * 7 + cc]);
        const mine = v.filter(x => x === my).length,
          theirs = v.filter(x => x && x !== my).length;
        if (theirs === 0) sc += [0, 1, 4, 20, 1000][mine];
        if (mine === 0) sc -= [0, 1, 5, 25, 1000][theirs];
      }
  return sc;
}
function c4Minimax(b, depth, my, turn, alpha, beta) {
  const cols = [3, 2, 4, 1, 5, 0, 6].filter(c => c4Drop(b, c) >= 0);
  if (!depth || !cols.length) return c4Score(b, my);
  let best = turn === my ? -Infinity : Infinity;
  for (const c of cols) {
    const i = c4Drop(b, c);
    b[i] = turn;
    const v = c4Wins(b, i, turn)
      ? turn === my
        ? 1e6 + depth
        : -1e6 - depth
      : c4Minimax(b, depth - 1, my, 3 - turn, alpha, beta);
    b[i] = 0;
    if (turn === my) {
      best = Math.max(best, v);
      alpha = Math.max(alpha, v);
    } else {
      best = Math.min(best, v);
      beta = Math.min(beta, v);
    }
    if (beta <= alpha) break;
  }
  return best;
}
const BOT = {
  xox(m, me, lvl = 2) {
    if (m.t !== me) return null;
    const free = m.b.map((x, i) => (x ? -1 : i)).filter(i => i >= 0);
    if (Math.random() < [0, 0.55, 0.15, 0][lvl]) return { x: 'mv', i: RAND(free) };
    let best = -99,
      pick = free[0];
    for (const i of shuffle(free)) {
      m.b[i] = me + 1;
      const v = minimax(m.b, me, 1 - me);
      m.b[i] = 0;
      if (v > best) {
        best = v;
        pick = i;
      }
    }
    return { x: 'mv', i: pick };
  },
  dort(m, me, lvl = 2) {
    if (m.t !== me) return null;
    const cols = range(7).filter(c => c4Drop(m.b, c) >= 0),
      my = me + 1,
      op = 2 - me;
    if (lvl === 1 && Math.random() < 0.5) return { x: 'mv', c: RAND(cols) };
    for (const c of cols) if (c4Wins(m.b, c4Drop(m.b, c), my)) return { x: 'mv', c };
    for (const c of cols) if (c4Wins(m.b, c4Drop(m.b, c), op)) return { x: 'mv', c };
    if (lvl === 3) {
      let best = -Infinity,
        pick = cols[0];
      for (const c of [3, 2, 4, 1, 5, 0, 6].filter(x => cols.includes(x))) {
        const i = c4Drop(m.b, c);
        m.b[i] = my;
        const v = c4Minimax(m.b, 4, my, op, -Infinity, Infinity);
        m.b[i] = 0;
        if (v > best) {
          best = v;
          pick = c;
        }
      }
      return { x: 'mv', c: pick };
    }
    const safe = cols.filter(c => {
      const i = c4Drop(m.b, c);
      m.b[i] = my;
      const above = c4Drop(m.b, c);
      const bad = above >= 0 && c4Wins(m.b, above, op);
      m.b[i] = 0;
      return !bad;
    });
    const pool = safe.length ? safe : cols;
    return { x: 'mv', c: pool.sort((a, b) => Math.abs(3 - a) - Math.abs(3 - b) + (Math.random() - 0.5) * 2)[0] };
  },
  tkm(m, me, lvl = 2) {
    if (m.ch[m.p[me]] || m.rev) return null;
    // Zor: rakibin son seçimlerine göre tahmin (insanlar kazandığı hamleyi tekrarlama eğilimindedir)
    const op = 1 - me,
      hist = m.hist || [];
    // hep aynı kuralla oynarsa iki zor bilgisayar sonsuza dek berabere kalır, insan da ezberler
    if (lvl === 3 && hist.length && Math.random() < 0.7) {
      const last = hist.at(-1)[op],
        beat = { t: 'k', k: 'm', m: 't' };
      return { x: 'ch', c: beat[last] };
    }
    return { x: 'ch', c: RAND(['t', 'k', 'm']) };
  },
  hafiza(m, me, lvl = 2) {
    if (m.t !== me || m.hide || m.win) return null;
    const seen = (m.seen ||= {});
    m.open.forEach(i => (seen[i] = m.cards[i]));
    const recall = [0, 0.35, 0.75, 1][lvl];
    const closed = range(16).filter(i => m.got[i] === undefined && !m.open.includes(i));
    const known = closed.filter(i => seen[i] && Math.random() < recall);
    if (m.open.length === 1) {
      const want = m.cards[m.open[0]];
      const hit = known.find(i => seen[i] === want);
      return { x: 'flip', i: hit ?? RAND(closed.filter(i => !seen[i]).length ? closed.filter(i => !seen[i]) : closed) };
    }
    for (const i of known) for (const j of known) if (i < j && seen[i] === seen[j]) return { x: 'flip', i };
    const unknown = closed.filter(i => !seen[i]);
    return { x: 'flip', i: RAND(unknown.length ? unknown : closed) };
  },
  amiral(m, me, lvl = 2) {
    if (!m.ready[me]) return { x: 'ready' };
    if (!(m.ready[0] && m.ready[1]) || m.t !== me) return null;
    const op = 1 - me,
      s = m.shots[op];
    const open = range(N * N).filter(i => !s[i]);
    if (lvl === 1) return { x: 'fire', i: RAND(open) };
    const hits = range(N * N).filter(i => s[i] && m.occ[op][i] >= 0 && !shipSunk(m.occ[op], s, m.occ[op][i]));
    let cand = [];
    for (const h of hits) {
      const r = Math.floor(h / N),
        c = h % N;
      for (const [dr, dc] of [
        [0, 1],
        [1, 0],
        [0, -1],
        [-1, 0],
      ]) {
        const rr = r + dr,
          cc = c + dc;
        if (rr >= 0 && rr < N && cc >= 0 && cc < N && !s[rr * N + cc]) cand.push(rr * N + cc);
      }
    }
    if (lvl === 3 && hits.length >= 2) {
      // aynı hat üzerindeki isabetleri uzat
      const line = cand.filter(i =>
        hits.some(
          h =>
            (Math.floor(h / N) === Math.floor(i / N) &&
              hits.some(h2 => h2 !== h && Math.floor(h2 / N) === Math.floor(h / N))) ||
            (h % N === i % N && hits.some(h2 => h2 !== h && h2 % N === h % N)),
        ),
      );
      if (line.length) cand = line;
    }
    const parity = open.filter(i => (Math.floor(i / N) + i) % 2 === 0);
    const pool = cand.length ? cand : parity.length ? parity : open;
    return { x: 'fire', i: RAND(pool) };
  },
  dama(m, me, lvl = 2) {
    if (m.t !== me) return null;
    const mv = legal(m.b, me, m.chain);
    if (!mv.length) return null;
    if (lvl === 1) {
      const x = RAND(mv);
      return { x: 'mv', f: x.f, to: x.to };
    }
    const promoRow = me === 0 ? 0 : 7;
    const score = x => {
      const b = m.b.slice();
      b[x.to] = b[x.f];
      b[x.f] = 0;
      if (x.ov !== undefined) b[x.ov] = 0;
      let sc = (x.ov !== undefined ? 5 : 0) + (Math.floor(x.to / 8) === promoRow ? 4 : 0);
      if (lvl === 3) {
        // rakibin cevabında kaç taş alabileceğini düş
        const reply = legal(b, 1 - me, null);
        const takes = reply.filter(r => r.ov !== undefined).length;
        sc -= takes ? 6 : 0;
        sc += (me === 0 ? 7 - Math.floor(x.to / 8) : Math.floor(x.to / 8)) * 0.2;
      }
      return sc + Math.random() * 0.5;
    };
    const best = mv.slice().sort((a, b) => score(b) - score(a))[0];
    return { x: 'mv', f: best.f, to: best.to };
  },
};
