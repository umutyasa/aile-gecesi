import { A } from './common.js';
import { tables } from './tables.js';
import { ZAR_SURE, zarlar } from './zar.js';
import { olay } from './kart.js';
import { ses } from './secim.js';
import { azHareket, atla, adimla } from '../hareket.js';
import { esc, BOYA } from '../util.js';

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
// köşe yuvaları: tahtadaki dört çukurun ortası
const [Y1, Y2] = [0.43, 2.07],
  yuva = (r, k) => [
    [r + Y1, k + Y1],
    [r + Y1, k + Y2],
    [r + Y2, k + Y1],
    [r + Y2, k + Y2],
  ];
const BASE = [yuva(0, 0), yuva(0, 7.5), yuva(7.5, 7.5), yuva(7.5, 0)];
const abs = (seat, r) => (seat * 10 + r) % 40;
/** Taşın tahtadaki yeri: [satır, sütun]. r: -1 başlangıçta, 0-39 yolda, 40-43 evde */
const yer = (s, k, r) => (r < 0 ? BASE[s][k] : r >= 40 ? HOME[s][r - 40] : PATH[abs(s, r)]);
/** Tahtanın boyası: ahşap tahta resmin kendisidir, oyuncuların renkleri üstüne çarpılarak basılır.
 *  c: köşelerin renkleri (oturanın rengi, boşsa gri) */
function tahta(c) {
  const daire = ([r, k], dolgu) => `<circle cx="${k * 10 + 5}" cy="${r * 10 + 5}" r="4.15" fill="${dolgu}"/>`;
  const kose = [
    [0, 0],
    [0, 75],
    [75, 75],
    [75, 0],
  ].map(([y, x], s) => {
    const delik = BASE[s]
      .map(([r, k]) => `M${k * 10 - 1.2} ${r * 10 + 5}a6.2 6.2 0 1 0 12.4 0a6.2 6.2 0 1 0 -12.4 0Z`)
      .join('');
    return `<path fill-rule="evenodd" d="M${x + 5} ${y}h25a5 5 0 0 1 5 5v25a5 5 0 0 1 -5 5h-25a5 5 0 0 1 -5 -5v-25a5 5 0 0 1 5 -5Z${delik}" fill="${c[s]}"/>`;
  });
  return `<div class="kz-zemin"></div><svg class="kz-boya" viewBox="0 0 110 110" aria-hidden="true">${kose.join('')}${[0, 1, 2, 3].map(s => daire(PATH[s * 10], c[s])).join('')}${HOME.flatMap((h, s) => h.map(x => daire(x, c[s]))).join('')}</svg><svg class="kz-ok" viewBox="0 0 110 110" aria-hidden="true">${[0, 1, 2, 3].map(s => `<path d="${['M2.6 0 5.8 2 2.6 4Z', 'M0 2.6 2 5.8 4 2.6Z', 'M3.4 0 .2 2 3.4 4Z', 'M0 3.4 2 .2 4 3.4Z'][s]}" transform="translate(${PATH[s * 10][1] * 10 + 3} ${PATH[s * 10][0] * 10 + 3})"/>`).join('')}</svg>`;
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
      ctx.mola(ZAR_SURE + 100);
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
    // tahta bana göre döner: kendi köşem hep sol alttadır
    const don = seat === undefined ? 0 : 3 - seat,
      ben = s => (s + don) % 4;
    const renk = [0, 1, 2, 3].map(s => {
      const q = t.ps.find(q => ben(t.seat[q]) === s);
      return q ? BOYA[v.no(q)] : '#a9a294';
    });
    const kon = ([r, k]) => `--x:${k};--y:${r}`;
    const tas = t.ps
      .flatMap(q => t.pc[t.seat[q]].map((r, k) => ({ q, k, r, s: t.seat[q] })))
      .sort((a, b) => yer(ben(a.s), a.k, a.r)[0] - yer(ben(b.s), b.k, b.r)[0]);
    const h = `<div class="orta kz"><div class="ludo" data-kizma="${ti}" data-don="${don}" data-son="${esc(JSON.stringify(t.son || null))}">${tahta(renk)}${
      oyna
        ? t.lg
            .map(
              ([k, nr]) =>
                `<i class="kz-hedef" data-k="h${k}" style="${kon(yer(ben(seat), k, nr))};--c:${v.col(me)}"></i>`,
            )
            .join('')
        : ''
    }${tas
      .map(({ q, k, r, s }) => {
        const can = oyna && q === me && t.lg.some(x => x[0] === k);
        return `<${can ? 'button' : 'span'} class="piyon ${can ? 'can' : ''}" data-k="${q}-${k}" data-u="kz${s}${k}" style="${kon(yer(ben(s), k, r))};--c:${v.col(q)}" ${can ? A({ t: 'g', x: 'mv', k }) : ''}><i class="uc u-kz${v.no(q)}"></i></${can ? 'button' : 'span'}>`;
      })
      .join('')}</div>${olay(t.winner ? `${v.name(t.winner)} dört taşını da eve soktu!` : t.log)}</div>`;
    if (t.done) return h;
    return `${h}<div class="alt kz-alt">${zarlar('kz' + ti, [t.die || 6], t.rollAt || 0)}${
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
      yurut(b, h, +b.dataset.don);
    }
  },
});

const ADIM = 150; // bir karelik adım (ms)
const YUR = {};
/** Taş kare kare zıplayarak gider; kırılan taş o vardıktan sonra başa döner */
function yurut(b, h, don) {
  const e = b.querySelector(`[data-u="kz${h.s}${h.k}"]`);
  if (!e) return;
  atla.add(e.dataset.u);
  const kare = b.clientWidth / 11,
    ben = (h.s + don) % 4,
    son = yer(ben, h.k, h.b),
    fark = r => {
      const y = yer(ben, h.k, r);
      return [(y[1] - son[1]) * kare, (y[0] - son[0]) * kare];
    };
  const yol = h.a < 0 ? [-1, 0] : Array.from({ length: h.b - h.a + 1 }, (_, i) => h.a + i),
    n = yol.length - 1,
    ms = h.a < 0 ? 350 : ADIM,
    // zar yuvarlanırken gelen tek seçenekli hamle, zar durunca başlar
    bekle = Date.now() - h.zar < ZAR_SURE + 200 ? ZAR_SURE : 0;
  adimla(e, yol.map(fark), { ms, bekle, zipla: kare * 0.5 });
  if (!h.kir) return;
  const [s2, j, r] = h.kir,
    q = b.querySelector(`[data-u="kz${s2}${j}"]`);
  if (!q) return;
  atla.add(q.dataset.u);
  const ev = yer((s2 + don) % 4, j, -1),
    y = yer((s2 + don) % 4, j, r),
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
