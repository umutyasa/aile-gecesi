// Emlak Kralı: kurallar. Tahta ve hesaplar emlak-tahta.js'te, ekran emlak-ekran.js'te.
import { pick, shuffle, range, clamp } from '../util.js';
import {
  BOARD,
  KARE,
  JAIL,
  GRUP,
  STOCKS,
  SAB,
  MISSIONS,
  EVENTS,
  LAWS,
  tl,
  alive,
  others,
  ownedBy,
  dokum,
  worth,
  groupOwner,
  rentOf,
  dikilir,
} from './emlak-tahta.js';
import { gor, bagla } from './emlak-ekran.js';
export { BOARD };

export const ADIM = 130; // piyonun bir karelik adımı (ms)
const ZAR = 750; // zar durana kadar
const OKU = 1700; // çekilen kartı okuma payı
const TUR_SONU = 7000; // işi bitenin turu kendiliğinden biter
const TEKLIF = 30000;

/* ───── KARTLAR ───── */
const CARDS = [
  { t: 'Piyangodan ikramiye: 150 ₺', f: (g, p) => money(g, p, 150) },
  {
    t: 'Doğum günün! Herkes sana 30 ₺ veriyor',
    f: (g, p, c) => others(g, p).forEach(o => pay(g, o, 30, p, c)),
  },
  { t: 'Trafik cezası: 80 ₺', kotu: 1, f: (g, p, c) => pay(g, p, 80, 'kasa', c) },
  { t: 'Belediye yıkımı kartı kazandın', f: (g, p) => g.pl[p].cards.push('yikim') },
  { t: 'Kira grevi kartı kazandın', f: (g, p) => g.pl[p].cards.push('grev') },
  { t: 'Haciz kartı kazandın', f: (g, p) => g.pl[p].cards.push('haciz') },
  { t: "Başla'ya git, maaşını al", f: (g, p) => yuru(g, p, 0, { bekle: OKU }) },
  { t: 'Hapse git!', kotu: 1, f: (g, p) => sonra_(g, p, 'hapis', OKU) },
  { t: 'Hapisten çıkış kartı kazandın', f: (g, p) => g.pl[p].free++ },
  { t: '3 kare geri git', f: (g, p) => yuru(g, p, (g.pl[p].pos + KARE - 3) % KARE, { bekle: OKU, geri: true }) },
  {
    t: 'Bina bakımı: kat başına 25 ₺',
    kotu: 1,
    f: (g, p, c) =>
      pay(g, p, 25 * ownedBy(g, p).reduce((a, i) => a + (g.own[i] === p ? g.h[i] || 0 : 0), 0), 'kasa', c),
  },
  {
    t: 'İki hisse hediye',
    f: (g, p) => {
      const s = pick(STOCKS).id;
      g.pl[p].st[s] = (g.pl[p].st[s] || 0) + 2;
    },
  },
  {
    t: 'Borsada bahar: bütün hisseler yüzde 20 arttı',
    f: g => STOCKS.forEach(s => (g.sp[s.id] = Math.round(g.sp[s.id] * 1.2))),
  },
  { t: 'Deprem sigortası hediye', f: (g, p) => (g.pl[p].ins = 1) },
  { t: 'Bahçeden hazine çıktı: 250 ₺', f: (g, p) => money(g, p, 250) },
  { t: 'Kaçak inşaat cezası: 100 ₺', kotu: 1, f: (g, p, c) => pay(g, p, 100, 'kasa', c) },
  {
    t: 'En zengin oyuncuya 50 ₺ ver',
    kotu: 1,
    f: (g, p, c) => {
      const r = richest(g, p);
      if (r) pay(g, p, 50, r, c);
    },
  },
  {
    t: 'En zengin oyuncudan 100 ₺ al',
    f: (g, p, c) => {
      const r = richest(g, p);
      if (r) pay(g, r, 100, p, c);
    },
  },
  { t: "Boğaziçi'ne git", f: (g, p) => yuru(g, p, KARE - 1, { bekle: OKU }) },
  {
    t: 'Bir rakiple yer değiştir',
    f: (g, p, c) => {
      const o = pick(others(g, p));
      if (!o) return;
      [g.pl[p].pos, g.pl[o].pos] = [g.pl[o].pos, g.pl[p].pos];
      log(g, `${c.name(p)} ile ${c.name(o)} yer değiştirdi`);
    },
  },
];

/* ───── YARDIMCILAR ───── */
const sayac = g => (g.no = (g.no || 0) + 1);
const log = (g, t) => {
  g.log.unshift(t);
  g.log.length = Math.min(g.log.length, 14);
};
/** Tahtanın ortasında gösterilen son olay */
const sahne = (g, k, x) => (g.sahne = { no: sayac(g), k, ...x });
/** Para hareketi: telefonda uçan paralar bu listeden çizilir. Yer: oyuncu, 'kasa' ya da 'banka' */
const akis = (g, a, b, m) => {
  if (m <= 0) return;
  g.para.push({ n: sayac(g), a, b, m });
  if (g.para.length > 9) g.para.shift();
};
const money = (g, p, n) => {
  g.pl[p].m += n;
  akis(g, 'banka', p, n);
};
const richest = (g, haric) => others(g, haric).sort((a, b) => worth(g, b) - worth(g, a))[0];
function pay(g, from, n, to, ctx) {
  if (n <= 0) return;
  g.pl[from].m -= n;
  if (to === 'kasa') g.pot += n;
  else if (to && g.pl[to]) g.pl[to].m += n;
  akis(g, from, to || 'banka', n);
  if (g.pl[from].m < 0) liquidate(g, from, to, ctx);
}
/** Borcu yetmeyenin önce hissesi, sonra binası, sonra tapusu satılır; yine yetmezse iflas */
function liquidate(g, p, creditor, ctx) {
  const pl = g.pl[p],
    satilan = [];
  STOCKS.forEach(s => {
    if (pl.m < 0 && pl.st[s.id]) {
      pl.m += pl.st[s.id] * g.sp[s.id];
      pl.st[s.id] = 0;
      satilan.push('hisseler');
    }
  });
  for (const i of ownedBy(g, p).sort((a, b) => (g.h[b] || 0) - (g.h[a] || 0)))
    while (pl.m < 0 && g.h[i] > 0 && g.own[i] === p) {
      g.h[i]--;
      pl.m += BOARD[i].hc / 2;
      if (!satilan.includes('binalar')) satilan.push('binalar');
    }
  for (const i of ownedBy(g, p).sort((a, b) => BOARD[a].price - BOARD[b].price)) {
    if (pl.m >= 0) break;
    pl.m += Math.round((BOARD[i].price / 2) * (g.co[i] ? 0.5 : 1));
    release(g, i, p);
    satilan.push(BOARD[i].n);
  }
  if (satilan.length) log(g, `${ctx.name(p)} borcu için sattı: ${[...new Set(satilan)].join(', ')}`);
  if (pl.m >= 0) return;
  pl.ghost = 1;
  pl.m = 0;
  g.out.push(p);
  ownedBy(g, p).forEach(i => release(g, i, p));
  g.offers = g.offers.filter(o => o.from !== p && o.to !== p);
  log(g, `${ctx.name(p)} iflas etti ve hayalet oldu`);
  ctx.say(`${ctx.name(p)} iflas etti, artık hayalet`, '👻');
  ctx.fx('sound', 'boom');
  if (g.pl[creditor]) {
    pl.killer = creditor;
    mission(g, creditor, 'iflas', ctx);
  }
}
function release(g, i, p) {
  if (g.co[i] === p) delete g.co[i];
  else if (g.own[i] === p) {
    if (g.co[i]) {
      g.own[i] = g.co[i];
      delete g.co[i];
    } else {
      delete g.own[i];
      delete g.h[i];
    }
  }
}
/** Piyon b karesine yürür; vardığında kare işlenir (tick) */
function yuru(g, p, b, { bekle = ZAR, geri = false } = {}) {
  const a = g.pl[p].pos,
    n = (geri ? a - b + KARE : b - a + KARE) % KARE;
  g.yol = { n: sayac(g), p, a, b, geri, bekle, maas: !geri && n > 0 && b < a };
  g.pl[p].pos = b;
  sonra_(g, p, 'var', bekle + n * ADIM + 200);
}
function sonra_(g, p, k, ms) {
  g.phase = 'yuru';
  g.is = { k, p, at: Date.now() + ms };
}
function toJail(g, p, ctx) {
  Object.assign(g.pl[p], { pos: JAIL, jail: 3 });
  g.again = false;
  sahne(g, 'hapis', { p });
  log(g, `${ctx.name(p)} hapse girdi`);
  ctx.fx('sound', 'siren');
}
function mission(g, p, id, ctx) {
  const pl = g.pl[p];
  if (pl.mis?.id !== id || pl.misDone) return;
  pl.misDone = 1;
  money(g, p, 500);
  log(g, `${ctx.name(p)} gizli görevini tamamladı: ${pl.mis.n}`);
  ctx.say(`${ctx.name(p)} gizli görevini tamamladı, 500 ₺ kazandı`, '🎯');
  ctx.fx('confetti');
}
function checkMissions(g, ctx) {
  for (const p of alive(g)) {
    const own = ownedBy(g, p);
    if (GRUP[2].every(i => g.own[i] === p)) mission(g, p, 'karadeniz', ctx);
    if (own.filter(i => g.own[i] === p && g.h[i] === 5).length >= 2) mission(g, p, 'otel', ctx);
    if (range(8).some(gr => groupOwner(g, gr) === p)) mission(g, p, 'grup', ctx);
    if ((g.pl[p].auc || 0) >= 3) mission(g, p, 'ihale', ctx);
    if (own.length >= 6) mission(g, p, 'tapu', ctx);
    if (STOCKS.reduce((a, s) => a + (g.pl[p].st[s.id] || 0), 0) >= 10) mission(g, p, 'hisse', ctx);
  }
}
/** Karedeki iş bitti: çift atan yeniden atar, diğeri turunu bitirebilir */
function bitti(g, ctx) {
  const p = g.ps[g.ti];
  if (g.pl[p].ghost) return emlak.nextTurn(g, ctx);
  g.phase = g.again ? 'roll' : 'act';
  g.cift = g.again;
  g.again = false;
  g.actAt = Date.now();
  g.hold = 0;
}
function land(g, p, ctx) {
  const pl = g.pl[p],
    i = pl.pos,
    s = BOARD[i];
  if (s.k === 'p') {
    const o = g.own[i];
    if (o === undefined) {
      g.phase = 'buy';
      sahne(g, 'bos', { p, i });
      return;
    }
    if (o === p || g.co[i] === p) return void sahne(g, 'kendi', { p, i });
    const sahip = g.co[i] ? [o, g.co[i]] : [o],
      alan = sahip.filter(x => !g.pl[x].strike);
    if (g.frozen[i] || !alan.length) return void sahne(g, 'kirasiz', { p, i, ne: g.frozen[i] ? 'haciz' : 'grev' });
    const pay1 = Math.round(rentOf(g, i) / sahip.length);
    sahne(g, 'kira', { p, i, kime: alan, m: pay1 * alan.length });
    log(
      g,
      `${ctx.name(p)}, ${s.n} için ${alan.map(ctx.name).join(' ve ')} adlı oyuncuya ${tl(pay1 * alan.length)} kira ödedi`,
    );
    ctx.fx('sound', 'coin');
    ctx.mola(1500);
    alan.forEach(x => pay(g, p, pay1, x, ctx));
  } else if (s.k === 'sans' || s.k === 'kader') {
    let c = pick(CARDS);
    if (g.curse[p] === 'kart') {
      c = pick(CARDS.filter(x => x.kotu));
      delete g.curse[p];
      log(g, 'Bir hayalet kartı değiştirdi');
    }
    sahne(g, 'kart', { p, t: c.t, ad: s.n, e: s.e, kotu: c.kotu });
    log(g, `${ctx.name(p)}, ${s.n}: ${c.t}`);
    ctx.fx('sound', 'cevir');
    ctx.mola(OKU + 500);
    c.f(g, p, ctx);
  } else if (s.k === 'tax') {
    if (g.law?.id === 'vergisiz') return void sahne(g, 'vergi', { p, m: 0 });
    const n = clamp(Math.round(worth(g, p) * 0.1), 50, 200);
    sahne(g, 'vergi', { p, m: n });
    log(g, `${ctx.name(p)} ${tl(n)} vergi ödedi`);
    ctx.mola(1300);
    pay(g, p, n, 'kasa', ctx);
  } else if (s.k === 'gojail') toJail(g, p, ctx);
  else if (s.k === 'pot') {
    const n = g.pot;
    sahne(g, 'kasa', { p, m: n });
    if (!n) return;
    g.pot = 0;
    g.pl[p].m += n;
    akis(g, 'kasa', p, n);
    log(g, `${ctx.name(p)} piyango kasasını aldı: ${tl(n)}`);
    ctx.fx('confetti');
    ctx.fx('sound', 'jackpot');
    ctx.mola(1800);
  } else if (s.k === 'borsa') {
    const st = pick(STOCKS),
      ust = Math.random() < 0.5;
    g.sp[st.id] = Math.max(10, Math.round(g.sp[st.id] * (ust ? 1.3 : 0.7)));
    sahne(g, 'borsa', { p, s: st.id, ust });
    log(g, `Borsa: ${st.n} yüzde 30 ${ust ? 'yükseldi' : 'düştü'}`);
  } else if (s.k === 'jail') sahne(g, 'ziyaret', { p });
  else sahne(g, 'basla', { p });
}
function salary(g, p, ctx) {
  const n = g.law?.id === 'maas' ? 400 : 200;
  money(g, p, n);
  log(g, `${ctx.name(p)} Başla'dan geçti: ${tl(n)}`);
  ctx.fx('sound', 'coin');
}
function roundTick(g, ctx) {
  g.rnd++;
  g.spo = { ...g.sp };
  STOCKS.forEach(s => (g.sp[s.id] = Math.max(10, Math.round(g.sp[s.id] * (0.9 + Math.random() * 0.22)))));
  for (const k of Object.keys(g.ev)) if (--g.ev[k] <= 0) delete g.ev[k];
  if (g.law && --g.law.left <= 0) {
    log(g, `Seçim kuralı sona erdi: ${g.law.n}`);
    g.law = null;
  }
  for (const p of g.ps) if (g.pl[p].strike) g.pl[p].strike--;
  for (const i of Object.keys(g.frozen)) if (--g.frozen[i] <= 0) delete g.frozen[i];
  g.ps.filter(p => g.pl[p].ghost).forEach(p => (g.pl[p].gp = 1));
  if (g.rnd % 5 === 0) worldEvent(g, ctx);
}
function worldEvent(g, ctx, force) {
  const e = force ? EVENTS.find(x => x.id === force) : pick(EVENTS);
  if (!e || (e.id === 'secim' && g.vote)) return;
  let d = e.d;
  if (e.id === 'kriz') {
    g.ev.kriz = 3;
    STOCKS.forEach(s => (g.sp[s.id] = Math.max(10, Math.round(g.sp[s.id] * 0.6))));
  }
  if (e.id === 'turizm') {
    g.ev.turizm = 3;
    g.sp.thy = Math.round(g.sp.thy * 1.25);
  }
  if (e.id === 'deprem') {
    const gr = Math.floor(Math.random() * 8);
    d += ' ' + GRUP[gr].map(i => BOARD[i].n).join(', ');
    GRUP[gr].forEach(i => {
      if (g.h[i] && !g.pl[g.own[i]]?.ins) g.h[i] = Math.max(0, g.h[i] - 2);
    });
    ctx.fx('shake');
  }
  sahne(g, 'dunya', { e: e.e, ad: e.n, d });
  if (e.id === 'secim') g.vote = { opts: shuffle(LAWS), v: {}, end: Date.now() + 20000 };
  log(g, `${e.n}: ${d}`);
  ctx.fx('sound', 'alarm');
  ctx.mola(e.id === 'secim' ? 0 : 4000);
}
/** Oylama sırayı bozmaz: bitince oyun kaldığı yerden sürer */
function finishVote(g, ctx) {
  const c = [0, 0, 0];
  Object.values(g.vote.v).forEach(i => c[i]++);
  const en = c.indexOf(Math.max(...c));
  g.law = { ...g.vote.opts[en], left: 3 };
  g.vote = null;
  g.actAt = Date.now();
  sahne(g, 'dunya', { e: '🗳️', ad: g.law.n, d: 'Seçimi bu kural kazandı, 3 tur geçerli.' });
  log(g, `Seçim sonucu: ${g.law.n}`);
  ctx.fx('sound', 'tada');
  ctx.mola(2000);
}

/* ───── BİLGİSAYAR ───── */
/** Bir tapunun bu oyuncu için değeri: grubu tamamlayan ya da rakibi engelleyen daha değerli */
function deger(g, p, i) {
  const s = BOARD[i],
    diger = GRUP[s.gr].filter(k => k !== i),
    benim = diger.filter(k => g.own[k] === p).length,
    rakip = [...new Set(diger.map(k => g.own[k]).filter(o => o !== undefined && o !== p))];
  let k = 1 + benim * 0.3;
  if (benim === diger.length) k += 0.6;
  else if (rakip.length === 1 && diger.every(k => g.own[k] === rakip[0])) k += 0.4;
  else if (rakip.length) k -= 0.15;
  return s.price * k;
}
function takasIyi(g, p, o) {
  // teklifi alan p: o.give ve o.gm alır, o.get ve o.tm verir
  const top = (l, q) => l.reduce((a, i) => a + deger(g, q, i), 0);
  const tamamlar = o.get.some(i => GRUP[BOARD[i].gr].every(k => k === i || g.own[k] === o.from));
  return top(o.give, p) + o.gm - top(o.get, p) * (tamamlar ? 1.7 : 1.1) - o.tm > 0 && g.pl[p].m >= o.tm;
}
function takasBul(g, p) {
  const pl = g.pl[p];
  for (const grup of shuffle(GRUP)) {
    const eksik = grup.filter(i => g.own[i] !== p);
    if (eksik.length !== 1 || grup.some(i => g.co[i])) continue;
    const i = eksik[0],
      q = g.own[i];
    if (q === undefined) continue;
    // karşı tarafın işine yarayan, bana yaramayan bir tapu da eklenir
    const ver = ownedBy(g, p)
      .filter(k => g.own[k] === p && !g.co[k] && !g.h[k] && !grup.includes(k))
      .filter(k => GRUP[BOARD[k].gr].filter(x => g.own[x] === p).length === 1)
      .sort((a, b) => deger(g, q, b) - deger(g, q, a))[0];
    const acik = deger(g, q, i) * 1.75 - (ver === undefined ? 0 : deger(g, q, ver));
    const gm = Math.ceil(Math.max(0, acik) / 10) * 10;
    if (gm > pl.m - 100) continue;
    return { x: 'trade', to: q, give: ver === undefined ? [] : [ver], get: [i], f: { gm, tm: 0 } };
  }
  return null;
}
const PAY = [0, 250, 150, 90]; // seviyeye göre elde tutulan para
export const EMLAK_BOT = {
  bots: true,
  waiting(g, ctx) {
    if (g.phase === 'son') return [];
    if (g.vote) return alive(g).filter(p => g.vote.v[p] === undefined);
    const cur = g.ps[g.ti],
      x = ctx?.S.players;
    // teklif bekletmez: yalnız bilgisayarlar cevap sırasına girer, insan 30 sn içinde isterse cevaplar
    const teklif = g.offers.map(o => o.to).filter(p => !x || x[p]?.bot || x[p]?.yb);
    return [...new Set([...teklif, ...(['roll', 'buy', 'act'].includes(g.phase) ? [cur] : [])])];
  },
  auto(g, p, ctx, lvl) {
    const pl = g.pl[p];
    if (g.vote) return g.vote.v[p] === undefined ? { x: 'vote', i: Math.floor(Math.random() * 3) } : null;
    const o = g.offers.find(o => o.to === p);
    if (o) {
      const bot = ctx.S.players[p]?.bot;
      const ok = !bot ? 0 : o.k === 'part' ? +(o.cost < pl.m * 0.35 && Math.random() < 0.7) : +takasIyi(g, p, o);
      return { x: o.k === 'part' ? 'partAns' : 'tradeAns', id: o.id, ok };
    }
    if (g.ps[g.ti] !== p) return null;
    if (g.phase === 'roll')
      return pl.jail && (pl.free || (pl.m > 350 && Object.keys(g.own).length < 20))
        ? [{ x: 'jailpay' }, { x: 'roll' }]
        : { x: 'roll' };
    if (g.phase === 'buy') {
      const s = BOARD[pl.pos],
        d = deger(g, p, pl.pos);
      if (lvl === 1 && Math.random() < 0.3) return { x: 'auction' };
      return pl.m >= s.price + (d > s.price * 1.5 ? 20 : PAY[lvl]) ? { x: 'buy' } : { x: 'auction' };
    }
    if (g.phase !== 'act') return null;
    const L = [];
    if (ctx.S.players[p]?.bot) {
      let m = pl.m;
      const kat = {};
      for (let k = 0; k < lvl + 1; k++) {
        const i = ownedBy(g, p)
          .filter(i => g.own[i] === p && groupOwner(g, BOARD[i].gr) === p)
          .map(i => [i, (g.h[i] || 0) + (kat[i] || 0)])
          .filter(([i, h]) => h < 5 && m - BOARD[i].hc >= PAY[lvl])
          .sort((a, b) => a[1] - b[1] || BOARD[b[0]].price - BOARD[a[0]].price)[0]?.[0];
        if (i === undefined) break;
        kat[i] = (kat[i] || 0) + 1;
        m -= BOARD[i].hc;
        L.push({ x: 'build', i });
      }
      if (!pl.ins && Object.keys(g.h).some(i => g.own[i] === p && g.h[i]) && m > 500) L.push({ x: 'ins' });
      if (pl.cards.length && Math.random() < 0.12 * lvl) {
        const k = pick(pl.cards),
          t = richest(g, p);
        if (t) L.push({ x: 'sab', k, to: t });
      }
      if (lvl > 1 && g.rnd - (pl.tk ?? -9) >= 4 && !g.offers.length && Math.random() < 0.5) {
        const t = takasBul(g, p);
        if (t) {
          pl.tk = g.rnd;
          L.push(t);
        }
      }
    }
    return [...L, { x: 'end' }];
  },
};

/* ───── OYUN ───── */
export const emlak = {
  id: 'emlak',
  name: 'Emlak Kralı',
  icon: '🏙️',
  cat: 'masa',
  min: 2,
  max: 8,
  long: true,
  badge: 'Emlak Kralı',
  desc: 'Tapu al, ev dik, kira topla. Açık artırma, sabotaj, ortaklık, borsa ve seçimlerle ortalık karışır.',
  options: [
    { k: 'min', l: 'Süre (dk)', v: [15, 30, 45, 60, 90], d: 30 },
    { k: 'money', l: 'Başlangıç parası', v: [1000, 1500, 2000], d: 1500 },
    { k: 'speed', l: 'Hız zarı', v: ['Açık', 'Kapalı'], d: 'Açık' },
  ],
  init(ctx, o) {
    const ps = shuffle(ctx.ids()),
      mis = shuffle(MISSIONS);
    return {
      ps,
      pl: Object.fromEntries(
        ps.map((p, i) => [
          p,
          {
            m: o.money || 1500,
            pos: 0,
            jail: 0,
            free: 0,
            cards: [pick(Object.keys(SAB))],
            st: {},
            mis: mis[i % mis.length],
            ins: 0,
            strike: 0,
            auc: 0,
          },
        ]),
      ),
      own: {},
      co: {},
      h: {},
      frozen: {},
      curse: {},
      pot: 0,
      sp: { thy: 100, cay: 80, sim: 60 },
      spo: { thy: 100, cay: 80, sim: 60 },
      ev: {},
      law: null,
      rnd: 0,
      ti: 0,
      no: 0,
      phase: 'roll',
      dice: null,
      dbl: 0,
      again: false,
      cift: false,
      sahne: null,
      yol: null,
      is: null,
      para: [],
      log: ['Oyun başladı'],
      out: [],
      endAt: Date.now() + (o.min || 30) * 60000,
      speed: (o.speed || 'Açık') === 'Açık',
      offers: [],
    };
  },
  cur(g) {
    return g.ps[g.ti];
  },
  nextTurn(g, ctx) {
    g.again = g.cift = false;
    g.dbl = 0;
    if (alive(g).length <= 1 || Date.now() > g.endAt) return this.finish(g, ctx);
    for (let n = 0; n < 20; n++) {
      g.ti = (g.ti + 1) % g.ps.length;
      if (g.ti === 0) roundTick(g, ctx);
      if (!g.pl[g.ps[g.ti]].ghost) break;
    }
    g.phase = 'roll';
    g.turnAt = Date.now();
  },
  /** Oyun biter: önce herkesin serveti dökülür, sonra sonuç ekranı gelir */
  finish(g, ctx) {
    if (g.phase === 'son') return;
    g.phase = 'son';
    g.actAt = Date.now();
    g.auc = g.vote = g.is = null;
    g.offers = [];
    g.ozet = g.ps
      .map(p => ({ p, ...dokum(g, p), top: worth(g, p) }))
      .sort((a, b) => b.top - a.top || g.out.indexOf(b.p) - g.out.indexOf(a.p));
    ctx.fx('sound', 'fanfare');
    ctx.fx('confetti');
  },
  bitir(g, ctx) {
    const sc = Object.fromEntries(g.ps.map(p => [p, g.pl[p].ghost ? g.out.indexOf(p) - 100 : worth(g, p)]));
    const w = g.ps.reduce((a, b) => (sc[b] > sc[a] ? b : a));
    ctx.end(sc, {
      title: `Emlak Kralı: ${ctx.name(w)}`,
      album: `Emlak Kralı oyununu ${ctx.name(w)} kazandı (servet ${tl(worth(g, w))})`,
    });
  },
  act(g, p, a, ctx) {
    if (a.x === 'bitir') {
      if (g.phase === 'son' && (p === ctx.S.host || g.ps.includes(p))) this.bitir(g, ctx);
      return;
    }
    const pl = g.pl[p];
    if (!pl || g.phase === 'son') return;
    const cur = this.cur(g);
    if (a.x === 'vote') {
      if (!g.vote || pl.ghost || !Number.isInteger(a.i) || !g.vote.opts[a.i]) return;
      g.vote.v[p] = a.i;
      if (alive(g).every(x => g.vote.v[x] !== undefined)) finishVote(g, ctx);
      return;
    }
    if (a.x === 'bid') {
      if (!g.auc || pl.ghost || g.auc.by === p || ![10, 50, 100].includes(a.n)) return;
      const n = g.auc.bid + a.n;
      if (n > pl.m) return;
      g.auc.bid = n;
      g.auc.by = p;
      g.auc.at = Date.now();
      g.auc.end = Math.max(g.auc.end, Date.now() + 5000);
      ctx.fx('sound', 'tick');
      return;
    }
    if (a.x === 'tradeAns' || a.x === 'partAns') {
      const o = g.offers.find(x => x.id === a.id && x.to === p);
      if (!o) return;
      g.offers = g.offers.filter(x => x !== o);
      if (!a.ok) {
        log(g, `${ctx.name(p)}, ${ctx.name(o.from)} teklifini geri çevirdi`);
        ctx.say(`${ctx.name(p)} teklifi geri çevirdi`, '🙅');
      } else if (o.k === 'trade') doTrade(g, o, ctx);
      else if (pl.m >= o.cost && g.own[o.i] === o.from && !g.co[o.i]) {
        pl.m -= o.cost;
        g.pl[o.from].m += o.cost;
        akis(g, p, o.from, o.cost);
        g.co[o.i] = p;
        log(g, `${ctx.name(p)} ile ${ctx.name(o.from)} ${BOARD[o.i].n} için ortak oldu`);
        ctx.say(`${ctx.name(p)} ile ${ctx.name(o.from)} ${BOARD[o.i].n} için ortak oldu`, '🤝');
        ctx.fx('sound', 'coin');
        checkMissions(g, ctx);
      }
      return;
    }
    if (a.x === 'ghost') {
      if (!pl.ghost || !pl.gp || !g.pl[a.to] || g.pl[a.to].ghost || !['kart', 'zar', 'cal'].includes(a.k)) return;
      pl.gp = 0;
      const intikam = pl.killer === a.to;
      if (a.k === 'kart') {
        g.curse[a.to] = 'kart';
        log(g, `Bir hayalet ${ctx.name(a.to)} için kötü kart hazırladı`);
      } else if (a.k === 'zar') {
        g.curse[a.to] = intikam ? 'zar2' : 'zar';
        log(g, `Bir hayalet ${ctx.name(a.to)} için zarı lanetledi`);
      } else {
        const n = intikam ? 150 : 75;
        log(g, `Bir hayalet ${ctx.name(a.to)} cebinden ${tl(n)} çaldı`);
        pay(g, a.to, n, 'kasa', ctx);
      }
      ctx.say(g.log[0], '👻');
      ctx.fx('sound', 'ghost');
      return;
    }
    // bundan sonrası yalnız sırası gelenin; oylama sürerken kimse oynayamaz
    if (p !== cur || pl.ghost || g.vote) return;
    if (a.x === 'hold') {
      if (g.phase === 'act') g.hold = 1;
      return;
    }
    if (g.phase === 'roll') {
      if (a.x === 'roll') return this.roll(g, p, ctx);
      if (a.x === 'jailpay' && pl.jail) {
        pl.jail = 0;
        log(g, `${ctx.name(p)} hapisten çıktı`);
        ctx.fx('sound', 'ding');
        if (pl.free) pl.free--;
        else pay(g, p, 50, 'kasa', ctx);
        if (pl.ghost) this.nextTurn(g, ctx);
        return;
      }
      if (a.x === 'bribe' && pl.jail) {
        const oldu = Math.random() < 0.6;
        sahne(g, 'rusvet', { p, oldu });
        log(g, oldu ? `${ctx.name(p)} rüşvetle çıktı` : `${ctx.name(p)} rüşvet verirken yakalandı`);
        ctx.fx('sound', oldu ? 'evil' : 'siren');
        if (oldu) pl.jail = 0;
        pay(g, p, oldu ? 30 : 100, 'kasa', ctx);
        if (!oldu || pl.ghost) this.nextTurn(g, ctx);
        return;
      }
    }
    if (g.phase === 'buy') {
      const i = pl.pos,
        s = BOARD[i];
      if (a.x === 'buy' && pl.m >= s.price) {
        pl.m -= s.price;
        akis(g, p, 'banka', s.price);
        this.tapuAl(g, p, i, s.price, ctx);
        ctx.fx('sound', 'coin');
        return bitti(g, ctx);
      }
      if (a.x === 'auction') {
        g.auc = { i, bid: 0, by: null, at: Date.now(), end: Date.now() + 9000 };
        g.phase = 'auction';
        ctx.fx('sound', 'gavel');
        return;
      }
    }
    if (g.phase !== 'act' && g.phase !== 'roll') return;
    this.yonet(g, p, a, ctx);
  },
  /** Sırası gelenin tahta dışı işleri: ev, sigorta, hisse, sabotaj, teklif, turu bitirme */
  yonet(g, p, a, ctx) {
    const pl = g.pl[p];
    if (g.phase === 'act' && a.x !== 'end') g.hold = 1;
    switch (a.x) {
      case 'build': {
        const i = a.i;
        if (!Number.isInteger(i) || BOARD[i]?.k !== 'p' || !dikilir(g, p, i)) return;
        pl.m -= BOARD[i].hc;
        akis(g, p, 'banka', BOARD[i].hc);
        g.h[i] = (g.h[i] || 0) + 1;
        sahne(g, 'bina', { p, i, h: g.h[i] });
        log(g, `${ctx.name(p)}, ${BOARD[i].n} üstüne ${g.h[i] === 5 ? 'otel' : 'ev'} dikti`);
        ctx.fx('sound', 'build');
        return checkMissions(g, ctx);
      }
      case 'ins':
        if (pl.ins || pl.m < 100) return;
        pl.m -= 100;
        akis(g, p, 'banka', 100);
        pl.ins = 1;
        log(g, `${ctx.name(p)} deprem sigortası yaptırdı`);
        return;
      case 'stock': {
        const n = +a.n,
          st = a.s;
        if (!Object.hasOwn(g.sp, st) || !Number.isInteger(n) || !n || Math.abs(n) > 100) return;
        const tut = g.sp[st] * n;
        if (n > 0 ? pl.m < tut : (pl.st[st] || 0) < -n) return;
        pl.m -= tut;
        pl.st[st] = (pl.st[st] || 0) + n;
        n > 0 ? akis(g, p, 'banka', tut) : akis(g, 'banka', p, -tut);
        ctx.fx('sound', 'coin');
        return checkMissions(g, ctx);
      }
      case 'sab': {
        const { k, to: t } = a,
          ci = pl.cards.indexOf(k);
        if (ci < 0 || !g.pl[t] || g.pl[t].ghost || t === p) return;
        let ne = '';
        if (k === 'yikim') {
          const i = ownedBy(g, t)
            .filter(i => g.own[i] === t && g.h[i] > 0)
            .sort((x, y) => rentOf(g, y) - rentOf(g, x))[0];
          if (i === undefined) return;
          g.h[i]--;
          ne = `${BOARD[i].n} binasından bir kat yıkıldı`;
        } else if (k === 'grev') {
          g.pl[t].strike = 2;
          ne = '2 tur kira alamayacak';
        } else {
          const l = ownedBy(g, t),
            i = l.includes(a.i) ? a.i : l.sort((x, y) => rentOf(g, y) - rentOf(g, x))[0];
          if (i === undefined) return;
          g.frozen[i] = 1;
          ne = `${BOARD[i].n} 1 tur kira getirmeyecek`;
        }
        pl.cards.splice(ci, 1);
        sahne(g, 'sabotaj', { p, to: t, kart: k, ne });
        log(g, `${ctx.name(p)}, ${ctx.name(t)} için ${SAB[k].n.toLocaleLowerCase('tr')} kullandı: ${ne}`);
        ctx.fx('sound', 'evil');
        ctx.fx('shake');
        ctx.mola(1800);
        return;
      }
      case 'part': {
        const i = a.i;
        if (!Number.isInteger(i) || g.offers.filter(o => o.from === p).length >= 3) return;
        if (g.own[i] !== p || g.co[i] || g.h[i] || !g.pl[a.to] || a.to === p || g.pl[a.to].ghost) return;
        g.offers.push({
          id: 'o' + sayac(g),
          k: 'part',
          at: Date.now(),
          from: p,
          to: a.to,
          i,
          cost: Math.round(BOARD[i].price / 2),
        });
        ctx.say(`${ctx.name(p)}, ${ctx.name(a.to)} için ortaklık teklifi yaptı`, '🤝');
        return;
      }
      case 'betray': {
        const i = a.i,
          s = BOARD[i];
        if (!s || g.co[i] !== p || pl.m < s.price) return;
        const ortak = g.own[i];
        g.own[i] = p;
        delete g.co[i];
        pay(g, p, Math.round(s.price / 2), ortak, ctx);
        pay(g, p, s.price - Math.round(s.price / 2), 'kasa', ctx);
        log(g, `İhanet! ${ctx.name(p)}, ${s.n} tapusunu ortağı ${ctx.name(ortak)} elinden aldı`);
        ctx.say(`İhanet! ${ctx.name(p)} ${s.n} tapusunu ortağından aldı`, '🗡️');
        ctx.fx('sound', 'evil');
        return checkMissions(g, ctx);
      }
      case 'trade': {
        const f = a.f || {},
          para = v => clamp(Math.floor(+v) || 0, 0, 1e6),
          liste = l => [...new Set(Array.isArray(l) ? l : [])].slice(0, KARE);
        if (!g.pl[a.to] || a.to === p || g.pl[a.to].ghost || g.offers.filter(o => o.from === p).length >= 3) return;
        const serbest = (i, q) => g.own[i] === q && !g.co[i];
        const o = {
          id: 'o' + sayac(g),
          k: 'trade',
          at: Date.now(),
          from: p,
          to: a.to,
          give: liste(a.give).filter(i => serbest(i, p)),
          get: liste(a.get).filter(i => serbest(i, a.to)),
          gm: para(f.gm),
          tm: para(f.tm),
        };
        if (o.gm > pl.m || (!o.give.length && !o.get.length && !o.gm && !o.tm)) return;
        g.offers.push(o);
        log(g, `${ctx.name(p)}, ${ctx.name(a.to)} için takas teklifi yaptı`);
        ctx.say(`${ctx.name(p)}, ${ctx.name(a.to)} için takas teklifi yaptı`, '🔄');
        return;
      }
      case 'end':
        if (g.phase === 'act') this.nextTurn(g, ctx);
    }
  },
  tapuAl(g, p, i, m, ctx, ihale) {
    g.own[i] = p;
    sahne(g, 'aldi', { p, i, m, ihale });
    log(g, `${ctx.name(p)} ${BOARD[i].n} tapusunu ${ihale ? 'açık artırmada ' : ''}${tl(m)} vererek aldı`);
    checkMissions(g, ctx);
  },
  roll(g, p, ctx) {
    const pl = g.pl[p];
    let d1 = 1 + Math.floor(Math.random() * 6),
      d2 = 1 + Math.floor(Math.random() * 6);
    if (g.forceDice) {
      const n = clamp(+g.forceDice || 2, 2, 12);
      d1 = Math.ceil(n / 2);
      d2 = Math.floor(n / 2);
      g.forceDice = null;
    }
    if (g.curse[p]?.startsWith('zar')) {
      d1 = 1;
      d2 = g.curse[p] === 'zar2' ? 1 : 2;
      delete g.curse[p];
      log(g, 'Lanetli zar!');
    }
    const hiz = g.speed && !pl.jail ? pick([1, 2, 3, 0, 0, 'b']) : null;
    g.dice = [d1, d2, hiz];
    g.rollAt = Date.now();
    g.sahne = null;
    g.cift = false;
    ctx.fx('sound', 'dice');
    const cift = d1 === d2;
    if (pl.jail) {
      if (cift) {
        pl.jail = 0;
        log(g, `${ctx.name(p)} çift attı, hapisten çıktı`);
      } else if (--pl.jail > 0) {
        log(g, `${ctx.name(p)} hapiste, ${pl.jail} tur kaldı`);
        return sonra_(g, p, 'kal', ZAR + 300);
      } else {
        log(g, `${ctx.name(p)} cezasını ödeyip çıktı`);
        pay(g, p, 50, 'kasa', ctx);
        if (pl.ghost) return this.nextTurn(g, ctx);
      }
    } else if (cift) {
      if (++g.dbl >= 3) return sonra_(g, p, 'hapis', ZAR + 300);
      g.again = true;
    }
    let adim = d1 + d2 + (typeof hiz === 'number' ? hiz : 0);
    if (hiz === 'b') {
      // otobüs: en yakın boş tapuya kadar taşır
      let k = 1;
      while (k < 12 && !(BOARD[(pl.pos + k) % KARE].k === 'p' && g.own[(pl.pos + k) % KARE] === undefined)) k++;
      adim = clamp(k, adim, 12);
    }
    yuru(g, p, (pl.pos + adim) % KARE);
  },
  tick(g, ctx) {
    const now = Date.now();
    if (g.phase === 'son') {
      if (now - g.actAt > 14000) this.bitir(g, ctx);
      return;
    }
    if (g.offers.length) g.offers = g.offers.filter(o => now - o.at < TEKLIF);
    if (g.vote) {
      if (now > g.vote.end) finishVote(g, ctx);
      return;
    }
    if (g.phase === 'yuru' && now >= g.is.at) {
      const { k, p } = g.is;
      g.is = null;
      if (k === 'var') {
        if (g.yol?.maas) salary(g, p, ctx);
        g.phase = 'act';
        land(g, p, ctx);
        if (g.phase !== 'act') return;
      } else if (k === 'hapis') toJail(g, p, ctx);
      else sahne(g, 'hapis', { p, kal: g.pl[p].jail });
      return bitti(g, ctx);
    }
    if (g.auc && now > g.auc.end) {
      const { i, bid, by } = g.auc;
      g.auc = null;
      ctx.fx('sound', 'gavel');
      if (by && g.pl[by].m >= bid) {
        g.pl[by].m -= bid;
        akis(g, by, 'banka', bid);
        g.pl[by].auc = (g.pl[by].auc || 0) + 1;
        this.tapuAl(g, by, i, bid, ctx, true);
      } else {
        sahne(g, 'satilmadi', { i });
        log(g, `${BOARD[i].n} için teklif gelmedi`);
      }
      return bitti(g, ctx);
    }
    if (g.pl[this.cur(g)].ghost && !g.auc) return this.nextTurn(g, ctx);
    if (g.phase === 'act' && !g.hold && now - g.actAt > TUR_SONU) return this.nextTurn(g, ctx);
    if (now > g.endAt + 60000 && !g.auc) this.finish(g, ctx); // son hamleyi yapan beklenmez
  },
  /** Bilgisayarlar açık artırmaya kendi biçtikleri değere kadar girer */
  istekli(g, p, lvl) {
    const pl = g.pl[p],
      A = g.auc;
    if (!A || !pl || pl.ghost || A.by === p) return null;
    A.lim ||= {};
    A.lim[p] ??= Math.min(pl.m - PAY[lvl] / 2, deger(g, p, A.i) * ([0, 0.6, 0.85, 1][lvl] + Math.random() * 0.25));
    const kalan = A.lim[p] - A.bid;
    if (kalan < 10) return null;
    return { x: 'bid', n: kalan > 200 ? pick([10, 50, 100]) : kalan > 80 ? pick([10, 50]) : 10 };
  },
  forceEnd(g, ctx) {
    this.bitir(g, ctx);
  },
  ayrildi(g, p) {
    g.offers = g.offers.filter(o => o.to !== p);
  },
  items: [
    { id: 'altin', n: 'Altın Tapu (rastgele boş tapu bedava)' },
    { id: 'para', n: '+500 hazine' },
    { id: 'kart', n: 'Rastgele sabotaj kartı' },
    { id: 'kasa', n: 'Piyango kasasını doldur (+1000)' },
  ],
  item(g, id, pid, ctx) {
    const pl = g.pl[pid];
    if (!pl || pl.ghost) return;
    if (id === 'altin') {
      const bos = BOARD.filter(s => s.k === 'p' && g.own[s.i] === undefined);
      if (!bos.length) return;
      const s = pick(bos);
      g.own[s.i] = pid;
      ctx.say(`Gökten altın tapu düştü! ${s.n} artık ${ctx.name(pid)} için`, '📜');
      log(g, `Altın tapu: ${s.n}, ${ctx.name(pid)}`);
      checkMissions(g, ctx);
    }
    if (id === 'para') {
      money(g, pid, 500);
      ctx.say(`${ctx.name(pid)} gizli bir hazine buldu: 500 ₺`, '💰');
    }
    if (id === 'kart') {
      const k = pick(Object.keys(SAB));
      pl.cards.push(k);
      ctx.say(`${ctx.name(pid)} gizemli bir kart buldu`, SAB[k].e);
    }
    if (id === 'kasa') {
      g.pot += 1000;
      ctx.say('Piyango kasasına 1.000 ₺ kondu', '🎰');
    }
  },
  devEvent(g, k, ps, ctx) {
    if (EVENTS.some(e => e.id === k)) worldEvent(g, ctx, k);
  },
  view: gor,
  mount: bagla,
};
function doTrade(g, o, ctx) {
  const a = g.pl[o.from],
    b = g.pl[o.to],
    serbest = (i, p) => g.own[i] === p && !g.co[i];
  if (!o.give.every(i => serbest(i, o.from)) || !o.get.every(i => serbest(i, o.to)) || a.m < o.gm || b.m < o.tm)
    return void ctx.say('Takas geçersiz kaldı: tapu ya da para değişmiş', '🔄');
  o.give.forEach(i => (g.own[i] = o.to));
  o.get.forEach(i => (g.own[i] = o.from));
  a.m += o.tm - o.gm;
  b.m += o.gm - o.tm;
  akis(g, o.from, o.to, o.gm);
  akis(g, o.to, o.from, o.tm);
  log(g, `${ctx.name(o.from)} ile ${ctx.name(o.to)} takas yaptı`);
  ctx.say(`${ctx.name(o.from)} ile ${ctx.name(o.to)} takas yaptı`, '🔄');
  ctx.fx('sound', 'coin');
  checkMissions(g, ctx);
}
