// Bilgisayar oyuncuları ve süresi dolan / bağlantısı kopan oyuncular için otomatik hamleler.
// waiting(g, ctx): şu an hamlesi beklenen oyuncular.
// auto(g, p, ctx, lvl): o oyuncu için hamle (ya da hamle listesi). lvl: 1 Kolay, 2 Orta, 3 Zor.
import { legalB } from './cards.js';
import { canPlay, val31 } from './cards2.js';
import { canFinish, isOkey, parse } from './okey.js';
import { BOARD } from './emlak.js';
import { shuffle } from '../util.js';

const rnd = a => a[Math.floor(Math.random() * a.length)];
const R13 = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const sut = c => c[0],
  rk = c => c.slice(1),
  rv = c => R13.indexOf(rk(c));
const WORDS = ['ELMA', 'ARMUT', 'KALEM', 'MASA', 'DENİZ', 'ŞEHİR', 'ASLAN', 'KİTAP'];
const isBotP = (ctx, p) => !!ctx?.S?.players?.[p]?.bot;
const lvlOf = (ctx, p) => ctx?.S?.players?.[p]?.lvl || 2;

export const AUTO = {
  /* ───────── masa oyunları (tables sarmalayıcısı, T sonekli) ───────── */
  kizma: {
    bots: true,
    waitingT: t => (t.winner ? [] : [t.ps[t.ti]]),
    autoT(t, p, lvl) {
      if (t.phase === 'roll') return { x: 'roll' };
      if (t.phase !== 'move' || !t.lg?.length) return null;
      if (lvl === 1) return { x: 'mv', k: rnd(t.lg)[0] };
      const seat = t.seat[p],
        abs = (s, r) => (s * 10 + r) % 40;
      const hits = nr =>
        nr < 40 &&
        t.ps.some(
          q => t.seat[q] !== seat && t.pc[t.seat[q]].some(r => r >= 0 && r < 40 && abs(t.seat[q], r) === abs(seat, nr)),
        );
      const threat = nr =>
        nr < 40 &&
        t.ps.some(
          q =>
            t.seat[q] !== seat &&
            t.pc[t.seat[q]].some(r => {
              if (r < 0 || r >= 40) return false;
              const d = (abs(seat, nr) - abs(t.seat[q], r) + 40) % 40;
              return d >= 1 && d <= 6;
            }),
        );
      const score = ([k, nr]) => {
        const r0 = t.pc[seat][k];
        let v = nr / 10;
        if (hits(nr)) v += 50;
        if (r0 < 0) v += 30;
        if (nr >= 40) v += 40;
        if (lvl === 3) {
          if (threat(nr)) v -= 25;
          if (r0 >= 0 && threat(r0) && !threat(nr)) v += 15;
        }
        return v;
      };
      return { x: 'mv', k: t.lg.slice().sort((a, b) => score(b) - score(a))[0][0] };
    },
  },
  pisti: {
    bots: true,
    waitingT: t => (t.final || !t.hands[t.ps[t.ti]]?.length ? [] : [t.ps[t.ti]]),
    autoT(t, p, lvl) {
      const h = t.hands[p],
        top = t.pile.at(-1);
      if (!h?.length) return null;
      if (lvl === 1 && Math.random() < 0.6) return { x: 'play', c: rnd(h) };
      const match = top && h.find(c => rk(c) === rk(top));
      if (match) return { x: 'play', c: match };
      const jack = h.find(c => rk(c) === 'J');
      if (jack && t.pile.length >= (lvl === 3 ? 4 : 3)) return { x: 'play', c: jack };
      const seen = {};
      if (lvl === 3)
        Object.values(t.cap)
          .flat()
          .forEach(c => (seen[rk(c)] = (seen[rk(c)] || 0) + 1));
      const val = c =>
        (['A', 'J'].includes(rk(c)) ? 5 : 0) +
        (c === 'C2' ? 6 : 0) +
        (c === 'D10' ? 8 : 0) +
        rv(c) / 20 -
        (lvl === 3 && !t.pile.length ? (seen[rk(c)] || 0) * 2 : 0);
      return { x: 'play', c: h.slice().sort((a, b) => val(a) - val(b))[0] };
    },
  },
  batak: {
    bots: true,
    waitingT: t =>
      t.phase === 'bid' ? [t.ps[t.bi]] : t.phase === 'koz' ? [t.bidder] : t.phase === 'play' ? [t.ps[t.ti]] : [],
    autoT(t, p, lvl) {
      const h = t.hands[p];
      if (lvl === 1) {
        if (t.phase === 'bid')
          return Math.random() < 0.25 && t.bid < 6 ? { x: 'bid', n: Math.max(4, t.bid + 1) } : { x: 'pass' };
        if (t.phase === 'koz') return { x: 'koz', s: rnd(['S', 'H', 'D', 'C']) };
        const lg1 = legalB(t, p);
        return lg1.length ? { x: 'play', c: rnd(lg1) } : null;
      }
      if (t.phase === 'bid') {
        const str = h.reduce((a, c) => a + ({ A: 1, K: 0.7, Q: 0.35 }[rk(c)] || 0), 0);
        const long = Math.max(...['S', 'H', 'D', 'C'].map(s => h.filter(c => sut(c) === s).length));
        const est = Math.round(str + Math.max(0, long - 3) * (lvl === 3 ? 1 : 0.8) - (lvl === 3 ? 0.3 : 0));
        const want = Math.max(4, t.bid + 1);
        return est >= want ? { x: 'bid', n: want } : { x: 'pass' };
      }
      if (t.phase === 'koz') {
        const cnt = s =>
          h.filter(c => sut(c) === s).length * 10 + h.filter(c => sut(c) === s).reduce((a, c) => a + rv(c), 0) / 10;
        return { x: 'koz', s: ['S', 'H', 'D', 'C'].sort((a, b) => cnt(b) - cnt(a))[0] };
      }
      const lg = legalB(t, p);
      if (!lg.length) return null;
      if (!t.trick.length) {
        if (lvl === 3) {
          const nonK = lg.filter(c => sut(c) !== t.koz);
          const pool = nonK.length ? nonK : lg;
          const len = s => h.filter(c => sut(c) === s).length;
          return { x: 'play', c: pool.slice().sort((a, b) => rv(b) - rv(a) + (len(sut(b)) - len(sut(a))) * 0.1)[0] };
        }
        return { x: 'play', c: lg.slice().sort((a, b) => rv(b) - rv(a))[0] };
      }
      const led = sut(t.trick[0].c),
        kz = t.trick.filter(x => sut(x.c) === t.koz);
      const best = kz.length
        ? Math.max(...kz.map(x => rv(x.c)))
        : Math.max(...t.trick.filter(x => sut(x.c) === led).map(x => rv(x.c)));
      const wins = lg.filter(c =>
        kz.length ? sut(c) === t.koz && rv(c) > best : sut(c) === t.koz || (sut(c) === led && rv(c) > best),
      );
      const sorted = (wins.length ? wins : lg).slice().sort((a, b) => rv(a) - rv(b));
      return { x: 'play', c: sorted[0] };
    },
  },
  okey: {
    bots: true,
    waitingT: t => (t.phase === 'play' ? [t.ps[t.ti]] : []),
    autoT(t, p, lvl) {
      const r = t.racks[p],
        ok = t.ok;
      const real = x => x[0] !== 'F' && isOkey(x, ok);
      const v = x => (x[0] === 'F' ? { c: ok.c, n: ok.n } : parse(x));
      const links = (x, list) => {
        if (real(x)) return 99;
        const a = v(x);
        return list
          .filter(y => y !== x && !real(y))
          .reduce((s, y) => {
            const b = v(y);
            return (
              s +
              (b.n === a.n && b.c !== a.c ? 2 : 0) +
              (b.c === a.c && Math.abs(b.n - a.n) <= 2 && b.n !== a.n ? 2 : 0) +
              (b.c === a.c && b.n === a.n ? 1 : 0)
            );
          }, 0);
      };
      if (!t.drew) {
        const i = t.ps.indexOf(p),
          prev = t.ps[(i - 1 + t.ps.length) % t.ps.length];
        const side = t.disc[prev]?.at(-1);
        let want = !!side && lvl > 1 && (real(side) || links(side, r) >= (lvl === 3 ? 3 : 4));
        if (side && lvl === 3 && !want) {
          const tryR = [...r, side];
          want = tryR.some(x => {
            if (x === side) return false;
            const rest = tryR.slice();
            rest.splice(rest.indexOf(x), 1);
            return canFinish(rest, ok);
          });
        }
        // aynı taş masada dönüp durmasın: daha önce yandan alınan taş bir daha alınmaz
        t.sideSeen ||= {};
        if (want && t.sideSeen[side]) want = false;
        if (want) t.sideSeen[side] = 1;
        return { x: 'draw', from: want ? 'side' : 'mid' };
      }
      for (const x of r) {
        const rest = r.slice();
        rest.splice(rest.indexOf(x), 1);
        if (canFinish(rest, ok)) return { x: 'finish', c: x };
      }
      if (lvl === 1 && Math.random() < 0.5) return { x: 'disc', c: rnd(r.filter(x => !real(x))) || r[0] };
      const worst = r.slice().sort((a, b) => links(a, r) - links(b, r) || (lvl === 3 ? v(b).n - v(a).n : 0))[0];
      return { x: 'disc', c: worst };
    },
  },
  /* ───────── tek masa kart oyunları ───────── */
  sonkart: {
    bots: true,
    waiting: g => (g.phase === 'over' ? [] : [g.ps[g.ti]]),
    auto(g, p, ctx, lvl) {
      const h = g.hands[p];
      if (g.phase === 'color') {
        const cnt = c => h.filter(x => x[0] === c).length;
        return {
          x: 'color',
          c: lvl === 1 ? rnd(['R', 'Y', 'G', 'B']) : ['R', 'Y', 'G', 'B'].sort((a, b) => cnt(b) - cnt(a))[0],
        };
      }
      if (g.phase === 'f4') {
        const by = g.f4?.by,
          many = (g.hands[by]?.length || 0) >= 5;
        return { x: (lvl === 3 && many) || Math.random() < 0.15 ? 'challenge' : 'accept' };
      }
      if (g.drawn) return canPlay(g, g.drawn) ? { x: 'play', c: g.drawn } : { x: 'pass' };
      const ok = h.filter(c => canPlay(g, c));
      if (!ok.length) return { x: 'draw' };
      if (lvl === 1) {
        const c = rnd(ok);
        return h.length === 2 && Math.random() < 0.5 ? [{ x: 'uno' }, { x: 'play', c }] : { x: 'play', c };
      }
      const nxt = g.ps[(g.ti + g.dir + g.ps.length) % g.ps.length],
        danger = (g.hands[nxt]?.length || 9) <= 2;
      const score = c =>
        (c === 'F'
          ? danger && lvl === 3
            ? 6
            : -3
          : c === 'W'
            ? -2
            : /[SRD]$/.test(c)
              ? danger && lvl === 3
                ? 4
                : 1
              : 0) +
        (lvl === 3 ? h.filter(x => x[0] === c[0]).length * 0.3 : 0) +
        Math.random() * (lvl === 3 ? 0.2 : 1);
      const c = ok.sort((a, b) => score(b) - score(a))[0];
      return h.length === 2 ? [{ x: 'uno' }, { x: 'play', c }] : { x: 'play', c };
    },
  },
  papaz: {
    bots: true,
    waiting: g => (g.out.length >= g.ps.length - 1 ? [] : [g.ps[g.ti]]),
    auto(g, p) {
      let i = g.ps.indexOf(p);
      do {
        i = (i + 1) % g.ps.length;
      } while (g.out.includes(g.ps[i]) && g.ps[i] !== p);
      const n = g.hands[g.ps[i]]?.length || 0;
      return n ? { x: 'pick', i: Math.floor(Math.random() * n) } : null;
    },
  },
  yalanci: {
    bots: true,
    waiting(g, ctx) {
      if (g.reveal) return [];
      const w = [g.ps[g.ti]];
      if (g.last) {
        const key = g.last.at;
        g.sus ||= {};
        for (const p of g.ps) {
          if (p === g.last.p || p === g.ps[g.ti] || !isBotP(ctx, p) || g.sus[key + p] !== undefined) continue;
          const lvl = lvlOf(ctx, p),
            mine = g.hands[p].filter(c => c.slice(1) === g.last.r).length;
          const sure = g.last.cs.length + mine > 4;
          const want =
            (lvl >= 2 && sure) ||
            (lvl === 3 && g.pile.length >= 8 && g.hands[g.last.p].length <= 3 && Math.random() < 0.4) ||
            (lvl === 1 && Math.random() < 0.08);
          g.sus[key + p] = want ? 1 : 0;
        }
        for (const p of g.ps) if (g.sus[key + p]) w.push(p);
      }
      return w;
    },
    auto(g, p, ctx, lvl) {
      if (g.last && p !== g.ps[g.ti] && g.sus?.[g.last.at + p]) return { x: 'yalan' };
      if (p !== g.ps[g.ti]) return null;
      const R = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][g.ri];
      const h = g.hands[p];
      const real = h.filter(c => c.slice(1) === R).slice(0, 4);
      if (real.length)
        return {
          x: 'play',
          cs:
            lvl === 3 && h.length > real.length + 1 && Math.random() < 0.3
              ? [...real, h.find(c => c.slice(1) !== R)].slice(0, 4)
              : real,
        };
      return { x: 'play', cs: [rnd(h)] };
    },
  },
  otuzbir: {
    bots: true,
    waiting: g => (g.phase === 'play' ? g.ps.filter(p => !g.st[p]) : []),
    auto: (g, p, ctx, lvl) => ({ x: val31(g.hands[p]) < [0, 22, 26, 27][lvl || 2] ? 'hit' : 'stand' }),
  },
  emlak: {
    bots: true,
    waiting(g) {
      if (g.vote) return g.ps.filter(p => !g.pl[p].ghost && g.vote.v[p] === undefined);
      const offered = g.offers.map(o => o.to);
      const cur = g.ps[g.ti];
      if (g.auc) return offered;
      return [
        ...new Set([
          ...offered,
          ...(g.pl[cur] && !g.pl[cur].ghost && ['roll', 'buy', 'act'].includes(g.phase) ? [cur] : []),
        ]),
      ];
    },
    auto(g, p, ctx, lvl) {
      const pl = g.pl[p];
      if (g.vote && g.vote.v[p] === undefined) return { x: 'vote', i: Math.floor(Math.random() * g.vote.opts.length) };
      const off = g.offers.find(o => o.to === p);
      if (off) return { x: off.k === 'part' ? 'partAns' : 'tradeAns', id: off.id, ok: 0 };
      if (g.ps[g.ti] !== p) return null;
      if (g.phase === 'roll')
        return pl.jail && (pl.free || pl.m > 300) ? [{ x: 'jailpay' }, { x: 'roll' }] : { x: 'roll' };
      if (g.phase === 'buy') {
        const s = BOARD[pl.pos];
        const grp = BOARD.filter(x => x.gr === s.gr && g.own[x.i] === p).length;
        const margin = lvl === 1 ? (Math.random() < 0.5 ? 0 : 1e9) : lvl === 3 ? (grp ? -40 : 60) : 120;
        return pl.m >= s.price + margin ? { x: 'buy' } : { x: 'auction' };
      }
      if (g.phase === 'act') {
        const mine = Object.keys(g.own)
          .filter(i => g.own[i] === p && !g.co[i])
          .map(Number);
        const builds =
          pl.m > [0, 700, 450, 300][lvl]
            ? shuffle(mine)
                .slice(0, lvl === 3 ? 4 : 2)
                .map(i => ({ x: 'build', i }))
            : [];
        return [...builds, { x: 'end' }];
      }
      return null;
    },
  },
  tombala: { bots: true },
  bilgi: {
    bots: true,
    waiting: g => (g.phase === 'ask' ? g.ps.filter(p => !g.ans[p]) : []),
    auto(g, p, ctx, lvl) {
      const q = g.qs[g.i],
        right = q.o.indexOf(q.a);
      return {
        x: 'ans',
        i: Math.random() < [0, 0.3, 0.55, 0.85][lvl || 2] ? right : Math.floor(Math.random() * q.o.length),
      };
    },
  },
  sayi: {
    bots: true,
    waiting: g => (g.phase === 'ask' ? g.ps.filter(p => g.ans[p] === undefined) : []),
    auto(g, p, ctx, lvl) {
      const sp = [0, 0.6, 0.35, 0.12][lvl || 2];
      return { x: 'ans', f: { v: String(Math.round(g.qs[g.i][1] * (1 - sp + Math.random() * sp * 2))) } };
    },
  },
  /* ───────── bilgisayar oynamaz; süre dolunca / bağlantı kopunca hamle yapılır ───────── */
  kim: {
    waiting: g => (g.phase === 'vote' ? g.ps.filter(p => !g.votes[p]) : []),
    auto: (g, p) => ({ x: 'vote', p: rnd(g.ps.filter(q => q !== p)) }),
  },
  blof: {
    waiting: g =>
      g.phase === 'write'
        ? g.ps.filter(p => !g.fake[p])
        : g.phase === 'pick'
          ? g.ps.filter(p => g.pick[p] === undefined)
          : [],
    auto(g, p) {
      if (g.phase === 'write') return { x: 'fake', f: { v: rnd(WORDS) } };
      const opts = g.opts.map((o, i) => [o, i]).filter(([o]) => !o.by.includes(p));
      return opts.length ? { x: 'pick', i: rnd(opts)[1] } : null;
    },
  },
  casus: {
    waiting: g => (g.phase === 'vote' ? g.ps.filter(p => !g.votes[p]) : g.phase === 'spyguess' ? [g.spy] : []),
    auto: (g, p) =>
      g.phase === 'spyguess' ? { x: 'guess', loc: rnd(g.opts) } : { x: 'vote', p: rnd(g.ps.filter(q => q !== p)) },
  },
  vampir: {
    // gece kimin beklendiği duyurulursa rolü ortaya çıkar
    sessiz: g => g.phase === 'night',
    waiting(g) {
      const al = g.ps.filter(p => g.alive[p]);
      if (g.phase === 'roles') return g.ps.filter(p => !g.ready[p]);
      if (g.phase === 'night') return al.filter(p => ['vampir', 'doktor', 'kahin'].includes(g.role[p]) && !g.night[p]);
      if (g.phase === 'day') return al.filter(p => !g.votes[p]);
      return [];
    },
    auto(g, p) {
      const al = g.ps.filter(q => g.alive[q]);
      if (g.phase === 'roles') return { x: 'ready' };
      if (g.phase === 'day') return { x: 'vote', p: 'skip' };
      const r = g.role[p];
      const c = al.filter(q => (r === 'vampir' ? g.role[q] !== 'vampir' : r === 'kahin' ? q !== p : true));
      return c.length ? { x: 'night', p: rnd(c) } : null;
    },
  },
  adam: {
    waiting(g) {
      if (g.phase === 'set') return [g.setter];
      if (g.phase !== 'play') return [];
      const gs = g.ps.filter(p => p !== g.setter);
      return [gs[g.gi % gs.length]];
    },
    auto(g) {
      if (g.phase === 'set') return { x: 'set', rand: 1 };
      const left = 'AEİIOUÖÜRLNKMTSYDBZÇŞGHPCVF'.split('').filter(l => !g.got.includes(l) && !g.miss.includes(l));
      return left.length ? { x: 'letter', l: left[0] } : null;
    },
  },
  tabu: {
    waiting: g => (g.phase === 'ready' || g.phase === 'over' ? [narr(g)] : []),
    auto: g => ({ x: g.phase === 'ready' ? 'go' : 'next' }),
  },
  sinema: {
    waiting: g => (g.phase === 'ready' || g.phase === 'over' ? [narr(g)] : []),
    auto: g => ({ x: g.phase === 'ready' ? 'go' : 'next' }),
  },
  patates: { waiting: g => (g.phase === 'play' ? [g.holder] : []), auto: () => ({ x: 'pass' }) },
};
/** Sonuç gösterilen ara ekranlar: [aşama, hamle, süre sn]. Ev sahibi başında olmasa da oyun kendiliğinden ilerler. */
const ILERI = {
  ish: [
    ['vote', 'score', 45],
    ['score', 'next', 12],
  ],
  avi: [['vote', 'score', 30]],
  casus: [['done', 'next', 12]],
  kim: [['reveal', 'next', 9]],
  blof: [['reveal', 'next', 10]],
  emoji: [['rev', 'next', 7]],
  sayi: [['rev', 'next', 9]],
  refleks: [['rev', 'next', 6]],
  patates: [['boom', 'next', 7]],
  adam: [['res', 'next', 8]],
  tabu: [['over', 'next', 12]],
  sinema: [['over', 'next', 12]],
  vampir: [
    ['dusk', 'tonight', 9],
    ['over', 'fin', 12],
  ],
  sonkart: [['over', 'next', 12]],
  otuzbir: [['rev', 'next', 10]],
  okey: [['over', 'nexthand', 12]],
  batak: [['over', 'nexthand', 9]],
};
function narr(g) {
  const t = g.k % 2;
  return g.teams[t][g.ni[t] % g.teams[t].length];
}

// Oyun tanımlarına otomatik hamle yeteneklerini ekler.
export function attachAuto(GAMES) {
  for (const [id, L] of Object.entries(ILERI))
    GAMES[id].ileri = g =>
      (g.tabs || [g]).flatMap((t, i) => {
        const [, x, sn] = L.find(l => l[0] === t.phase) || [];
        return x && !t.done ? [{ k: 'm' + i, x, sn, p: g.tabs ? t.ps[0] : null }] : [];
      });
  for (const [id, A] of Object.entries(AUTO)) {
    const G = GAMES[id];
    if (!G) continue;
    if (A.bots) G.bots = true;
    if (A.sessiz) G.sessiz = A.sessiz;
    if (A.waitingT) {
      G.waiting = g => g.tabs.flatMap(t => (t.done ? [] : A.waitingT(t)));
      G.auto = (g, p, ctx, lvl) => {
        const t = g.tabs.find(t => t.ps.includes(p));
        return t && !t.done ? A.autoT(t, p, lvl || 2) : null;
      };
    } else if (A.waiting) {
      G.waiting = A.waiting;
      G.auto = (g, p, ctx, lvl) => A.auto(g, p, ctx, lvl || 2);
    }
  }
}
