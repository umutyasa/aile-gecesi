import { A } from './common.js';
import { tables } from './tables.js';
import { zar } from './zar.js';
import { olay } from './kart.js';
import { ses } from './secim.js';
import { azHareket, atla } from '../hareket.js';
import { esc } from '../util.js';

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
const abs = (seat, r) => (seat * 10 + r) % 40;
/** Taşın tahtadaki yeri: [satır, sütun]. r: -1 başlangıçta, 0-39 yolda, 40-43 evde */
const yer = (s, k, r) => (r < 0 ? BASE[s][k] : r >= 40 ? HOME[s][r - 40] : PATH[abs(s, r)]);
/** Duran tahta. c: köşelerin renkleri (oturanın rengi, boşsa gri) */
function tahta(c) {
  const daire = ([r, k], dolgu, cizgi = '#00000040', y = 4.1) =>
    `<circle cx="${k * 10 + 5}" cy="${r * 10 + 5}" r="${y}" fill="${dolgu}" stroke="${cizgi}" stroke-width=".7"/>`;
  const kose = [
    [1, 1],
    [1, 91],
    [91, 91],
    [91, 1],
  ].map(([y, x], s) => {
    const X = x > 50 ? 80 : 0,
      Y = y > 50 ? 80 : 0;
    return `<rect x="${X + 1 + (X ? 8 : 0)}" y="${Y + 1 + (Y ? 8 : 0)}" width="20" height="20" rx="5" fill="${c[s]}"/><rect x="${X + 1 + (X ? 8 : 0)}" y="${Y + 1 + (Y ? 8 : 0)}" width="20" height="20" rx="5" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".7"/>`;
  });
  return `<svg class="kz-zemin" viewBox="0 0 110 110" aria-hidden="true">${kose.join('')}${BASE.flatMap((b, s) => b.map(x => daire(x, '#00000038', '#ffffff59', 3.9))).join('')}<path d="M${PATH.map(([r, k]) => `${k * 10 + 5} ${r * 10 + 5}`).join('L')}Z" fill="none" stroke="#5a4326" stroke-opacity=".5" stroke-width="1.6"/>${PATH.map((x, i) => daire(x, i % 10 ? '#fffdf4' : c[i / 10], i % 10 ? '#5a4326' : '#fff')).join('')}${[0, 1, 2, 3].map(s => `<path d="${['M2.6 0 5.8 2 2.6 4Z', 'M0 2.6 2 5.8 4 2.6Z', 'M3.4 0 .2 2 3.4 4Z', 'M0 3.4 2 .2 4 3.4Z'][s]}" transform="translate(${PATH[s * 10][1] * 10 + 3} ${PATH[s * 10][0] * 10 + 3})" fill="#fff"/>`).join('')}${HOME.flatMap((h, s) => h.map(x => daire(x, c[s], '#fff'))).join('')}<circle cx="55" cy="55" r="4.6" fill="#5a4326"/><path d="M55 51.6l1 2.3 2.5.2-1.9 1.6.6 2.5-2.2-1.4-2.2 1.4.6-2.5-1.9-1.6 2.5-.2z" fill="#ffd985"/></svg>`;
}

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
      t.log = '';
      ctx.fx('sound', 'dice');
      ctx.mola(700);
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
      // ekran taşı bu bilgiyle kare kare yürütür
      const h = (t.son = { n: (t.son?.n || 0) + 1, s: seat, k, a: t.pc[seat][k], b: nr, zar: t.rollAt, kir: null });
      ctx.mola((h.a < 0 ? 350 : (nr - h.a) * ADIM) + 350);
      t.pc[seat][k] = nr;
      if (nr < 40) {
        const A_ = abs(seat, nr);
        for (const q of t.ps) {
          const s2 = t.seat[q];
          if (s2 === seat) continue;
          t.pc[s2].forEach((r, j) => {
            if (r >= 0 && r < 40 && abs(s2, r) === A_) {
              t.pc[s2][j] = -1;
              h.kir = [s2, j, r];
              t.log = `${ctx.name(p)} kırdı: kızma ${ctx.name(q)}!`;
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
        t.log = `${ctx.name(p)} 6 attı, bir daha oynuyor`;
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
  viewT(t, v, ti = 0) {
    const cur = t.ps[t.ti],
      me = v.me,
      mine = me === cur && !t.done,
      seat = t.seat[me],
      oyna = mine && t.phase === 'move';
    const renk = [0, 1, 2, 3].map(s => {
      const q = t.ps.find(q => t.seat[q] === s);
      return q ? v.col(q) : '#8b97a3';
    });
    const kon = ([r, k]) => `--x:${k};--y:${r}`;
    const tas = t.ps
      .flatMap(q => t.pc[t.seat[q]].map((r, k) => ({ q, k, r, s: t.seat[q] })))
      .sort((a, b) => yer(a.s, a.k, a.r)[0] - yer(b.s, b.k, b.r)[0]);
    const h = `<div class="orta kz"><div class="ludo" data-kizma="${ti}" data-son="${esc(JSON.stringify(t.son || null))}">${tahta(renk)}${
      oyna
        ? t.lg
            .map(
              ([k, nr]) => `<i class="kz-hedef" data-k="h${k}" style="${kon(yer(seat, k, nr))};--c:${v.col(me)}"></i>`,
            )
            .join('')
        : ''
    }${tas
      .map(({ q, k, r, s }) => {
        const can = oyna && q === me && t.lg.some(x => x[0] === k);
        return `<${can ? 'button' : 'span'} class="piyon ${can ? 'can' : ''}" data-k="${q}-${k}" data-u="kz${s}${k}" style="${kon(yer(s, k, r))};--c:${v.col(q)}" ${can ? A({ t: 'g', x: 'mv', k }) : ''}>${v.av(q)}</${can ? 'button' : 'span'}>`;
      })
      .join('')}</div>${olay(t.winner ? `${v.name(t.winner)} dört taşını da eve soktu!` : t.log)}</div>`;
    if (t.done) return h;
    return `${h}<div class="alt kz-alt">${zar(t.die || 6, t.rollAt || 0)}${
      mine && t.phase === 'roll'
        ? `<button class="btn big" ${A({ t: 'g', x: 'roll' })}>Zar at</button>`
        : `<p class="kz-yazi">${oyna ? 'Oynayacağın taşa dokun' : `${v.av(cur)} ${esc(v.name(cur))} oynuyor`}</p>`
    }</div>`;
  },
  mount(root) {
    for (const b of root.querySelectorAll('[data-kizma]')) {
      const h = JSON.parse(b.dataset.son),
        once = YUR[b.dataset.kizma];
      YUR[b.dataset.kizma] = h?.n || 0;
      if (!h || once === undefined || once === h.n || h.n < once || azHareket()) continue;
      yurut(b, h);
    }
  },
});

const ADIM = 150; // bir karelik adım (ms)
const YUR = {};
/** Taş kare kare zıplayarak gider; kırılan taş o vardıktan sonra başa döner */
function yurut(b, h) {
  const e = b.querySelector(`[data-u="kz${h.s}${h.k}"]`);
  if (!e) return;
  atla.add(e.dataset.u);
  const kare = b.clientWidth / 11,
    son = yer(h.s, h.k, h.b),
    fark = r => {
      const y = yer(h.s, h.k, r);
      return [(y[1] - son[1]) * kare, (y[0] - son[0]) * kare];
    };
  const yol = h.a < 0 ? [-1, 0] : Array.from({ length: h.b - h.a + 1 }, (_, i) => h.a + i),
    n = yol.length - 1,
    ms = h.a < 0 ? 350 : ADIM,
    // zar yuvarlanırken gelen tek seçenekli hamle, zar durunca başlar
    bekle = Date.now() - h.zar < 900 ? 620 : 0;
  const kf = [];
  yol.forEach((r, i) => {
    const [x, y] = fark(r);
    if (i) {
      const [a, c] = fark(yol[i - 1]);
      kf.push({
        offset: (i - 0.5) / n,
        transform: `translate(${(a + x) / 2}px,${(c + y) / 2 - kare * 0.5}px) scale(1.12)`,
      });
    }
    kf.push({ offset: i / n, transform: `translate(${x}px,${y}px)` });
  });
  e.style.zIndex = 5;
  e.animate(kf, { duration: ms * n, delay: bekle, fill: 'backwards', easing: 'linear' }).onfinish = () =>
    (e.style.zIndex = '');
  for (let i = 1; i <= n; i++) setTimeout(() => ses('adim'), bekle + ms * i - 20);
  if (!h.kir) return;
  const [s2, j, r] = h.kir,
    q = b.querySelector(`[data-u="kz${s2}${j}"]`);
  if (!q) return;
  atla.add(q.dataset.u);
  const ev = yer(s2, j, -1),
    y = yer(s2, j, r),
    dx = (y[1] - ev[1]) * kare,
    dy = (y[0] - ev[0]) * kare,
    varis = bekle + ms * n;
  setTimeout(() => ses('boom'), varis);
  q.style.zIndex = 6;
  q.animate(
    [
      { transform: `translate(${dx}px,${dy}px)` },
      { transform: `translate(${dx * 0.5}px,${dy * 0.5 - kare * 2}px) scale(1.5) rotate(300deg)`, offset: 0.5 },
      { transform: 'none' },
    ],
    { duration: 620, delay: varis, fill: 'backwards', easing: 'ease-in-out' },
  ).onfinish = () => (q.style.zIndex = '');
}
