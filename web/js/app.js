// Ekranlar ve kullanıcı işlemleri. Oda ve bağlantı: oda.js · oyun kuralları: engine.js + games/
import { db } from './db.js';
import { APP_VERSION, ORTAM, EKRAN } from './config.js';
import { app, me, meKaydet, stats, statsKaydet, LS, SV, now, toast, render, setRender } from './durum.js';
import {
  odaKur,
  odaGir,
  ayril,
  kucult,
  send,
  tepkiVer,
  chatYaz,
  odaOzeti,
  beklemeYazi,
  kisi,
  cizim,
  giris,
  REACTS,
} from './oda.js';
import { activeIds } from './engine.js';
import { GAMES, CATS } from './games/index.js';
import { META } from './games/meta.js';
import { gicon, ui } from './icons.js';
import { XRAY } from './games/devtools.js';
import { morphHTML } from './morph.js';
import { voiceJoin, voiceLeave, voiceMute, voiceState } from './voice.js';
import { esc, AVATARS, fmtTime, ranking } from './util.js';
import { play, setSound, soundOn, SOUNDS, music, musicOn, haptic, setMood, moodFor } from './sfx.js';
import { devPanel, devBind, devBaslat } from './dev.js';
import { kaydet, rapor, hataSayisi, temizle } from './errlog.js';
import { ad } from './temiz.js';

const $app = () => document.getElementById('app');

/** Oyun oynanırken ekran kararmasın */
let wake = null;
async function keepAwake() {
  window.AndroidApp?.keepAwake?.(app.screen === 'room' && !document.hidden);
  try {
    if (app.screen !== 'room') return wake?.release();
    if (wake || document.hidden) return;
    wake = await navigator.wakeLock?.request('screen');
    wake?.addEventListener('release', () => (wake = null), { once: true });
  } catch {}
}
document.addEventListener('visibilitychange', keepAwake);

function saveProfile() {
  const n = ad(document.querySelector('#nm')?.value ?? me.name);
  if (!n) {
    toast('Önce adını yaz');
    document.querySelector('#nm')?.focus();
    return false;
  }
  me.name = n;
  meKaydet();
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
  if (ORTAM !== 'canli' && S.order.filter(p => !S.players[p]?.bot).length < 2)
    h += `<div class="card warn small center"><b>Önizleme odası.</b> Öteki cihazlar da önizlemeyi açmalı, eski uygulamadan bu odaya girilemez.</div>`;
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
        `<div class="pd p${rk}"><div class="av">${S.players[p]?.av || ''}</div><b>${esc(S.players[p]?.name)}</b><span>${['🥇', '🥈', '🥉'][rk]}</span></div>`,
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
    ${chat.length ? `<div class="tv-chat">${chat.map(m => `<div class="tv-msg" data-k="${m.k}"><span>${kisi(m.pid).av}</span><p><small>${esc(kisi(m.pid).name)}</small>${esc(m.text)}</p></div>`).join('')}</div>` : ''}
    <div class="tv-foot">Katılmak için oda <b>${app.code}</b></div></aside>`;
}
function tvView(S, body, ban) {
  const side = S.phase !== 'lobby';
  return `<div class="tv ${side ? 'has-side' : ''}"><header class="tv-top"><b class="tv-brand">${ui('tv')} Aile Gecesi</b><span class="tv-room">Oda <b>${app.code}</b></span><span class="spacer"></span><button class="ib" data-ui="fs" aria-label="Tam ekran" title="Tam ekran">${ui('play')}</button><button class="ib" data-ui="leave" aria-label="Ortak ekrandan çık" title="Çık">${ui('back')}</button></header>${ban}<div class="tv-grid"><main class="room big-screen ph-${S.phase}">${body}</main>${side ? tvSide(S) : ''}</div></div>${app.dev && app.ui.devOpen ? devPanel(S) : ''}`;
}

function roomView() {
  const S = app.S;
  if (!S)
    return `<div class="center pad"><div class="spinner"></div><p>${beklemeYazi() || 'Odaya bağlanılıyor…'}</p><button class="btn ghost" data-ui="leave">Vazgeç</button></div>`;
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
          x = app.T?.g ? XRAY[S.gameId](app.T.g, V(S), me.pid) : '';
        } catch {}
        if (x) body += `<div class="xray"><b>👁️ Sadece sen görüyorsun</b>${x}</div>`;
      }
      if (app.isHost)
        body += `<details class="hostmenu"><summary>⚙️ Ev sahibi</summary><button class="btn ghost sm" ${A_({ t: 'abort' })}>⏹ Oyunu bitir (puansız)</button></details>`;
    } else if (S.phase === 'result' && S.last) body = results(S);
    else if (S.phase === 'nightEnd' && S.night?.end) body = nightEnd(S);
    else body = lobby(S);
  } catch (e) {
    kaydet(e, 'ekran ' + (S.gameId || S.phase));
    body = `<div class="card warn">Bu ekran gösterilemedi.<div class="row"><button class="btn sm" data-ui="yenile">🔄 Yenile</button><button class="btn sm ghost" data-ui="sorun">🐞 Sorun bildir</button></div></div>`;
  }
  const ban =
    S.banner && now() - S.banner.at < 6000
      ? `<div class="banner pop">${S.banner.em || '✨'} ${esc(S.banner.text)}${S.banner.dev ? "<small>— Geliştirici'den</small>" : ''}</div>`
      : '';
  if (app.role === 'screen') return tvView(S, body, ban);
  return `${header(S)}${ban}<main class="room ph-${S.phase}">${body}</main>${app.ui.chat ? chatView() : ''}${app.ui.react ? reactView() : ''}${app.dev && app.ui.devOpen ? devPanel(S) : ''}`;
}

function chatView() {
  return `<div class="drawer"><div class="dh"><b>💬 Sohbet</b><button class="ib" data-ui="chat">✕</button></div><div class="msgs">${app.chat
    .slice(-50)
    .map(
      m =>
        `<div class="msg ${m.pid === me.pid ? 'mine' : ''}" data-k="${m.k}"><span>${kisi(m.pid).av}</span><div><small>${esc(kisi(m.pid).name)}</small>${esc(m.text)}</div></div>`,
    )
    .join(
      '',
    )}</div><form class="row" data-chat><input name="t" maxlength="120" placeholder="Mesaj yaz…" autocomplete="off"><button class="btn">➤</button></form></div>`;
}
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
  statsKaydet(st);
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
    const bilgi = (app.recentInfo = { _at: Date.now() });
    Promise.all(
      list.map(async r => {
        const o = await odaOzeti(r.code).catch(() => undefined); // bağlantı yoksa "kontrol ediliyor" kalır
        if (o !== undefined) bilgi[r.code] = o ? { host: o.h, n: o.n, game: o.o && GAMES[o.o]?.name } : false;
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

const ekranBekle = () =>
  `<div class="center pad">${app.bekleme ? '<div class="spinner"></div><p>Ortak ekran bağlanıyor…</p>' : `<p><b>${esc(EKRAN)}</b> numaralı açık oda bulunamadı.</p><button class="btn" data-ui="yenile">Tekrar dene</button>`}<button class="btn ghost" data-ui="ekrancik">Ana sayfa</button></div>`;

function home() {
  if (EKRAN) return ekranBekle();
  if (app.ui.onb) return onboarding();
  const last = LS('lastRoom', null);
  const st = stats(),
    L = level(st);
  const fav = Object.entries(st.fav).sort((a, b) => b[1] - a[1])[0]?.[0];
  return `<div class="home">
    <div class="logo" data-ui="logo" role="banner"><h1 class="sr">Aile Gecesi</h1>${tiles('AİLE', 0)}${tiles('GECESİ', 4)}</div>
    <div class="card prof2" data-ui="editprof"><div class="pav">${me.av}</div><div class="pinfo"><b>${esc(me.name)}</b><small>Seviye ${L.lv}: ${TITLES[Math.min(TITLES.length - 1, Math.floor((L.lv - 1) / 3))]}</small><div class="xp"><i style="width:${L.pct}%"></i></div><small class="muted">${st.games} oyun, ${st.wins} galibiyet${fav && GAMES[fav] ? `, en çok ${GAMES[fav].icon} ${GAMES[fav].name}` : ''}</small></div><span class="edit">✎</span></div>
    ${ORTAM === 'canli' ? '' : '<div class="card warn small center"><b>Önizleme.</b> Buradaki odalar canlı uygulamadakilerden ayrıdır.</div>'}
    <button class="btn big" data-ui="create" ${app.bekleme ? 'disabled' : ''}>${app.bekleme ? `<span class="mini-spin"></span> ${app.bekleme}` : `${ui('plus')} Oda kur`}</button>
    <form class="row joinf" data-join><input name="c" inputmode="numeric" maxlength="4" placeholder="Oda kodu" autocomplete="off" value="${esc(new URLSearchParams(location.search).get('oda') || '')}"><button class="btn" ${app.bekleme ? 'disabled' : ''}>Katıl</button></form>
    ${recentRooms()}
    <div class="grid2"><button class="btn ghost" data-ui="screen">${ui('tv')} Ortak ekran</button><button class="btn ghost" data-ui="howto">${ui('help')} Nasıl oynanır</button></div>
    <button class="btn ghost sm" data-ui="settings">${ui('gear')} Ayarlar</button>
    ${db.local ? '<div class="small muted center">Test modu: sadece bu cihazdaki sekmeler arasında çalışır.</div>' : ''}
    ${guncelleme()}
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
  <div class="card"><label class="row"><input type="checkbox" data-ui-sound ${soundOn() ? 'checked' : ''} style="width:auto"> Ses efektleri</label><label class="row"><input type="checkbox" data-ui-music ${musicOn() ? 'checked' : ''} style="width:auto"> Arka plan müziği</label><label class="row"><input type="checkbox" data-ui-vib ${LS('vib', true) ? 'checked' : ''} style="width:auto"> Titreşim</label></div>
  ${app.dev ? `<button class="btn ghost" data-ui="devtools">🛠️ Geliştirici araçları</button>` : ''}
  <button class="btn ghost" data-ui="sorun">🐞 Sorun bildir${hataSayisi() ? ` (${hataSayisi()} kayıt)` : ''}</button>
  <div class="card small muted">Sürüm ${APP_VERSION}${ORTAM === 'canli' ? '' : ' önizleme'}${window.AndroidApp ? ' · APK ' + (window.AndroidApp.version?.() || '') : ''}</div>`;
}

/** Sorun bildir: rapor önce kullanıcıya gösterilir, yalnız kendisi paylaşırsa gider */
function sorun() {
  return `<div class="pagehead"><button class="ib" data-ui="home" aria-label="Geri">${ui('back')}</button><h2>🐞 Sorun bildir</h2></div>
  <div class="card"><label for="snot">Ne oldu?</label><textarea id="snot" data-keep="snot" rows="3" maxlength="400" placeholder="Örnek: Okeyde taş atınca ekran dondu"></textarea>
  <div class="row"><button class="btn" data-ui="sorungonder">Gönder</button><button class="btn ghost" data-ui="sorunkopya">Kopyala</button></div>
  <small class="muted">Aşağıdaki bilgiler bu cihazda durur. Sen göndermedikçe kimseye gitmez. Ad, oda kodu ve sohbet yazılmaz.</small></div>
  <pre class="card small rapor">${esc(rapor(app.keep.snot || ''))}</pre>
  ${hataSayisi() ? '<button class="btn ghost sm" data-ui="sorunsil">Kayıtları sil</button>' : ''}`;
}
async function kopyala(t) {
  try {
    await navigator.clipboard.writeText(t);
  } catch {
    const x = Object.assign(document.createElement('textarea'), { value: t });
    document.body.appendChild(x).select();
    document.execCommand('copy');
    x.remove();
  }
  toast('Kopyalandı');
}
async function sorunGonder() {
  const t = rapor(app.keep.snot || '');
  if (window.AndroidApp?.share) return window.AndroidApp.share(t);
  if (navigator.share) return navigator.share({ title: 'Aile Gecesi sorun bildirimi', text: t }).catch(() => {});
  await kopyala(t);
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
setRender(() => {
  if (rq) return;
  rq = true;
  setTimeout(() => {
    rq = false;
    try {
      draw();
    } catch (e) {
      kaydet(e, 'çizim');
    }
  }, 16);
});
let sonEkran = '';
function draw() {
  const root = $app();
  if (!root) return;
  if (sonEkran !== app.screen) {
    sonEkran = app.screen;
    keepAwake();
  }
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
  else if (app.screen === 'sorun') html = sorun();
  else if (app.screen === 'settings') html = settings();
  else if (app.screen === 'howto') html = howto();
  else if (app.screen === 'dev') html = devPanel(null);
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
      G.mount?.(root, V(app.S), send, app.S, cizim);
    } catch (e) {
      kaydet(e, 'bağlama ' + app.S.gameId);
    }
  }
  if (app.screen === 'dev' || app.ui.devOpen) devBind(root);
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
    const t = e.target.closest('button, [data-ui], [data-flip], [data-kick], .modal');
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
      app.ui.avs = false;
      const nmv = document.querySelector('#nm')?.value;
      if (nmv !== undefined) me.name = ad(nmv) || me.name;
      meKaydet();
      render();
      return;
    }
    if (t.dataset.react) {
      return tepkiVer({ e: t.dataset.react });
    }
    if (t.dataset.snd) {
      return tepkiVer({ e: SOUNDS[t.dataset.snd].split(' ')[0], s: t.dataset.snd });
    }
    if (t.dataset.rejoin) return odaGir(t.dataset.rejoin);
    if (t.dataset.forget) {
      SV(
        'recentRooms',
        LS('recentRooms', []).filter(r => r.code !== t.dataset.forget),
      );
      if (LS('lastRoom', null)?.code === t.dataset.forget) SV('lastRoom', null);
      return render();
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
    } else if (u === 'create') odaKur();
    else if (u === 'screen') {
      const c = prompt('Ortak ekran için oda kodu');
      if (c && /^\d{4,6}$/.test(c.trim())) ekranAc(c.trim());
      else if (c) toast('Oda kodu 4 haneli olmalı');
    } else if (u === 'settings') {
      app.screen = 'settings';
      render();
    } else if (u === 'home') {
      app.screen = app.screen === 'sorun' && app.sorunDonus === 'room' && app.code ? 'room' : 'home';
      render();
    } else if (u === 'avs') {
      app.ui.avs = !app.ui.avs;
      render();
    } else if (u === 'leave') {
      if (app.role === 'player' && app.S) kucult();
      else ayril();
    } else if (u === 'leaveroom') {
      if (confirm('Odadan tamamen ayrılmak istiyor musun?')) ayril();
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
      if (window.AndroidApp?.share) window.AndroidApp.share(`Aile Gecesi oda kodu: ${app.code}\n${url}`);
      else if (navigator.share)
        navigator.share({ title: 'Aile Gecesi', text: `Oda kodu: ${app.code}`, url }).catch(() => {});
      else kopyala(url);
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
      tepkiVer({ o: app.ui.sel });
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
        voiceJoin(render)
          .then(ok => {
            if (ok) toast('🎙️ Sesli sohbete katıldın');
            render();
          })
          .catch(err => toast(err.message, 4000));
    } else if (u === 'mic') {
      voiceMute();
      render();
    } else if (u === 'yenile') location.reload();
    else if (u === 'ekrancik') location.href = location.pathname;
    else if (u === 'sorun') {
      app.sorunDonus = app.screen === 'sorun' ? app.sorunDonus : app.screen;
      app.screen = 'sorun';
      render();
    } else if (u === 'sorungonder') sorunGonder();
    else if (u === 'sorunkopya') kopyala(rapor(app.keep.snot || ''));
    else if (u === 'sorunsil') {
      temizle();
      render();
    } else if (u === 'apkupdate') window.AndroidApp?.update(app.update.url);
    else if (u === 'addbot') send({ t: 'addbot', lvl: app.ui.botLvl || 2 });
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
    if (f.dataset.join !== undefined) return odaGir(fd.c);
    if (f.dataset.chat !== undefined) {
      chatYaz(fd.t);
      f.reset();
      f.querySelector('input').focus();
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
const ILK_YENI_KOD = 100; // 1-17: eski anahtarla imzalı sürümler; üstüne kurulamaz
async function checkUpdate() {
  if (!window.AndroidApp?.versionCode || ORTAM !== 'canli') return;
  try {
    const r = await fetch('https://api.github.com/repos/umutyasa/aile-gecesi/releases/latest');
    if (!r.ok) return;
    const j = await r.json();
    const n = String(j.tag_name).match(/^v2\.0\.(\d+)$/);
    const apk = j.assets?.find(a => a.name.endsWith('.apk'));
    const bende = +window.AndroidApp.versionCode();
    if (!n || !apk || ILK_YENI_KOD + +n[1] <= bende) return;
    app.update = { v: j.tag_name, url: apk.browser_download_url, bastan: bende < ILK_YENI_KOD };
    render();
  } catch {}
}
const guncelleme = () =>
  !app.update
    ? ''
    : app.update.bastan
      ? `<div class="card upd"><b>🚀 Uygulamanın yeni sürümü hazır</b><p class="small">Bu seferlik üstüne kurulamıyor: önce indir, sonra bu uygulamayı kaldırıp indirdiğin dosyayı aç.</p><a class="btn" href="${esc(app.update.url)}" target="_blank" rel="noopener">İndir</a></div>`
      : `<div class="card upd"><b>🚀 Yeni sürüm hazır (${esc(app.update.v)})</b><button class="btn" data-ui="apkupdate">Güncelle</button></div>`;

/** Ortak ekran ayrı kimlikle açılır: aynı tarayıcıdaki oyuncunun eli televizyona düşmez */
function ekranAc(kod) {
  const q = new URLSearchParams(location.search);
  q.delete('oda');
  q.set('ekran', kod);
  location.href = '?' + q;
}

/* ───────── başlat ───────── */
if (!me.name && !EKRAN) app.ui.onb = true;
addEventListener(
  'pointerdown',
  () => {
    if (musicOn()) music(true);
  },
  { once: true },
);
bind();
render();
giris().catch(e => kaydet(e, 'giriş')); // kimlik önden alınır; oda kurarken beklenmez
devBaslat();
const qOda = new URLSearchParams(location.search).get('oda');
const last = LS('lastRoom', null);
if (EKRAN) odaGir(EKRAN, 'screen');
else if (qOda && me.name) odaGir(qOda);
else if (last && !last.min && me.name && Date.now() - last.at < 36e5 * 3 && last.role === 'player') odaGir(last.code);
setTimeout(checkUpdate, 1500);
setInterval(keepAwake, 15000);
if (location.hostname === 'localhost') window.__app = app; // testler durumu buradan okur
// tarayıcının geri tuşu: odadan çıkarmaz, ana sayfaya alır
window.addEventListener('popstate', () => {
  if (app.screen === 'room') {
    if (app.role === 'player' && app.S) kucult();
    else ayril();
  }
});
// Android geri tuşu: açık pencereyi kapat, yoksa varsayılan davranış
window.__back = () => {
  if (app.ui.sel || app.ui.chat || app.ui.react || app.ui.devOpen || app.ui.rules) {
    Object.assign(app.ui, { sel: null, chat: false, react: false, devOpen: false, rules: null });
    render();
    return true;
  }
  if (app.screen === 'room') {
    if (app.role === 'player' && app.S) kucult();
    else ayril();
    return true;
  }
  if (app.screen !== 'home') {
    app.screen = app.screen === 'sorun' && app.sorunDonus === 'room' && app.code ? 'room' : 'home';
    render();
    return true;
  }
  return false;
};
if ('serviceWorker' in navigator && location.protocol === 'https:')
  navigator.serviceWorker.register('sw.js').catch(e => kaydet(e, 'servis'));
