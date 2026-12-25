import { A, bilgiSatiri, board, hostBtn } from './common.js';
import { tables } from './tables.js';
import { kart, el, deste, olay, sembol, SEMBOL as SYM, alindi, alBitir, alTik, toplama } from './kart.js';
import { shuffle, esc } from '../util.js';

const SU = ['S', 'H', 'C', 'D']; // elde renkler bir siyah bir kırmızı dizilir
const RK = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const deck52 = () => shuffle(SU.flatMap(s => RK.map(r => s + r)));
const suit = c => c[0],
  rank = c => c.slice(1),
  rv = c => RK.indexOf(rank(c));
const sortHand = h => h.slice().sort((a, b) => SU.indexOf(suit(a)) - SU.indexOf(suit(b)) || rv(a) - rv(b));

/* ───────── PİŞTİ ───────── */
const pval = c => (rank(c) === 'A' || rank(c) === 'J' ? 1 : 0) + (c === 'C2' ? 2 : 0) + (c === 'D10' ? 3 : 0);
export const pisti = tables({
  id: 'pisti',
  name: 'Pişti',
  icon: '🂡',
  cat: 'kart',
  min: 2,
  size: 4,
  minT: 2,
  badge: 'Pişti Ustası',
  desc: 'Yerdeki kartla aynı kartı ya da Vale at, kartları topla. Tek karta eşleşirsen PİŞTİ!',
  initT(ps) {
    const d = deck52();
    const pile = d.splice(0, 4);
    const hands = {};
    ps.forEach(p => (hands[p] = d.splice(0, 4)));
    return {
      d,
      pile,
      hands,
      ti: 0,
      cap: Object.fromEntries(ps.map(p => [p, []])),
      pisti: Object.fromEntries(ps.map(p => [p, 0])),
      last: null,
      msg: '',
    };
  },
  actT(t, p, a, ctx) {
    if (a.x !== 'play' || t.ps[t.ti] !== p) return;
    const h = t.hands[p],
      i = h.indexOf(a.c);
    if (i < 0) return;
    alBitir(t);
    h.splice(i, 1);
    const top = t.pile.at(-1);
    t.pile.push(a.c);
    t.by = p;
    t.msg = '';
    if (top && (rank(top) === rank(a.c) || rank(a.c) === 'J')) {
      if (t.pile.length === 2 && rank(top) === rank(a.c)) {
        const pts = rank(a.c) === 'J' ? 20 : 10;
        t.pisti[p] += pts;
        t.msg = `🎉 ${ctx.name(p)} PİŞTİ yaptı! +${pts}`;
        ctx.fx('confetti');
        ctx.fx('sound', 'tada');
      } else {
        t.msg = `${ctx.name(p)} ${t.pile.length} kartı aldı`;
        ctx.fx('sound', 'coin');
      }
      t.cap[p].push(...t.pile);
      alindi(t, p, t.pile, ctx);
      t.pile = [];
      t.last = p;
    } else ctx.fx('sound', 'card');
    t.ti = (t.ti + 1) % t.ps.length;
    if (t.ps.every(q => !t.hands[q].length)) {
      if (t.d.length >= t.ps.length) {
        const n = Math.min(4, Math.floor(t.d.length / t.ps.length));
        t.ps.forEach(q => (t.hands[q] = t.d.splice(0, n)));
      } else {
        if (t.last && t.pile.length) {
          t.cap[t.last].push(...t.pile);
          t.pile = [];
        }
        const sc = {};
        let most = null,
          mx = -1,
          tie = false;
        t.ps.forEach(q => {
          sc[q] = t.cap[q].reduce((a, c) => a + pval(c), 0) + t.pisti[q];
          if (t.cap[q].length > mx) {
            mx = t.cap[q].length;
            most = q;
            tie = false;
          } else if (t.cap[q].length === mx) tie = true;
        });
        if (most && !tie) sc[most] += 3;
        t.final = sc;
        t.done = sc;
      }
    }
  },
  tickT: alTik,
  scoreT(t) {
    const sc = {};
    t.ps.forEach(q => (sc[q] = t.cap[q].reduce((a, c) => a + pval(c), 0) + t.pisti[q]));
    return sc;
  },
  viewT(t, v) {
    const me = v.me,
      cur = t.ps[t.ti],
      my = t.hands[me];
    if (t.final) return board(v, t.final, 'El sonu');
    const yer = (t.al ? t.al.cs : t.pile).slice(-4),
      n = (t.al ? t.al.cs : t.pile).length;
    const h = `<div class="orta"><div class="masa">${deste(t.d.length)}<div class="yigin" data-yer="yigin">${
      yer
        .map((c, i) =>
          c
            ? kart(c, {
                masa: true,
                nereden: i === yer.length - 1 ? t.by || 'deste' : 'deste',
                sinif: 'y' + i + (t.al && i === yer.length - 1 ? ' parlak' : ''),
              })
            : '',
        )
        .join('') || '<span class="bos-yer">Yer boş</span>'
    }${n > 4 ? `<small>${n} kart</small>` : ''}</div></div>${olay(t.msg)}${toplama(t)}</div>`;
    if (!my) return h;
    const oynar = cur === me && !t.done;
    return (
      h +
      el(
        my
          .map(c =>
            kart(c, { ek: oynar ? A({ t: 'g', x: 'play', c }) : '', sinif: oynar ? 'oynar' : '', nereden: 'deste' }),
          )
          .join(''),
        my.length,
        `<p class="el-ust">Topladığın <b>${t.cap[me].length}</b> kart${t.pisti[me] ? `, pişti <b>${t.pisti[me]}</b> puan` : ''}</p>`,
      )
    );
  },
});

/* ───────── BATAK (ihaleli) ───────── */
export function legalB(t, p) {
  const h = t.hands[p];
  const tr = t.trick;
  if (!tr.length) {
    const nonK = h.filter(c => suit(c) !== t.koz);
    return t.broken || !nonK.length ? h : nonK;
  }
  const led = suit(tr[0].c);
  const same = h.filter(c => suit(c) === led);
  const trumped = tr.some(x => suit(x.c) === t.koz) && led !== t.koz;
  if (same.length) {
    if (trumped) return same;
    const hi = Math.max(...tr.filter(x => suit(x.c) === led).map(x => rv(x.c)));
    const higher = same.filter(c => rv(c) > hi);
    return higher.length ? higher : same;
  }
  const kz = h.filter(c => suit(c) === t.koz);
  if (kz.length) {
    const tk = tr.filter(x => suit(x.c) === t.koz).map(x => rv(x.c));
    const hi = tk.length ? Math.max(...tk) : -1;
    const higher = kz.filter(c => rv(c) > hi);
    return higher.length ? higher : kz;
  }
  return h;
}
function deal(t) {
  let d = deck52();
  if (t.ps.length === 3) d = d.filter(c => c !== 'C2');
  const n = Math.floor(d.length / t.ps.length);
  t.hands = {};
  t.ps.forEach((p, i) => (t.hands[p] = sortHand(d.slice(i * n, (i + 1) * n))));
  t.phase = 'bid';
  t.bids = {};
  t.bid = 0;
  t.bidder = null;
  t.koz = null;
  t.broken = false;
  t.trick = [];
  t.won = Object.fromEntries(t.ps.map(p => [p, 0]));
  t.bi = (t.dealer + 1) % t.ps.length;
  t.passed = {};
}
export const batak = tables({
  id: 'batak',
  name: 'Batak',
  icon: '♠️',
  cat: 'kart',
  min: 3,
  size: 4,
  minT: 3,
  badge: 'Batak Kralı',
  desc: 'İhaleli batak: koz seç, el al. Renge uy, yükselt, yoksa koz çak. 3-4 kişilik masa.',
  options: [
    { k: 'hands', l: 'El sayısı', v: [3, 5, 8], d: 5 },
    { k: 'esli', l: 'Eşli (4 kişide, karşılıklı oturan eşler)', v: ['Kapalı', 'Açık'], d: 'Kapalı' },
  ],
  initT(ps, o) {
    const t = {
      ps,
      esli: o.esli === 'Açık' && ps.length === 4,
      dealer: 0,
      hand: 1,
      hands_n: o.hands || 5,
      score: Object.fromEntries(ps.map(p => [p, 0])),
      msg: '',
    };
    deal(t);
    return t;
  },
  actT(t, p, a, ctx) {
    const N = t.ps.length;
    if (t.phase === 'bid' && t.ps[t.bi] === p) {
      if (a.x === 'bid') {
        const n = +a.n;
        if (!Number.isInteger(n) || n <= t.bid || n < 4 || n > 13) return;
        t.bid = n;
        t.bidder = p;
        t.bids[p] = n;
        ctx.fx('sound', 'pop');
      } else if (a.x === 'pass') {
        t.passed[p] = 1;
        t.bids[p] = 'pas';
        ctx.fx('sound', 'tick');
      } else return;
      const remaining = t.ps.filter(q => !t.passed[q] && q !== t.bidder);
      if (t.bidder && !remaining.length) {
        t.phase = 'koz';
        return;
      }
      if (!t.bidder && t.ps.every(q => t.passed[q])) {
        t.bidder = t.ps[t.dealer];
        t.bid = 4;
        t.phase = 'koz';
        t.msg = `Herkes pas dedi, ${ctx.name(t.bidder)} 4 ile zorunlu ihaleyi aldı`;
        return;
      }
      do {
        t.bi = (t.bi + 1) % N;
      } while (t.passed[t.ps[t.bi]] || t.ps[t.bi] === t.bidder);
      return;
    }
    if (t.phase === 'koz' && p === t.bidder && a.x === 'koz' && SU.includes(a.s)) {
      t.koz = a.s;
      t.phase = 'play';
      t.ti = t.ps.indexOf(p);
      t.msg = `${ctx.name(p)} ${t.bid} ile ihaleyi aldı, koz ${SYM[a.s]}`;
      ctx.fx('sound', 'gavel');
      return;
    }
    if (t.phase === 'over' && a.x === 'nexthand') {
      if (t.hand >= t.hands_n) return void (t.done = { ...t.score });
      alBitir(t);
      t.hand++;
      t.dealer = (t.dealer + 1) % N;
      return deal(t);
    }
    if (t.phase === 'play' && t.ps[t.ti] === p && a.x === 'play') {
      if (!legalB(t, p).includes(a.c)) return;
      alBitir(t);
      t.hands[p] = t.hands[p].filter(c => c !== a.c);
      t.trick.push({ p, c: a.c });
      ctx.fx('sound', 'card');
      if (suit(a.c) === t.koz) t.broken = true;
      if (t.trick.length === N) {
        ctx.fx('sound', 'take');
        const led = suit(t.trick[0].c);
        const k = t.trick.filter(x => suit(x.c) === t.koz);
        const pool = k.length ? k : t.trick.filter(x => suit(x.c) === led);
        const w = pool.sort((a, b) => rv(b.c) - rv(a.c))[0].p;
        t.won[w]++;
        alindi(t, w, t.trick, ctx);
        t.trick = [];
        t.ti = t.ps.indexOf(w);
        t.msg = `${ctx.name(w)} eli aldı`;
        if (!t.hands[p].length) {
          const mate = q => t.ps[(t.ps.indexOf(q) + 2) % 4];
          const tricks = q => (t.esli ? t.won[q] + t.won[mate(q)] : t.won[q]);
          const onBid = q => q === t.bidder || (t.esli && mate(q) === t.bidder);
          const made = tricks(t.bidder) >= t.bid;
          t.ps.forEach(q => (t.score[q] += onBid(q) ? (made ? tricks(q) : -t.bid) : tricks(q)));
          t.msg = made
            ? `✅ ${ctx.name(t.bidder)} ihaleyi çıkardı (${tricks(t.bidder)}/${t.bid})`
            : `💥 ${ctx.name(t.bidder)} BATTI! (${tricks(t.bidder)}/${t.bid})`;
          ctx.fx('sound', made ? 'tada' : 'boo');
          t.phase = 'over';
        }
      } else t.ti = (t.ti + 1) % N;
    }
  },
  tickT: alTik,
  altT: t => `El ${t.hand}/${t.hands_n}`,
  scoreT(t) {
    return { ...t.score };
  },
  viewT(t, v, ti = 0) {
    const me = v.me,
      my = t.hands[me];
    let h = `<div class="orta">${bilgiSatiri([
      t.koz && `Koz ${sembol(t.koz)}`,
      t.koz && `${esc(v.name(t.bidder))} ${t.bid} dedi`,
      t.esli && my && `Eşin ${esc(v.name(t.ps[(t.ps.indexOf(me) + 2) % 4]))}`,
    ])}`;
    if (t.phase === 'over' && !t.al)
      return (
        h +
        olay(t.msg) +
        board(v, t.score, 'Puanlar') +
        '</div>' +
        `<div class="alt">${hostBtn(v, t.hand >= t.hands_n ? 'Sonuçlar' : 'Sonraki el', { t: 'g', x: 'nexthand' }, 'big', t.ps.includes(me) || v.isHost, ti)}</div>`
      );
    const masada = t.al ? t.al.cs : t.trick;
    h += `<div class="masa el-masa">${
      masada
        .map(
          x =>
            `<div class="mk ${t.al?.p === x.p ? 'alan' : ''}" data-k="m${x.p}">${kart(x.c, { masa: true, nereden: x.p })}<small>${x.p === me ? 'Sen' : esc(v.name(x.p))}</small></div>`,
        )
        .join('') ||
      (t.phase === 'play'
        ? '<span class="bos-yer">İlk kart bekleniyor</span>'
        : `<div class="ihale-durum"><b>${t.koz ? sembol(t.koz) : t.bid || '?'}</b><span>${t.bidder ? `${esc(v.name(t.bidder))} ${t.phase === 'koz' ? 'koz seçiyor' : 'veriyor'}` : 'İhale başladı'}</span></div>`)
    }</div>${olay(t.msg)}${toplama(t)}</div>`;
    if (!my) return h;
    let ust = '';
    if (t.phase === 'bid' && t.ps[t.bi] === me)
      ust = `<div class="card ihale"><h4>${t.bid ? `En yüksek ihale ${t.bid}` : 'Kaç el alırsın?'}</h4><div class="ihale-s">${Array.from(
        { length: 10 },
        (_, i) => i + 4,
      )
        .filter(n => n > t.bid)
        .map(n => `<button class="pill" ${A({ t: 'g', x: 'bid', n })}>${n}</button>`)
        .join('')}</div><button class="btn ghost sm" ${A({ t: 'g', x: 'pass' })}>Pas</button></div>`;
    else if (t.phase === 'koz' && t.bidder === me)
      ust = `<div class="card ihale"><h4>Kozu seç</h4><div class="koz-s">${SU.map(s => `<button class="btn" aria-label="Koz ${SYM[s]}" ${A({ t: 'g', x: 'koz', s })}>${sembol(s)}</button>`).join('')}</div></div>`;
    else if (t.phase === 'play')
      ust = `<p class="el-ust">Aldığın el <b>${t.won[me] || 0}</b>, puanın <b>${t.score[me]}</b></p>`;
    const lg = t.phase === 'play' && t.ps[t.ti] === me ? legalB(t, me) : [];
    return (
      h +
      el(
        my
          .map(c =>
            lg.includes(c) && !t.done
              ? kart(c, { ek: A({ t: 'g', x: 'play', c }), sinif: 'oynar', nereden: 'deste' })
              : kart(c, { sinif: lg.length ? 'soluk' : '', nereden: 'deste' }),
          )
          .join(''),
        my.length,
        ust,
      )
    );
  },
});
