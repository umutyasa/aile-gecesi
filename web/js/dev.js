// Geliştirici araçları. PIN'in özeti sunucuda durur ve hiç kimse okuyamaz; doğru PIN'i giren
// cihazın kimliği yetkilenir, bütün yetkiyi veritabanı kuralları denetler.
import { db } from './db.js';
import { APP_VERSION, ORTAM } from './config.js';
import { GAMES } from './games/index.js';
import { esc } from './util.js';
import { EFFECTS, SOUNDS } from './sfx.js';
import { app, me, LS, SV, toast, render } from './durum.js';
import { KOK, giris, acikla, odaGir, devSend, devDinle, kodOzet } from './oda.js';
import { durum } from './temiz.js';
import { kaydet } from './errlog.js';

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
const ACIK = `${KOK}/ayar/acik`;
const PIN_EN_AZ = 8;
let cfg = null,
  rooms = null,
  logs = [],
  eski = null,
  pinVar = null, // sunucuda PIN belirlenmiş mi
  mesgul = false;

/* ───────── kilit ───────── */
async function pinOzet(pin) {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const b = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('aile-gecesi:' + ORTAM), iterations: 210000 },
    k,
    256,
  );
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
const izinYok = e => /permission/i.test(String(e?.message || e));
/** Bu cihaz yetkili mi: yetki kaydını yalnız geçerli PIN'le girmiş cihaz okuyabilir */
async function yetkili() {
  const y = await db.get(`${KOK}/gelistirici/${me.uid}`).catch(e => {
    if (izinYok(e)) return null;
    throw e;
  });
  return !!y && (!db.local || y === (await db.get(`${KOK}/ayar/pin`)));
}
/** Açılışta: bu cihaz daha önce giriş yaptıysa yetkisi doğrulanır */
export async function devBaslat() {
  if (!LS('gelistirici', false)) return;
  try {
    await giris();
    if (await yetkili()) devAc();
    else SV('gelistirici', false);
  } catch (e) {
    kaydet(e, 'geliştirici');
  }
}
function devAc() {
  app.dev = {};
  devDinle();
  render();
}
async function pinGir(pin, yeniden) {
  if (mesgul) return;
  if (pin.length < PIN_EN_AZ) return toast(`PIN en az ${PIN_EN_AZ} karakter olmalı`);
  mesgul = true;
  try {
    await giris();
    const h = await pinOzet(pin);
    if (!pinVar) {
      if (pin !== yeniden) return toast('İki PIN aynı değil');
      await db.update(`${KOK}/ayar`, { pin: h, pinVar: true });
      pinVar = true;
    }
    if (db.local && h !== (await db.get(`${KOK}/ayar/pin`))) return toast('PIN yanlış');
    await db.set(`${KOK}/deneme/${me.uid}`, { h, t: db.TS });
    await db.set(`${KOK}/gelistirici/${me.uid}`, h);
    SV('gelistirici', true);
    cfg = null;
    await tasi();
    devAc();
  } catch (e) {
    toast(izinYok(e) ? 'PIN yanlış. 3 saniye sonra tekrar dene.' : acikla(e), 3500);
  } finally {
    mesgul = false;
    render();
  }
}
async function cikis() {
  await db.remove(`${KOK}/gelistirici/${me.uid}`).catch(() => {});
  SV('gelistirici', false);
  app.dev = null;
  cfg = null;
  app.screen = 'home';
  render();
}
/** Eski sürümde yazılmış sürprizler, zamanlı olaylar ve gizli kodlar kaybolmasın: bir kez yeni yerine kopyalanır */
async function tasi() {
  try {
    if (await db.get(`${ACIK}/tasindi`)) return;
    const c = await db.get('config');
    if (!c) return;
    const ek = { tasindi: true };
    for (const [id, e] of Object.entries(c.events || {})) ek[`olaylar/${id}`] = e;
    for (const [id, e] of Object.entries(c.scheduled || {})) ek[`zamanli/${id}`] = e;
    for (const [id, { code, ...e }] of Object.entries(c.codes || {}))
      if (code) {
        ek[`kodlar/${id}`] = { ...e, h: await kodOzet(code) };
        kodAdi(id, code);
      }
    await db.update(ACIK, ek);
  } catch (e) {
    kaydet(e, 'taşıma');
  }
}
/** Kodun kendisi sunucuda durmaz (herkes okuyabilir); yalnız bu cihaz hatırlar */
const kodAdi = (id, ad) => {
  const m = LS('kodAdlari', {});
  if (ad) SV('kodAdlari', { ...m, [id]: ad });
  return m[id];
};

async function yukle() {
  if (mesgul) return;
  mesgul = true;
  try {
    await giris();
    pinVar = !!(await db.get(`${KOK}/ayar/pinVar`));
    if (app.dev) {
      const [c, r, g] = await Promise.all([db.get(ACIK), db.get(`${KOK}/oda`), db.get(`${KOK}/gecmis`)]);
      rooms = r || {};
      logs = Object.values(g || {})
        .sort((a, b) => b.t - a.t)
        .slice(0, 60);
      cfg = c || {};
      if (ORTAM === 'canli') await eskiBak();
    } else cfg = {};
  } catch (e) {
    cfg = { hata: acikla(e) };
    kaydet(e, 'geliştirici paneli');
  } finally {
    mesgul = false;
    render();
  }
}

/* ───────── eski sürümün verisi (v1.11 ve öncesi) ───────── */
async function eskiBak() {
  eski = null;
  if ((await db.get(`${KOK}/ayar/eskiKapali`)) === true) return;
  const [o, l, a] = await Promise.all(['rooms', 'logs', 'aile'].map(p => db.get(p).catch(() => null)));
  eski = {
    oda: Object.keys(o || {}).length,
    kayit: Object.keys(l || {}).length,
    soru: Object.values(a || {}).reduce(
      (t, f) => t + Object.values(f?.sorular || {}).reduce((n, s) => n + Object.keys(s || {}).length, 0),
      0,
    ),
  };
}
async function eskiKapat() {
  if (
    !confirm(
      `Eski sürüme ait ${eski.oda} oda, ${eski.kayit} oyun kaydı ve ${eski.soru} aile sorusu kalıcı olarak silinecek. Bu işlem geri alınamaz. Devam edilsin mi?`,
    )
  )
    return;
  if (!confirm('Son onay: eski sürümün verisi silinip kapatılsın mı?')) return;
  try {
    await tasi();
    // açık kalmış eski sekmeler yeni sürüme geçsin diye odalarına daha yeni sürüm yazılır
    const o = (await db.get('rooms')) || {};
    await Promise.all(
      Object.entries(o).map(([k, x]) => {
        try {
          return db
            .set(`rooms/${k}/state`, JSON.stringify({ ...JSON.parse(x.state), ver: APP_VERSION }))
            .catch(() => {});
        } catch {}
      }),
    );
    await new Promise(r => setTimeout(r, 4000));
    for (const p of ['rooms', 'logs', 'aile', 'config']) await db.remove(p);
    await db.set(`${KOK}/ayar/eskiKapali`, true);
    toast('Eski sürüm kapatıldı, verisi silindi', 4000);
  } catch (e) {
    kaydet(e, 'eski sürüm');
    toast('Tamamlanamadı: ' + acikla(e), 5000);
  }
  cfg = null;
  render();
}

/* ───────── ekranlar ───────── */
const bas = (ek = '') =>
  `<div class="pagehead"><button class="ib" data-ui="home" aria-label="Geri">⬅</button><h2>🛠️ Geliştirici araçları</h2>${ek}</div>`;
function login() {
  return `${bas()}
  <form class="card" data-devlogin><p class="small muted">${pinVar ? 'PIN gir' : `İlk giriş: kendine en az ${PIN_EN_AZ} karakterlik bir PIN belirle. Bunu yalnız sen bileceksin, unutursan kurtarılamaz.`}</p>
  <input name="pin" type="password" placeholder="PIN" autocomplete="off" minlength="${PIN_EN_AZ}" required>${pinVar ? '' : `<input name="pin2" type="password" placeholder="PIN (tekrar)" autocomplete="off" minlength="${PIN_EN_AZ}" required>`}<button class="btn">${pinVar ? 'Giriş' : 'PIN belirle'}</button></form>`;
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

function home() {
  const list = Object.entries(rooms || {})
    .filter(([, r]) => r?.meta)
    .sort((a, b) => b[1].meta.son - a[1].meta.son);
  const L = k => Object.entries(cfg?.[k] || {});
  return `${bas('<button class="ib" data-devreload aria-label="Yenile">↻</button>')}
  ${cfg.hata ? `<div class="card warn">${esc(cfg.hata)}</div>` : ''}
  ${eski ? `<div class="card warn"><h4>📦 Eski sürümün verisi</h4><p class="small">${eski.oda} oda, ${eski.kayit} oyun kaydı, ${eski.soru} aile sorusu. Eski sürümün bu alanları hâlâ herkese açık. Yeni sürümün sorunsuz çalıştığını gördükten sonra kapat.</p><button class="btn danger sm" data-deveski>Eski sürümü kapat ve verisini sil</button></div>` : ''}
  <div class="card"><h4>📡 Açık odalar</h4>${
    list
      .map(([code, r]) => {
        const S = durum(r.tam) || {};
        const ps = Object.values(S.players || {});
        const bagli = Object.keys(r.var || {}).length;
        return `<div class="row small"><b>${esc(code)}</b> ${ps.map(p => p.av).join('')} <span class="muted">${S.phase === 'game' ? GAMES[S.gameId]?.name || '' : S.phase === 'lobby' ? 'lobide' : ''}${bagli ? '' : ' · kimse bağlı değil'}</span>${bagli ? `<button class="btn sm" data-devjoin="${esc(code)}">👻 Görünmez gir</button>` : `<button class="btn sm ghost" data-devoda="${esc(code)}">Sil</button>`}</div>`;
      })
      .join('') || '<div class="muted small">Açık oda yok</div>'
  }</div>
  <div class="card"><h4>🕘 Oyun geçmişi (sadece sen görürsün)</h4>${logs.length ? logs.map(l => `<div class="row small"><span class="muted">${new Date(l.t).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span> <b>${esc(GAMES[l.oyun]?.name || l.oyun)}</b> <span>${esc(l.ps)}</span> <span class="ok">🏆 ${esc(l.kz || '-')}</span></div>`).join('') : '<div class="muted small">Henüz kayıt yok</div>'}</div>
  <div class="card"><h4>✨ Olay oluşturucu</h4><p class="small muted">Kendi sürprizlerini yaz. Odadayken tek dokunuşla tetiklenir, güncelleme gerekmez.</p>
    <form data-devadd="olaylar"><input name="text" placeholder="Metin (ör: Ejderha uyandı! Herkes 3 puan kaybetti)" required><div class="row"><input name="em" placeholder="Emoji" maxlength="4" style="max-width:70px"><input name="pts" type="number" placeholder="Puan (+/-)"></div><div class="row">${sel('target', TG, 'all')}${sel('fx', FX, '')}</div><label class="small"><input type="checkbox" name="double"> Sonraki oyun 2 kat puan</label><button class="btn sm">+ Kaydet</button></form>
    ${L('olaylar')
      .map(
        ([id, e]) =>
          `<div class="row small">${esc(e.em || '✨')} ${esc(e.text)} <span class="muted">${e.pts || ''}</span><button class="btn sm ghost" data-devdel="olaylar/${id}">✕</button></div>`,
      )
      .join('')}</div>
  <div class="card"><h4>📅 Zamanlı sürprizler</h4><p class="small muted">Belirli gün (ve saat) açık bir odada otomatik çalışır. Örn: doğum günü kutlaması.</p>
    <form data-devadd="zamanli"><div class="row"><input name="date" placeholder="AA-GG (ör: 03-15)" pattern="\\d{2}-\\d{2}" required><input name="time" placeholder="SS:DD (isteğe bağlı)"></div><input name="text" placeholder="Metin (ör: İyi ki doğdun! 🎂)" required><div class="row"><input name="em" placeholder="Emoji" maxlength="4" style="max-width:70px"><input name="pts" type="number" placeholder="Bonus puan"></div><div class="row"><input name="target" placeholder="Kime? (oyuncu adı veya boş = herkes)">${sel('fx', FX, 'confetti')}</div><button class="btn sm">+ Kaydet</button></form>
    ${L('zamanli')
      .map(
        ([id, e]) =>
          `<div class="row small">📅 ${esc(e.date)} ${esc(e.time || '')} · ${esc(e.text)} ${e.target ? '→ ' + esc(e.target) : ''}<button class="btn sm ghost" data-devdel="zamanli/${id}">✕</button></div>`,
      )
      .join('')}</div>
  <div class="card"><h4>🔑 Gizli kodlar</h4><p class="small muted">Sohbete bu kelimeyi yazan oyuncu ödülü alır (oda başına bir kez).</p>
    <form data-devadd="kodlar"><div class="row"><input name="code" placeholder="Kod (ör: ABRAKADABRA)" required><input name="pts" type="number" placeholder="Puan"></div><input name="text" placeholder="Mesaj (ör: Sihirli kapı açıldı!)"><div class="row"><input name="em" placeholder="Emoji" maxlength="4" style="max-width:70px">${sel('fx', FX, 'confetti')}</div><button class="btn sm">+ Kaydet</button></form>
    ${L('kodlar')
      .map(
        ([id, e]) =>
          `<div class="row small">🔑 <b>${esc(kodAdi(id) || '••••••')}</b> ${esc(e.text || '')} ${e.pts ? '+' + e.pts : ''}<button class="btn sm ghost" data-devdel="kodlar/${id}">✕</button></div>`,
      )
      .join('')}</div>
  <form class="card" data-devpin><h4>🔒 PIN değiştir</h4><p class="small muted">Değişince diğer cihazlardaki geliştirici girişleri kapanır.</p><div class="row"><input name="pin" type="password" placeholder="Yeni PIN" autocomplete="off" minlength="${PIN_EN_AZ}" required><input name="pin2" type="password" placeholder="Tekrar" autocomplete="off" minlength="${PIN_EN_AZ}" required></div><button class="btn sm ghost">Değiştir</button></form>
  <button class="btn ghost sm" data-devlogout>Çıkış yap</button>`;
}

function roomPanel(S) {
  const G = S.phase === 'game' ? GAMES[S.gameId] : null;
  const ps = S.order.filter(p => S.players[p]);
  const tsel = `<select data-devtarget>${[...TG, ...ps.map(p => [p, S.players[p].av + ' ' + S.players[p].name])].map(([k, l]) => `<option value="${k}" ${k === (app.ui.devT || 'all') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const custom = Object.values(cfg?.olaylar || {});
  return `<div class="drawer devdrawer"><div class="dh"><b>🛠️ Kontrol paneli</b><button class="ib" data-ui="devpanel">✕</button></div><div class="devbody">
    <div class="devhost small">👑 Ev sahibi: <b>${esc(S.players[S.host]?.name || '?')}</b></div>
    <div class="row small"><label><input type="checkbox" data-devxray ${app.ui.xray !== false ? 'checked' : ''}> 👁️ Röntgen: oyundaki gizli bilgileri göster</label></div>
    <div class="row small"><label><input type="checkbox" data-devshow ${app.T?.devShow ? 'checked' : ''}> Sürprizlerde "Geliştirici'den" yazsın</label></div>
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

export function devPanel(S) {
  if (cfg === null) {
    yukle();
    return '<div class="center pad"><div class="spinner"></div></div>';
  }
  if (!app.dev)
    return cfg.hata
      ? `${bas()}<div class="card warn">${esc(cfg.hata)}</div><button class="btn ghost" data-devreload>Tekrar dene</button>`
      : login();
  return S ? roomPanel(S) : home();
}

// Olaylar kök elemana bir kez bağlanır: ekran sık yenilense de tıklamalar kaybolmaz.
export function devBind(root) {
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
    if (d.devreload !== undefined) return yukle();
    if (d.deveski !== undefined) return eskiKapat();
    if (d.devlogout !== undefined) return cikis();
    if (d.devjoin) {
      app.ui.devOpen = true;
      return odaGir(d.devjoin, 'dev');
    }
    if (d.devoda) {
      if (!confirm(`${d.devoda} numaralı oda silinsin mi?`)) return;
      await db.remove(`${KOK}/oda/${d.devoda}`).catch(e => toast(acikla(e)));
      return yukle();
    }
    if (d.devdel) {
      await db.remove(`${ACIK}/${d.devdel}`).catch(e => toast(acikla(e)));
      return yukle();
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
    const veri = () => Object.fromEntries(new FormData(fm));
    if (fm.matches('[data-devlogin]')) {
      e.preventDefault();
      const d = veri();
      return pinGir(d.pin, d.pin2);
    }
    if (fm.matches('[data-devpin]')) {
      e.preventDefault();
      const d = veri();
      if (d.pin.length < PIN_EN_AZ) return toast(`PIN en az ${PIN_EN_AZ} karakter olmalı`);
      if (d.pin !== d.pin2) return toast('İki PIN aynı değil');
      try {
        const h = await pinOzet(d.pin);
        await db.set(`${KOK}/ayar/pin`, h);
        await db.set(`${KOK}/deneme/${me.uid}`, { h, t: db.TS });
        await db.set(`${KOK}/gelistirici/${me.uid}`, h);
        fm.reset();
        return toast('PIN değişti');
      } catch (e) {
        return toast(izinYok(e) ? 'Yeni PIN kaydedildi, girişi yenile' : acikla(e), 4000);
      }
    }
    if (fm.matches('[data-devadd]')) {
      e.preventDefault();
      const d = veri(),
        tur = fm.dataset.devadd;
      if (d.pts) d.pts = +d.pts;
      if (tur === 'olaylar') d.double = !!d.double;
      const kod = d.code;
      if (tur === 'kodlar') {
        d.h = await kodOzet(kod);
        delete d.code;
      }
      try {
        const id = await db.push(`${ACIK}/${tur}`, d);
        if (kod) kodAdi(id, kod);
        toast('Kaydedildi');
        fm.reset();
      } catch (e) {
        toast(acikla(e));
      }
      return yukle();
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
