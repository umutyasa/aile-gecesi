import { GAMES } from './games/index.js';
import { COLORS, RANK_PTS, ranking, pick, shuffle } from './util.js';
import { ad, avatar } from './temiz.js';

export const SURPRISES = [
  {
    id: 'cift',
    em: '⚡',
    text: '2 Kat Puan! Bu oyunun puanları ikiye katlandı',
    f: p => {
      for (const k in p) p[k] *= 2;
    },
  },
  {
    id: 'son',
    em: '🎁',
    text: 'Teselli Ödülü! Sonuncuya +5 puan',
    f: (p, r) => {
      const l = r.at(-1);
      if (l) p[l[0]] += 5;
    },
  },
  {
    id: 'cal',
    em: '🦹',
    text: 'Puan Hırsızı! Sonuncu, birinciden 3 puan çaldı',
    f: (p, r) => {
      if (r.length > 1) {
        p[r[0][0]] -= 3;
        p[r.at(-1)[0]] += 3;
      }
    },
  },
  {
    id: 'zar',
    em: '🎲',
    text: 'Şans Zarı! Herkese 1-6 arası puan',
    f: p => {
      for (const k in p) p[k] += 1 + Math.floor(Math.random() * 6);
    },
  },
  {
    id: 'ters',
    em: '🙃',
    text: 'Ters Dünya! Birinci ile sonuncunun puanları yer değiştirdi',
    f: (p, r) => {
      if (r.length > 1) {
        const a = r[0][0],
          b = r.at(-1)[0];
        [p[a], p[b]] = [p[b], p[a]];
      }
    },
  },
  {
    id: 'robin',
    em: '🏹',
    text: 'Robin Hood! Birinciden 2 puan alındı, diğer herkese +1',
    f: (p, r) => {
      if (r.length > 1) {
        p[r[0][0]] -= 2;
        r.slice(1).forEach(x => (p[x[0]] += 1));
      }
    },
  },
];

export const DEFAULT_CARDS = {
  odul: [
    'Kumanda bir gün senin',
    'Bulaşıktan muafsın',
    'Akşam yemeğini sen seçiyorsun',
    'Herkes sana bir çay getirecek',
    'Sıradaki oyunu sen seçiyorsun',
    'Bir hafta "Şampiyon" diye çağrılacaksın',
  ],
  ceza: [
    'Bulaşıklar senden',
    'Herkese çay demleyeceksin',
    'Bir şarkı söyleyeceksin',
    'Sofrayı sen toplayacaksın',
    '1 dakika tavuk taklidi',
    'Yarın ekmeği sen alacaksın',
    'Herkese birer iltifat edeceksin',
  ],
};

export function newRoom(code, hostPid) {
  return {
    v: 0,
    code,
    host: hostPid,
    phase: 'lobby',
    players: {},
    order: [],
    tot: {},
    gameId: null,
    g: null,
    last: null,
    night: null,
    mods: {},
    banner: null,
    created: Date.now(),
  };
}

export function removeBot(S) {
  if (S.players.bot) {
    delete S.players.bot;
    S.order = S.order.filter(p => p !== 'bot');
    delete S.tot.bot;
  }
}

/** 3-2-1 bu kadar sürer; bitmeden kimse hamle yapamaz, süreler işlemez */
export const GERI = 2100;
const DEVIR = 20000; // bu kadar kopuk kalanın yerine bilgisayar geçer
const OY_SURE = 40000;

export const activeIds = (S, G) =>
  S.order.filter(p => {
    const x = S.players[p];
    return x && !x.spec && !x.gitti && !x.yok && (!x.bot || !G || G.bots || p === 'bot');
  });
/** Şu an başında olan insanlar (oylamada sayılanlar) */
export const buradakiler = S =>
  S.order.filter(p => {
    const x = S.players[p];
    return x && !x.bot && !x.off && !x.gitti && !x.spec;
  });
const duyur = (S, em, text) => (S.banner = { text, em, at: Date.now() });
const oyunda = (S, p) => !!S.g && JSON.stringify(S.g).includes(`"${p}"`);
const sil = (S, p) => {
  delete S.players[p];
  S.order = S.order.filter(x => x !== p);
};
const gidenleriSil = S => S.order.filter(p => S.players[p]?.gitti).forEach(p => sil(S, p));

/** Kişi odadan çıktı ya da çıkarıldı: oyun sürüyorsa yerine bilgisayar geçer, yoksa listeden düşer */
export function ayrildi(S, pid, cikarildi = false) {
  const x = S.players[pid];
  if (!x) return;
  if (S.phase !== 'game' || !oyunda(S, pid)) return sil(S, pid);
  const G = GAMES[S.gameId];
  Object.assign(x, { off: true, offAt: Date.now(), yb: true, gitti: true });
  duyur(S, '🚪', `${x.name} ${cikarildi ? 'çıkarıldı' : 'ayrıldı'}${G.auto ? ', yerine bilgisayar oynuyor' : ''}`);
  G.ayrildi?.(S.g, pid, makeCtx(S, {}));
  if (S.phase === 'game' && !buradakiler(S).length) oyunuKapat(S);
}
/** Bağlantı durumu: kopunca saat başlar, dönen yerini kendiliğinden geri alır */
export function bagli(S, pid, acik) {
  const x = S.players[pid];
  if (!x || x.bot || x.gitti) return;
  if (!acik) {
    if (!x.off) Object.assign(x, { off: true, offAt: Date.now() });
    return;
  }
  if (!x.off) return;
  if (x.yb && S.phase === 'game') duyur(S, '👋', `${x.name} geri döndü`);
  for (const k of ['off', 'offAt', 'yb', 'yok', 'dolan']) delete x[k];
}
function oyunuKapat(S) {
  gidenleriSil(S);
  S.phase = S.night ? 'wheel' : 'lobby';
  S.g = S.oy = null;
  if (S.night) S.night.wheel = null;
}
export const isBot = (S, p) => !!S.players[p]?.bot;
const BOT_NAMES = [
  'Robo Ali',
  'Mekanik Ayşe',
  'Çip Cemil',
  'Devre Derya',
  'Pilli Piraye',
  'Vidalı Veli',
  'Sensör Selin',
];
export const nameOf = (S, p) => S.players[p]?.name || '?';

function makeCtx(S, extra) {
  const ctx = {
    S,
    now: Date.now(),
    name: p => nameOf(S, p),
    ids: () => activeIds(S, GAMES[S.gameId]),
    fx: (kind, data) => (S._fx ||= []).push({ kind, data }),
    say: (text, em = '📣') => {
      S.banner = { text, em, at: Date.now() };
    },
    end: (scores, info = {}) => endGame(S, scores, info, extra),
    /** Ekrandaki hareket bitene kadar bilgisayar beklesin, süre işlemesin */
    mola: ms => (S.mola = Math.max(S.mola || 0, Date.now() + ms * (S.hiz || 1))),
  };
  return ctx;
}

export function startGame(S, id, opts, extra) {
  const G = GAMES[id];
  if (!G) return;
  removeBot(S);
  gidenleriSil(S);
  const simdi = Date.now();
  for (const x of Object.values(S.players)) {
    if (!x.off) delete x.yb;
    x.yok = (x.off && simdi - (x.offAt || simdi) > 45000) || undefined; // çoktan gitmiş kişi yeni oyuna alınmaz
    delete x.dolan;
  }
  if (G.cat === 'duel' && G.min === 1 && activeIds(S).length === 1) {
    S.players.bot = { name: 'Bilgisayar', av: '🤖', color: '#8d99ae', bot: true, spec: false, joined: Date.now() };
    S.order.push('bot');
  }
  S.gameId = id;
  const ids = activeIds(S, G);
  if (ids.length < G.min) {
    S.gameId = S.last?.gameId || null;
    S.banner = { text: `${G.name} için en az ${G.min} oyuncu gerekli`, em: '⚠️', at: Date.now() };
    return;
  }
  S.gameId = id;
  S.phase = 'game';
  S.last = null;
  const ctx = makeCtx(S, extra);
  S.g = G.init(ctx, opts || {});
  ertele(S.g, GERI);
  S.g.startAt = simdi;
  S.g.opts = S.g.opts || opts || {};
  S.basla = simdi + GERI;
  S.turn = S.oy = null;
  S.mola = 0;
  delete S.ileri;
}
/** Oyunun kurduğu bütün saatler (bitiş, patlama, sıradaki sayı) geri sayım kadar ileri alınır */
function ertele(o, ms, d = 0) {
  if (!o || typeof o !== 'object' || d > 3) return;
  for (const k of Object.keys(o))
    if (typeof o[k] === 'number' && o[k] > 1.5e12 && o[k] < 4e12) o[k] += ms;
    else if (o[k] && typeof o[k] === 'object') ertele(o[k], ms, d + 1);
}

function endGame(S, scores, info, extra) {
  const G = GAMES[S.gameId];
  const raw = { ...scores };
  const r = ranking(raw);
  const pts = {};
  r.forEach(([p, , rank]) => (pts[p] = RANK_PTS[rank] ?? 1));
  let surprise = null;
  if (S.mods.double) {
    for (const k in pts) pts[k] *= 2;
    surprise = { em: '⚡', text: 'Bu oyun 2 kat puanlıydı!' };
    S.mods.double = false;
  } else if (S.night && r.length > 1 && Math.random() < 0.25) {
    const s = pick(SURPRISES);
    s.f(pts, r);
    surprise = { em: s.em, text: s.text };
  }
  for (const [p, v] of Object.entries(pts)) {
    S.tot[p] = (S.tot[p] || 0) + v;
    if (S.night) S.night.tot[p] = (S.night.tot[p] || 0) + v;
  }
  const winners = r.filter(x => x[2] === 0).map(x => x[0]);
  if (winners.length === 1) {
    const w = winners[0];
    S.streak = S.streak?.pid === w ? { pid: w, n: S.streak.n + 1 } : { pid: w, n: 1 };
  } else S.streak = null;
  (S._log ||= []).push({
    at: Date.now(),
    game: S.gameId,
    players: Object.keys(raw).map(p => nameOf(S, p)),
    winner: winners.map(p => nameOf(S, p)).join(', '),
  });
  S.last = {
    gameId: S.gameId,
    raw,
    pts,
    winners,
    title: info.title || '',
    note: info.note || '',
    surprise,
    at: Date.now(),
  };
  if (S.night) S.night.played.push(S.gameId);
  S.phase = 'result';
  S.oy = null;
  const realPts = Object.fromEntries(Object.entries(pts).filter(([p]) => p !== 'bot'));
  (S._league ||= []).push({
    gameId: S.gameId,
    pts: realPts,
    winners: winners.filter(p => p !== 'bot'),
    names: Object.fromEntries(Object.keys(realPts).map(p => [p, nameOf(S, p)])),
    album: info.album || null,
    badge: G?.badge,
  });
  (S._fx ||= []).push({ kind: 'confetti' }, { kind: 'sound', data: 'tada' });
}

export function nightPool(S) {
  const n = activeIds(S).length;
  return Object.values(GAMES)
    .filter(G => !G.long && !G.tool && n >= G.min && n <= (G.max || 8) && !(S.night?.played || []).includes(G.id))
    .map(G => G.id);
}

export function apply(S, pid, a, extra = {}) {
  const isHost = pid === S.host;
  const ctx = () => makeCtx(S, extra);
  switch (a.t) {
    case 'join': {
      if (!S.players[pid]) {
        const used = Object.values(S.players).map(p => p.color);
        const n = activeIds(S).length;
        S.players[pid] = {
          name: ad(a.name) || 'Oyuncu',
          av: avatar(a.av),
          color: COLORS.find(c => !used.includes(c)) || pick(COLORS),
          spec: n >= 8,
          joined: Date.now(),
        };
        S.order.push(pid);
        S.tot[pid] ||= 0;
        (S._fx ||= []).push({ kind: 'sound', data: 'join' });
      } else {
        const x = S.players[pid];
        x.name = ad(a.name) || x.name;
        x.av = avatar(a.av);
        delete x.gitti;
        bagli(S, pid, true);
      }
      return;
    }
    case 'addbot': {
      if (!isHost || activeIds(S).length >= 8) return;
      const n = Object.values(S.players).filter(p => p.bot).length;
      let pid2 = 'bot' + Date.now().toString(36);
      while (S.players[pid2]) pid2 += 'x';
      const used = Object.values(S.players).map(p => p.color);
      S.players[pid2] = {
        name: BOT_NAMES[n % BOT_NAMES.length],
        av: '🤖',
        lvl: [1, 2, 3].includes(+a.lvl) ? +a.lvl : 2,
        color: COLORS.find(c => !used.includes(c)) || pick(COLORS),
        bot: true,
        spec: false,
        joined: Date.now(),
      };
      S.order.push(pid2);
      S.tot[pid2] ||= 0;
      return;
    }
    case 'botlvl':
      if (isHost && S.players[a.pid]?.bot) S.players[a.pid].lvl = (S.players[a.pid].lvl % 3) + 1;
      return;
    case 'rmbot':
      if (isHost && S.players[a.pid]?.bot && S.phase !== 'game') {
        delete S.players[a.pid];
        S.order = S.order.filter(x => x !== a.pid);
      }
      return;
    case 'turnlimit':
      if (isHost) S.turnLimit = [0, 20, 30, 45, 60, 90].includes(+a.v) ? +a.v : 45;
      return;
    case 'kick':
      if (isHost && a.pid !== S.host) ayrildi(S, a.pid, true);
      return;
    case 'hiz':
      if (isHost) S.hiz = [0.6, 1, 1.5].includes(+a.v) ? +a.v : 1;
      return;
    // oyundan çıkan odada kalır; yerine bilgisayar oynar, istediği an geri döner
    case 'cik': {
      const x = S.players[pid];
      if (S.phase !== 'game' || !x || x.yb) return;
      x.yb = true;
      duyur(S, '🤖', `${x.name} oyundan çıktı${GAMES[S.gameId].auto ? ', yerine bilgisayar oynuyor' : ''}`);
      if (!buradakiler(S).some(p => !S.players[p].yb && oyunda(S, p))) oyunuKapat(S);
      return;
    }
    case 'don':
      if (S.players[pid]?.yb) {
        delete S.players[pid].yb;
        delete S.players[pid].dolan;
      }
      return;
    case 'oy':
      return oyla(S, pid, a.k, extra);
    case 'spec':
      if (S.players[pid]) {
        const n = activeIds(S).length;
        S.players[pid].spec = a.v ? true : n >= 8;
      }
      return;
    case 'start':
      if (isHost) {
        S.night = a.keepNight ? S.night : null;
        startGame(S, a.game, a.opts, extra);
      }
      return;
    case 'abort':
      if (isHost) oyunuKapat(S);
      return;
    case 'lobby':
      if (isHost) {
        removeBot(S);
        gidenleriSil(S);
        S.oy = null;
        S.phase = 'lobby';
        S.g = null;
        S.night = null;
      }
      return;
    case 'night':
      if (isHost) {
        S.night = { count: Math.max(2, Math.min(10, a.count || 5)), played: [], tot: {}, wheel: null };
        S.phase = 'wheel';
      }
      return;
    case 'spin': {
      if (!isHost || S.phase !== 'wheel' || S.night?.wheel?.result) return;
      const pool = nightPool(S);
      if (!pool.length) {
        S.phase = 'nightEnd';
        finishNight(S, extra);
        return;
      }
      // çıkan oyun çarkta görünen dilimlerden biri olmalı
      const dilim = shuffle(pool).slice(0, 12);
      S.night.wheel = { result: pick(dilim), at: Date.now(), pool: dilim };
      (S._fx ||= []).push({ kind: 'sound', data: 'spin' });
      return;
    }
    case 'next': {
      if (!isHost) return;
      removeBot(S);
      gidenleriSil(S);
      S.oy = null;
      if (S.night) {
        if (S.night.played.length >= S.night.count) {
          S.phase = 'nightEnd';
          finishNight(S, extra);
        } else {
          S.phase = 'wheel';
          S.night.wheel = null;
        }
      } else {
        S.phase = 'lobby';
      }
      S.g = null;
      return;
    }
    case 'again':
      if (isHost && S.last) startGame(S, S.last.gameId, S.g?.opts, extra);
      return;
    case 'g': {
      const x = S.players[pid];
      if (S.phase !== 'game' || !S.g || !x || x.gitti || Date.now() < (S.basla || 0)) return;
      if (a.n) (S.hn ||= {})[pid] = a.n;
      if (x.yb) delete x.yb; // dokunan kişi yerini geri alır
      if (x.dolan) delete x.dolan;
      GAMES[S.gameId].act(S.g, pid, a, ctx());
      if (S.turn?.t?.[pid]) S.turn.t[pid] = Date.now(); // yalnız kendi süresi yenilenir
      return;
    }
    case 'dev':
      return devOp(S, a, extra);
  }
}

function finishNight(S, extra) {
  const r = ranking(S.night.tot);
  const cards = extra.cards || DEFAULT_CARDS;
  const first = r[0]?.[0],
    last = r.length > 1 ? r.at(-1)[0] : null;
  S.night.end = {
    ranks: r,
    odul: first ? { pid: first, card: pick(cards.odul?.length ? cards.odul : DEFAULT_CARDS.odul) } : null,
    ceza: last ? { pid: last, card: pick(cards.ceza?.length ? cards.ceza : DEFAULT_CARDS.ceza) } : null,
  };
  (S._fx ||= []).push({ kind: 'confetti' }, { kind: 'sound', data: 'fanfare' });
  (S._album ||= []).push({
    text: `Oyun gecesi şampiyonu: ${nameOf(S, first)}${last ? ` · Ceza: ${nameOf(S, last)} (${S.night.end.ceza.card})` : ''}`,
    at: Date.now(),
  });
}

/** Oyuncuların ortak kararı: ev sahibi hemen uygular, oyuncularda buradakilerin yarısından fazlası gerekir */
const OYLAR = {
  kapat: ['game', S => oyunuKapat(S)],
  bastan: ['game', (S, e) => startGame(S, S.gameId, S.g?.opts, e)],
  tekrar: ['result', (S, e) => S.last && startGame(S, S.last.gameId, S.g?.opts, e)],
  devam: ['result', (S, e) => apply(S, S.host, { t: 'next' }, e)],
};
function oyla(S, pid, k, extra) {
  const [asama, uygula] = Object.hasOwn(OYLAR, k) ? OYLAR[k] : [];
  if (!uygula || S.phase !== asama || !buradakiler(S).includes(pid)) return;
  if (pid !== S.host) {
    const simdi = Date.now();
    if (S.oy?.k !== k || simdi - S.oy.at > OY_SURE) S.oy = { k, ev: {}, at: simdi, by: pid };
    S.oy.ev[pid] = 1;
    const hak = buradakiler(S);
    if (hak.filter(p => S.oy.ev[p]).length * 2 <= hak.length) return;
  }
  S.oy = null;
  uygula(S, extra);
}

export function tick(S, extra = {}) {
  const now = Date.now();
  if (S.banner && now - S.banner.at > 6000) S.banner = null;
  if (S.oy && now - S.oy.at > OY_SURE) S.oy = null;
  if (S.phase === 'wheel' && S.night?.wheel?.result && now - S.night.wheel.at > 5200) {
    const id = S.night.wheel.result;
    S.night.wheel = null;
    startGame(S, id, {}, extra);
    return;
  }
  if (S.phase !== 'game' || !S.g || now < (S.basla || 0)) return;
  const G = GAMES[S.gameId];
  for (const [p, x] of Object.entries(S.players))
    if (x.off && !x.yb && !x.bot && now - (x.offAt ||= now) > DEVIR) {
      x.yb = true;
      if (G.auto && oyunda(S, p)) duyur(S, '🤖', `${x.name} bağlı değil, yerine bilgisayar oynuyor`);
    }
  G.tick?.(S.g, makeCtx(S, extra));
  if (S.phase === 'game' && S.g) ilerlet(S, G, extra);
  if (S.phase === 'game' && S.g) autoPlay(S, G, extra);
}

/** Ara ekranlar kimse dokunmasa da ilerler; kalan süre düğmede görünür */
function ilerlet(S, G, extra) {
  const L = G.ileri?.(S.g) || [];
  if (!L.length) return void (S.ileri && delete S.ileri);
  const now = Date.now(),
    once = S.ileri || {};
  S.ileri = {};
  for (const { k, x, sn, p } of L) {
    const ms = sn * 1000 * (S.hiz || 1);
    const at = once[k]?.x === x ? once[k].at : now;
    S.ileri[k] = { x, at, ms };
    if (now - at < ms) continue;
    delete S.ileri[k];
    G.act(S.g, p || S.host, { t: 'g', x }, makeCtx(S, extra));
    if (S.phase !== 'game') return void delete S.ileri;
  }
}

/** Bilgisayarları, yerine bilgisayar geçenleri ve süresi dolanları oynatır. Süre kişiye özeldir. */
function autoPlay(S, G, extra) {
  if (!G.waiting || !G.auto) return;
  const ctx = makeCtx(S, extra),
    now = Date.now();
  let w;
  try {
    w = (G.waiting(S.g, ctx) || []).filter(p => S.players[p]);
  } catch {
    return;
  }
  const bas = Math.max(now, S.mola || 0),
    once = S.turn?.t || {};
  S.turn = { ps: w, t: Object.fromEntries(w.map(p => [p, once[p] || bas])) };
  if (now < (S.mola || 0)) return;
  // sırası olmayan bilgisayarların isteğe bağlı işleri (açık artırmaya katılmak gibi)
  if (G.istekli && now >= (S.istekAt || 0))
    for (const p of shuffle(S.order)) {
      const x = S.players[p],
        a = x?.bot && G.istekli(S.g, p, x.lvl || 2);
      if (!a) continue;
      S.istekAt = now + (700 + Math.random() * 900) * (S.hiz || 1);
      return G.act(S.g, p, { t: 'g', ...a }, ctx);
    }
  const limit = G.sureli?.(S.g) ? 0 : S.turnLimit === undefined ? 45 : S.turnLimit,
    gizli = G.sessiz?.(S.g);
  for (const p of w) {
    const x = S.players[p],
      otomatik = x.bot || x.yb;
    const bekle = otomatik
      ? (1100 + Math.random() * 600) * (S.hiz || 1)
      : x.off
        ? 8000
        : limit
          ? limit * 1000
          : Infinity;
    if (now - S.turn.t[p] < bekle) continue;
    let acts = null;
    try {
      acts = G.auto(S.g, p, ctx, x.bot ? x.lvl || 2 : 2);
    } catch {}
    S.turn.t[p] = now;
    if (!acts) continue;
    for (const a of [].concat(acts)) {
      if (S.phase !== 'game' || !S.g) return;
      G.act(S.g, p, { t: 'g', ...a }, ctx);
    }
    if (!otomatik && !x.off && !gizli) {
      // üst üste iki kez süresi dolan başında değildir: herkes beklemesin diye yerine bilgisayar geçer
      x.dolan = (x.dolan || 0) + 1;
      if (x.dolan >= 2) x.yb = true;
      ctx.say(`${x.name} süresini doldurdu, ${x.yb ? 'yerine bilgisayar oynuyor' : 'otomatik oynandı'}`, '⏱️');
    }
    return; // her tikte tek hamle: akış izlenebilir kalsın
  }
}

function targets(S, t) {
  const ids = activeIds(S);
  if (!ids.length) return [];
  const pool = S.night ? S.night.tot : S.tot;
  const r = ranking(Object.fromEntries(ids.map(p => [p, pool[p] || 0])));
  if (t === 'all') return ids;
  if (t === 'random') return [pick(ids)];
  if (t === 'first') return [r[0][0]];
  if (t === 'last') return [r.at(-1)[0]];
  return ids.includes(t) ? [t] : [];
}

function devOp(S, a, extra) {
  if (!a.dev) return;
  const give = (ps, n) =>
    ps.forEach(p => {
      S.tot[p] = (S.tot[p] || 0) + n;
      if (S.night) S.night.tot[p] = (S.night.tot[p] || 0) + n;
    });
  const ctx = makeCtx(S, extra);
  switch (a.op) {
    case 'event': {
      const e = a.ev || {};
      const ps = targets(S, e.target || 'all');
      if (e.pts) give(ps, +e.pts);
      if (e.double) S.mods.double = true;
      if (e.game && S.phase === 'game') GAMES[S.gameId]?.devEvent?.(S.g, e.game, ps, ctx);
      const who = e.target && e.target !== 'all' ? ps.map(p => nameOf(S, p)).join(', ') + ': ' : '';
      S.banner = { text: who + (e.text || 'Sürpriz!'), em: e.em || '✨', at: Date.now(), dev: !!S.devShow };
      if (e.fx) (S._fx ||= []).push({ kind: e.fx });
      (S._fx ||= []).push({ kind: 'sound', data: e.sound || 'magic' });
      return;
    }
    case 'give':
      give(targets(S, a.pid), +a.pts || 0);
      S.banner = {
        text: `${a.pts > 0 ? '+' : ''}${a.pts} puan: ${targets(S, a.pid)
          .map(p => nameOf(S, p))
          .join(', ')}`,
        em: a.pts > 0 ? '🎁' : '💥',
        at: Date.now(),
      };
      return;
    case 'item':
      if (S.phase === 'game') GAMES[S.gameId]?.item?.(S.g, a.id, a.pid, ctx);
      return;
    case 'banner':
      S.banner = { text: a.text, em: a.em || '📣', at: Date.now() };
      return;
    case 'dice':
      if (S.g) S.g.forceDice = a.n;
      return;
    case 'endgame':
      if (S.phase === 'game' && S.g) {
        GAMES[S.gameId]?.forceEnd ? GAMES[S.gameId].forceEnd(S.g, ctx) : ctx.end(S.g.score || {});
      }
      return;
    case 'show':
      S.devShow = !!a.v;
      return;
    case 'fx':
      (S._fx ||= []).push({ kind: a.kind, data: a.data });
      return;
    case 'lobby':
      gidenleriSil(S);
      S.phase = 'lobby';
      S.g = S.night = S.oy = null;
      return;
    case 'kick':
      if (a.pid !== S.host) ayrildi(S, a.pid, true);
      return;
    case 'host':
      if (S.players[a.pid] && !S.players[a.pid].bot) S.host = a.pid;
      return;
  }
}
