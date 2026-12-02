import { db } from './db.js';
import { GAMES } from './games/index.js';
import { esc, sha } from './util.js';
import { EFFECTS, SOUNDS } from './sfx.js';
import { devSend, joinRoom, toast, render, parseState } from './app.js';

export const PRESETS = [
  { text: 'Gökten altın yağdı! Herkese +5', em: '💰', pts: 5, target: 'all', fx: 'rain' },
  { text: 'Kara delik açıldı! 5 puan yutuldu', em: '🕳️', pts: -5, target: 'random', fx: 'shake' },
  { text: 'Şimşek çarptı! +10 puan', em: '⚡', pts: 10, target: 'random', fx: 'lightning' },
  { text: 'Sonraki oyun 2 KAT puan!', em: '✖️', double: true, fx: 'confetti' },
  { text: 'Teselli paketi geldi: +7', em: '🎁', pts: 7, target: 'last', fx: 'confetti' },
  { text: 'Lider vergisi! Birinciden 5 puan kesildi', em: '👑', pts: -5, target: 'first', fx: 'shake' },
  { text: 'Kar yağıyor, herkese +2', em: '❄️', pts: 2, target: 'all', fx: 'snow' },
  { text: 'Disko zamanı!', em: '🪩', fx: 'disco' },
  { text: 'Uzaylılar indi! Rastgele birine +15', em: '👽', pts: 15, target: 'random', fx: 'flip' },
];
const EMLAK_EV = [
  ['kriz', '📉 Ekonomik kriz'],
  ['turizm', '🏖️ Turizm sezonu'],
  ['deprem', '🌋 Deprem'],
  ['secim', '🗳️ Seçim'],
];
let cfg = null,
  rooms = null,
  logs = [];
async function loadCfg() {
  cfg = (await db.get('config')) || {};
  rooms = (await db.get('rooms')) || {};
  const lg = (await db.get('logs')) || {};
  logs = Object.values(lg)
    .sort((a, b) => b.at - a.at)
    .slice(0, 60);
  render();
}

function login(app) {
  return `<div class="pagehead"><button class="ib" data-ui="home" aria-label="Geri">⬅</button><h2>🛠️ Geliştirici araçları</h2></div>
  <form class="card" data-devlogin><p class="small muted">${cfg?.devpin ? 'PIN gir' : 'İlk giriş: kendine bir PIN belirle (en az 4 hane). Bunu sadece sen bileceksin.'}</p><input name="pin" type="password" inputmode="numeric" placeholder="PIN" autocomplete="off"><button class="btn">${cfg?.devpin ? 'Giriş' : 'PIN belirle'}</button></form>`;
}

const sel = (name, opts, v) =>
  `<select name="${name}">${opts.map(([k, l]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
const TG = [
  ['all', 'Herkes'],
  ['random', 'Rastgele biri'],
  ['first', 'Birinci'],
  ['last', 'Sonuncu'],
];
const FX = [['', 'Efekt yok'], ...Object.entries(EFFECTS)];

function home(app) {
  const list = Object.entries(rooms || {})
    .filter(([, r]) => r?.meta)
    .sort((a, b) => b[1].meta.created - a[1].meta.created);
  const L = k => Object.entries(cfg?.[k] || {});
  return `<div class="pagehead"><button class="ib" data-ui="home" aria-label="Geri">⬅</button><h2>🛠️ Geliştirici araçları</h2><button class="ib" data-devreload>↻</button></div>
  <div class="card"><h4>📡 Açık odalar</h4>${
    list
      .map(([code, r]) => {
        const S = parseState(r.state) || {};
        const ps = Object.values(S.players || {});
        return `<div class="row small"><b>${code}</b> ${ps.map(p => p.av).join('')} <span class="muted">${S.phase === 'game' ? GAMES[S.gameId]?.name || '' : S.phase || ''}</span><button class="btn sm" data-devjoin="${code}">👻 Görünmez gir</button></div>`;
      })
      .join('') || '<div class="muted small">Açık oda yok</div>'
  }</div>
  <div class="card"><h4>🕘 Oyun geçmişi (sadece sen görürsün)</h4>${logs.length ? logs.map(l => `<div class="row small"><span class="muted">${new Date(l.at).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span> <b>${esc(GAMES[l.game]?.name || l.game)}</b> <span>${esc((l.players || []).join(', '))}</span> <span class="ok">🏆 ${esc(l.winner || '-')}</span></div>`).join('') : '<div class="muted small">Henüz kayıt yok</div>'}</div>
  <div class="card"><h4>✨ Olay oluşturucu</h4><p class="small muted">Kendi sürprizlerini yaz. Odadayken tek dokunuşla tetiklenir, güncelleme gerekmez.</p>
    <form data-devadd="events"><input name="text" placeholder="Metin (ör: Ejderha uyandı! Herkes 3 puan kaybetti)" required><div class="row"><input name="em" placeholder="Emoji" maxlength="4" style="max-width:70px"><input name="pts" type="number" placeholder="Puan (+/-)"></div><div class="row">${sel('target', TG, 'all')}${sel('fx', FX, '')}</div><label class="small"><input type="checkbox" name="double"> Sonraki oyun 2 kat puan</label><button class="btn sm">+ Kaydet</button></form>
    ${L('events')
      .map(
        ([id, e]) =>
          `<div class="row small">${esc(e.em || '✨')} ${esc(e.text)} <span class="muted">${e.pts || ''}</span><button class="btn sm ghost" data-devdel="events/${id}">✕</button></div>`,
      )
      .join('')}</div>
  <div class="card"><h4>📅 Zamanlı sürprizler</h4><p class="small muted">Belirli gün (ve saat) açık bir odada otomatik çalışır. Örn: doğum günü kutlaması.</p>
    <form data-devadd="scheduled"><div class="row"><input name="date" placeholder="AA-GG (ör: 03-15)" pattern="\\d{2}-\\d{2}" required><input name="time" placeholder="SS:DD (isteğe bağlı)"></div><input name="text" placeholder="Metin (ör: İyi ki doğdun! 🎂)" required><div class="row"><input name="em" placeholder="Emoji" maxlength="4" style="max-width:70px"><input name="pts" type="number" placeholder="Bonus puan"></div><div class="row"><input name="target" placeholder="Kime? (oyuncu adı veya boş = herkes)">${sel('fx', FX, 'confetti')}</div><button class="btn sm">+ Kaydet</button></form>
    ${L('scheduled')
      .map(
        ([id, e]) =>
          `<div class="row small">📅 ${esc(e.date)} ${esc(e.time || '')} · ${esc(e.text)} ${e.target ? '→ ' + esc(e.target) : ''}<button class="btn sm ghost" data-devdel="scheduled/${id}">✕</button></div>`,
      )
      .join('')}</div>
  <div class="card"><h4>🔑 Gizli kodlar</h4><p class="small muted">Sohbete bu kelimeyi yazan oyuncu ödülü alır (oda başına bir kez).</p>
    <form data-devadd="codes"><div class="row"><input name="code" placeholder="Kod (ör: ABRAKADABRA)" required><input name="pts" type="number" placeholder="Puan"></div><input name="text" placeholder="Mesaj (ör: Sihirli kapı açıldı!)"><div class="row"><input name="em" placeholder="Emoji" maxlength="4" style="max-width:70px">${sel('fx', FX, 'confetti')}</div><button class="btn sm">+ Kaydet</button></form>
    ${L('codes')
      .map(
        ([id, e]) =>
          `<div class="row small">🔑 <b>${esc(e.code)}</b> ${esc(e.text || '')} ${e.pts ? '+' + e.pts : ''}<button class="btn sm ghost" data-devdel="codes/${id}">✕</button></div>`,
      )
      .join('')}</div>
  <button class="btn ghost sm" data-devlogout>Çıkış yap</button>`;
}

function roomPanel(app, S) {
  const G = S.phase === 'game' ? GAMES[S.gameId] : null;
  const ps = S.order.filter(p => S.players[p]);
  const tsel = `<select data-devtarget>${[...TG, ...ps.map(p => [p, S.players[p].av + ' ' + S.players[p].name])].map(([k, l]) => `<option value="${k}" ${k === (app.ui.devT || 'all') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const custom = Object.values(cfg?.events || {});
  return `<div class="drawer devdrawer"><div class="dh"><b>🛠️ Kontrol paneli</b><button class="ib" data-ui="devpanel">✕</button></div><div class="devbody">
    <div class="devhost small">👑 Ev sahibi: <b>${esc(S.players[S.host]?.name || '?')}</b> · sürüm ${esc(S.ver || 'eski')}${S.ver ? '' : ' <span class="warn">(güncel değil, uygulamayı kapatıp açsın)</span>'}</div>
    <div class="row small"><label><input type="checkbox" data-devxray ${app.ui.xray !== false ? 'checked' : ''}> 👁️ Röntgen: oyundaki gizli bilgileri göster</label></div>
    <div class="row small"><label><input type="checkbox" data-devshow ${S.devShow ? 'checked' : ''}> Sürprizlerde "Geliştirici'den" yazsın</label></div>
    <div class="row small">Hedef: ${tsel}</div>
    <h5>⚡ Anlık sürprizler</h5><div class="grid2">${[...PRESETS, ...custom].map((e, i) => `<button class="btn sm ghost" data-devev="${esc(JSON.stringify(e))}">${esc(e.em || '✨')} ${esc(e.text.slice(0, 28))}</button>`).join('')}</div>
    <h5>🎁 Puan</h5><div class="row">${[-10, -5, 5, 10, 25].map(n => `<button class="btn sm ${n < 0 ? 'danger' : ''}" data-devpts="${n}">${n > 0 ? '+' : ''}${n}</button>`).join('')}</div>
    ${G?.items ? `<h5>🧪 Kolaylıklar ve gizli eşyalar: ${esc(G.name)}</h5><div class="grid1">${G.items.map(it => `<button class="btn sm ghost" data-devitem="${it.id}">${esc(it.n)}</button>`).join('')}</div>` : ''}
    ${G?.id === 'emlak' ? `<h5>🌍 Dünya olayı</h5><div class="grid2">${EMLAK_EV.map(([k, l]) => `<button class="btn sm ghost" data-devgame="${k}">${l}</button>`).join('')}</div>` : ''}
    ${G && ['emlak', 'kizma'].includes(G.id) ? `<h5>🎲 Sonraki zar</h5><div class="row wrap">${(G.id === 'kizma' ? [1, 2, 3, 4, 5, 6] : [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]).map(n => `<button class="pill" data-devdice="${n}">${n}</button>`).join('')}</div>` : ''}
    <h5>🎆 Efektler</h5><div class="row wrap">${Object.entries(EFFECTS)
      .map(([k, l]) => `<button class="pill" data-devfx="${k}">${l}</button>`)
      .join('')}</div>
    <h5>🔊 Ses (herkeste)</h5><div class="row wrap">${Object.entries(SOUNDS)
      .map(([k, l]) => `<button class="pill" data-devsnd="${k}">${l}</button>`)
      .join(
        '',
      )}<button class="pill" data-devsnd="siren">🚨 Siren</button><button class="pill" data-devsnd="evil">😈 Kötü</button></div>
    <h5>📣 Duyuru</h5><form class="row" data-devbanner><input name="t" placeholder="Herkesin ekranında görünecek yazı"><button class="btn sm">Gönder</button></form>
    <h5>👑 Tanrı modu</h5><div class="row wrap">${G ? '<button class="btn sm ghost" data-devop="endgame">⏭ Oyunu puanlı bitir</button>' : ''}<button class="btn sm ghost" data-devop="lobby">🏠 Lobiye al</button><button class="btn sm ghost" data-devop="host">👑 Hedefi ev sahibi yap</button><button class="btn sm danger" data-devop="kick">🚪 Hedefi at</button></div>
  </div></div>`;
}

export function devPanel(app, S) {
  if (cfg === null) {
    loadCfg();
    return '<div class="center pad"><div class="spinner"></div></div>';
  }
  if (!app.dev) {
    const k = localStorage.getItem('devkey');
    if (k && k === cfg.devpin) app.dev = { key: k };
  }
  if (!app.dev) return login(app);
  if (S) return roomPanel(app, S);
  return home(app);
}

// Olaylar kök elemana bir kez bağlanır: ekran sık yenilense de tıklamalar kaybolmaz.
export function devBind(root, app) {
  if (root._devBound) return;
  root._devBound = true;
  const T = () => app.ui.devT || 'all';
  const pickTarget = () => {
    const S = app.S;
    let t = T();
    if (['all', 'random', 'first', 'last'].includes(t)) {
      const ps = S.order.filter(p => S.players[p] && !S.players[p].spec);
      t = ps[Math.floor(Math.random() * ps.length)];
    }
    return t;
  };
  root.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.devreload !== undefined) return loadCfg();
    if (d.devlogout !== undefined) {
      localStorage.removeItem('devkey');
      app.dev = null;
      app.screen = 'home';
      return render();
    }
    if (d.devjoin) {
      app.ui.devOpen = true;
      return joinRoom(d.devjoin, 'dev');
    }
    if (d.devdel) {
      await db.remove('config/' + d.devdel);
      return loadCfg();
    }
    if (d.devev) {
      const ev = JSON.parse(d.devev);
      if (ev.target && T() !== 'all') ev.target = T();
      devSend({ op: 'event', ev });
      return toast('Gönderildi: ' + ev.text.slice(0, 30));
    }
    if (d.devpts) {
      devSend({ op: 'give', pid: T(), pts: +d.devpts });
      return toast(`${+d.devpts > 0 ? '+' : ''}${d.devpts} puan gönderildi`);
    }
    if (d.devitem) {
      devSend({ op: 'item', id: d.devitem, pid: pickTarget() });
      return toast('Eşya verildi');
    }
    if (d.devgame) {
      devSend({ op: 'event', ev: { game: d.devgame, text: 'Dünya olayı!', em: '🌍' } });
      return toast('Dünya olayı başlatıldı');
    }
    if (d.devdice) {
      devSend({ op: 'dice', n: +d.devdice });
      return toast('Sonraki zar: ' + d.devdice);
    }
    if (d.devfx) return devSend({ op: 'fx', kind: d.devfx });
    if (d.devsnd) return devSend({ op: 'fx', kind: 'sound', data: d.devsnd });
    if (d.devop) {
      const op = d.devop,
        t = T();
      if ((op === 'kick' || op === 'host') && !app.S?.players?.[t]) return toast('Önce hedef olarak bir oyuncu seç');
      if (op === 'kick' && !confirm('Oyuncu odadan atılsın mı?')) return;
      devSend({ op, pid: t });
      return toast('Yapıldı');
    }
  });
  root.addEventListener('change', e => {
    const t = e.target;
    if (t.matches('[data-devtarget]')) app.ui.devT = t.value;
    if (t.matches('[data-devshow]')) devSend({ op: 'show', v: t.checked });
    if (t.matches('[data-devxray]')) {
      app.ui.xray = t.checked;
      render();
    }
  });
  root.addEventListener('submit', async e => {
    const fm = e.target;
    if (fm.matches('[data-devlogin]')) {
      e.preventDefault();
      const pin = new FormData(fm).get('pin');
      if (!pin || pin.length < 4) return toast('PIN en az 4 hane');
      const h = await sha('aile-gecesi:' + pin);
      if (!cfg.devpin) {
        await db.set('config/devpin', h);
        cfg.devpin = h;
      }
      if (h !== cfg.devpin) return toast('PIN yanlış');
      localStorage.setItem('devkey', h);
      app.dev = { key: h };
      return render();
    }
    if (fm.matches('[data-devadd]')) {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(fm));
      if (d.pts) d.pts = +d.pts;
      d.double = !!d.double;
      await db.push('config/' + fm.dataset.devadd, d);
      toast('Kaydedildi');
      return loadCfg();
    }
    if (fm.matches('[data-devbanner]')) {
      e.preventDefault();
      const t = new FormData(fm).get('t');
      if (t) {
        devSend({ op: 'banner', text: t, em: '📣' });
        toast('Duyuru gönderildi');
      }
      fm.reset();
    }
  });
}
