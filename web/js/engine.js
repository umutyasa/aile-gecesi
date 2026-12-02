import { GAMES } from './games/index.js';
import { COLORS, RANK_PTS, ranking, pick, shuffle } from './util.js';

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

export function newRoom(code, hostPid, fam) {
  return {
    v: 0,
    code,
    fam,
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

export const activeIds = (S, G) =>
  S.order.filter(p => S.players[p] && !S.players[p].spec && (!S.players[p].bot || !G || G.bots || p === 'bot'));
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
    custom: extra.custom || {},
    cfg: extra.cfg || {},
    name: p => nameOf(S, p),
    ids: () => activeIds(S, GAMES[S.gameId]),
    fx: (kind, data) => (S._fx ||= []).push({ kind, data }),
    say: (text, em = '📣') => {
      S.banner = { text, em, at: Date.now() };
    },
    end: (scores, info = {}) => endGame(S, scores, info, extra),
  };
  return ctx;
}

export function startGame(S, id, opts, extra) {
  const G = GAMES[id];
  if (!G) return;
  removeBot(S);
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
  S.g.startAt = Date.now();
  S.g.opts = S.g.opts || opts || {};
  S.turn = null;
  ctx.fx('sound', 'start');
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
          name: String(a.name || 'Oyuncu').slice(0, 16),
          av: a.av || '🙂',
          color: COLORS.find(c => !used.includes(c)) || pick(COLORS),
          spec: n >= 8,
          joined: Date.now(),
        };
        S.order.push(pid);
        S.tot[pid] ||= 0;
        (S._fx ||= []).push({ kind: 'sound', data: 'join' });
      } else {
        S.players[pid].name = String(a.name || S.players[pid].name).slice(0, 16);
        S.players[pid].av = a.av || S.players[pid].av;
        S.players[pid].off = false;
      }
      return;
    }
    case 'addbot': {
      if (!isHost || activeIds(S).length >= 8) return;
      const n = Object.values(S.players).filter(p => p.bot).length;
      const pid2 = 'bot' + Date.now().toString(36);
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
    case 'off':
      if (S.players[a.pid]) S.players[a.pid].off = !!a.v;
      return;
    case 'kick':
      if (isHost && a.pid !== S.host) {
        delete S.players[a.pid];
        S.order = S.order.filter(x => x !== a.pid);
      }
      return;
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
      if (isHost) {
        S.phase = S.night ? 'wheel' : 'lobby';
        S.g = null;
        if (S.night) S.night.wheel = null;
      }
      return;
    case 'lobby':
      if (isHost) {
        removeBot(S);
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
      S.night.wheel = { result: pick(pool), at: Date.now(), pool: shuffle(pool).slice(0, 12) };
      (S._fx ||= []).push({ kind: 'sound', data: 'spin' });
      return;
    }
    case 'next': {
      if (!isHost) return;
      removeBot(S);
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
      if (S.phase !== 'game' || !S.g) return;
      const G = GAMES[S.gameId];
      G.act(S.g, pid, a, ctx());
      if (S.turn?.ps?.includes(pid)) S.turn.since = Date.now();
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

export function tick(S, extra = {}) {
  const now = Date.now();
  if (S.phase === 'wheel' && S.night?.wheel?.result && now - S.night.wheel.at > 5200) {
    const id = S.night.wheel.result;
    S.night.wheel = null;
    startGame(S, id, {}, extra);
    return;
  }
  if (S.phase === 'game' && S.g) {
    const G = GAMES[S.gameId];
    G.tick?.(S.g, makeCtx(S, extra));
    if (S.phase === 'game' && S.g) autoPlay(S, G, extra);
  }
  if (S.banner && now - S.banner.at > 6000) S.banner = null;
}

// Sırası gelen bilgisayar oyuncuları, bağlantısı kopanları ve süresi dolanları otomatik oynatır.
function autoPlay(S, G, extra) {
  if (!G.waiting || !G.auto) return;
  const ctx = makeCtx(S, extra);
  let w;
  try {
    w = (G.waiting(S.g, ctx) || []).filter(p => S.players[p]);
  } catch {
    return;
  }
  const key = S.gameId + '|' + w.join(',');
  const now = Date.now();
  if (!S.turn || S.turn.key !== key) S.turn = { key, ps: w, since: now };
  const limit = S.turnLimit === undefined ? 45 : S.turnLimit;
  for (const p of w) {
    const pl = S.players[p];
    const wait = pl.bot ? 1100 + Math.random() * 600 : pl.off ? 8000 : limit ? limit * 1000 : Infinity;
    if (now - S.turn.since < wait) continue;
    let acts;
    try {
      acts = G.auto(S.g, p, ctx, pl.bot ? pl.lvl || 2 : 2);
    } catch (e) {
      acts = null;
    }
    S.turn.since = now;
    if (!acts) continue;
    for (const a of [].concat(acts)) {
      if (S.phase !== 'game' || !S.g) return;
      G.act(S.g, p, { t: 'g', ...a }, ctx);
    }
    if (!pl.bot && !pl.off) ctx.say(`${pl.name} süresini doldurdu, otomatik oynandı`, '⏱️');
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
      S.phase = 'lobby';
      S.g = null;
      S.night = null;
      return;
    case 'kick':
      if (a.pid === S.host || !S.players[a.pid]) return;
      delete S.players[a.pid];
      S.order = S.order.filter(x => x !== a.pid);
      return;
    case 'host':
      if (S.players[a.pid] && !S.players[a.pid].bot) S.host = a.pid;
      return;
  }
}
