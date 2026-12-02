// Bilgisayar oyuncuları ve süresi dolan / bağlantısı kopan oyuncular için otomatik hamleler.
// waiting(g): şu an hamlesi beklenen oyuncular. auto(g, p): o oyuncu için makul bir hamle (ya da hamle listesi).
import { legalB } from './cards.js';
import { canPlay, val31 } from './cards2.js';
import { canFinish, isOkey, parse } from './okey.js';
import { legalK } from './kizma.js';
import { BOARD } from './emlak.js';
import { pick, shuffle } from '../util.js';

const rnd = a => a[Math.floor(Math.random() * a.length)];
const R13 = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const sut = c => c[0],
  rk = c => c.slice(1),
  rv = c => R13.indexOf(rk(c));
const WORDS = ['ELMA', 'ARMUT', 'KALEM', 'MASA', 'DENİZ', 'ŞEHİR', 'ASLAN', 'KİTAP'];

export const AUTO = {
  /* ── masa oyunları (tables sarmalayıcısında T sonekiyle) ── */
  kizma: {
    bots: true,
    waitingT: t => (t.winner ? [] : [t.ps[t.ti]]),
    autoT(t, p) {
      if (t.phase === 'roll') return { x: 'roll' };
      if (t.phase !== 'move' || !t.lg?.length) return null;
      const seat = t.seat[p],
        abs = (s, r) => (s * 10 + r) % 40;
      const cap = t.lg.find(
        ([, nr]) =>
          nr < 40 &&
          t.ps.some(
            q =>
              t.seat[q] !== seat && t.pc[t.seat[q]].some(r => r >= 0 && r < 40 && abs(t.seat[q], r) === abs(seat, nr)),
          ),
      );
      const best = cap || t.lg.find(([k]) => t.pc[seat][k] < 0) || t.lg.slice().sort((a, b) => b[1] - a[1])[0];
      return { x: 'mv', k: best[0] };
    },
  },
  pisti: {
    bots: true,
    waitingT: t => (t.final || !t.hands[t.ps[t.ti]]?.length ? [] : [t.ps[t.ti]]),
    autoT(t, p) {
      const h = t.hands[p],
        top = t.pile.at(-1);
      if (!h?.length) return null;
      const match = top && h.find(c => rk(c) === rk(top));
      if (match) return { x: 'play', c: match };
      const jack = h.find(c => rk(c) === 'J');
      if (jack && t.pile.length >= 3) return { x: 'play', c: jack };
      const val = c => (['A', 'J'].includes(rk(c)) ? 5 : 0) + (c === 'C2' ? 6 : 0) + (c === 'D10' ? 8 : 0) + rv(c) / 20;
      return { x: 'play', c: h.slice().sort((a, b) => val(a) - val(b))[0] };
    },
  },
  batak: {
    bots: true,
    waitingT: t =>
      t.phase === 'bid' ? [t.ps[t.bi]] : t.phase === 'koz' ? [t.bidder] : t.phase === 'play' ? [t.ps[t.ti]] : [],
    autoT(t, p) {
      const h = t.hands[p];
      if (t.phase === 'bid') {
        const str = h.reduce((a, c) => a + ({ A: 1, K: 0.7, Q: 0.35 }[rk(c)] || 0), 0);
        const long = Math.max(...['S', 'H', 'D', 'C'].map(s => h.filter(c => sut(c) === s).length));
        const est = Math.round(str + Math.max(0, long - 3) * 0.8);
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
      if (!t.trick.length) return { x: 'play', c: lg.slice().sort((a, b) => rv(b) - rv(a))[0] };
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
    autoT(t, p) {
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
        return { x: 'draw', from: side && (real(side) || links(side, r) >= 4) ? 'side' : 'mid' };
      }
      for (const x of r) {
        const rest = r.slice();
        rest.splice(rest.indexOf(x), 1);
        if (canFinish(rest, ok)) return { x: 'finish', c: x };
      }
      const worst = r.slice().sort((a, b) => links(a, r) - links(b, r))[0];
      return { x: 'disc', c: worst };
    },
  },
  /* ── tek masa oyunları ── */
  sonkart: {
    bots: true,
    waiting: g => (g.phase === 'over' ? [] : [g.ps[g.ti]]),
    auto(g, p) {
      const h = g.hands[p];
      if (g.phase === 'color') {
        const cnt = c => h.filter(x => x[0] === c).length;
        return { x: 'color', c: ['R', 'Y', 'G', 'B'].sort((a, b) => cnt(b) - cnt(a))[0] };
      }
      if (g.phase === 'f4') return { x: Math.random() < 0.2 ? 'challenge' : 'accept' };
      if (g.drawn) return canPlay(g, g.drawn) ? { x: 'play', c: g.drawn } : { x: 'pass' };
      const ok = h.filter(c => canPlay(g, c));
      if (!ok.length) return { x: 'draw' };
      const score = c => (c === 'F' ? -3 : c === 'W' ? -2 : /[SRD]$/.test(c) ? 1 : 0) + Math.random();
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
    waiting: g => (g.reveal ? [] : [g.ps[g.ti]]),
    auto(g, p) {
      const R = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][g.ri];
      const h = g.hands[p];
      const real = h.filter(c => c.slice(1) === R).slice(0, 4);
      return { x: 'play', cs: real.length ? real : [rnd(h)] };
    },
  },
  otuzbir: {
    bots: true,
    waiting: g => (g.phase === 'play' ? g.ps.filter(p => !g.st[p]) : []),
    auto: (g, p) => ({ x: val31(g.hands[p]) < 26 ? 'hit' : 'stand' }),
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
    auto(g, p) {
      const pl = g.pl[p];
      if (g.vote && g.vote.v[p] === undefined) return { x: 'vote', i: Math.floor(Math.random() * g.vote.opts.length) };
      const off = g.offers.find(o => o.to === p);
      if (off) return { x: off.k === 'part' ? 'partAns' : 'tradeAns', id: off.id, ok: 0 };
      if (g.ps[g.ti] !== p) return null;
      if (g.phase === 'roll')
        return pl.jail && (pl.free || pl.m > 300) ? [{ x: 'jailpay' }, { x: 'roll' }] : { x: 'roll' };
      if (g.phase === 'buy') {
        const s = BOARD[pl.pos];
        return pl.m >= s.price + 120 ? { x: 'buy' } : { x: 'auction' };
      }
      if (g.phase === 'act') {
        const mine = Object.keys(g.own)
          .filter(i => g.own[i] === p && !g.co[i])
          .map(Number);
        const builds =
          pl.m > 450
            ? shuffle(mine)
                .slice(0, 2)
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
    auto(g) {
      const q = g.qs[g.i];
      const right = q.o.indexOf(q.a);
      return { x: 'ans', i: Math.random() < 0.55 ? right : Math.floor(Math.random() * q.o.length) };
    },
  },
  sayi: {
    bots: true,
    waiting: g => (g.phase === 'ask' ? g.ps.filter(p => g.ans[p] === undefined) : []),
    auto: g => ({ x: 'ans', f: { v: String(Math.round(g.qs[g.i][1] * (0.6 + Math.random() * 0.8))) } }),
  },
  /* ── bilgisayar oynamaz, ama süre dolunca / bağlantı kopunca hamle yapılır ── */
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
function narr(g) {
  const t = g.k % 2;
  return g.teams[t][g.ni[t] % g.teams[t].length];
}

// Oyun tanımlarına otomatik hamle yeteneklerini ekler (tables sarmalayıcısı T sonekli fonksiyonları kullanır).
export function attachAuto(GAMES) {
  for (const [id, A] of Object.entries(AUTO)) {
    const G = GAMES[id];
    if (!G) continue;
    if (A.bots) G.bots = true;
    if (A.waitingT) {
      G.waiting = g => g.tabs.flatMap(t => (t.done ? [] : A.waitingT(t)));
      G.auto = (g, p) => {
        const t = g.tabs.find(t => t.ps.includes(p));
        return t && !t.done ? A.autoT(t, p) : null;
      };
    } else if (A.waiting) {
      G.waiting = A.waiting;
      G.auto = A.auto;
    }
  }
}
