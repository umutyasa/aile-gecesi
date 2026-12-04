import { db } from './db.js';
import { APP_VERSION } from './config.js';
import { newRoom, apply, tick, activeIds, DEFAULT_CARDS, SURPRISES } from './engine.js';
import { GAMES, CATS } from './games/index.js';
import { META } from './games/meta.js';
import { gicon, ui } from './icons.js';
import { XRAY } from './games/devtools.js';
import { morphHTML } from './morph.js';
import { voiceJoin, voiceLeave, voiceMute, voiceState } from './voice.js';
import { esc, uid, AVATARS, pick, fmtTime, monthKey, nameKey, sha, ranking, tr, RANK_PTS } from './util.js';
import { play, effect, setSound, soundOn, SOUNDS, EFFECTS, music, musicOn, haptic, setMood, moodFor } from './sfx.js';
import { devPanel, devBind } from './dev.js';

/* ───────── yerel durum ───────── */
const LS = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch {
    return d;
  }
};
const SV = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const ME_KEY = 'me' + (new URLSearchParams(location.search).get('tab') || '');
const me = LS(ME_KEY, null) || { pid: uid(), name: '', av: pick(AVATARS) };
SV(ME_KEY, me);
export const app = {
  me,
  fam: LS('fam', 'ailem'),
  screen: 'home',
  code: null,
  role: null,
  S: null,
  skew: 0,
  ui: { sel: null, opts: {}, chat: false, react: false, famTab: 'lig', unread: 0, nightN: 5 },
  chat: [],
  subs: [],
  isHost: false,
  joinedAt: 0,
  cfg: {},
  custom: {},
  cards: null,
  dev: null,
  keep: {},
};
const $app = () => document.getElementById('app');
const fams = () => `aile/${nameKey(app.fam)}`;
const rp = p => `rooms/${app.code}/${p}`;
const now = () => Date.now() + app.skew;
export const toast = (t, ms = 2500) => {
  const d = document.createElement('div');
  d.className = 'toast';
  d.textContent = t;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), ms);
};

/* ───────── bağlantı ───────── */
let online = true;
db.connected(v => {
  online = v;
  document.body.classList.toggle('offline', !v);
});

function unsubAll() {
  app.subs.forEach(f => {
    try {
      f();
    } catch {}
  });
  app.subs = [];
  clearInterval(app.hostTimer);
  app.hostTimer = null;
  app.isHost = false;
}

async function loadFamily() {
  const [custom, cards, cfg] = await Promise.all([
    db.get(`${fams()}/sorular`),
    db.get(`${fams()}/kartlar`),
    db.get('config'),
  ]);
  app.custom = Object.fromEntries(Object.entries(custom || {}).map(([k, v]) => [k, Object.values(v || {})]));
  app.cards = cards || null;
  app.cfg = cfg || {};
}
const extra = () => ({ custom: app.custom, cards: app.cards || DEFAULT_CARDS, cfg: app.cfg });

export async function createRoom() {
  if (!saveProfile()) return;
  let code;
  for (let i = 0; i < 20; i++) {
    code = String(1000 + Math.floor(Math.random() * 9000));
    if (!(await db.get(`rooms/${code}/meta`))) break;
  }
  cleanup();
  await loadFamily();
  const S = newRoom(code, me.pid, app.fam);
  apply(S, me.pid, { t: 'join', name: me.name, av: me.av });
  await db.set(`rooms/${code}`, {
    meta: { created: Date.now(), host: me.pid, fam: app.fam },
    state: JSON.stringify(pub(S)),
  });
  enterRoom(code, 'player', S);
}
async function cleanup() {
  try {
    const rooms = (await db.get('rooms')) || {};
    for (const [k, r] of Object.entries(rooms))
      if (!r?.meta?.created || Date.now() - r.meta.created > 36e5 * 18) db.remove('rooms/' + k);
  } catch {}
}

export async function joinRoom(code, role = 'player') {
  code = String(code || '').trim();
  if (role === 'player' && !saveProfile()) return;
  if (!/^\d{4}$/.test(code)) return toast('Oda kodu 4 haneli olmalı');
  const meta = await db.get(`rooms/${code}/meta`);
  if (!meta) return toast('Bu kodla açık oda yok');
  if (meta.fam && meta.fam !== app.fam && role !== 'dev') {
    app.fam = meta.fam;
    SV('fam', app.fam);
  }
  await loadFamily();
  enterRoom(code, role);
}

let wakeLock = null;
async function keepAwake() {
  try {
    wakeLock = await navigator.wakeLock?.request('screen');
  } catch {}
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && app.role === 'screen' && app.screen === 'room') keepAwake();
});

function enterRoom(code, role, S0) {
  unsubAll();
  app.code = code;
  app.wasIn = false;
  app.role = role;
  app.screen = 'room';
  document.body.classList.toggle('tvmode', role === 'screen');
  if (role === 'screen') keepAwake();
  app.S = S0 || null;
  app.chat = [];
  app.ui.unread = 0;
  app.joinedAt = Date.now();
  history.replaceState(
    null,
    '',
    `?oda=${code}${new URLSearchParams(location.search).get('tab') ? '&tab=' + new URLSearchParams(location.search).get('tab') : ''}`,
  );
  SV('lastRoom', { code, role, at: Date.now() });
  if (role === 'player')
    SV('recentRooms', [{ code, at: Date.now() }, ...LS('recentRooms', []).filter(r => r.code !== code)].slice(0, 5));
  if (history.state?.room !== code) history.pushState({ room: code }, '', location.href);
  if (role === 'player') {
    db.set(rp(`presence/${me.pid}`), { t: Date.now(), name: me.name });
    db.onDisconnect(rp(`presence/${me.pid}`));
    if (!S0) send({ t: 'join', name: me.name, av: me.av });
  }
  app.subs.push(
    db.on(rp('state'), raw => {
      const s = parseState(raw);
      app.oldHost = !!raw && typeof raw !== 'string';
      if (s && app.role === 'player') {
        if (s.players?.[me.pid]) app.wasIn = true;
        else if (app.wasIn) {
          app.wasIn = false;
          toast('Odadan çıkarıldın');
          return leave(true);
        }
      }
      if (app.dev && s?.devAck?.at && s.devAck.at !== app.lastAck) {
        if (app.lastAck) toast('✓ Ev sahibine ulaştı', 1200);
        app.lastAck = s.devAck.at;
      }
      if (s?.ver && verLess(s.ver, APP_VERSION)) db.set(rp('upgrade'), APP_VERSION);
      if (s?.ver && verLess(APP_VERSION, s.ver) && !sessionStorage.getItem('reloaded' + s.ver)) {
        sessionStorage.setItem('reloaded' + s.ver, '1');
        location.reload();
        return;
      }
      if (!s) {
        if (app.screen === 'room') {
          toast('Oda kapandı');
          leave(true);
        }
        return;
      }
      if (app.isHost) return;
      app.S = s;
      if (s.now) app.skew = s.now - Date.now();
      maybeHost();
      render();
    }),
  );
  app.subs.push(
    db.on(rp('meta/host'), h => {
      if (h === me.pid && !app.isHost && role === 'player') becomeHost();
    }),
  );
  app.subs.push(
    db.on(rp('presence'), pr => {
      app.presence = pr || {};
      maybeHost();
      if (app.isHost) markPresence();
      render();
    }),
  );
  app.subs.push(
    db.onAdded(rp('fx'), (k, f) => {
      if (!f || f.at < app.joinedAt - 500) return;
      doFx(f);
    }),
  );
  app.subs.push(
    db.onAdded(rp('chat'), (k, m) => {
      if (!m) return;
      app.chat.push(m);
      if (app.chat.length > 80) app.chat.shift();
      if (!app.ui.chat && m.at > app.joinedAt && m.pid !== me.pid) {
        app.ui.unread++;
        play('pop');
      }
      if (app.isHost) checkCode(m);
      render();
    }),
  );
  if (S0) becomeHost(S0);
  render();
}

function doFx(f) {
  if (f.kind === 'sound') play(f.data);
  else if (f.kind === 'react') {
    effect('react', f.data);
    if (f.data.snd) play(f.data.snd);
  } else if (f.kind === 'suggest') toast(`${f.data.av} ${f.data.name}: "${f.data.game}" oynayalım mı?`, 3500);
  else effect(f.kind, f.data);
}

/* ───────── ev sahibi (host) ───────── */
// Durum Firebase'e JSON metni olarak yazılır: Firebase boş dizi/nesneleri ve dizilerdeki null'ları siler.
export const verLess = (a, b) => {
  const x = String(a).split('.').map(Number),
    y = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0);
  }
  return false;
};
export const parseState = raw => {
  if (!raw) return null;
  if (typeof raw !== 'string') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};
let lastPub = '',
  pubQ = false;
const pub = S => {
  const o = { ...S, now: Date.now(), ver: APP_VERSION };
  delete o._fx;
  delete o._league;
  delete o._album;
  return o;
};
function publish() {
  if (pubQ) return;
  pubQ = true;
  queueMicrotask(() => {
    pubQ = false;
    const S = app.S;
    if (!S || !app.isHost) return;
    if (S._fx?.length) {
      S._fx.forEach(f => db.push(rp('fx'), { ...f, at: Date.now() }));
      S._fx = [];
    }
    if (S._league?.length) {
      S._league = [];
    }
    if (S._log?.length) {
      S._log.forEach(l => db.push('logs', { ...l, room: app.code }));
      S._log = [];
    }
    if (S._album?.length) {
      S._album = [];
    }
    const o = pub(S);
    const js = JSON.stringify({ ...o, now: 0 });
    if (js !== lastPub) {
      lastPub = js;
      db.set(rp('state'), JSON.stringify(o));
      render();
    }
  });
}
async function becomeHost(S0) {
  if (app.isHost) return;
  app.isHost = true;
  if (!S0) {
    S0 = parseState(await db.get(rp('state')));
    if (!S0) return;
  }
  app.S = S0;
  app.S.host = me.pid;
  app.skew = 0;
  db.set(rp('meta/host'), me.pid);
  await loadFamily();

  app.subs.push(db.on('config', c => (app.cfg = c || {})));
  app.subs.push(
    db.on(rp('upgrade'), v => {
      if (v && verLess(APP_VERSION, v) && !sessionStorage.getItem('up' + v)) {
        sessionStorage.setItem('up' + v, '1');
        location.reload();
      }
    }),
  );
  app.subs.push(
    db.onAdded(rp('inbox'), (k, m) => {
      db.remove(rp('inbox/' + k));
      if (!m || !app.S) return;
      hostApply(m.pid, m.a);
    }),
  );
  app.hostTimer = setInterval(() => {
    if (!app.S) return;
    tick(app.S, extra());
    checkSchedule();
    publish();
  }, 400);
  publish();
}
function hostApply(pid, a) {
  if (a?.t === 'dev') {
    if (!app.cfg.devpin || a.key !== app.cfg.devpin) {
      app.S.devNack = { at: Date.now() };
      return publish();
    }
    a.dev = true;
    app.S.devAck = { at: Date.now(), op: a.op };
  }
  try {
    apply(app.S, pid, a, extra());
  } catch (e) {
    console.error(e);
  }
  publish();
  // ev sahipliği başkasına geçtiyse bu cihaz normal oyuncuya döner
  if (app.S.host !== me.pid) {
    const code = app.code;
    db.set(rp('state'), JSON.stringify(pub(app.S)));
    db.set(rp('meta/host'), app.S.host);
    setTimeout(() => enterRoom(code, 'player'), 300);
  }
}
let hostLostAt = 0;
function maybeHost() {
  const S = app.S;
  if (!S || app.isHost || app.role !== 'player' || !app.presence) return;
  if (app.presence[S.host]) {
    hostLostAt = 0;
    return;
  }
  if (!hostLostAt) {
    hostLostAt = Date.now();
    setTimeout(maybeHost, 7000);
    return;
  }
  if (Date.now() - hostLostAt < 6500) return;
  // odadakilerden kimse yoksa yeni gelen biri yönetimi alır (oda boşta kalmasın)
  const cand =
    S.order.find(p => app.presence[p] && S.players[p] && !S.players[p].bot) || Object.keys(app.presence).sort()[0];
  if (cand === me.pid) {
    toast('Ev sahibi ayrıldı, yönetim sende 👑');
    becomeHost();
  }
}
function markPresence() {
  const S = app.S;
  if (!S) return;
  for (const p of S.order) if (S.players[p]) S.players[p].off = !app.presence?.[p];
  publish();
}

export function send(a) {
  if (!app.code) return;
  if (app.isHost) hostApply(me.pid, a);
  else db.push(rp('inbox'), { pid: me.pid, a, at: Date.now() });
}
export function devSend(a) {
  const k = app.dev?.key;
  if (!k) return toast('Geliştirici girişi yok');
  const msg = { t: 'dev', ...a, key: k };
  const sentAt = Date.now() + app.skew - 1500;
  clearTimeout(app.devWait);
  app.devWait = setTimeout(() => {
    const S = app.S;
    if (S?.devAck?.at > sentAt) return;
    if (S?.devNack?.at > sentAt) return toast("Ev sahibi PIN'ini tanımadı. Ev sahibi uygulamayı kapatıp açsın.", 4500);
    toast(
      `Komut ev sahibine (${S?.players?.[S?.host]?.name || '?'}) ulaşmadı. Onun uygulaması eski sürümde olabilir, kapatıp açsın.`,
      5000,
    );
  }, 3500);
  if (app.isHost) hostApply(me.pid, msg);
  else db.push(rp('inbox'), { pid: me.pid, a: msg, at: Date.now() });
}

async function saveLeague(L) {
  const m = monthKey();
  for (const [pid, pts] of Object.entries(L.pts || {})) {
    const nm = L.names[pid];
    if (!nm) continue;
    const k = nameKey(nm),
      base = `${fams()}/lig/${m}/${k}`;
    const cur = (await db.get(base)) || { pts: 0, games: 0, wins: 0 };
    const win = L.winners.includes(pid);
    await db.set(base, {
      name: nm,
      av: app.S?.players?.[pid]?.av || '🙂',
      pts: cur.pts + pts,
      games: cur.games + 1,
      wins: cur.wins + (win ? 1 : 0),
    });
    const st = `${fams()}/istat/${k}/${L.gameId}`;
    const s = (await db.get(st)) || { p: 0, w: 0 };
    await db.set(st, { p: s.p + 1, w: s.w + (win ? 1 : 0) });
    if (win && L.badge) {
      const bp = `${fams()}/rozet/${k}/${L.gameId}`;
      const b = (await db.get(bp)) || 0;
      await db.set(bp, b + 1);
      if ([3, 10, 25].includes(b + 1))
        (db.push(rp('fx'), { kind: 'sound', data: 'fanfare', at: Date.now() }),
          toastAll(
            `🏅 ${nm} rozet kazandı: ${L.badge}${b + 1 > 3 ? ' ' + '⭐'.repeat([3, 10, 25].indexOf(b + 1) + 1) : ''}`,
          ));
    }
  }
  if (L.album) db.push(`${fams()}/album`, { text: L.album, at: Date.now() });
}
function toastAll(t) {
  if (app.S) {
    app.S.banner = { text: t, em: '🏅', at: Date.now() };
    publish();
  }
}

/* gizli kodlar ve zamanlı sürprizler */
function checkCode(m) {
  const codes = Object.values(app.cfg.codes || {});
  if (!codes.length || !app.S) return;
  const c = codes.find(c => c.code && tr(m.text) === tr(c.code));
  if (!c) return;
  const used = (app.S.codesUsed ||= {});
  const key = nameKey(c.code) + '_' + m.pid;
  if (used[key]) return;
  used[key] = 1;
  apply(
    app.S,
    me.pid,
    {
      t: 'dev',
      dev: true,
      op: 'event',
      ev: {
        text: `${m.name} gizli kodu buldu! ${c.text || ''}`,
        em: c.em || '🔑',
        pts: c.pts || 0,
        target: m.pid,
        fx: c.fx || 'confetti',
      },
    },
    extra(),
  );
  publish();
}
let lastSchedCheck = 0;
function checkSchedule() {
  if (Date.now() - lastSchedCheck < 20000) return;
  lastSchedCheck = Date.now();
  const list = Object.entries(app.cfg.scheduled || {});
  if (!list.length) return;
  const d = new Date(),
    md = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
    hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const fired = (app.S.sched ||= {});
  for (const [id, s] of list) {
    if (s.date !== md || (s.time && hm < s.time) || fired[id + md]) continue;
    fired[id + md] = 1;
    const tgt =
      s.target && s.target !== 'all' ? app.S.order.find(p => tr(app.S.players[p]?.name) === tr(s.target)) : 'all';
    if (!tgt) continue;
    apply(
      app.S,
      me.pid,
      {
        t: 'dev',
        dev: true,
        op: 'event',
        ev: { text: s.text, em: s.em || '🎂', pts: +s.pts || 0, target: tgt, fx: s.fx || 'confetti', sound: 'fanfare' },
      },
      extra(),
    );
  }
}

/** Ana sayfaya dön: oda kapanmaz, oyuncu yerini korur, istediği zaman geri döner. */
export function minimize() {
  leave(true, true);
  toast('Oda açık kalıyor. Ana sayfadan geri dönebilirsin.');
}

export function leave(silent, keep) {
  voiceLeave();
  setMood('calm');
  document.body.classList.remove('tvmode');
  wakeLock?.release?.().catch(() => {});
  wakeLock = null;
  if (app.code && app.role === 'player') {
    db.remove(rp(`presence/${me.pid}`));
    if (app.isHost && app.S) {
      const next = app.S.order.find(p => p !== me.pid && app.presence?.[p]);
      if (next) {
        app.S.host = next;
        db.set(rp('state'), JSON.stringify(pub(app.S)));
        db.set(rp('meta/host'), next);
      } else if (!keep) db.remove(`rooms/${app.code}`);
    }
  }
  const was = app.code;
  unsubAll();
  app.code = null;
  app.S = null;
  app.screen = app.dev ? 'dev' : 'home';
  if (keep) SV('lastRoom', { ...LS('lastRoom', {}), code: was, at: Date.now(), min: true });
  else {
    SV('lastRoom', null);
    SV(
      'recentRooms',
      LS('recentRooms', []).filter(r => r.code !== was),
    );
  }
  app.recentInfo = null;
  history.replaceState(null, '', location.pathname);
  render();
}

function saveProfile() {
  const n = document.querySelector('#nm')?.value?.trim() ?? me.name;
  if (!n) {
    toast('Önce adını yaz');
    document.querySelector('#nm')?.focus();
    return false;
  }
  me.name = n.slice(0, 16);
  SV(ME_KEY, me);
  return true;
}

/* ───────── görünüm yardımcıları ───────── */
const V = S => ({
  me: app.role === 'player' ? me.pid : null,
  S,
  isHost: app.isHost,
  isScreen: app.role !== 'player',
  now: now(),
  name: p => S.players[p]?.name || '?',
  av: p => S.players[p]?.av || '❔',
  col: p => S.players[p]?.color || '#888',
  ids: S.order,
});
const A_ = o => `data-a="${esc(JSON.stringify(o))}"`;
const pchip = (S, p) => {
  const pl = S.players[p];
  if (!pl) return '';
  const kick = app.isHost && p !== me.pid && p !== 'bot' ? `data-kick="${p}"` : '';
  return `<span data-k="${p}" ${kick} class="chip ${pl.off ? 'off' : ''} ${pl.spec ? 'spec' : ''}" style="--c:${pl.color}">${pl.av} ${esc(pl.name)}${voiceState().members[p] ? (voiceState().members[p].m ? ' 🔇' : ' 🎙️') : ''}${p === S.host ? ' 👑' : ''}${pl.spec ? ' 👀' : ''}</span>`;
};

function header(S) {
  return `<header class="rh"><button class="ib" data-ui="leave" title="Odadan çık" aria-label="Odadan çık">${ui('back')}</button><div class="code" data-ui="share" title="Oda bağlantısını paylaş"><small>ODA</small> <b>${app.code}</b>${ui('share')}</div><div class="spacer"></div>
    ${app.role === 'player' ? `${voiceState().on ? `<button class="ib ${voiceState().muted ? '' : 'live'}" data-ui="mic" aria-label="Mikrofon">${ui(voiceState().muted ? 'micoff' : 'mic')}</button>` : ''}<button class="ib ${voiceState().on ? 'von' : ''}" data-ui="voice" aria-label="Sesli sohbet" title="${voiceState().on ? 'Sesli sohbetten çık' : 'Sesli sohbete katıl'}">${ui('headset')}</button><button class="ib" data-ui="react" aria-label="Tepki gönder">${ui('smile')}</button><button class="ib" data-ui="chat" aria-label="Sohbet">${ui('chat')}${app.ui.unread ? `<i class="badge">${app.ui.unread}</i>` : ''}</button>` : ''}${app.dev ? '<button class="ib dev" data-ui="devpanel">🛠️</button>' : ''}</header>
    <div class="players">${S.order.map(p => pchip(S, p)).join('')}</div>`;
}

function lobby(S) {
  const n = activeIds(S).length;
  const sel = app.ui.sel && GAMES[app.ui.sel];
  let h = '';
  const host = S.players[S.host];
  h += `<section class="lobby-hero"><div><h2>Bu akşam ne oynuyoruz?</h2><p>${n} oyuncu masada${app.isHost ? '. Bir oyun seç ya da çarkı çevir.' : `. Oyunu ${esc(host?.name || '')} seçiyor, sen de önerebilirsin.`}</p></div></section>`;
  if (app.isHost)
    h += `<div class="night-cta"><span class="nc-ico">${ui('wheel')}</span><div class="nc-txt"><b>Oyun Gecesi</b><small>Çark oyunları seçer, sonunda şampiyon ve ceza kartı</small></div><select data-ui-night aria-label="Oyun sayısı">${[3, 4, 5, 6, 8, 10].map(x => `<option value="${x}" ${x === app.ui.nightN ? 'selected' : ''}>${x} oyun</option>`).join('')}</select><button class="btn" data-ui="night">${ui('play')} Başlat</button></div>`;
  if (app.isHost) {
    const bots = S.order.filter(p => S.players[p]?.bot);
    h += `<div class="card tablecfg"><div class="row wrap"><b>Masa</b><span class="spacer"></span><label class="small">Hamle süresi <select data-ui-turn>${[
      [0, 'Kapalı'],
      [20, '20 sn'],
      [30, '30 sn'],
      [45, '45 sn'],
      [60, '60 sn'],
      [90, '90 sn'],
    ]
      .map(([v, l]) => `<option value="${v}" ${(S.turnLimit ?? 45) === v ? 'selected' : ''}>${l}</option>`)
      .join('')}</select></label></div>
      <div class="row wrap">${bots.map(b => `<span class="chip botchip" style="--c:${S.players[b].color}">🤖 ${esc(S.players[b].name)} <button class="lvl l${S.players[b].lvl || 2}" data-botlvl="${b}" title="Zorluğu değiştir">${['', 'Kolay', 'Orta', 'Zor'][S.players[b].lvl || 2]}</button><button class="x" data-rmbot="${b}" aria-label="Çıkar">✕</button></span>`).join('')}<span class="addbot"><select data-ui-botlvl aria-label="Yeni bilgisayarın zorluğu">${[
        [1, 'Kolay'],
        [2, 'Orta'],
        [3, 'Zor'],
      ]
        .map(([v, l]) => `<option value="${v}" ${(app.ui.botLvl || 2) === v ? 'selected' : ''}>${l}</option>`)
        .join(
          '',
        )}</select><button class="btn sm ghost" data-ui="addbot" ${n >= 8 ? 'disabled' : ''}>+ 🤖 Bilgisayar ekle</button></span></div>
      <small class="muted">Bilgisayar oyuncular 🤖 işaretli oyunlarda oynar. Zorluğu değiştirmek için seviyesine dokun. Süresi dolan ya da bağlantısı kopan oyuncunun hamlesi otomatik yapılır.</small></div>`;
  }
  const cat = app.ui.cat || 'all';
  h += `<nav class="catbar">${[['all', 'Tümü'], ...CATS.map(([k, l]) => [k, l.replace(/^\S+\s/, '')])].map(([k, l]) => `<button class="${cat === k ? 'on' : ''}" data-cat="${k}">${l}</button>`).join('')}</nav>`;
  const list = Object.values(GAMES).filter(G => cat === 'all' || G.cat === cat);
  h += `<div class="ggrid">${list
    .map(G => {
      const M = META[G.id] || {};
      const can = n >= G.min;
      return `<button class="gcard ${can ? '' : 'dis'}" data-game="${G.id}" style="--gc:${M.c || '#555'}"><span class="gi">${gicon(G.id, G.icon)}</span><b>${G.name}</b><small>${G.min}${G.max > G.min ? '-' + G.max : ''} kişi${M.m ? `, ${M.m} dk` : ''}</small>${G.bots ? '<em class="botb" title="Bilgisayar oyuncuyla oynanabilir">🤖</em>' : ''}</button>`;
    })
    .join('')}</div>`;
  if (sel) {
    const o = app.ui.opts;
    h += `<div class="modal" data-ui="closesel"><div class="sheet"><div class="sheet-head" style="--gc:${META[sel.id]?.c || '#555'}"><span class="gi">${gicon(sel.id, sel.icon)}</span><div><b>${sel.name}</b><small>${sel.min}${sel.max > sel.min ? '-' + sel.max : ''} kişi${META[sel.id]?.m ? `, yaklaşık ${META[sel.id].m} dakika` : ''}</small></div></div>
      <ul class="rules">${(META[sel.id]?.r || [sel.desc]).map(r => `<li>${esc(r)}</li>`).join('')}</ul>
      ${(sel.options || []).map(op => `<div class="opt"><label>${op.l}</label><div class="row wrap">${op.multi ? op.multi.map(x => `<button class="pill ${(o[op.k] || op.d).includes(x) ? 'on' : ''}" data-optm="${op.k}" data-v="${esc(x)}">${esc(x)}</button>`).join('') : op.v.map(x => `<button class="pill ${(o[op.k] ?? op.d) === x ? 'on' : ''}" data-opt="${op.k}" data-v="${esc(JSON.stringify(x))}">${x}</button>`).join('')}</div></div>`).join('')}
      ${n < sel.min ? `<div class="warn">En az ${sel.min} oyuncu gerekli (şu an ${n})</div>` : ''}
      ${app.isHost ? `<button class="btn big" data-ui="startsel" ${n < sel.min ? 'disabled' : ''}>▶ Başlat</button>` : `<button class="btn big" data-ui="suggest">🙋 Bunu oynayalım</button>`}<button class="btn ghost" data-ui="closesel">Kapat</button></div></div>`;
  }
  h += scoreTable(S, S.tot, 'Bu akşamın puanları');
  if (app.role === 'player')
    h += `<div class="center small muted"><label><input type="checkbox" data-ui-spec ${S.players[me.pid]?.spec ? 'checked' : ''}> İzleyici olarak kal</label></div>`;
  return h;
}
function scoreTable(S, tot, t) {
  const r = ranking(Object.fromEntries(S.order.filter(p => S.players[p]).map(p => [p, tot?.[p] || 0])));
  if (!r.some(x => x[1])) return '';
  return `<div class="card sb"><h4>${t}</h4>${r.map(([p, s, rk]) => `<div class="sbr"><b>${['🥇', '🥈', '🥉'][rk] || rk + 1 + '.'}</b> ${pchip(S, p)}<span class="pts">${s}</span></div>`).join('')}</div>`;
}

function wheel(S) {
  const w = S.night?.wheel,
    played = S.night.played.length;
  let h = `<div class="gtitle"><span>🎡</span> Oyun Gecesi <small>${played}/${S.night.count}</small></div>`;
  const pool =
    w?.pool ||
    Object.values(GAMES)
      .filter(G => !G.long && !G.tool)
      .map(G => G.id)
      .slice(0, 12);
  const n = pool.length,
    ri = w ? pool.indexOf(w.result) : -1;
  const rot = w ? 360 * 6 - (ri * 360) / n - 180 / n : 0;
  h += `<div class="wheel-wrap"><div class="pointer">▼</div><div class="wheel ${w ? 'spin' : ''}" style="--rot:${rot}deg">${pool.map((id, i) => `<div class="seg" style="--i:${i};--n:${n}"><span>${gicon(id, GAMES[id].icon)}</span></div>`).join('')}</div></div>`;
  if (w)
    h += `<div class="center big pop" style="animation-delay:4.2s"><span class="inl-ico">${gicon(w.result)}</span> ${GAMES[w.result].name}!</div>`;
  else
    h += app.isHost
      ? `<button class="btn big" ${A_({ t: 'spin' })}>🎡 Çarkı çevir</button>`
      : '<div class="center muted">Ev sahibi çarkı çevirecek…</div>';
  h += scoreTable(S, S.night.tot, 'Gecenin puanları');
  if (app.isHost) h += `<button class="btn ghost sm" ${A_({ t: 'lobby' })}>Geceyi bitir</button>`;
  return h;
}

function results(S) {
  const L = S.last,
    G = GAMES[L.gameId];
  const r = ranking(L.raw);
  let h = `<div class="gbar" style="--gc:${META[G.id]?.c || '#555'}"><span class="gico">${gicon(G.id, G.icon)}</span><div class="gname"><b>${G.name}</b><small>Oyun bitti</small></div></div>`;
  if (L.title) h += `<div class="center big">${esc(L.title)}</div>`;
  h += `<div class="podium">${r
    .slice(0, 3)
    .map(
      ([p, s, rk]) =>
        `<div class="pd p${rk}"><div class="av">${S.players[p]?.av}</div><b>${esc(S.players[p]?.name)}</b><span>${['🥇', '🥈', '🥉'][rk]}</span></div>`,
    )
    .join('')}</div>`;
  h += `<div class="card">${r.map(([p, s, rk]) => `<div class="sbr"><b>${rk + 1}.</b> ${pchip(S, p)} <small class="muted">${s}</small><span class="pts">+${L.pts[p] ?? 0}</span></div>`).join('')}</div>`;
  if (S.streak?.n >= 2 && S.players[S.streak.pid])
    h += `<div class="streak pop">🔥 <b>${esc(S.players[S.streak.pid].name)}</b> üst üste <b>${S.streak.n}.</b> kez kazandı!</div>`;
  if (L.surprise)
    h += `<div class="card center surprise pop">${L.surprise.em} <b>SÜRPRİZ!</b><br>${esc(L.surprise.text)}</div>`;
  h += scoreTable(S, S.night ? S.night.tot : S.tot, S.night ? 'Gecenin puanları' : 'Bu akşamın puanları');
  if (app.isHost)
    h += `<div class="row">${S.night ? `<button class="btn big" ${A_({ t: 'next' })}>${S.night.played.length >= S.night.count ? '🏆 Gece sonucu' : '🎡 Sıradaki oyun'}</button>` : `<button class="btn" ${A_({ t: 'again' })}>🔁 Rövanş</button><button class="btn ghost" ${A_({ t: 'next' })}>Lobiye dön</button>`}</div>`;
  return h;
}

function nightEnd(S) {
  const E = S.night.end;
  let h = `<div class="gtitle"><span>🏆</span> Gecenin şampiyonu</div>`;
  const champ = E.ranks[0]?.[0];
  h += `<div class="champ pop"><div class="av">${S.players[champ]?.av || '🏆'}</div><b>${esc(S.players[champ]?.name || '')}</b><div class="crown">👑</div></div>`;
  h += scoreTable(S, S.night.tot, 'Gece sıralaması');
  if (E.odul)
    h += `<div class="flip card center reward" data-flip><div class="front">🎁 Ödül kartı (${esc(S.players[E.odul.pid]?.name)}) · dokun</div><div class="back"><b>🎁 ${esc(E.odul.card)}</b></div></div>`;
  if (E.ceza)
    h += `<div class="flip card center penalty" data-flip><div class="front">😈 Ceza kartı (${esc(S.players[E.ceza.pid]?.name)}) · dokun</div><div class="back"><b>😈 ${esc(E.ceza.card)}</b></div></div>`;
  if (app.isHost) h += `<button class="btn big" ${A_({ t: 'lobby' })}>Lobiye dön</button>`;
  return h;
}

const OKEY_C = ['#d62828', '#1e6fd9', '#1f2421', '#e0a100'];
function tvLobby(S) {
  const ps = S.order.filter(p => S.players[p] && !S.players[p].spec);
  const url = (location.host + location.pathname).replace(/\/(index\.html)?$/, '');
  return `<section class="tv-lobby"><div class="tv-join"><p class="tv-lead">Telefonundan katıl</p><div class="tv-code" aria-label="Oda kodu ${app.code}">${[...app.code].map((d, i) => `<span style="--tc:${OKEY_C[i % 4]}">${d}</span>`).join('')}</div><p class="tv-url"><b>${esc(url)}</b> adresini aç ve bu kodu yaz</p></div>
    <div class="tv-crowd">${ps.length ? ps.map(p => `<div class="tv-p" data-k="${p}" style="--c:${S.players[p].color}"><span class="tv-av">${S.players[p].av}</span><b>${esc(S.players[p].name)}</b>${p === S.host ? `<i>${ui('crown')}</i>` : ''}</div>`).join('') : '<p class="tv-wait">İlk oyuncu bekleniyor…</p>'}</div>
    <p class="tv-hint">${ps.length ? `${ps.length} oyuncu masada. Oyunu ${esc(S.players[S.host]?.name || 'oda sahibi')} seçecek.` : 'En fazla 8 kişi katılabilir.'}</p></section>`;
}
function tvSide(S) {
  const G = S.phase === 'game' && GAMES[S.gameId];
  const r = ranking(
    Object.fromEntries(S.order.filter(p => S.players[p] && !S.players[p].spec).map(p => [p, S.tot?.[p] || 0])),
  );
  const turn = S.phase === 'game' ? S.turn?.ps || [] : [];
  const chat = app.chat.slice(-4);
  return `<aside class="tv-side">${G ? `<div class="tv-now" style="--gc:${META[G.id]?.c || '#555'}"><span class="gi">${gicon(G.id, G.icon)}</span><div><small>Şimdi oynanıyor</small><b>${G.name}</b></div></div>` : ''}
    ${S.night && !S.night.end ? `<div class="tv-night">Oyun gecesi <b>${S.night.played.length}/${S.night.count}</b></div>` : ''}
    <div class="tv-board"><h4>Puan durumu</h4>${r.map(([p, sc, rk]) => `<div class="tv-row ${turn.includes(p) ? 'turn' : ''} ${S.players[p].off ? 'off' : ''}" data-k="${p}" style="--c:${S.players[p].color}"><span class="tv-rk">${rk + 1}</span><span class="tv-av">${S.players[p].av}</span><b>${esc(S.players[p].name)}</b><span class="tv-pts">${sc}</span></div>`).join('')}</div>
    ${chat.length ? `<div class="tv-chat">${chat.map(m => `<div class="tv-msg" data-k="${m.at}${m.pid}"><span>${m.av}</span><p><small>${esc(m.name)}</small>${esc(m.text)}</p></div>`).join('')}</div>` : ''}
    <div class="tv-foot">Katılmak için oda <b>${app.code}</b></div></aside>`;
}
function tvView(S, body, ban) {
  const side = S.phase !== 'lobby';
  return `<div class="tv ${side ? 'has-side' : ''}"><header class="tv-top"><b class="tv-brand">${ui('tv')} Aile Gecesi</b><span class="tv-room">Oda <b>${app.code}</b></span><span class="spacer"></span><button class="ib" data-ui="fs" aria-label="Tam ekran" title="Tam ekran">${ui('play')}</button><button class="ib" data-ui="leave" aria-label="Ortak ekrandan çık" title="Çık">${ui('back')}</button></header>${ban}<div class="tv-grid"><main class="room big-screen ph-${S.phase}">${body}</main>${side ? tvSide(S) : ''}</div></div>${app.dev && app.ui.devOpen ? devPanel(app, S) : ''}`;
}

function roomView() {
  const S = app.S;
  if (!S)
    return `<div class="center pad"><div class="spinner"></div><p>Odaya bağlanılıyor…</p><button class="btn ghost" data-ui="leave">Vazgeç</button></div>`;
  if (app.role === 'player' && !S.players[me.pid])
    return header(S) + `<div class="center pad"><div class="spinner"></div><p>Katılıyorsun…</p></div>`;
  let body = '';
  try {
    if (S.phase === 'lobby') body = app.role === 'screen' ? tvLobby(S) : lobby(S);
    else if (S.phase === 'wheel') body = wheel(S);
    else if (S.phase === 'game' && S.g) {
      body = GAMES[S.gameId].view(S.g, V(S));
      const lim = S.turnLimit ?? 45;
      // süre çubuğu her zaman yer kaplar; sıra değişince ekran kaymaz
      if (lim && app.role === 'player') {
        const mine = S.turn?.ps?.includes(me.pid);
        const el = Math.max(0, (now() - (S.turn?.since || now())) / 1000);
        body =
          `<div class="turnbar ${mine ? 'on' : ''}" title="Hamle süren">${mine ? `<i data-k="t${S.turn.since}" style="animation-duration:${lim}s;animation-delay:-${el.toFixed(1)}s"></i>` : ''}</div>` +
          body;
      }
      if (app.dev && app.ui.xray !== false && XRAY[S.gameId]) {
        let x = '';
        try {
          x = XRAY[S.gameId](S.g, V(S), me.pid);
        } catch {}
        if (x) body += `<div class="xray"><b>👁️ Sadece sen görüyorsun</b>${x}</div>`;
      }
      if (app.isHost)
        body += `<details class="hostmenu"><summary>⚙️ Ev sahibi</summary><button class="btn ghost sm" ${A_({ t: 'abort' })}>⏹ Oyunu bitir (puansız)</button></details>`;
    } else if (S.phase === 'result' && S.last) body = results(S);
    else if (S.phase === 'nightEnd' && S.night?.end) body = nightEnd(S);
    else body = lobby(S);
  } catch (e) {
    console.error(e);
    body = app.oldHost
      ? `<div class="card warn">Odayı kuran kişinin uygulaması eski sürümde kaldı. Uygulamayı tamamen kapatıp yeniden açsın, sonra yeni oda kurun.</div>`
      : `<div class="card warn">Bir hata oldu: ${esc(e.message)}<br><button class="btn sm" onclick="location.reload()">🔄 Yenile</button></div>`;
  }
  const ban =
    S.banner && now() - S.banner.at < 6000
      ? `<div class="banner pop">${S.banner.em || '✨'} ${esc(S.banner.text)}${S.banner.dev ? "<small>— Geliştirici'den</small>" : ''}</div>`
      : '';
  if (app.role === 'screen') return tvView(S, body, ban);
  return `${header(S)}${ban}<main class="room ph-${S.phase}">${body}</main>${app.ui.chat ? chatView() : ''}${app.ui.react ? reactView() : ''}${app.dev && app.ui.devOpen ? devPanel(app, S) : ''}`;
}

function chatView() {
  return `<div class="drawer"><div class="dh"><b>💬 Sohbet</b><button class="ib" data-ui="chat">✕</button></div><div class="msgs">${app.chat
    .slice(-50)
    .map(
      m =>
        `<div class="msg ${m.pid === me.pid ? 'mine' : ''}" data-k="${m.at}${m.pid}"><span>${m.av}</span><div><small>${esc(m.name)}</small>${esc(m.text)}</div></div>`,
    )
    .join(
      '',
    )}</div><form class="row" data-chat><input name="t" maxlength="120" placeholder="Mesaj yaz…" autocomplete="off"><button class="btn">➤</button></form></div>`;
}
const REACTS = ['😂', '😍', '😱', '👏', '🔥', '😡', '🤯', '😭', '🥳', '👀', '💩', '❤️'];
function reactView() {
  return `<div class="reactbar"><div class="row rb-top"><b class="small">Tepki gönder</b><span class="spacer"></span><button class="pill" data-ui="music">${ui(musicOn() ? 'music' : 'mute')} Müzik ${musicOn() ? 'açık' : 'kapalı'}</button><button class="pill" data-ui="leaveroom">Odadan ayrıl</button></div><div class="row wrap">${REACTS.map(e => `<button class="re" data-react="${e}">${e}</button>`).join('')}</div><div class="row wrap">${Object.entries(
    SOUNDS,
  )
    .map(([k, l]) => `<button class="pill" data-snd="${k}">${l}</button>`)
    .join('')}</div></div>`;
}

/* ───────── ana ekran ───────── */
let logoTaps = 0,
  logoT = 0;
const TILE_C = ['var(--red)', 'var(--blue)', 'var(--black)', 'var(--yellow)'];
const tiles = (w, o) =>
  `<div class="tiles" aria-hidden="true">${[...w].map((c, i) => `<b style="--c:${TILE_C[(i + o) % 4]};--i:${i + o}">${c}</b>`).join('')}</div>`;
/* profil istatistikleri (cihazda) */
const stats = () => LS('stats_' + me.pid, { games: 0, wins: 0, fav: {} });
const level = st => {
  const xp = st.games * 10 + st.wins * 25;
  const lv = Math.floor(Math.sqrt(xp / 15)) + 1;
  const cur = 15 * (lv - 1) ** 2,
    nxt = 15 * lv ** 2;
  return { lv, pct: Math.round(((xp - cur) / (nxt - cur)) * 100) };
};
const TITLES = ['Çaylak', 'Oyuncu', 'Usta', 'Şampiyon', 'Efsane', 'Aile Kralı'];
function trackResult(S) {
  const L = S.last;
  if (!L || app.trackedAt === L.at || app.role !== 'player' || L.raw[me.pid] === undefined) return;
  app.trackedAt = L.at;
  const st = stats();
  st.games++;
  if (L.winners.includes(me.pid)) {
    st.wins++;
    haptic([60, 40, 120]);
  }
  st.fav[L.gameId] = (st.fav[L.gameId] || 0) + 1;
  SV('stats_' + me.pid, st);
}

function onboarding() {
  return `<div class="home onb">
    <div class="logo" role="banner"><h1 class="sr">Aile Gecesi</h1>${tiles('AİLE', 0)}${tiles('GECESİ', 4)}</div>
    <div class="card"><h3>Hoş geldin! Seni tanıyalım.</h3><p class="muted small">Oyunlarda bu ad ve avatarla görüneceksin. Sonra değiştirebilirsin.</p>
      <input id="nm" value="${esc(me.name)}" placeholder="Adın" maxlength="16" autocomplete="off">
      <div class="avgrid onb-av">${AVATARS.map(a => `<button data-av="${a}" class="${a === me.av ? 'on' : ''}">${a}</button>`).join('')}</div>
      <button class="btn big" data-ui="onbdone">Başlayalım</button></div>
  </div>`;
}

/** Son girilen odalar: hâlâ açık olanlar canlı bilgiyle gösterilir. */
function recentRooms() {
  const list = LS('recentRooms', []).filter(r => Date.now() - r.at < 864e5);
  if (!list.length) return '';
  if (!app.recentInfo || Date.now() - app.recentInfo._at > 15000) {
    app.recentInfo = { _at: Date.now() };
    Promise.all(
      list.map(async r => {
        const st = parseState(await db.get(`rooms/${r.code}/state`).catch(() => null));
        app.recentInfo[r.code] = st
          ? {
              n: st.order.filter(p => st.players[p] && !st.players[p].bot).length,
              host: st.players[st.host]?.name,
              game: st.phase === 'game' ? GAMES[st.gameId]?.name : null,
              me: !!st.players[me.pid],
            }
          : false;
      }),
    ).then(() => app.screen === 'home' && render());
  }
  const open = list.filter(r => app.recentInfo[r.code] !== false);
  if (!open.length) return '';
  return `<div class="recent"><h4>Odaların</h4>${open
    .map(r => {
      const i = app.recentInfo[r.code];
      return `<div class="rroom" data-k="rr${r.code}"><button class="rr-main" data-rejoin="${r.code}"><b class="rr-code">${r.code}</b><span>${i ? `👑 ${esc(i.host || '')} · ${i.n} kişi${i.game ? ` · ${esc(i.game)} oynanıyor` : ' · lobide'}` : 'Kontrol ediliyor…'}</span><em>Geri dön</em></button><button class="rr-x" data-forget="${r.code}" aria-label="Listeden kaldır">✕</button></div>`;
    })
    .join('')}</div>`;
}

function home() {
  if (app.ui.onb) return onboarding();
  const last = LS('lastRoom', null);
  const st = stats(),
    L = level(st);
  const fav = Object.entries(st.fav).sort((a, b) => b[1] - a[1])[0]?.[0];
  return `<div class="home">
    <div class="logo" data-ui="logo" role="banner"><h1 class="sr">Aile Gecesi</h1>${tiles('AİLE', 0)}${tiles('GECESİ', 4)}</div>
    <div class="card prof2" data-ui="editprof"><div class="pav">${me.av}</div><div class="pinfo"><b>${esc(me.name)}</b><small>Seviye ${L.lv}: ${TITLES[Math.min(TITLES.length - 1, Math.floor((L.lv - 1) / 3))]}</small><div class="xp"><i style="width:${L.pct}%"></i></div><small class="muted">${st.games} oyun, ${st.wins} galibiyet${fav && GAMES[fav] ? `, en çok ${GAMES[fav].icon} ${GAMES[fav].name}` : ''}</small></div><span class="edit">✎</span></div>
    <button class="btn big" data-ui="create">${ui('plus')} Oda kur</button>
    <form class="row joinf" data-join><input name="c" inputmode="numeric" maxlength="4" placeholder="Oda kodu" autocomplete="off" value="${esc(new URLSearchParams(location.search).get('oda') || '')}"><button class="btn">Katıl</button></form>
    ${recentRooms()}
    <div class="grid2"><button class="btn ghost" data-ui="screen">${ui('tv')} Ortak ekran</button><button class="btn ghost" data-ui="howto">${ui('help')} Nasıl oynanır</button></div>
    <button class="btn ghost sm" data-ui="settings">${ui('gear')} Ayarlar</button>
    ${db.local ? '<div class="small muted center">Test modu: sadece bu cihazdaki sekmeler arasında çalışır.</div>' : ''}
    <div id="upd"></div>
  </div>`;
}

function howto() {
  return `<div class="pagehead"><button class="ib" data-ui="home" aria-label="Geri">${ui('back')}</button><h2>Nasıl oynanır</h2></div>
  <div class="card"><ol class="steps"><li>Bir kişi <b>Oda kur</b>'a basar, 4 haneli kod çıkar.</li><li>Diğerleri kendi telefonundan kodu girip <b>Katıl</b>'a basar.</li><li>Odayı kuran oyunu seçer ya da <b>Oyun Gecesi</b> ile çarkı çevirir.</li><li>Televizyon ya da tablet varsa <b>Ortak ekran</b> olarak açın, herkes oradan da izlesin.</li></ol></div>
  ${CATS.map(([cat, label]) => {
    const gs = Object.values(GAMES).filter(G => G.cat === cat);
    return gs.length
      ? `<h3 class="cat">${label}</h3>${gs.map(G => `<details class="card rule" style="--gc:${META[G.id]?.c || '#555'}"><summary><span class="inl-ico">${gicon(G.id, G.icon)}</span> ${G.name}</summary><ul>${(META[G.id]?.r || []).map(r => `<li>${esc(r)}</li>`).join('')}</ul></details>`).join('')}`
      : '';
  }).join('')}`;
}

function settings() {
  return `<div class="pagehead"><button class="ib" data-ui="home" aria-label="Geri">${ui('back')}</button><h2>⚙️ Ayarlar</h2></div>
  <div class="card"><label>Aile kodu <small class="muted">(lig ve sorular bu koda kaydedilir, tüm aile aynı kodu kullanmalı)</small></label><input id="famIn" value="${esc(app.fam)}" maxlength="20"><button class="btn sm" data-ui="savefam">Kaydet</button></div>
  <div class="card"><label class="row"><input type="checkbox" data-ui-sound ${soundOn() ? 'checked' : ''} style="width:auto"> Ses efektleri</label><label class="row"><input type="checkbox" data-ui-music ${musicOn() ? 'checked' : ''} style="width:auto"> Arka plan müziği</label><label class="row"><input type="checkbox" data-ui-vib ${LS('vib', true) ? 'checked' : ''} style="width:auto"> Titreşim</label></div>
  ${app.dev ? `<button class="btn ghost" data-ui="devtools">🛠️ Geliştirici araçları</button>` : ''}
  <div class="card small muted">Sürüm ${APP_VERSION}${window.AndroidApp ? ' · APK ' + (window.AndroidApp.version?.() || '') : ''}</div>`;
}

/* ───────── aile (lig, rozet, albüm, sorular, kartlar) ───────── */
const fcache = {};
async function loadFam(tab) {
  if (tab === 'lig') {
    fcache.lig = (await db.get(`${fams()}/lig/${app.ui.month || monthKey()}`)) || {};
    fcache.months = Object.keys((await db.get(`${fams()}/lig`)) || {})
      .sort()
      .reverse();
  }
  if (tab === 'rozet') {
    fcache.rozet = (await db.get(`${fams()}/rozet`)) || {};
    fcache.istat = (await db.get(`${fams()}/istat`)) || {};
  }
  if (tab === 'album')
    fcache.album = Object.values((await db.get(`${fams()}/album`)) || {})
      .sort((a, b) => b.at - a.at)
      .slice(0, 100);
  if (tab === 'soru') fcache.soru = (await db.get(`${fams()}/sorular`)) || {};
  if (tab === 'kart') fcache.kart = (await db.get(`${fams()}/kartlar`)) || DEFAULT_CARDS;
  render();
}
const QK = {
  blof: ['Blöf', 'Soru (boşluk için ___ yaz)', 'Gerçek cevap'],
  kim: ['Kim Yapar?', 'Soru'],
  bilgi: ['Bilgi Yarışması', 'Soru', 'Doğru cevap', 'Yanlış 1', 'Yanlış 2', 'Yanlış 3'],
  dogruluk: ['Doğruluk', 'Soru'],
  cesaret: ['Cesaret', 'Görev'],
};
function family() {
  const t = app.ui.famTab;
  const tabs = [
    ['lig', '🏆 Lig'],
    ['rozet', '🏅 Rozetler'],
    ['album', '📸 Albüm'],
    ['soru', '❓ Sorularımız'],
    ['kart', '🃏 Kartlar'],
  ];
  let h = `<div class="pagehead"><button class="ib" data-ui="home" aria-label="Geri">${ui('back')}</button><h2>Aile: ${esc(app.fam)}</h2></div><div class="tabs">${tabs.map(([k, l]) => `<button class="${t === k ? 'on' : ''}" data-ftab="${k}">${l}</button>`).join('')}</div>`;
  if (t === 'lig') {
    const L = Object.values(fcache.lig || {}).sort((a, b) => b.pts - a.pts);
    h += `<div class="row"><select data-ui-month>${[monthKey(), ...(fcache.months || []).filter(m => m !== monthKey())].map(m => `<option ${m === (app.ui.month || monthKey()) ? 'selected' : ''}>${m}</option>`).join('')}</select></div>`;
    h += L.length
      ? `<div class="card sb"><h4>${(app.ui.month || monthKey()) === monthKey() ? 'Bu ayın sezonu' : 'Sezon ' + app.ui.month}</h4>${L.map((x, i) => `<div class="sbr"><b>${['🥇', '🥈', '🥉'][i] || i + 1 + '.'}</b> <span class="chip">${x.av} ${esc(x.name)}</span><small>${x.games} oyun · ${x.wins} galibiyet</small><span class="pts">${x.pts}</span></div>`).join('')}</div>${app.ui.month && app.ui.month !== monthKey() ? `<div class="card center">🏆 ${esc(L[0].name)} bu ayın şampiyonu oldu!</div>` : ''}`
      : '<div class="card muted center">Bu ay henüz oyun oynanmadı.</div>';
  }
  if (t === 'rozet') {
    const R = fcache.rozet || {};
    h += Object.keys(R).length
      ? Object.entries(R)
          .map(
            ([k, gs]) =>
              `<div class="card"><b>${esc(k)}</b><div class="badges">${Object.entries(gs)
                .map(([gid, n]) => {
                  const G = GAMES[gid];
                  if (!G) return '';
                  const tier = n >= 25 ? 3 : n >= 10 ? 2 : n >= 3 ? 1 : 0;
                  return `<div class="bdg ${tier ? '' : 'lock'}"><span class="gi">${gicon(G.id, G.icon)}</span><b>${G.badge}</b><small>${n} galibiyet ${'⭐'.repeat(tier)}</small></div>`;
                })
                .join('')}</div></div>`,
          )
          .join('')
      : '<div class="card muted center">Rozetler oyunları kazandıkça gelir. Bir oyunu 3 kez kazanan o oyunun unvanını alır.</div>';
  }
  if (t === 'album')
    h +=
      (fcache.album || [])
        .map(
          a =>
            `<div class="card small">📸 ${esc(a.text)}<br><small class="muted">${new Date(a.at).toLocaleString('tr-TR')}</small></div>`,
        )
        .join('') || '<div class="card muted center">Oyun anıları burada birikecek.</div>';
  if (t === 'soru') {
    const k = app.ui.qk || 'blof',
      def = QK[k];
    h += `<div class="row wrap">${Object.entries(QK)
      .map(([kk, d]) => `<button class="pill ${kk === k ? 'on' : ''}" data-qk="${kk}">${d[0]}</button>`)
      .join('')}</div>`;
    h += `<form class="card" data-addq="${k}">${def
      .slice(1)
      .map((l, i) => `<input name="f${i}" placeholder="${l}" required="${i < 2 ? '' : ''}" maxlength="140">`)
      .join(
        '',
      )}<button class="btn">+ Ekle</button><div class="small muted">Aileye özel sorular: "Babam 1995'te hangi arabayı aldı?" gibi. Oyunlarda normal sorularla karışık gelir.</div></form>`;
    h += Object.entries(fcache.soru?.[k] || {})
      .map(
        ([id, q]) =>
          `<div class="card small row"><span>${esc(q.q)}${q.a ? ` → <b>${esc(q.a)}</b>` : ''}</span><button class="btn sm ghost" data-delq="${k}/${id}">✕</button></div>`,
      )
      .join('');
  }
  if (t === 'kart') {
    const K = fcache.kart || DEFAULT_CARDS;
    h += ['odul', 'ceza']
      .map(
        kind =>
          `<div class="card"><h4>${kind === 'odul' ? '🎁 Ödül kartları' : '😈 Ceza kartları'}</h4>${(K[kind] || []).map((c, i) => `<div class="row small"><span>${esc(c)}</span><button class="btn sm ghost" data-delk="${kind}/${i}">✕</button></div>`).join('')}<form class="row" data-addk="${kind}"><input name="v" placeholder="Yeni kart" maxlength="80"><button class="btn sm">+</button></form></div>`,
      )
      .join('');
  }
  return h;
}

/* geçiş anları: geri sayım, sıra sende, sonuç kaydı */
function whoseTurn(S) {
  const g = S.g,
    id = S.gameId;
  if (!g) return null;
  if (g.m?.p) return g.m.win || g.m.t === undefined ? null : g.m.p[g.m.t];
  if (g.tabs) {
    const t = g.tabs.find(t => t.ps.includes(me.pid));
    if (!t || t.done || t.phase === 'over') return null;
    return t.phase === 'bid' ? t.ps[t.bi] : t.phase === 'koz' ? t.bidder : t.ps[t.ti];
  }
  if (id === 'zincir') return g.turnP;
  if (id === 'ciz') return g.phase === 'choose' ? g.drawer : null;
  if (['emlak', 'sonkart', 'papaz', 'yalanci'].includes(id)) return g.phase === 'over' ? null : g.ps[g.ti];
  return null;
}
function moments() {
  const S = app.S;
  if (app.screen !== 'room' || !S) return;
  if (S.phase === 'game' && S.g?.startAt && S.g.startAt !== app.lastStart) {
    const fresh = !app.lastStart || Math.abs(now() - S.g.startAt) < 5000;
    app.lastStart = S.g.startAt;
    if (fresh) countdown(GAMES[S.gameId]);
  }
  const tp = S.phase === 'game' && app.role === 'player' ? whoseTurn(S) : null;
  if (tp === me.pid && app.prevTurn !== me.pid) {
    turnPing();
  }
  app.prevTurn = tp;
  if (S.phase === 'result') trackResult(S);
  document.body.classList.toggle('myturn', tp === me.pid);
  const pk = S.phase + (S.gameId || '');
  app.phaseChanged = pk !== app.lastPhaseKey;
  if (app.phaseChanged) {
    const G = S.phase === 'game' && GAMES[S.gameId];
    setMood(G ? moodFor(G.cat, G.id) : S.phase === 'nightEnd' || S.phase === 'result' ? 'party' : 'calm');
    if (G?.cat === 'kart') play('shuffle');
  }
  if (app.phaseChanged) app.ui.rules = null;
  app.lastPhaseKey = pk;
}
function countdown(G) {
  const L = document.getElementById('fx');
  if (!L || !G) return;
  const d = document.createElement('div');
  d.className = 'cd';
  d.innerHTML = `<div class="cd-game"><span class="gi">${gicon(G.id, G.icon)}</span>${esc(G.name)}</div>${['3', '2', '1', 'BAŞLA!'].map((x, i) => `<b style="animation-delay:${i * 0.7}s">${x}</b>`).join('')}`;
  L.appendChild(d);
  [0, 700, 1400].forEach(t => setTimeout(() => play('tick'), t));
  setTimeout(() => play('start'), 2100);
  setTimeout(() => d.remove(), 3000);
}
// Hızlı sıra değişen oyunlarda uyarı yok; diğerlerinde en fazla 12 saniyede bir, ekranın üstünde küçük bir şerit.
const QUIET_TURN = ['hafiza', 'tkm', 'xox', 'dort', 'okey', 'pisti', 'batak', 'sonkart', 'papaz', 'yalanci'];
let lastPing = 0;
function turnPing() {
  if (QUIET_TURN.includes(app.S?.gameId) || Date.now() - lastPing < 12000 || document.querySelector('.turnping'))
    return;
  lastPing = Date.now();
  haptic(40);
  play('turn');
  const d = document.createElement('div');
  d.className = 'turnping';
  d.textContent = 'Sıra sende';
  document.getElementById('fx')?.appendChild(d);
  setTimeout(() => d.remove(), 1600);
}

/* ───────── çizim (render) ───────── */
let rq = false;
export function render() {
  if (rq) return;
  rq = true;
  setTimeout(() => {
    rq = false;
    draw();
  }, 16);
}
function draw() {
  const root = $app();
  if (!root) return;
  // odak ve yazılan değerleri koru
  const act = document.activeElement;
  const actKey = act?.dataset?.keep || (act?.name && act.closest('form') ? 'f:' + act.name : null);
  const sel = act && 'selectionStart' in act ? [act.selectionStart, act.selectionEnd] : null;
  root.querySelectorAll('[data-keep]').forEach(i => (app.keep[i.dataset.keep] = i.value));
  const formVals = {};
  root.querySelectorAll('form input:not([data-keep])').forEach(i => {
    if (i.name && i.value) formVals[i.name] = i.value;
  });
  const scroll = root.querySelector('.msgs')?.scrollTop;
  const devScroll = root.querySelector('.devbody')?.scrollTop;
  const persist = {};
  root.querySelectorAll('[data-persist]').forEach(n => (persist[n.dataset.persist] = n));
  let html = '';
  if (app.screen === 'room') html = roomView();
  else if (app.screen === 'family') html = family();
  else if (app.screen === 'settings') html = settings();
  else if (app.screen === 'howto') html = howto();
  else if (app.screen === 'dev') html = devPanel(app, null);
  else html = home();
  if (app.screen === 'room' && app.ui.rules) {
    const G = GAMES[app.ui.rules];
    if (G)
      html += `<div class="modal" data-ui="closerules"><div class="sheet"><div class="sheet-head" style="--gc:${META[G.id]?.c || '#555'}"><span class="gi">${gicon(G.id, G.icon)}</span><div><b>${G.name}</b><small>Nasıl oynanır</small></div></div><ul class="rules">${(META[G.id]?.r || [G.desc]).map(r => `<li>${esc(r)}</li>`).join('')}</ul><button class="btn big" data-ui="closerules">Anladım</button></div></div>`;
  }
  moments();
  morphHTML(root, html);
  if (app.phaseChanged) root.querySelector('main.room')?.classList.add('enter');
  document.body.dataset.game = app.screen === 'room' && app.S?.phase === 'game' ? app.S.gameId : '';
  root.querySelectorAll('[data-keep]').forEach(i => {
    if (app.keep[i.dataset.keep] !== undefined && !i.readOnly) i.value = app.keep[i.dataset.keep];
  });
  root.querySelectorAll('form input:not([data-keep])').forEach(i => {
    if (i.name && formVals[i.name] && !i.value) i.value = formVals[i.name];
  });
  if (actKey) {
    const el = actKey.startsWith('f:')
      ? root.querySelector(`form input[name="${actKey.slice(2)}"]`)
      : root.querySelector(`[data-keep="${CSS.escape(actKey)}"]`);
    if (el && document.activeElement !== el) {
      el.focus({ preventScroll: true });
      if (sel)
        try {
          el.setSelectionRange(...sel);
        } catch {}
    }
  }
  const db_ = root.querySelector('.devbody');
  if (db_ && devScroll) db_.scrollTop = devScroll;
  if (Date.now() - (app.ui.openAt || 0) < 350)
    root.querySelectorAll('.drawer,.reactbar').forEach(x => x.classList.add('opening'));
  const m = root.querySelector('.msgs');
  if (m) m.scrollTop = app.ui.chat ? m.scrollHeight : scroll;
  root.querySelectorAll('[data-flip]').forEach(f => {
    if (flipOpen.has(flipKey(f))) f.classList.add('open');
  });
  if (app.screen === 'room' && app.S?.phase === 'game' && app.S.g) {
    const G = GAMES[app.S.gameId];
    try {
      G.mount?.(root, V(app.S), send, app.S);
    } catch (e) {
      console.error(e);
    }
  }
  if (app.screen === 'dev' || app.ui.devOpen) devBind(root, app);
  timers();
}
const flipOpen = new Set();
const flipKey = f => (app.S?.gameId || '') + (app.S?.g?.round ?? app.S?.g?.day ?? '') + f.textContent.slice(0, 30);
function timers() {
  const b = document.querySelector('.banner');
  if (b && app.S?.banner && now() - app.S.banner.at > 6000) render();
  document.querySelectorAll('[data-end]').forEach(t => {
    const ms = +t.dataset.end - now();
    t.textContent = fmtTime(ms);
    t.classList.toggle('low', ms < 10000);
  });
}
setInterval(timers, 250);

/* ───────── olay bağlama ───────── */
let liveT = {};
function bind() {
  const root = $app();
  root.addEventListener('click', async e => {
    const t = e.target.closest('button, [data-ui], [data-flip], .modal');
    if (!t) return;
    if (t.dataset.flip !== undefined) {
      t.classList.toggle('open');
      const k = flipKey(t);
      t.classList.contains('open') ? flipOpen.add(k) : flipOpen.delete(k);
      return;
    }
    if (t.dataset.a) {
      const need = t.dataset.needfill;
      if (need && [...root.querySelectorAll(need)].some(i => !i.value.trim())) return toast('Önce tüm kutuları doldur');
      flushLive();
      play('tap');
      send(JSON.parse(t.dataset.a));
      return;
    }
    if (t.dataset.cat) {
      app.ui.cat = t.dataset.cat;
      render();
      return;
    }
    if (t.dataset.game) {
      app.ui.sel = t.dataset.game;
      app.ui.opts = LS('opts_' + t.dataset.game, {});
      render();
      return;
    }
    if (t.dataset.opt) {
      app.ui.opts[t.dataset.opt] = JSON.parse(t.dataset.v);
      render();
      return;
    }
    if (t.dataset.optm) {
      const G = GAMES[app.ui.sel],
        op = G.options.find(o => o.k === t.dataset.optm);
      const cur = [...(app.ui.opts[op.k] || op.d)];
      const i = cur.indexOf(t.dataset.v);
      i >= 0 ? cur.splice(i, 1) : cur.push(t.dataset.v);
      app.ui.opts[op.k] = cur;
      render();
      return;
    }
    if (t.dataset.av) {
      me.av = t.dataset.av;
      SV(ME_KEY, me);
      app.ui.avs = false;
      const nmv = document.querySelector('#nm')?.value;
      if (nmv !== undefined) me.name = nmv.trim().slice(0, 16) || me.name;
      render();
      return;
    }
    if (t.dataset.react) {
      db.push(rp('fx'), { kind: 'react', data: { e: t.dataset.react, av: me.av }, at: Date.now() });
      return;
    }
    if (t.dataset.snd) {
      db.push(rp('fx'), {
        kind: 'react',
        data: { e: SOUNDS[t.dataset.snd].split(' ')[0], av: me.av, snd: t.dataset.snd },
        at: Date.now(),
      });
      return;
    }
    if (t.dataset.rejoin) return joinRoom(t.dataset.rejoin);
    if (t.dataset.forget) {
      SV(
        'recentRooms',
        LS('recentRooms', []).filter(r => r.code !== t.dataset.forget),
      );
      if (LS('lastRoom', null)?.code === t.dataset.forget) SV('lastRoom', null);
      return render();
    }
    if (t.dataset.ftab) {
      app.ui.famTab = t.dataset.ftab;
      loadFam(t.dataset.ftab);
      return;
    }
    if (t.dataset.qk) {
      app.ui.qk = t.dataset.qk;
      render();
      return;
    }
    if (t.dataset.delq) {
      await db.remove(`${fams()}/sorular/${t.dataset.delq}`);
      loadFam('soru');
      return;
    }
    if (t.dataset.delk) {
      const [k, i] = t.dataset.delk.split('/');
      const K = structuredClone(fcache.kart || DEFAULT_CARDS);
      K[k].splice(+i, 1);
      await db.set(`${fams()}/kartlar`, K);
      loadFam('kart');
      return;
    }
    if (t.dataset.botlvl) {
      send({ t: 'botlvl', pid: t.dataset.botlvl });
      return;
    }
    if (t.dataset.rmbot) {
      send({ t: 'rmbot', pid: t.dataset.rmbot });
      return;
    }
    if (t.dataset.kick) {
      const pl = app.S?.players?.[t.dataset.kick];
      if (pl && confirm(`${pl.name} odadan çıkarılsın mı?`)) send({ t: 'kick', pid: t.dataset.kick });
      return;
    }
    const u = t.dataset.ui;
    if (!u) return;
    if (u === 'onbdone') {
      if (saveProfile()) {
        app.ui.onb = false;
        play('tada');
        render();
      }
    } else if (u === 'editprof') {
      app.ui.onb = true;
      render();
    } else if (u === 'howto') {
      app.screen = 'howto';
      render();
    } else if (u === 'music') {
      music(!musicOn());
      render();
    } else if (u === 'create') createRoom();
    else if (u === 'screen') {
      const c = prompt('Ortak ekran için oda kodu');
      if (c) joinRoom(c, 'screen');
    } else if (u === 'family') {
      saveProfile();
      app.screen = 'family';
      loadFam(app.ui.famTab);
    } else if (u === 'settings') {
      app.screen = 'settings';
      render();
    } else if (u === 'home') {
      app.screen = 'home';
      render();
    } else if (u === 'avs') {
      app.ui.avs = !app.ui.avs;
      render();
    } else if (u === 'savefam') {
      const v = document.getElementById('famIn').value.trim();
      if (v) {
        app.fam = v;
        SV('fam', v);
        toast('Aile kodu kaydedildi');
      }
    } else if (u === 'leave') {
      if (app.role === 'player' && app.S) minimize();
      else leave();
    } else if (u === 'leaveroom') {
      if (confirm('Odadan tamamen ayrılmak istiyor musun?')) leave();
    } else if (u === 'chat') {
      app.ui.chat = !app.ui.chat;
      app.ui.openAt = Date.now();
      app.ui.react = false;
      app.ui.unread = 0;
      render();
    } else if (u === 'react') {
      app.ui.react = !app.ui.react;
      app.ui.openAt = Date.now();
      app.ui.chat = false;
      render();
    } else if (u === 'share') {
      const url = location.origin + location.pathname + '?oda=' + app.code;
      if (navigator.share)
        navigator.share({ title: 'Aile Gecesi', text: `Oda kodu: ${app.code}`, url }).catch(() => {});
      else {
        navigator.clipboard?.writeText(url);
        toast('Oda bağlantısı kopyalandı');
      }
    } else if (u === 'fs') {
      const d = document;
      if (d.fullscreenElement) d.exitFullscreen?.();
      else d.documentElement.requestFullscreen?.().catch(() => toast('Tam ekran desteklenmiyor'));
    } else if (u === 'grules') {
      app.ui.rules = t.dataset.g;
      render();
    } else if (u === 'closerules') {
      if (e.target === t || t.tagName === 'BUTTON') {
        app.ui.rules = null;
        render();
      }
    } else if (u === 'closesel') {
      if (e.target === t || t.tagName === 'BUTTON') {
        app.ui.sel = null;
        render();
      }
    } else if (u === 'startsel') {
      SV('opts_' + app.ui.sel, app.ui.opts);
      send({ t: 'start', game: app.ui.sel, opts: app.ui.opts });
      app.ui.sel = null;
    } else if (u === 'suggest') {
      const G = GAMES[app.ui.sel];
      db.push(rp('fx'), { kind: 'suggest', data: { name: me.name, av: me.av, game: G.name }, at: Date.now() });
      app.ui.sel = null;
      render();
    } else if (u === 'night') send({ t: 'night', count: app.ui.nightN });
    else if (u === 'logo') {
      if (Date.now() - logoT > 1500) logoTaps = 0;
      logoT = Date.now();
      if (++logoTaps >= 7) {
        logoTaps = 0;
        if (app.dev) toast('Geliştirici modu zaten açık');
        else {
          app.screen = 'dev';
          render();
        }
      }
    } else if (u === 'voice') {
      if (voiceState().on) {
        voiceLeave();
        toast('Sesli sohbetten çıktın');
      } else
        voiceJoin(app.code, me.pid, render)
          .then(() => {
            toast('🎙️ Sesli sohbete katıldın');
            render();
          })
          .catch(err => toast(err.message, 4000));
    } else if (u === 'mic') {
      voiceMute();
      render();
    } else if (u === 'addbot') send({ t: 'addbot', lvl: app.ui.botLvl || 2 });
    else if (u === 'devtools') {
      app.screen = 'dev';
      render();
    } else if (u === 'devpanel') {
      app.ui.devOpen = !app.ui.devOpen;
      app.ui.openAt = Date.now();
      render();
    }
  });
  root.addEventListener('change', e => {
    const t = e.target;
    if (t.matches('[data-ui-night]')) app.ui.nightN = +t.value;
    if (t.matches('[data-ui-botlvl]')) app.ui.botLvl = +t.value;
    if (t.matches('[data-ui-turn]')) send({ t: 'turnlimit', v: +t.value });
    if (t.matches('[data-ui-sound]')) setSound(t.checked);
    if (t.matches('[data-ui-music]')) music(t.checked);
    if (t.matches('[data-ui-vib]')) SV('vib', t.checked);
    if (t.matches('[data-ui-spec]')) send({ t: 'spec', v: t.checked });
    if (t.matches('[data-ui-month]')) {
      app.ui.month = t.value;
      loadFam('lig');
    }
  });
  root.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.keep) app.keep[t.dataset.keep] = t.value;
    if (t.dataset.live) {
      const k = t.dataset.live;
      clearTimeout(liveT[k]?.t);
      liveT[k] = {
        t: setTimeout(() => {
          send({ ...JSON.parse(k), v: t.value });
          delete liveT[k];
        }, 350),
        f: () => send({ ...JSON.parse(k), v: t.value }),
      };
    }
  });
  root.addEventListener('submit', async e => {
    const f = e.target;
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(f));
    if (f.dataset.f) {
      send({ ...JSON.parse(f.dataset.f), f: fd });
      f.querySelectorAll('[data-clear],[data-keep]').forEach(i => {
        i.value = '';
        if (i.dataset.keep) app.keep[i.dataset.keep] = '';
      });
      f.querySelector('input')?.focus();
      return;
    }
    if (f.dataset.join !== undefined) return joinRoom(fd.c);
    if (f.dataset.chat !== undefined) {
      const t = (fd.t || '').trim();
      if (t) db.push(rp('chat'), { pid: me.pid, name: me.name, av: me.av, text: t.slice(0, 120), at: Date.now() });
      f.reset();
      f.querySelector('input').focus();
      return;
    }
    if (f.dataset.addq) {
      const k = f.dataset.addq;
      const q = { q: fd.f0, a: fd.f1 || '', w1: fd.f2 || '', w2: fd.f3 || '', w3: fd.f4 || '' };
      if (!q.q) return;
      if (k === 'bilgi' && !(q.a && q.w1 && q.w2 && q.w3)) return toast('Bilgi sorusu için 4 seçeneğin hepsini yaz');
      if (k === 'blof' && (!q.a || !q.q.includes('___'))) return toast('Soruda ___ boşluğu ve gerçek cevap olmalı');
      await db.push(`${fams()}/sorular/${k}`, q);
      toast('Eklendi');
      loadFam('soru');
      return;
    }
    if (f.dataset.addk) {
      const K = structuredClone(fcache.kart || DEFAULT_CARDS);
      if (!fd.v) return;
      (K[f.dataset.addk] ||= []).push(fd.v);
      await db.set(`${fams()}/kartlar`, K);
      loadFam('kart');
      return;
    }
  });
}
function flushLive() {
  Object.values(liveT).forEach(x => {
    clearTimeout(x.t);
    x.f();
  });
  liveT = {};
}

/* ───────── güncelleme kartı (APK) ───────── */
async function checkUpdate() {
  if (!window.AndroidApp?.versionCode) return;
  try {
    const r = await fetch('https://api.github.com/repos/umutyasa/aile-gecesi/releases/latest');
    if (!r.ok) return;
    const j = await r.json();
    const latest = parseInt(String(j.tag_name).replace(/\D/g, ''));
    const mine = +window.AndroidApp.versionCode();
    const apk = j.assets?.find(a => a.name.endsWith('.apk'));
    if (latest > mine && apk) {
      app.update = { v: j.tag_name, url: apk.browser_download_url };
      const el = document.getElementById('upd');
      if (el)
        el.innerHTML = `<div class="card upd"><b>🚀 Yeni sürüm hazır (${esc(j.tag_name)})</b><button class="btn" onclick="AndroidApp.update('${apk.browser_download_url}')">Güncelle</button></div>`;
    }
  } catch {}
}

/* ───────── başlat ───────── */
if (!me.name) app.ui.onb = true;
addEventListener(
  'pointerdown',
  () => {
    if (musicOn()) music(true);
  },
  { once: true },
);
bind();
render();
const qOda = new URLSearchParams(location.search).get('oda');
const last = LS('lastRoom', null);
if (qOda && me.name) joinRoom(qOda, 'player');
else if (last && !last.min && me.name && Date.now() - last.at < 36e5 * 3 && last.role === 'player')
  joinRoom(last.code, 'player');
setTimeout(checkUpdate, 1500);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && app.code && app.role === 'player')
    db.set(rp(`presence/${me.pid}`), { t: Date.now(), name: me.name });
});
window.__app = app;
// tarayıcının geri tuşu: odadan çıkarmaz, ana sayfaya alır
window.addEventListener('popstate', () => {
  if (app.screen === 'room') {
    if (app.role === 'player' && app.S) minimize();
    else leave();
  }
});
// Android geri tuşu: açık pencereyi kapat, yoksa varsayılan davranış
window.__back = () => {
  if (app.ui.sel || app.ui.chat || app.ui.react || app.ui.devOpen || app.ui.avs) {
    Object.assign(app.ui, { sel: null, chat: false, react: false, devOpen: false, avs: false });
    render();
    return true;
  }
  if (app.screen === 'room') {
    if (app.role === 'player' && app.S) minimize();
    else leave();
    return true;
  }
  if (app.screen !== 'home') {
    app.screen = 'home';
    render();
    return true;
  }
  return false;
};
