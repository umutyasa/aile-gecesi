import { A, F, timer, chip, title, die } from './common.js';
import { esc, pick, shuffle, range, clamp } from '../util.js';

/* ───── TAHTA ───── */
const GC = ['#8d5524', '#7fd1ff', '#ff6fb5', '#ff9a3c', '#ff4d4d', '#ffd23f', '#3ddc84', '#3b5bdb'];
const P = (n, gr, coast = 0) => ({ k: 'p', n, gr, coast });
export const BOARD = [
  { k: 'start', n: 'BAŞLA', e: '🏁' },
  P('Hakkari', 0),
  { k: 'kader', n: 'Kader', e: '📦' },
  P('Şırnak', 0),
  { k: 'tax', n: 'Vergi', e: '💸' },
  P('Sivas', 1),
  P('Erzurum', 1),
  P('Kars', 1),
  { k: 'jail', n: 'Hapis', e: '🚔' },
  P('Trabzon', 2, 1),
  { k: 'sans', n: 'Şans', e: '❓' },
  P('Rize', 2, 1),
  P('Samsun', 2, 1),
  P('Konya', 3),
  P('Kayseri', 3),
  P('Eskişehir', 3),
  { k: 'pot', n: 'Piyango', e: '🎰' },
  P('Bursa', 4),
  { k: 'kader', n: 'Kader', e: '📦' },
  P('Gaziantep', 4),
  P('Adana', 4),
  P('Antalya', 5, 1),
  P('Muğla', 5, 1),
  P('Çeşme', 5, 1),
  { k: 'gojail', n: 'Hapse Git', e: '👮' },
  P('İzmir', 6, 1),
  P('Ankara', 6),
  { k: 'sans', n: 'Şans', e: '❓' },
  P('Kadıköy', 6, 1),
  { k: 'borsa', n: 'Borsa', e: '📈' },
  P('Bebek', 7, 1),
  P('Boğaziçi', 7, 1),
];
const GBASE = [60, 100, 140, 180, 220, 260, 300, 360];
BOARD.forEach((s, i) => {
  if (s.k === 'p') {
    const same = BOARD.filter(x => x.gr === s.gr);
    const idx = same.indexOf(s);
    s.price = GBASE[s.gr] + (idx === same.length - 1 ? 20 : 0);
    s.hc = 50 * (1 + Math.floor(s.gr / 2));
    s.i = i;
  }
});
const RENT_MULT = [1, 5, 15, 30, 40, 55];
const STOCKS = [
  { id: 'thy', n: 'Türk Hava', e: '✈️' },
  { id: 'cay', n: 'Çay A.Ş.', e: '🍵' },
  { id: 'sim', n: 'Simit Holding', e: '🥯' },
];
const SAB = {
  yikim: { n: 'Belediye Yıkımı', e: '🏚️', d: 'Rakibin bir evini yık' },
  grev: { n: 'Kira Grevi', e: '✊', d: 'Rakip 2 tur kira alamaz' },
  haciz: { n: 'Haciz', e: '⛓️', d: 'Rakibin bir tapusu 1 tur donar' },
};
const MISSIONS = [
  { id: 'karadeniz', n: '3 Karadeniz şehrini topla (Trabzon, Rize, Samsun)' },
  { id: 'iflas', n: 'Bir oyuncuyu iflas ettir' },
  { id: 'otel', n: '2 otel dik' },
  { id: 'grup', n: 'Bir renk grubunun tamamına sahip ol' },
  { id: 'ihale', n: '3 açık artırma kazan' },
  { id: 'tapu', n: 'Aynı anda 6 tapuya sahip ol' },
  { id: 'hisse', n: 'Aynı anda 10 hisse senedine sahip ol' },
];
const EVENTS = [
  { id: 'kriz', n: 'Ekonomik Kriz', e: '📉', d: 'Kiralar 3 tur yarıya düştü, borsa çöktü!' },
  { id: 'turizm', n: 'Turizm Sezonu', e: '🏖️', d: 'Sahil şehirlerinde kira 3 tur 2 kat!' },
  { id: 'deprem', n: 'Deprem', e: '🌋', d: 'Bir bölgedeki evler hasar aldı. Sigortalılar kurtuldu.' },
  { id: 'secim', n: 'Seçim', e: '🗳️', d: 'Herkes oy veriyor, kazanan kural 3 tur geçerli!' },
];
const LAWS = [
  { id: 'vergisiz', n: 'Vergiler kalktı' },
  { id: 'kira2', n: 'Kiralar 2 kat' },
  { id: 'maas', n: "BAŞLA'dan geçen +400 alır" },
];

const CARDS = [
  { t: 'Piyangodan çıktı! +150', f: (g, p) => money(g, p, 150) },
  { t: 'Doğum günün! Herkes sana 30 veriyor', f: (g, p, c) => others(g, p).forEach(o => pay(g, o, 30, p, c)) },
  { t: 'Trafik cezası: -80 (kasaya)', f: (g, p, c) => pay(g, p, 80, 'pot', c) },
  { t: 'Belediye Yıkımı kartı kazandın!', f: (g, p) => g.pl[p].cards.push('yikim') },
  { t: 'Kira Grevi kartı kazandın!', f: (g, p) => g.pl[p].cards.push('grev') },
  { t: 'Haciz kartı kazandın!', f: (g, p) => g.pl[p].cards.push('haciz') },
  { t: "BAŞLA'ya git, maaşını al", f: (g, p, c) => moveTo(g, p, 0, c, true) },
  { t: 'Hapse gir! Geçmiş olsun', f: (g, p, c) => toJail(g, p, c) },
  { t: 'Hapisten çıkış kartı 🗝️', f: (g, p) => g.pl[p].free++ },
  { t: '3 kare geri git', f: (g, p, c) => moveTo(g, p, (g.pl[p].pos + 29) % 32, c, false) },
  {
    t: 'Evlerin bakımı: ev başı -25',
    f: (g, p, c) => pay(g, p, 25 * ownedBy(g, p).reduce((a, i) => a + (g.h[i] || 0), 0), 'pot', c),
  },
  {
    t: 'Hisse hediyesi: 2 adet rastgele hisse',
    f: (g, p) => {
      const s = pick(STOCKS).id;
      g.pl[p].st[s] = (g.pl[p].st[s] || 0) + 2;
    },
  },
  {
    t: 'Borsa rüzgarı: tüm hisseler %20 değer kazandı',
    f: g => STOCKS.forEach(s => (g.sp[s.id] = Math.round(g.sp[s.id] * 1.2))),
  },
  { t: 'Sigorta poliçesi hediye 🛡️', f: (g, p) => (g.pl[p].ins = 1) },
  { t: 'Gizli hazine! +250', f: (g, p) => money(g, p, 250) },
  { t: 'Kumarhane baskını: -100 (kasaya)', f: (g, p, c) => pay(g, p, 100, 'pot', c) },
  {
    t: 'En zengin oyuncuya 50 vergi öde',
    f: (g, p, c) => {
      const r = richest(g, p);
      if (r && r !== p) pay(g, p, 50, r, c);
    },
  },
  {
    t: 'Robin Hood: en zenginden 100 al',
    f: (g, p, c) => {
      const r = richest(g, p);
      if (r && r !== p) pay(g, r, 100, p, c);
    },
  },
  { t: "Boğaziçi'ne git!", f: (g, p, c) => moveTo(g, p, 31, c, true) },
  {
    t: 'Rastgele bir rakiple yer değiştir',
    f: (g, p, c) => {
      const o = pick(others(g, p));
      if (o) {
        [g.pl[p].pos, g.pl[o].pos] = [g.pl[o].pos, g.pl[p].pos];
        log(g, `${c.name(p)} ile ${c.name(o)} yer değiştirdi`);
      }
    },
  },
];

/* ───── YARDIMCILAR ───── */
const alive = g => g.ps.filter(p => !g.pl[p].ghost);
const others = (g, p) => alive(g).filter(x => x !== p);
const ownedBy = (g, p) =>
  Object.keys(g.own)
    .filter(i => g.own[i] === p || g.co[i] === p)
    .map(Number);
const log = (g, t) => {
  g.log.unshift(t);
  g.log.length = Math.min(g.log.length, 12);
};
const money = (g, p, n) => {
  g.pl[p].m += n;
};
const worth = (g, p) => {
  const pl = g.pl[p];
  if (pl.ghost) return 0;
  let w = pl.m;
  for (const i of Object.keys(g.own)) {
    const s = BOARD[i];
    const share = g.co[i] ? 0.5 : 1;
    if (g.own[i] === p || g.co[i] === p) w += (s.price + (g.h[i] || 0) * s.hc) * share;
  }
  STOCKS.forEach(s => (w += (pl.st[s.id] || 0) * g.sp[s.id]));
  return Math.round(w);
};
const richest = (g, ex) =>
  alive(g)
    .filter(p => p !== ex)
    .sort((a, b) => worth(g, b) - worth(g, a))[0];
const groupOwner = (g, gr) => {
  const sq = BOARD.filter(s => s.gr === gr);
  const o = g.own[sq[0].i];
  return sq.every(s => g.own[s.i] === o && !g.co[s.i]) ? o : null;
};
function rentOf(g, i) {
  const s = BOARD[i];
  let r = Math.round(s.price / 10) * RENT_MULT[g.h[i] || 0];
  if (!g.h[i] && groupOwner(g, s.gr)) r *= 2;
  if (g.ev.kriz) r = Math.round(r / 2);
  if (g.ev.turizm && s.coast) r *= 2;
  if (g.law?.id === 'kira2') r *= 2;
  return r;
}
function pay(g, from, n, to, ctx) {
  if (n <= 0) return;
  g.pl[from].m -= n;
  if (to === 'pot') g.pot += n;
  else if (to && g.pl[to]) g.pl[to].m += n;
  if (g.pl[from].m < 0) liquidate(g, from, to, ctx);
}
function liquidate(g, p, creditor, ctx) {
  const pl = g.pl[p];
  STOCKS.forEach(s => {
    if (pl.m < 0 && pl.st[s.id]) {
      pl.m += pl.st[s.id] * g.sp[s.id];
      pl.st[s.id] = 0;
    }
  });
  for (const i of ownedBy(g, p).sort((a, b) => (g.h[b] || 0) - (g.h[a] || 0))) {
    while (pl.m < 0 && g.h[i] > 0 && g.own[i] === p) {
      g.h[i]--;
      pl.m += BOARD[i].hc / 2;
    }
  }
  for (const i of ownedBy(g, p)) {
    if (pl.m >= 0) break;
    pl.m += Math.round((BOARD[i].price / 2) * (g.co[i] ? 0.5 : 1));
    release(g, i, p);
  }
  if (pl.m < 0) {
    pl.ghost = 1;
    pl.m = 0;
    g.out.push(p);
    log(g, `💀 ${ctx.name(p)} iflas etti ve hayalet oldu!`);
    ctx.fx('sound', 'boom');
    ownedBy(g, p).forEach(i => release(g, i, p));
    if (creditor && creditor !== 'pot' && g.pl[creditor]) {
      g.pl[p].killer = creditor;
      mission(g, creditor, 'iflas', ctx);
    }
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
function toJail(g, p, ctx) {
  g.pl[p].pos = 8;
  g.pl[p].jail = 3;
  g.dbl = 0;
  g.again = false;
  log(g, `🚔 ${ctx.name(p)} hapse girdi`);
  ctx.fx('sound', 'siren');
}
function moveTo(g, p, to, ctx, passGo) {
  const pl = g.pl[p];
  if (passGo && to <= pl.pos && to !== pl.pos) salary(g, p, ctx);
  pl.pos = to;
  land(g, p, ctx);
}
function salary(g, p, ctx) {
  const n = g.law?.id === 'maas' ? 400 : 200;
  money(g, p, n);
  log(g, `🏁 ${ctx.name(p)} BAŞLA'dan geçti +${n}`);
}
function mission(g, p, id, ctx) {
  const pl = g.pl[p];
  if (pl.mis?.id === id && !pl.misDone) {
    pl.misDone = 1;
    money(g, p, 500);
    log(g, `🎯 ${ctx.name(p)} gizli görevini tamamladı: ${pl.mis.n} (+500)`);
    ctx.say(`${ctx.name(p)} gizli görevini tamamladı! +500`, '🎯');
    ctx.fx('confetti');
  }
}
function checkMissions(g, ctx) {
  for (const p of alive(g)) {
    const own = ownedBy(g, p).filter(i => g.own[i] === p);
    if ([9, 11, 12].every(i => g.own[i] === p)) mission(g, p, 'karadeniz', ctx);
    if (own.filter(i => g.h[i] === 5).length >= 2) mission(g, p, 'otel', ctx);
    if (range(8).some(gr => groupOwner(g, gr) === p)) mission(g, p, 'grup', ctx);
    if ((g.pl[p].auc || 0) >= 3) mission(g, p, 'ihale', ctx);
    if (ownedBy(g, p).length >= 6) mission(g, p, 'tapu', ctx);
    if (STOCKS.reduce((a, s) => a + (g.pl[p].st[s.id] || 0), 0) >= 10) mission(g, p, 'hisse', ctx);
  }
}
function land(g, p, ctx) {
  const pl = g.pl[p],
    s = BOARD[pl.pos];
  if (s.k === 'p') {
    const o = g.own[pl.pos];
    if (o === undefined) {
      g.phase = 'buy';
      return;
    }
    if (o === p || g.co[pl.pos] === p) {
      log(g, `${ctx.name(p)} kendi tapusunda: ${s.n}`);
      return;
    }
    if (g.frozen[pl.pos]) {
      log(g, `⛓️ ${s.n} hacizli, kira yok`);
      return;
    }
    const r = rentOf(g, pl.pos);
    const owners = g.co[pl.pos] ? [o, g.co[pl.pos]] : [o];
    const recv = owners.filter(x => !g.pl[x].strike);
    if (!recv.length) {
      log(g, `✊ Kira grevi! ${ctx.name(p)} kira ödemedi`);
      return;
    }
    const share = Math.round(r / owners.length);
    recv.forEach(x => pay(g, p, share, x, ctx));
    log(g, `💰 ${ctx.name(p)} → ${recv.map(ctx.name).join(' & ')}: ${share * recv.length} kira (${s.n})`);
    ctx.fx('sound', 'coin');
  } else if (s.k === 'sans' || s.k === 'kader') {
    let c = pick(CARDS);
    if (g.curse[p] === 'kart') {
      c = pick(CARDS.filter(x => /ceza|Hapse|-|vergi|bakım/i.test(x.t)));
      delete g.curse[p];
      log(g, '👻 Hayalet kartı yönlendirdi!');
    }
    g.card = { p, t: c.t, at: Date.now() };
    log(g, `${s.e} ${ctx.name(p)}: ${c.t}`);
    c.f(g, p, ctx);
  } else if (s.k === 'tax') {
    if (g.law?.id === 'vergisiz') log(g, '🗳️ Vergiler kalktı, vergi yok!');
    else {
      const n = Math.min(200, Math.max(50, Math.round(worth(g, p) * 0.1)));
      pay(g, p, n, 'pot', ctx);
      log(g, `💸 ${ctx.name(p)} ${n} vergi ödedi (kasaya)`);
    }
  } else if (s.k === 'gojail') toJail(g, p, ctx);
  else if (s.k === 'pot') {
    if (g.pot) {
      money(g, p, g.pot);
      log(g, `🎰 ${ctx.name(p)} piyango kasasını aldı: +${g.pot}`);
      ctx.fx('confetti');
      ctx.fx('sound', 'jackpot');
      g.pot = 0;
    } else log(g, '🎰 Kasa boş');
  } else if (s.k === 'borsa') {
    const st = pick(STOCKS);
    const up = Math.random() < 0.5;
    g.sp[st.id] = Math.max(10, Math.round(g.sp[st.id] * (up ? 1.3 : 0.7)));
    log(g, `📈 Borsa: ${st.e} ${st.n} ${up ? '%30 yükseldi' : '%30 düştü'}`);
  }
}
function roundTick(g, ctx) {
  g.rnd++;
  STOCKS.forEach(s => (g.sp[s.id] = Math.max(10, Math.round(g.sp[s.id] * (0.9 + Math.random() * 0.22)))));
  for (const k of Object.keys(g.ev)) if (--g.ev[k] <= 0) delete g.ev[k];
  if (g.law && --g.law.left <= 0) {
    log(g, `🗳️ "${g.law.n}" kuralı sona erdi`);
    g.law = null;
  }
  for (const p of g.ps) {
    if (g.pl[p].strike) g.pl[p].strike--;
  }
  for (const i of Object.keys(g.frozen)) if (--g.frozen[i] <= 0) delete g.frozen[i];
  g.ps.filter(p => g.pl[p].ghost).forEach(p => (g.pl[p].gp = 1));
  if (g.rnd % 5 === 0) worldEvent(g, ctx);
}
function worldEvent(g, ctx, force) {
  const e = force ? EVENTS.find(x => x.id === force) : pick(EVENTS);
  if (!e) return;
  g.world = { ...e, at: Date.now() };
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
    g.world.d = `${e.d} Bölge: ${BOARD.filter(s => s.gr === gr)
      .map(s => s.n)
      .join(', ')}`;
    BOARD.filter(s => s.gr === gr).forEach(s => {
      const o = g.own[s.i];
      if (g.h[s.i] && !(o && g.pl[o].ins)) g.h[s.i] = Math.max(0, g.h[s.i] - 2);
    });
    ctx.fx('shake');
  }
  if (e.id === 'secim') {
    g.vote = { opts: shuffle(LAWS), v: {}, end: Date.now() + 20000 };
    g.prevPhase = g.phase;
  }
  ctx.say(`${e.e} ${e.n}! ${g.world.d || e.d}`, e.e);
  ctx.fx('sound', 'alarm');
}
function finishVote(g, ctx) {
  const c = {};
  Object.values(g.vote.v).forEach(i => (c[i] = (c[i] || 0) + 1));
  const best = +(Object.keys(c).sort((a, b) => c[b] - c[a])[0] ?? 0);
  g.law = { ...g.vote.opts[best], left: 3 };
  log(g, `🗳️ Seçim sonucu: "${g.law.n}" (3 tur)`);
  ctx.say(`Seçimi kazanan kural: ${g.law.n}`, '🗳️');
  g.vote = null;
}

/* ───── OYUN ───── */
let LAST = null;
const centerHere = w => {
  const c = w.querySelector('.sq.here')?.parentElement;
  if (!c) return;
  w.scrollTo({
    left: c.offsetLeft - w.clientWidth / 2 + c.offsetWidth / 2,
    top: c.offsetTop - w.clientHeight / 2 + c.offsetHeight / 2,
    behavior: 'smooth',
  });
};
const zoomed = () => globalThis.localStorage?.getItem('ezoom') === '1';
const SPEC_D = {
  start: g => `Her geçişte ${g.law?.id === 'maas' ? 400 : 200} maaş alırsın.`,
  kader: () => 'Kader kartı çekersin. İyi de olabilir, kötü de.',
  sans: () => 'Şans kartı çekersin. İyi de olabilir, kötü de.',
  tax: g =>
    g.law?.id === 'vergisiz'
      ? 'Seçim kararıyla vergi şu an yok.'
      : 'Servetinin %10’u kadar vergi (50 ile 200 arası) piyango kasasına gider.',
  jail: () => 'Sadece ziyaret. Hapse düşen çift atarak, 50 ödeyerek ya da rüşvetle çıkar.',
  gojail: () => 'Doğrudan hapse gidersin.',
  pot: g => `Vergiler ve cezalar burada birikir. Buraya gelen kasanın tamamını alır. Şu an: ${g.pot}`,
  borsa: () => 'Rastgele bir hissenin fiyatı %30 yükselir ya da düşer.',
};
function inspect(i) {
  const { g, v } = LAST,
    s = BOARD[i];
  document.querySelector('.deed-ov')?.remove();
  const here = g.ps.filter(p => g.pl[p].pos === i && !g.pl[p].ghost);
  let body;
  if (s.k === 'p') {
    const o = g.own[i],
      h = g.h[i] || 0,
      base = Math.round(s.price / 10);
    const rows = RENT_MULT.map(
      (m, k) =>
        `<tr class="${o !== undefined && h === k ? 'cur' : ''}"><td>${k === 0 ? 'Arsa' : k === 5 ? '🏨 Otel' : '🏠'.repeat(k)}</td><td>${base * m}${k === 0 ? ' <small>(grubun tamamı x2)</small>' : ''}</td></tr>`,
    ).join('');
    body = `<div class="dv-band" style="--g:${GC[s.gr]}"><small>TAPU SENEDİ</small><b>${esc(s.n)}</b></div><div class="dv-body"><div class="dv-meta"><span>Fiyat <b>${s.price}</b></span><span>Ev <b>${s.hc}</b></span>${s.coast ? '<span>🏖️ Sahil</span>' : ''}</div><table class="dv-rent">${rows}</table>${
      o !== undefined
        ? `<div class="dv-own" style="--c:${v.col(o)}">Sahibi: ${v.av(o)} <b>${esc(v.name(o))}</b>${g.co[i] ? ` 🤝 ${v.av(g.co[i])} ${esc(v.name(g.co[i]))}` : ''}<br>Şu anki kira: <b>${rentOf(g, i)}</b>${g.frozen[i] ? ' · ⛓️ hacizli' : ''}</div>`
        : '<div class="dv-own free">Sahipsiz. Üstüne gelen satın alabilir ya da açık artırmaya çıkarabilir.</div>'
    }</div>`;
  } else
    body = `<div class="dv-band sp"><span>${s.e}</span><b>${esc(s.n)}</b></div><div class="dv-body"><p>${esc(SPEC_D[s.k]?.(g) || '')}</p></div>`;
  if (here.length)
    body += `<div class="dv-here">Burada: ${here.map(p => `${v.av(p)} ${esc(v.name(p))}`).join(', ')}</div>`;
  const ov = document.createElement('div');
  ov.className = 'deed-ov';
  ov.innerHTML = `<div class="deed-card">${body}<button class="btn">Kapat</button></div>`;
  ov.onclick = e => {
    if (e.target === ov || e.target.closest('button')) ov.remove();
  };
  document.body.appendChild(ov);
}

export const emlak = {
  id: 'emlak',
  name: 'Emlak Kralı',
  icon: '🏙️',
  cat: 'masa',
  min: 2,
  max: 8,
  long: true,
  badge: 'Emlak Kralı',
  desc: 'Bizim kurallarla: canlı açık artırma, sabotaj, ortaklık ve ihanet, gizli görev, borsa, dünya olayları, hayalet mod.',
  options: [
    { k: 'min', l: 'Süre (dk)', v: [30, 45, 60, 90], d: 45 },
    { k: 'speed', l: 'Hız zarı', v: ['Açık', 'Kapalı'], d: 'Açık' },
    { k: 'money', l: 'Başlangıç parası', v: [1000, 1500, 2000], d: 1500 },
  ],
  init(ctx, o) {
    const ps = shuffle(ctx.ids());
    const mis = shuffle(MISSIONS);
    const pl = {};
    ps.forEach(
      (p, i) =>
        (pl[p] = {
          m: o.money || 1500,
          pos: 0,
          jail: 0,
          free: 0,
          cards: [shuffle(Object.keys(SAB))[0]],
          st: {},
          mis: mis[i % mis.length],
          ins: 0,
          strike: 0,
          auc: 0,
        }),
    );
    return {
      ps,
      pl,
      own: {},
      co: {},
      h: {},
      frozen: {},
      curse: {},
      pot: 0,
      sp: { thy: 100, cay: 80, sim: 60 },
      ev: {},
      law: null,
      rnd: 0,
      ti: 0,
      turnsInRound: 0,
      phase: 'roll',
      dice: null,
      dbl: 0,
      log: ['🏁 Oyun başladı! Bol şans'],
      out: [],
      endAt: Date.now() + (o.min || 45) * 60000,
      speed: (o.speed || 'Açık') === 'Açık',
      offers: [],
    };
  },
  cur(g) {
    return g.ps[g.ti];
  },
  nextTurn(g, ctx) {
    g.again = false;
    g.dbl = 0;
    g.card = null;
    if (alive(g).length <= 1) return this.finish(g, ctx);
    let n = 0;
    do {
      g.ti = (g.ti + 1) % g.ps.length;
      if (g.ti === 0) roundTick(g, ctx);
      n++;
    } while (g.pl[g.ps[g.ti]].ghost && n < 20);
    g.phase = g.vote ? 'vote' : 'roll';
    g.turnAt = Date.now();
  },
  finish(g, ctx) {
    const sc = {};
    g.ps.forEach(p => (sc[p] = g.pl[p].ghost ? g.out.indexOf(p) - 100 : worth(g, p)));
    const w = alive(g).sort((a, b) => worth(g, b) - worth(g, a))[0];
    ctx.end(sc, {
      title: `Emlak Kralı: ${ctx.name(w)}`,
      album: `Emlak Kralı oyununu ${ctx.name(w)} kazandı (${worth(g, w)} servet)`,
    });
  },
  act(g, p, a, ctx) {
    const cur = this.cur(g),
      pl = g.pl[p];
    if (!pl) return;
    const myTurn = p === cur && !pl.ghost;
    // seçim oyu
    if (a.x === 'vote' && g.vote && !pl.ghost && Number.isInteger(a.i) && g.vote.opts[a.i]) {
      g.vote.v[p] = a.i;
      if (alive(g).every(x => g.vote.v[x] !== undefined)) {
        finishVote(g, ctx);
        g.phase = g.prevPhase === 'vote' ? 'roll' : g.prevPhase;
      }
      return;
    }
    // açık artırma teklifi (herkes)
    if (a.x === 'bid' && g.auc && !pl.ghost) {
      if (![10, 50, 100].includes(a.n)) return;
      const amt = g.auc.bid + a.n;
      if (amt > pl.m) return;
      g.auc.bid = amt;
      g.auc.by = p;
      g.auc.end = Math.max(g.auc.end, Date.now() + 4000);
      ctx.fx('sound', 'tick');
      return;
    }
    // takas cevabı
    if (a.x === 'tradeAns') {
      const o = g.offers.find(x => x.id === a.id && x.to === p);
      if (!o) return;
      g.offers = g.offers.filter(x => x !== o);
      if (a.ok) doTrade(g, o, ctx);
      else log(g, `❌ ${ctx.name(p)} takası reddetti`);
      return;
    }
    // ortaklık cevabı
    if (a.x === 'partAns') {
      const o = g.offers.find(x => x.id === a.id && x.to === p);
      if (!o) return;
      g.offers = g.offers.filter(x => x !== o);
      if (a.ok && pl.m >= o.cost && g.own[o.i] === o.from && !g.co[o.i]) {
        pl.m -= o.cost;
        g.pl[o.from].m += o.cost;
        g.co[o.i] = p;
        log(g, `🤝 ${ctx.name(p)} ile ${ctx.name(o.from)} ${BOARD[o.i].n} için ortak oldu`);
      } else log(g, `❌ ${ctx.name(p)} ortaklığı reddetti`);
      return;
    }
    // hayalet güçleri
    if (
      a.x === 'ghost' &&
      pl.ghost &&
      pl.gp &&
      ['kart', 'zar', 'cal'].includes(a.k) &&
      g.pl[a.to] &&
      !g.pl[a.to].ghost
    ) {
      pl.gp = 0;
      const revenge = pl.killer === a.to;
      if (a.k === 'kart') {
        g.curse[a.to] = 'kart';
        log(g, `👻 Bir hayalet ${ctx.name(a.to)}'in kaderiyle oynadı…`);
      }
      if (a.k === 'zar') {
        g.curse[a.to] = revenge ? 'zar2' : 'zar';
        log(g, `👻 ${ctx.name(a.to)} lanetlendi: sonraki zarı düşük gelecek`);
      }
      if (a.k === 'cal') {
        const n = revenge ? 150 : 75;
        pay(g, a.to, n, 'pot', ctx);
        log(g, `👻 Hayalet ${ctx.name(a.to)}'den ${n} çaldı (kasaya)${revenge ? ' 🔥 İNTİKAM!' : ''}`);
      }
      ctx.fx('sound', 'ghost');
      return;
    }
    if (!myTurn) return;
    if (a.x === 'roll' && g.phase === 'roll') return this.roll(g, p, ctx);
    if (a.x === 'jailpay' && g.phase === 'roll' && pl.jail) {
      if (pl.free) pl.free--;
      else pay(g, p, 50, 'pot', ctx);
      pl.jail = 0;
      log(g, `🔓 ${ctx.name(p)} hapisten çıktı`);
      return;
    }
    if (a.x === 'bribe' && g.phase === 'roll' && pl.jail) {
      if (Math.random() < 0.6) {
        pay(g, p, 30, 'pot', ctx);
        pl.jail = 0;
        log(g, `🤫 ${ctx.name(p)} rüşvetle çıktı`);
      } else {
        pay(g, p, 100, 'pot', ctx);
        pl.jail = Math.max(pl.jail, 2);
        log(g, `🚨 ${ctx.name(p)} rüşvet verirken yakalandı! 100 ceza`);
        ctx.fx('sound', 'siren');
        this.nextTurn(g, ctx);
      }
      return;
    }
    if (a.x === 'buy' && g.phase === 'buy') {
      const s = BOARD[pl.pos];
      if (pl.m < s.price) return;
      pl.m -= s.price;
      g.own[pl.pos] = p;
      log(g, `🏠 ${ctx.name(p)} ${s.n} aldı (${s.price})`);
      ctx.fx('sound', 'coin');
      g.phase = 'act';
      checkMissions(g, ctx);
      return;
    }
    if (a.x === 'auction' && g.phase === 'buy') {
      g.auc = { i: pl.pos, bid: 0, by: null, end: Date.now() + 10000 };
      g.phase = 'auction';
      ctx.fx('sound', 'gavel');
      return;
    }
    if (a.x === 'build' && (g.phase === 'act' || g.phase === 'roll')) {
      const i = a.i,
        s = BOARD[i];
      if (g.own[i] !== p || g.co[i] || groupOwner(g, s.gr) !== p || (g.h[i] || 0) >= 5 || pl.m < s.hc) return;
      const grp = BOARD.filter(x => x.gr === s.gr);
      if ((g.h[i] || 0) > Math.min(...grp.map(x => g.h[x.i] || 0))) return;
      pl.m -= s.hc;
      g.h[i] = (g.h[i] || 0) + 1;
      log(g, `${g.h[i] === 5 ? '🏨 Otel' : '🏠 Ev'}: ${ctx.name(p)} → ${s.n}`);
      ctx.fx('sound', 'build');
      checkMissions(g, ctx);
      return;
    }
    if (a.x === 'ins' && !pl.ins && pl.m >= 100) {
      pl.m -= 100;
      pl.ins = 1;
      log(g, `🛡️ ${ctx.name(p)} deprem sigortası yaptırdı`);
      return;
    }
    if (a.x === 'stock') {
      const st = a.s,
        n = +a.n;
      if (!Object.hasOwn(g.sp, st) || !Number.isInteger(n) || Math.abs(n) > 100) return;
      if (n > 0 && pl.m >= g.sp[st] * n) {
        pl.m -= g.sp[st] * n;
        pl.st[st] = (pl.st[st] || 0) + n;
      }
      if (n < 0 && (pl.st[st] || 0) >= -n) {
        pl.m += g.sp[st] * -n;
        pl.st[st] += n;
      }
      checkMissions(g, ctx);
      return;
    }
    if (a.x === 'sab') {
      const k = a.k,
        t = a.to;
      const ci = pl.cards.indexOf(k);
      if (ci < 0 || !g.pl[t] || g.pl[t].ghost || t === p) return;
      if (k === 'yikim') {
        const tgt = ownedBy(g, t)
          .filter(i => g.own[i] === t && g.h[i] > 0)
          .sort((a, b) => g.h[b] - g.h[a])[0];
        if (tgt === undefined) return;
        g.h[tgt]--;
        log(g, `🏚️ ${ctx.name(p)}, ${ctx.name(t)}'in ${BOARD[tgt].n} binasını yıktırdı!`);
      }
      if (k === 'grev') {
        g.pl[t].strike = 2;
        log(g, `✊ ${ctx.name(t)} 2 tur kira alamayacak!`);
      }
      if (k === 'haciz') {
        const tgt = a.i ?? pick(ownedBy(g, t));
        if (tgt === undefined || (g.own[tgt] !== t && g.co[tgt] !== t)) return;
        g.frozen[tgt] = 1;
        log(g, `⛓️ ${BOARD[tgt].n} hacizlendi (1 tur)`);
      }
      pl.cards.splice(ci, 1);
      ctx.fx('sound', 'evil');
      ctx.say(`${SAB[k].e} ${ctx.name(p)} → ${ctx.name(t)}: ${SAB[k].n}!`, SAB[k].e);
      return;
    }
    if (a.x === 'part') {
      const i = a.i;
      if (g.offers.filter(o => o.from === p).length >= 3) return;
      if (g.own[i] !== p || g.co[i] || (g.h[i] || 0) > 0 || !g.pl[a.to] || a.to === p || g.pl[a.to].ghost) return;
      g.offers.push({
        id: Math.random().toString(36).slice(2, 7),
        k: 'part',
        from: p,
        to: a.to,
        i,
        cost: Math.round(BOARD[i].price / 2),
      });
      return;
    }
    if (a.x === 'betray') {
      const i = a.i;
      if (g.co[i] !== p) return;
      const partner = g.own[i];
      const cost = BOARD[i].price;
      if (pl.m < cost) return;
      pl.m -= cost;
      g.pl[partner].m += Math.round(cost / 2);
      g.pot += cost - Math.round(cost / 2);
      g.own[i] = p;
      delete g.co[i];
      log(g, `🗡️ İHANET! ${ctx.name(p)}, ${BOARD[i].n} tapusunu ortağı ${ctx.name(partner)}'den kaptı`);
      ctx.say(`🗡️ İhanet! ${ctx.name(p)} ortağını sırtından vurdu!`, '🗡️');
      ctx.fx('sound', 'evil');
      checkMissions(g, ctx);
      return;
    }
    if (a.x === 'trade') {
      const f = a.f || {};
      const para = v => clamp(Math.floor(+v) || 0, 0, 1e6);
      const liste = l => [...new Set(Array.isArray(l) ? l : [])].slice(0, 28);
      if (g.offers.filter(o => o.from === p).length >= 3) return;
      const o = {
        id: Math.random().toString(36).slice(2, 7),
        k: 'trade',
        from: p,
        to: a.to,
        give: liste(a.give).filter(i => g.own[i] === p && !g.co[i]),
        get: liste(a.get).filter(i => g.own[i] === a.to && !g.co[i]),
        gm: para(f.gm),
        tm: para(f.tm),
      };
      if (!g.pl[a.to] || a.to === p || g.pl[a.to].ghost || (!o.give.length && !o.get.length && !o.gm && !o.tm)) return;
      g.offers.push(o);
      log(g, `🔄 ${ctx.name(p)} → ${ctx.name(a.to)} takas teklifi`);
      return;
    }
    if (a.x === 'end' && g.phase === 'act') {
      if (g.again) {
        g.phase = 'roll';
        g.again = false;
        return;
      }
      this.nextTurn(g, ctx);
    }
  },
  roll(g, p, ctx) {
    const pl = g.pl[p];
    let d1 = 1 + Math.floor(Math.random() * 6),
      d2 = 1 + Math.floor(Math.random() * 6);
    if (g.forceDice) {
      const n = Math.max(2, Math.min(12, +g.forceDice));
      d1 = Math.ceil(n / 2);
      d2 = Math.floor(n / 2);
      g.forceDice = null;
    }
    if (g.curse[p]?.startsWith('zar')) {
      d1 = 1;
      d2 = g.curse[p] === 'zar2' ? 1 : 2;
      delete g.curse[p];
      log(g, '👻 Lanetli zar!');
    }
    const sp = g.speed && !pl.jail ? pick([1, 2, 3, 0, 0, 'b']) : null;
    g.dice = [d1, d2, sp];
    g.rollAt = Date.now();
    ctx.fx('sound', 'dice');
    const isD = d1 === d2;
    if (pl.jail) {
      if (isD) {
        pl.jail = 0;
        log(g, `🎲 Çift attı, hapisten çıktı!`);
      } else {
        pl.jail--;
        if (pl.jail <= 0) {
          pay(g, p, 50, 'pot', ctx);
          log(g, `${ctx.name(p)} cezasını ödeyip çıktı`);
        } else {
          log(g, `${ctx.name(p)} hapiste bekliyor (${pl.jail})`);
          g.phase = 'act';
          return;
        }
      }
    } else if (isD) {
      g.dbl++;
      if (g.dbl >= 3) {
        toJail(g, p, ctx);
        g.phase = 'act';
        return;
      }
      g.again = true;
    }
    let steps = d1 + d2 + (typeof sp === 'number' ? sp : 0);
    if (sp === 'b') {
      // otobüs: en yakın boş tapu ya da kendi tapusuna kadar ilerle
      let k = 1;
      while (k < 12 && !(BOARD[(pl.pos + k) % 32].k === 'p' && g.own[(pl.pos + k) % 32] === undefined)) k++;
      steps = Math.min(Math.max(steps, k), 12);
    }
    const to = (pl.pos + steps) % 32;
    if (to < pl.pos) salary(g, p, ctx);
    pl.pos = to;
    g.phase = 'act';
    land(g, p, ctx);
    if (g.pl[p].ghost) return this.nextTurn(g, ctx);
  },
  tick(g, ctx) {
    const now = Date.now();
    if (g.auc && now > g.auc.end) {
      const { i, bid, by } = g.auc;
      g.auc = null;
      if (by && g.pl[by].m >= bid) {
        g.pl[by].m -= bid;
        g.own[i] = by;
        g.pl[by].auc = (g.pl[by].auc || 0) + 1;
        log(g, `🔨 Açık artırma: ${BOARD[i].n} → ${ctx.name(by)} (${bid})`);
        ctx.fx('sound', 'gavel');
        checkMissions(g, ctx);
      } else log(g, `🔨 ${BOARD[i].n} için teklif gelmedi`);
      g.phase = 'act';
    }
    if (g.vote && now > g.vote.end) {
      finishVote(g, ctx);
      if (g.phase === 'vote') g.phase = 'roll';
    }
    if (now > g.endAt && !g.auc) return this.finish(g, ctx);
    if (g.pl[this.cur(g)]?.ghost && !g.auc) this.nextTurn(g, ctx);
  },
  forceEnd(g, ctx) {
    this.finish(g, ctx);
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
      const free = BOARD.filter(s => s.k === 'p' && g.own[s.i] === undefined);
      if (!free.length) return;
      const s = pick(free);
      g.own[s.i] = pid;
      ctx.say(`✨ Gökten Altın Tapu düştü! ${s.n} artık ${ctx.name(pid)}'in`, '📜');
      log(g, `📜 Altın Tapu: ${s.n} → ${ctx.name(pid)}`);
      checkMissions(g, ctx);
    }
    if (id === 'para') {
      pl.m += 500;
      ctx.say(`💰 ${ctx.name(pid)} gizli bir hazine buldu! +500`, '💰');
    }
    if (id === 'kart') {
      const k = pick(Object.keys(SAB));
      pl.cards.push(k);
      ctx.say(`${ctx.name(pid)} gizemli bir kart buldu: ${SAB[k].n}`, SAB[k].e);
    }
    if (id === 'kasa') {
      g.pot += 1000;
      ctx.say('🎰 Piyango kasası 1000 doldu!', '🎰');
    }
  },
  devEvent(g, k, ps, ctx) {
    if (EVENTS.some(e => e.id === k)) worldEvent(g, ctx, k);
  },
  view(g, v) {
    const me = v.me,
      cur = this.cur(g),
      pl = g.pl[me],
      myTurn = me === cur && pl && !pl.ghost;
    const tok = i =>
      g.ps
        .filter(p => g.pl[p].pos === i && !g.pl[p].ghost)
        .map(p => `<em style="--c:${v.col(p)}">${v.av(p)}</em>`)
        .join('');
    // 9x9 kenar yerleşimi
    const cell = i => {
      const s = BOARD[i];
      const o = g.own[i];
      const h = g.h[i] || 0;
      return `<div class="sq ${s.k} ${i === g.pl[cur]?.pos ? 'here' : ''} ${g.frozen[i] ? 'frz' : ''}" style="${s.k === 'p' ? `--g:${GC[s.gr]};` : ''}${o ? `--o:${v.col(o)};` : ''}" data-sq="${i}">${s.k === 'p' ? '<b class="band"></b>' : `<b class="ic">${s.e}</b>`}<span>${esc(s.n)}</span>${s.k === 'p' && !o ? `<small>${s.price}</small>` : ''}${o ? `<i class="own">${g.co[i] ? '🤝' : ''}${h === 5 ? '🏨' : '•'.repeat(h)}</i>` : ''}<div class="tk">${tok(i)}</div></div>`;
    };
    const pos = i => {
      if (i <= 8) return [9, 9 - i];
      if (i <= 16) return [9 - (i - 8), 1];
      if (i <= 24) return [1, 1 + (i - 16)];
      return [1 + (i - 24), 9];
    };
    let center = '';
    const d = g.dice
      ? `<div class="dice roll" data-k="${g.rollAt}">${die(g.dice[0])}${die(g.dice[1])}${g.dice[2] !== null && g.dice[2] !== undefined ? `<small class="spd">${g.dice[2] === 'b' ? '🚌' : g.dice[2] ? '+' + g.dice[2] : '·'}</small>` : ''}</div>`
      : '';
    center += `<div class="ectr">${d}<div class="small">Sıra: ${v.av(cur)} ${esc(v.name(cur))}</div><div class="small">🎰 ${g.pot} · ⏱ ${timer(g.endAt)}</div>${g.ev.kriz ? '<div class="tag">📉 Kriz</div>' : ''}${g.ev.turizm ? '<div class="tag">🏖️ Turizm</div>' : ''}${g.law ? `<div class="tag">🗳️ ${esc(g.law.n)}</div>` : ''}<div class="elog">${g.log.slice(0, 4).map(esc).join('<br>')}</div></div>`;
    LAST = { g, v };
    let h = title(emlak, `Tur ${g.rnd + 1}`);
    h += `<div class="etools"><button class="pill" data-ezoom>${zoomed() ? '🔎 Küçült' : '🔍 Büyüt'}</button><small>Bilgi için bir kareye dokun</small></div><div class="ewrap"><div class="eboard">${range(
      32,
    )
      .map(i => {
        const [r, c] = pos(i);
        return `<div style="grid-row:${r};grid-column:${c}">${cell(i)}</div>`;
      })
      .join('')}<div class="ecenter">${center}</div></div></div>`;
    // oyuncu şeridi
    h += `<div class="estrip">${g.ps.map(p => `<div class="ep ${p === cur ? 'cur' : ''} ${g.pl[p].ghost ? 'ghost' : ''}" style="--c:${v.col(p)}">${g.pl[p].ghost ? '👻' : v.av(p)}<b>${g.pl[p].ghost ? 'Hayalet' : '₺' + g.pl[p].m}</b><small>${esc(v.name(p))}${g.pl[p].jail ? ' 🚔' : ''}${g.pl[p].strike ? ' ✊' : ''}</small></div>`).join('')}</div>`;
    if (g.card && Date.now() - g.card.at < 6000)
      h += `<div class="card center pop">${g.card.p === me ? 'Kartın' : esc(v.name(g.card.p)) + ' kart çekti'}: <b>${esc(g.card.t)}</b></div>`;
    if (g.world && Date.now() - g.world.at < 8000)
      h += `<div class="card center pop world">${g.world.e} <b>${esc(g.world.n)}</b><br>${esc(g.world.d || '')}</div>`;
    // seçim
    if (g.vote)
      h += `<div class="card"><h4>🗳️ Seçim! Hangi kural gelsin? ${timer(g.vote.end)}</h4>${pl && !pl.ghost ? `<div class="grid1">${g.vote.opts.map((o, i) => `<button class="btn ${g.vote.v[me] === i ? '' : 'ghost'}" ${A({ t: 'g', x: 'vote', i })}>${esc(o.n)} (${Object.values(g.vote.v).filter(x => x === i).length})</button>`).join('')}</div>` : ''}</div>`;
    // açık artırma
    if (g.auc) {
      const s = BOARD[g.auc.i];
      h += `<div class="card auc pop"><h4>🔨 Canlı açık artırma: ${esc(s.n)} <small>(değeri ${s.price})</small></h4><div class="big center">${g.auc.bid} ${g.auc.by ? v.av(g.auc.by) : ''} ${timer(g.auc.end)}</div>${pl && !pl.ghost ? `<div class="grid3">${[10, 50, 100].map(n => `<button class="btn" ${g.auc.bid + n <= pl.m ? A({ t: 'g', x: 'bid', n }) : 'disabled'}>+${n}</button>`).join('')}</div>` : ''}</div>`;
    }
    // teklifler
    for (const o of g.offers.filter(o => o.to === me)) {
      if (o.k === 'part')
        h += `<div class="card offer">🤝 ${chip(v, o.from)} seni <b>${esc(BOARD[o.i].n)}</b> için ortaklığa çağırıyor. Bedel: ${o.cost}. Kira paylaşılır.<div class="row"><button class="btn" ${A({ t: 'g', x: 'partAns', id: o.id, ok: 1 })}>Kabul</button><button class="btn ghost" ${A({ t: 'g', x: 'partAns', id: o.id, ok: 0 })}>Ret</button></div></div>`;
      if (o.k === 'trade')
        h += `<div class="card offer">🔄 ${chip(v, o.from)} takas teklif ediyor:<br>Verecek: ${[...o.give.map(i => BOARD[i].n), o.gm ? '₺' + o.gm : ''].filter(Boolean).map(esc).join(', ') || '—'}<br>İstiyor: ${[...o.get.map(i => BOARD[i].n), o.tm ? '₺' + o.tm : ''].filter(Boolean).map(esc).join(', ') || '—'}<div class="row"><button class="btn" ${A({ t: 'g', x: 'tradeAns', id: o.id, ok: 1 })}>Kabul</button><button class="btn ghost" ${A({ t: 'g', x: 'tradeAns', id: o.id, ok: 0 })}>Ret</button></div></div>`;
    }
    // aksiyonlar
    if (myTurn && !g.vote) {
      if (g.phase === 'roll')
        h += pl.jail
          ? `<div class="card center">🚔 Hapistesin (${pl.jail} tur)</div><div class="grid3"><button class="btn" ${A({ t: 'g', x: 'roll' })}>🎲 Çift dene</button><button class="btn ghost" ${A({ t: 'g', x: 'jailpay' })}>${pl.free ? '🗝️ Kart kullan' : '💵 50 öde'}</button><button class="btn danger" ${A({ t: 'g', x: 'bribe' })}>🤫 Rüşvet (30)</button></div>`
          : `<button class="btn big" ${A({ t: 'g', x: 'roll' })}>🎲 Zar at</button>`;
      if (g.phase === 'buy') {
        const s = BOARD[pl.pos];
        h += `<div class="card center"><b>${esc(s.n)}</b> · ${s.price} · Kira ${Math.round(s.price / 10)}${s.coast ? ' · 🏖️ sahil' : ''}<div class="row"><button class="btn" ${pl.m >= s.price ? A({ t: 'g', x: 'buy' }) : 'disabled'}>🏠 Satın al</button><button class="btn ghost" ${A({ t: 'g', x: 'auction' })}>🔨 Açık artırma</button></div></div>`;
      }
      if (g.phase === 'act')
        h += `<button class="btn big" ${A({ t: 'g', x: 'end' })}>${g.again ? '🎲 Çift attın, tekrar at' : '✔️ Turu bitir'}</button>`;
    }
    // hayalet paneli
    if (pl?.ghost)
      h += `<div class="card ghostp"><h4>👻 Hayalet modu ${pl.gp ? '(güç hazır)' : '(sonraki turda hazır)'}</h4>${
        pl.gp
          ? `<div class="small">Bir hedef seç:</div>${others(g, me)
              .map(
                t =>
                  `<div class="row small">${chip(v, t)}${t === pl.killer ? ' 🔥' : ''}<button class="btn sm ghost" ${A({ t: 'g', x: 'ghost', k: 'zar', to: t })}>🎲 Lanet</button><button class="btn sm ghost" ${A({ t: 'g', x: 'ghost', k: 'kart', to: t })}>📦 Kader</button><button class="btn sm ghost" ${A({ t: 'g', x: 'ghost', k: 'cal', to: t })}>💸 Çal</button></div>`,
              )
              .join('')}`
          : ''
      }</div>`;
    // yönetim paneli
    if (pl && !pl.ghost) {
      const mine = ownedBy(g, me);
      h += `<details class="card"><summary>🎯 Gizli görevin</summary>${esc(pl.mis.n)} ${pl.misDone ? '✅' : '(+500)'}</details>`;
      h += `<details class="card" ${myTurn && g.phase === 'act' ? '' : ''}><summary>🏠 Tapuların (${mine.length})</summary>${
        mine
          .map(i => {
            const s = BOARD[i];
            const canB = myTurn && g.own[i] === me && !g.co[i] && groupOwner(g, s.gr) === me && (g.h[i] || 0) < 5;
            return `<div class="deed" style="--g:${GC[s.gr]}"><b>${esc(s.n)}</b> ${g.h[i] === 5 ? '🏨' : '🏠'.repeat(g.h[i] || 0)} <small>kira ${rentOf(g, i)}${g.co[i] ? ` · ortak: ${g.own[i] === me ? v.name(g.co[i]) : v.name(g.own[i])}` : ''}</small>${canB ? `<button class="btn sm" ${A({ t: 'g', x: 'build', i })}>+${(g.h[i] || 0) >= 4 ? '🏨' : '🏠'} ${s.hc}</button>` : ''}${myTurn && g.co[i] === me ? `<button class="btn sm danger" ${A({ t: 'g', x: 'betray', i })}>🗡️ İhanet (${s.price})</button>` : ''}${
              myTurn && g.own[i] === me && !g.co[i] && !g.h[i]
                ? `<select data-sel="part-${i}">${others(g, me)
                    .map(t => `<option value="${t}">${esc(v.name(t))}</option>`)
                    .join('')}</select><button class="btn sm ghost" data-part="${i}">🤝 Ortaklık</button>`
                : ''
            }</div>`;
          })
          .join('') || '<div class="muted small">Henüz tapun yok</div>'
      }</details>`;
      h += `<details class="card"><summary>📈 Borsa</summary>${STOCKS.map(s => `<div class="row small">${s.e} ${s.n}: <b>${g.sp[s.id]}</b> · sende ${pl.st[s.id] || 0}${myTurn ? `<button class="btn sm" ${A({ t: 'g', x: 'stock', s: s.id, n: 1 })}>Al</button><button class="btn sm ghost" ${A({ t: 'g', x: 'stock', s: s.id, n: -1 })}>Sat</button>` : ''}</div>`).join('')}${!pl.ins ? (myTurn ? `<button class="btn sm ghost" ${A({ t: 'g', x: 'ins' })}>🛡️ Deprem sigortası (100)</button>` : '') : '<div class="small">🛡️ Sigortalısın</div>'}</details>`;
      if (pl.cards.length)
        h += `<details class="card"><summary>🃏 Sabotaj kartların (${pl.cards.length})</summary>${pl.cards
          .map(
            k =>
              `<div class="row small">${SAB[k].e} <b>${SAB[k].n}</b>: ${SAB[k].d}</div>${
                myTurn
                  ? `<div class="row">${others(g, me)
                      .map(
                        t =>
                          `<button class="btn sm ghost" ${A({ t: 'g', x: 'sab', k, to: t })}>${v.av(t)} ${esc(v.name(t))}</button>`,
                      )
                      .join('')}</div>`
                  : ''
              }`,
          )
          .join('')}</details>`;
      if (myTurn)
        h += `<details class="card"><summary>🔄 Takas teklif et</summary><div class="trade" data-trade>${others(g, me)
          .map(
            t =>
              `<label class="row small"><input type="radio" name="tt" value="${t}"> ${v.av(t)} ${esc(v.name(t))}</label>`,
          )
          .join('')}<div class="small">Vereceklerin:</div>${mine
          .filter(i => g.own[i] === me && !g.co[i])
          .map(i => `<label class="small"><input type="checkbox" data-give="${i}"> ${esc(BOARD[i].n)}</label>`)
          .join(' ')}<div class="small">İstediklerin:</div>${others(g, me)
          .map(t =>
            ownedBy(g, t)
              .filter(i => g.own[i] === t && !g.co[i])
              .map(
                i =>
                  `<label class="small" data-of="${t}"><input type="checkbox" data-get="${i}"> ${esc(BOARD[i].n)} (${esc(v.name(t))})</label>`,
              )
              .join(' '),
          )
          .join(
            ' ',
          )}<div class="row"><input type="number" data-gm placeholder="Vereceğin ₺" min="0"><input type="number" data-tm placeholder="İstediğin ₺" min="0"></div><button class="btn sm" data-trade-send>Teklif gönder</button></div></details>`;
    }
    h += `<details class="card small"><summary>📜 Olaylar</summary>${g.log.map(esc).join('<br>')}</details>`;
    return h;
  },
  mount(root, v, send) {
    const wrap = root.querySelector('.ewrap');
    if (wrap) {
      wrap.classList.toggle('zoom', zoomed());
      if (zoomed() && wrap.dataset.pos !== String(this.cur(LAST.g) + ':' + LAST.g.pl[this.cur(LAST.g)]?.pos)) {
        wrap.dataset.pos = this.cur(LAST.g) + ':' + LAST.g.pl[this.cur(LAST.g)]?.pos;
        centerHere(wrap);
      }
    }
    if (!root._emlak) {
      root._emlak = true;
      root.addEventListener('click', e => {
        const z = e.target.closest('[data-ezoom]');
        if (z) {
          localStorage.setItem('ezoom', zoomed() ? '0' : '1');
          const w = root.querySelector('.ewrap');
          w?.classList.toggle('zoom', zoomed());
          if (w && zoomed()) centerHere(w);
          z.textContent = zoomed() ? '🔎 Küçült' : '🔍 Büyüt';
          return;
        }
        const q = e.target.closest('[data-sq]');
        if (q && LAST) inspect(+q.dataset.sq);
      });
    }
    root.querySelectorAll('[data-part]').forEach(
      b =>
        (b.onclick = () => {
          const i = +b.dataset.part;
          const to = root.querySelector(`[data-sel="part-${i}"]`)?.value;
          if (to) send({ t: 'g', x: 'part', i, to });
        }),
    );
    const tr = root.querySelector('[data-trade]');
    if (!tr) return;
    tr.querySelector('[data-trade-send]').onclick = () => {
      const to = tr.querySelector('input[name=tt]:checked')?.value;
      if (!to) return alert('Kime teklif edeceğini seç');
      send({
        t: 'g',
        x: 'trade',
        to,
        give: [...tr.querySelectorAll('[data-give]:checked')].map(x => +x.dataset.give),
        get: [...tr.querySelectorAll('[data-get]:checked')].map(x => +x.dataset.get),
        f: { gm: tr.querySelector('[data-gm]').value, tm: tr.querySelector('[data-tm]').value },
      });
    };
  },
};
function doTrade(g, o, ctx) {
  const a = g.pl[o.from],
    b = g.pl[o.to];
  if (o.give.some(i => g.own[i] !== o.from) || o.get.some(i => g.own[i] !== o.to) || a.m < o.gm || b.m < o.tm)
    return log(g, '❌ Takas geçersiz oldu');
  o.give.forEach(i => {
    g.own[i] = o.to;
  });
  o.get.forEach(i => {
    g.own[i] = o.from;
  });
  a.m += o.tm - o.gm;
  b.m += o.gm - o.tm;
  log(g, `✅ Takas: ${ctx.name(o.from)} ⇄ ${ctx.name(o.to)}`);
  ctx.fx('sound', 'coin');
  checkMissions(g, ctx);
}
