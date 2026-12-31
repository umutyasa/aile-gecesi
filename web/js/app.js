// Uygulamanın çatısı: ekranı çizer, dokunmaları işler. Ekranlar: ekranlar.js, kabuk.js, tv.js
// Oda ve bağlantı: oda.js · oyun kuralları: engine.js + games/ · hareket: hareket.js
import { ORTAM, EKRAN } from './config.js';
import { app, me, meKaydet, stats, statsKaydet, LS, SV, now, toast, render, setRender } from './durum.js';
import { odaKur, odaGir, ayril, kucult, send, tepkiVer, chatYaz, beklemeYazi, cizim, giris } from './oda.js';
import { GERI } from './engine.js';
import { GAMES } from './games/index.js';
import { META } from './games/meta.js';
import { gicon, ui } from './icons.js';
import { XRAY } from './games/devtools.js';
import { morphHTML } from './morph.js';
import { resimli } from './emoji.js';
import { zarlariCiz } from './zar3b.js';
import { SESLI_KOD, voiceJoin, voiceLeave, voiceMute, voiceState } from './voice.js';
import { esc, fmtTime, tasNo } from './util.js';
import {
  play,
  setSound,
  soundOn,
  SOUNDS,
  music,
  musicOn,
  haptic,
  tik,
  titresim,
  titresimAyar,
  setMood,
  moodFor,
} from './sfx.js';
import { devPanel, devBind, devBaslat } from './dev.js';
import { kaydet, rapor, temizle } from './errlog.js';
import { ad } from './temiz.js';
import { sor, kodSor, pencereAcik, pencereKapat } from './pencere.js';
import { olc, oynat, gonderildi, cevapGeldi, azHareket, azHareketAyar } from './hareket.js';
import { ust, koltuklar, siraSatiri, seritler, alttan, menu, odaAyar, kisiKarti, sohbet, tepkiler } from './kabuk.js';
import { ana, nasil, ayarlar, sorun, lobi, oyunPenceresi, gecePenceresi, cark, sonuc, geceSonu } from './ekranlar.js';
import { tvLobby, tvView } from './tv.js';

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

function profilKaydet() {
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

/* ───────── oda ekranı ───────── */
const V = S => ({
  me: app.role === 'player' ? me.pid : null,
  S,
  isHost: app.isHost,
  isScreen: app.role !== 'player',
  now: now(),
  name: p => S.players[p]?.name || '?',
  av: p => S.players[p]?.av || '❔',
  col: p => S.players[p]?.color || '#888',
  no: p => tasNo(S.players[p]?.color), // Kızma piyonu ve Emlak taşı: her rengin kendi biçimi var
  ids: S.order,
});

function oyunGovde(S) {
  let h = GAMES[S.gameId].view(S.g, V(S));
  if (app.dev && app.ui.xray !== false && XRAY[S.gameId]) {
    let x = '';
    try {
      x = app.T?.g ? XRAY[S.gameId](app.T.g, V(S), me.pid) : '';
    } catch {}
    if (x) h += `<div class="xray"><b>👁️ Sadece sen görüyorsun</b>${x}</div>`;
  }
  return h;
}
function govde(S) {
  if (S.phase === 'wheel') return cark(S);
  if (S.phase === 'game' && S.g) return oyunGovde(S);
  if (S.phase === 'result' && S.last) return sonuc(S);
  if (S.phase === 'nightEnd' && S.night?.end) return geceSonu(S);
  return app.role === 'screen' ? tvLobby(S) : lobi(S);
}
function odaEkrani() {
  const S = app.S;
  if (!S || (app.role === 'player' && !S.players[me.pid]))
    return `<div class="center pad bekle"><div class="spinner"></div><p>${beklemeYazi() || (S ? 'Katılıyorsun…' : 'Odaya bağlanılıyor…')}</p><button class="btn ghost" data-ui="leave">Vazgeç</button></div>`;
  let g;
  try {
    g = govde(S);
  } catch (e) {
    kaydet(e, 'ekran ' + (S.gameId || S.phase));
    g = `<div class="card warn center">Bu ekran gösterilemedi.<div class="row"><button class="btn sm ana" data-ui="yenile">Yenile</button><button class="btn sm ghost" data-ui="sorun">Sorun bildir</button></div></div>`;
  }
  const dev = app.dev && app.ui.devOpen ? devPanel(S) : '';
  if (app.role === 'screen') return tvView(S, g) + dev;
  const u = app.ui;
  return `<div class="oda ph-${S.phase}">${ust(S)}${S.phase === 'result' || S.phase === 'nightEnd' ? '' : koltuklar(S)}${siraSatiri(S)}${seritler(S)}<main class="room ph-${S.phase}">${g}</main></div>${
    u.chat ? sohbet() : ''
  }${u.react ? tepkiler() : ''}${u.menu ? menu(S) : ''}${u.odaayar && app.isHost ? odaAyar(S) : ''}${u.gece && S.phase === 'lobby' ? gecePenceresi() : ''}${u.sel && S.phase === 'lobby' ? oyunPenceresi(S) : ''}${u.kisi ? kisiKarti(S, u.kisi) : ''}${dev}`;
}
function kurallar(id) {
  const G = GAMES[id];
  return !G
    ? ''
    : alttan(
        'rules',
        `<div class="sheet-oyun" style="--gc:${META[id]?.c || '#555'}"><span class="gi">${gicon(id)}</span><div><h3>${G.name}</h3><small>Nasıl oynanır</small></div><button class="ib" data-ui="closerules" aria-label="Kapat">${ui('kapat')}</button></div><ul class="rules">${(META[id]?.r || [G.desc]).map(r => `<li>${esc(r)}</li>`).join('')}</ul><div class="sheet-alt"><button class="btn big" data-ui="closerules">Anladım</button></div>`,
      );
}

/** Aynı anda tek pencere açık kalır */
const PANELLER = ['menu', 'odaayar', 'gece', 'sel', 'kisi', 'chat', 'react', 'rules'];
function panel(ad = null, v = true) {
  const acik = ad && app.ui[ad] === v;
  for (const k of PANELLER) app.ui[k] = k === 'chat' || k === 'react' ? false : null;
  if (ad && !acik) {
    app.ui[ad] = v;
    app.ui.openAt = Date.now();
    if (ad === 'chat') app.ui.unread = 0;
  }
  render();
}
const panelAcik = () => app.ui.devOpen || PANELLER.some(k => app.ui[k]);

/* ───────── geçiş anları: geri sayım, sıra sende, sonuç kaydı ───────── */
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
    app.lastStart = S.g.startAt;
    geriSayim(GAMES[S.gameId], now() - S.g.startAt);
  }
  const ps = S.turn?.ps || [];
  const tp =
    S.phase === 'game' && app.role === 'player' && now() > (S.basla || 0)
      ? (whoseTurn(S) ?? (ps.includes(me.pid) ? me.pid : null))
      : null;
  if (tp === me.pid && app.prevTurn !== me.pid) siraSende();
  app.prevTurn = tp;
  if (S.phase === 'result') trackResult(S);
  document.body.classList.toggle('myturn', tp === me.pid && !S.players[me.pid]?.yb);
  const pk = S.phase + (S.gameId || '');
  app.phaseChanged = pk !== app.lastPhaseKey;
  if (app.phaseChanged) {
    const G = S.phase === 'game' && GAMES[S.gameId];
    setMood(G ? moodFor(G.cat, G.id) : S.phase === 'nightEnd' || S.phase === 'result' ? 'party' : 'calm');
    // yalnız sohbet açık kalır: yazarken kapanmasın
    for (const k of PANELLER) if (k !== 'chat') app.ui[k] = null;
  }
  app.lastPhaseKey = pk;
}
function geriSayim(G, gecen) {
  const L = document.getElementById('fx');
  L?.querySelector('.gs')?.remove();
  if (!L || !G || gecen > GERI - 200) return;
  const d = document.createElement('div');
  d.className = 'gs';
  d.style.setProperty('--gc', META[G.id]?.c || '#555');
  d.style.setProperty('--gec', -Math.max(0, gecen) + 'ms');
  d.innerHTML = `<span class="gi">${gicon(G.id)}</span><h2>${esc(G.name)}</h2><p>${esc(META[G.id]?.r?.[0] || G.desc || '')}</p><div class="gs-say"><b>3</b><b>2</b><b>1</b></div>`;
  L.appendChild(d);
  for (const [t, s] of [
    [0, 'tick'],
    [700, 'tick'],
    [1400, 'tick'],
    [GERI, 'start'],
  ])
    if (t >= gecen) setTimeout(() => d.isConnected && play(s), t - gecen);
  setTimeout(() => d.remove(), GERI + 260 - gecen);
}
// Hızlı sıra değişen oyunlarda ses yok: şerit ve satır yeterli
const SESSIZ_SIRA = ['hafiza', 'tkm', 'xox', 'dort', 'pisti', 'batak', 'sonkart', 'papaz', 'yalanci', 'refleks'];
let sonSira = 0;
function siraSende() {
  haptic(25);
  if (SESSIZ_SIRA.includes(app.S?.gameId) || Date.now() - sonSira < 6000) return;
  sonSira = Date.now();
  play('turn');
}

/* ───────── çizim ───────── */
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
  }, 12);
});
let sonEkran = '',
  sonS = null;
function draw() {
  const root = $app();
  if (!root) return;
  if (sonEkran !== app.screen) {
    sonEkran = app.screen;
    keepAwake();
    scrollTo(0, 0);
  }
  if (sonS !== app.S) {
    sonS = app.S;
    cevapGeldi();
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
  const msg = root.querySelector('.msgs'),
    altta = msg && msg.scrollHeight - msg.scrollTop - msg.clientHeight < 60;
  const devScroll = root.querySelector('.devbody')?.scrollTop;
  moments();
  const S = app.S,
    e = app.screen;
  let html =
    e === 'room'
      ? odaEkrani()
      : e === 'sorun'
        ? sorun()
        : e === 'settings'
          ? ayarlar()
          : e === 'howto'
            ? nasil()
            : e === 'dev'
              ? devPanel(null)
              : ana(guncelleme());
  if (e === 'room' && app.ui.rules) html += kurallar(app.ui.rules);
  document.body.dataset.game = e === 'room' && S?.phase === 'game' ? S.gameId : '';
  const once = olc(root);
  morphHTML(root, resimli(html));
  if (app.phaseChanged) {
    const m = root.querySelector('main.room');
    m?.classList.remove('enter');
    void m?.offsetWidth;
    m?.classList.add('enter');
    app.phaseChanged = false;
  }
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
  const acilan = Date.now() - (app.ui.openAt || 0) < 350;
  root.querySelectorAll('.modal,.sohbet,.tepkiler').forEach(x => x.classList.toggle('acilan', acilan));
  const m = root.querySelector('.msgs');
  if (m && (altta || acilan)) m.scrollTop = m.scrollHeight;
  root.querySelectorAll('[data-flip]').forEach(f => f.classList.toggle('open', acikKart.has(kartKey(f))));
  if (e === 'room' && S?.phase === 'game' && S.g) {
    try {
      GAMES[S.gameId].mount?.(root, V(S), hamle, S, cizim);
    } catch (h) {
      kaydet(h, 'bağlama ' + S.gameId);
    }
  }
  oynat(root, once);
  zarlariCiz(root, now(), (ad, sert) => {
    play(ad, sert);
    if (sert > 0.5 && app.prevTurn === me.pid) tik(); // kendi zarın elinde de hissedilir
  });
  if (e === 'dev' || app.ui.devOpen) devBind(root);
  timers();
}
// açılan gizli kart yalnız o oyunun o turunda açık kalır
const acikKart = new Set();
const kartKey = f => {
  const g = app.S?.g;
  return [
    app.S?.gameId,
    g?.startAt ?? app.S?.night?.end?.ranks?.length,
    g?.round ?? g?.day ?? '',
    f.textContent.slice(0, 30),
  ].join('|');
};
let sonTik = 0;
function timers() {
  document.querySelectorAll('[data-end]').forEach(t => {
    const ms = +t.dataset.end - now(),
      sn = Math.max(0, Math.ceil(ms / 1000)),
      yazi = t.dataset.sn && sn < 100 ? String(sn) : fmtTime(ms);
    if (t.textContent !== yazi) {
      t.textContent = yazi;
      // kendi süren biterken son 5 saniye duyulur
      if (t.dataset.sn && sn <= 5 && sn > 0 && Date.now() - sonTik > 700) {
        sonTik = Date.now();
        play('tick');
      }
    }
    t.classList.toggle('low', ms < 10000);
  });
}
setInterval(() => {
  timers();
  const b = app.S?.banner;
  if (b && now() - b.at > 6000 && document.querySelector('.duyuru')) render();
}, 250);

/* ───────── hamle ve dokunma ───────── */
let kilit = { a: '', at: 0, S: null };
/** Aynı düğmeye cevap gelmeden ikinci kez basmak ikinci hamle sayılmaz */
function hamle(a, el) {
  const k = JSON.stringify(a);
  if (kilit.a === k && kilit.S === app.S && Date.now() - kilit.at < 900) return;
  kilit = { a: k, at: Date.now(), S: app.S };
  if (el && !app.isHost) gonderildi(el);
  send(a);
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

const git = e => {
  app.screen = e;
  panel();
};
async function sesli() {
  if (voiceState().on) {
    voiceLeave();
    toast('Sesli sohbetten çıktın');
    return panel();
  }
  panel();
  try {
    if (await voiceJoin(render)) toast('Sesli sohbete katıldın');
  } catch (e) {
    toast(e.message, 4000);
  }
  render();
}
async function oyKullan(k) {
  const S = app.S;
  if (S.phase === 'game' && app.isHost) {
    const kapat = k === 'kapat';
    const ok = await sor({
      baslik: kapat ? 'Oyunu kapat' : 'Baştan başlat',
      metin: kapat
        ? 'Oyun herkeste kapanır. Oda, kişiler ve puanlar kalır; bu oyun puan vermez.'
        : 'Aynı oyun aynı ayarlarla yeniden başlar.',
      evet: kapat ? 'Oyunu kapat' : 'Baştan başlat',
      tehlikeli: kapat,
    });
    if (!ok) return;
  } else if (S.phase === 'game') toast('Önerin herkese gitti');
  panel();
  send({ t: 'oy', k });
}

/** data-ui düğmeleri */
const ISLER = {
  onbdone() {
    if (!profilKaydet()) return;
    app.ui.onb = false;
    play('tada');
    render();
  },
  editprof() {
    app.ui.onb = true;
    git('home');
  },
  howto: () => git('howto'),
  settings: () => git('settings'),
  home: () => git(app.screen === 'sorun' && app.sorunDonus === 'room' && app.code ? 'room' : 'home'),
  sorun() {
    app.sorunDonus = app.screen === 'sorun' ? app.sorunDonus : app.screen;
    git('sorun');
  },
  sorungonder: () => sorunGonder(),
  sorunkopya: () => kopyala(rapor(app.keep.snot || '')),
  sorunsil() {
    temizle();
    render();
  },
  yenile: () => location.reload(),
  ekrancik: () => (location.href = location.pathname),
  apkupdate: () => window.AndroidApp?.update(app.update.url),
  create: () => odaKur(),
  async screen() {
    const c = await kodSor({ baslik: "TV'de aç", metin: 'Bu cihaz ortak ekran olur. Açık odanın kodunu yaz.' });
    if (c) ekranAc(c);
  },
  /* oda */
  menu: () => panel('menu'),
  odaayar: () => panel('odaayar'),
  gece: () => panel('gece'),
  chat: () => panel('chat'),
  react: () => panel('react'),
  grules: t => panel('rules', t.dataset.g),
  closerules: () => panel(),
  closesel: () => panel(),
  'kapat-kisi': () => panel(),
  leave() {
    panel();
    if (app.role === 'player' && app.S) kucult();
    else ayril();
  },
  async leaveroom() {
    const oyunda = app.S?.phase === 'game';
    if (
      await sor({
        baslik: 'Odadan ayrıl',
        metin: oyunda
          ? 'Yerine bilgisayar oynar. Aynı kodla geri dönebilirsin.'
          : 'Aynı kodla istediğin zaman geri dönebilirsin.',
        evet: 'Ayrıl',
        tehlikeli: true,
      })
    ) {
      panel();
      ayril();
    }
  },
  async oyundancik() {
    if (
      await sor({
        baslik: 'Oyundan çık',
        metin: 'Odada kalırsın, oyunu izlersin. İstediğin an geri dönebilirsin.',
        evet: 'Oyundan çık',
      })
    ) {
      panel();
      send({ t: 'cik' });
    }
  },
  oy: t => oyKullan(t.dataset.oy),
  share() {
    const url = location.origin + location.pathname + '?oda=' + app.code;
    if (window.AndroidApp?.share) window.AndroidApp.share(`Aile Gecesi oda kodu: ${app.code}\n${url}`);
    else if (navigator.share)
      navigator.share({ title: 'Aile Gecesi', text: `Oda kodu: ${app.code}`, url }).catch(() => {});
    else kopyala(url);
  },
  addbot: () => send({ t: 'addbot', lvl: 2 }),
  startsel(t) {
    SV('opts_' + app.ui.sel, app.ui.opts);
    for (let i = 0; i < +t.dataset.bot; i++) send({ t: 'addbot', lvl: 2 });
    send({ t: 'start', game: app.ui.sel, opts: app.ui.opts });
    panel();
  },
  suggest() {
    tepkiVer({ o: app.ui.sel });
    toast('Önerin herkese gitti');
    panel();
  },
  night() {
    send({ t: 'night', count: app.ui.nightN });
    panel();
  },
  fs() {
    const d = document;
    if (d.fullscreenElement) d.exitFullscreen?.();
    else d.documentElement.requestFullscreen?.().catch(() => toast('Tam ekran desteklenmiyor'));
  },
  /* ses */
  ses() {
    setSound(!soundOn());
    play('tap');
    render();
  },
  music() {
    music(!musicOn());
    render();
  },
  titre() {
    titresimAyar(!titresim());
    tik();
    render();
  },
  azhareket() {
    azHareketAyar(!azHareket());
    render();
  },
  voice: () => sesli(),
  mic() {
    voiceMute();
    render();
  },
  /* geliştirici */
  logo() {
    if (Date.now() - logoT > 1500) logoN = 0;
    logoT = Date.now();
    if (++logoN < 7) return;
    logoN = 0;
    if (app.dev) toast('Geliştirici modu zaten açık');
    else git('dev');
  },
  devtools: () => git('dev'),
  devpanel() {
    app.ui.devOpen = !app.ui.devOpen;
    app.ui.openAt = Date.now();
    render();
  },
};
let logoN = 0,
  logoT = 0,
  liveT = {};
const SESSIZ_IS = new Set(['logo', 'ses', 'titre', 'create']);

function bind() {
  const root = $app();
  root.addEventListener('click', async e => {
    const t = e.target.closest('button, [data-ui], [data-flip]');
    if (!t || t.disabled) return;
    const d = t.dataset;
    if (t.classList.contains('modal')) return e.target === t ? panel() : undefined;
    if (d.flip !== undefined) {
      const k = kartKey(t);
      acikKart.has(k) ? acikKart.delete(k) : acikKart.add(k);
      play('cevir');
      return render();
    }
    if (d.a) {
      if (d.needfill && [...root.querySelectorAll(d.needfill)].some(i => !i.value.trim()))
        return toast('Önce tüm kutuları doldur');
      flushLive();
      tik();
      play('tap');
      return hamle(JSON.parse(d.a), t);
    }
    if (d.ui && ISLER[d.ui]) {
      if (!SESSIZ_IS.has(d.ui)) {
        tik();
        play('tap');
      }
      return ISLER[d.ui](t);
    }
    if (d.kisi) return panel('kisi', d.kisi);
    if (d.cat) {
      app.ui.cat = d.cat;
      play('tap');
      return render();
    }
    if (d.game) {
      app.ui.opts = LS('opts_' + d.game, {});
      tik();
      play('tap');
      return panel('sel', d.game);
    }
    if (d.opt) {
      app.ui.opts[d.opt] = JSON.parse(d.v);
      play('tap');
      return render();
    }
    if (d.optm) {
      const op = GAMES[app.ui.sel].options.find(o => o.k === d.optm),
        cur = [...(app.ui.opts[op.k] || op.d)],
        i = cur.indexOf(d.v);
      i >= 0 ? cur.splice(i, 1) : cur.push(d.v);
      app.ui.opts[op.k] = cur;
      return render();
    }
    if (d.gece) {
      app.ui.nightN = +d.gece;
      return render();
    }
    if (d.av) {
      me.av = d.av;
      const n = document.querySelector('#nm')?.value;
      if (n !== undefined) me.name = ad(n) || me.name;
      meKaydet();
      play('tap');
      return render();
    }
    if (d.react) return tepkiVer({ e: d.react });
    if (d.snd) return tepkiVer({ e: SOUNDS[d.snd].split(' ')[0], s: d.snd });
    if (d.hazir) return chatYaz(d.hazir);
    if (d.rejoin) return odaGir(d.rejoin);
    if (d.forget) {
      SV(
        'recentRooms',
        LS('recentRooms', []).filter(r => r.code !== d.forget),
      );
      if (LS('lastRoom', null)?.code === d.forget) SV('lastRoom', null);
      return render();
    }
    if (d.botlvl) return send({ t: 'botlvl', pid: d.botlvl });
    if (d.rmbot) {
      send({ t: 'rmbot', pid: d.rmbot });
      return panel();
    }
    if (d.kick) {
      const pl = app.S?.players?.[d.kick];
      if (
        pl &&
        (await sor({
          baslik: `${pl.name} çıkarılsın mı?`,
          metin: app.S.phase === 'game' ? 'Yerine bilgisayar oynar.' : 'Aynı kodla iki dakika sonra geri dönebilir.',
          evet: 'Çıkar',
          tehlikeli: true,
        }))
      ) {
        send({ t: 'kick', pid: d.kick });
        panel();
      }
    }
  });
  root.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.keep) app.keep[t.dataset.keep] = t.value;
    if (t.dataset.live) {
      const k = t.dataset.live,
        gonder = () => send({ ...JSON.parse(k), v: t.value });
      clearTimeout(liveT[k]?.t);
      liveT[k] = {
        t: setTimeout(() => {
          gonder();
          delete liveT[k];
        }, 350),
        f: gonder,
      };
    }
  });
  root.addEventListener('submit', e => {
    const f = e.target,
      d = f.dataset;
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(f));
    if (d.f) {
      tik();
      send({ ...JSON.parse(d.f), f: fd });
      f.querySelectorAll('[data-clear],[data-keep]').forEach(i => {
        i.value = '';
        if (i.dataset.keep) app.keep[i.dataset.keep] = '';
      });
      f.querySelector('input')?.focus();
    } else if (d.join !== undefined) odaGir(fd.c);
    else if (d.chat !== undefined) {
      chatYaz(fd.t);
      f.reset();
      f.querySelector('input').focus();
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
    const n = String(j.tag_name).match(/^v(2\.0\.)?(\d+)$/);
    const apk = j.assets?.find(a => a.name.endsWith('.apk'));
    const bende = +window.AndroidApp.versionCode();
    const yeni = n && +n[2] + (n[1] ? ILK_YENI_KOD : 0);
    if (!yeni || !apk || yeni <= bende) return;
    app.update = {
      v: j.tag_name,
      url: apk.browser_download_url,
      bastan: bende < ILK_YENI_KOD && yeni >= ILK_YENI_KOD,
      ses: bende < SESLI_KOD,
    };
    render();
  } catch {}
}
const guncelleme = () =>
  !app.update
    ? ''
    : app.update.bastan
      ? `<div class="card upd"><b>🚀 Uygulamanın yeni sürümü hazır</b><p class="small">Bu seferlik üstüne kurulamıyor: önce indir, sonra bu uygulamayı kaldırıp indirdiğin dosyayı aç.</p><a class="btn" href="${esc(app.update.url)}" target="_blank" rel="noopener">İndir</a></div>`
      : `<div class="card upd"><b>🚀 Yeni sürüm hazır (${esc(app.update.v)})</b>${app.update.ses ? '<p class="small">Sesli sohbet bu güncellemeyle açılır.</p>' : ''}<button class="btn" data-ui="apkupdate">Güncelle</button></div>`;

/** Ortak ekran ayrı kimlikle açılır: aynı tarayıcıdaki oyuncunun eli televizyona düşmez */
function ekranAc(kod) {
  const q = new URLSearchParams(location.search);
  q.delete('oda');
  q.set('ekran', kod);
  location.href = '?' + q;
}

/* ───────── başlat ───────── */
if (!me.name && !EKRAN) app.ui.onb = true;
addEventListener('pointerdown', () => musicOn() && music(true), { once: true });
document.addEventListener('yeniden-ciz', render);
document.addEventListener('ses', e => play(e.detail));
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
/** Geri: önce açık pencere kapanır, sonra odadan ana sayfaya dönülür (oda kapanmaz) */
// oyunun kendi açtığı pencere (Emlak Kralı'nda varlıklar)
const oyunPencere = () => document.querySelector('[data-geri]');
window.__back = () => {
  if (pencereKapat()) return true;
  if (oyunPencere()) {
    oyunPencere().click();
    return true;
  }
  if (panelAcik()) {
    app.ui.devOpen = false;
    panel();
    return true;
  }
  if (app.screen === 'room') {
    if (app.role === 'player' && app.S) kucult();
    else ayril();
    return true;
  }
  if (app.screen !== 'home') {
    ISLER.home();
    return true;
  }
  return false;
};
// tarayıcının geri tuşu
addEventListener('popstate', () => {
  if (app.screen !== 'room') return;
  if (pencereAcik() || panelAcik() || oyunPencere()) {
    history.pushState({ room: app.code }, '', location.href);
    return void window.__back();
  }
  window.__back();
});
// uygulamanın içindeki gömülü kopya zaten çevrimdışıdır, servis çalışanı istemez
if ('serviceWorker' in navigator && location.protocol === 'https:' && !location.hostname.startsWith('appassets.'))
  navigator.serviceWorker.register('sw.js').catch(e => kaydet(e, 'servis'));
