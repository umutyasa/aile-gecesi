// Oda: kurma, katılma, ev sahipliği, yayın ve bağlantı.
//
// Oyunu ev sahibinin telefonu yürütür. Diğerleri hamlesini yalnız kendi adına gönderir (gelen),
// ev sahibi uygular ve herkese yalnız görmesi gerekeni yazar (gor/{kimlik}). Oyunun tamamı (tam)
// yalnız ev sahibince okunur; sahip koparsa sıradaki oyuncu oradan devralır.
import { db } from './db.js';
import { APP_VERSION, ORTAM, SEKME } from './config.js';
import { newRoom, apply, tick, ayrildi, bagli, activeIds, DEFAULT_CARDS } from './engine.js';
import { GAMES } from './games/index.js';
import { gorunum } from './games/gizle.js';
import { app, me, meKaydet, LS, SV, toast, render } from './durum.js';
import { durum, hamle, metin } from './temiz.js';
import { sha, tr, nameKey } from './util.js';
import { play, effect, setMood, SOUNDS } from './sfx.js';
import { voiceLeave } from './voice.js';
import { kaydet } from './errlog.js';

export const KOK = `ag/${ORTAM}`;
const BAYAT = 18 * 36e5; // bu kadar süredir ses çıkmayan oda boş sayılır
const NABIZ = 12000; // ev sahibi bu aralıkla "buradayım" der
const SESSIZ = 42000; // bu kadar susarsa sıradaki oyuncu devralır (kural: 40 sn)
const KOPUK = 7000; // bağlantısı görünen biçimde kopan sahibi bekleme süresi
const EN_COK_EKRAN = 4;

export const REACTS = ['😂', '😍', '😱', '👏', '🔥', '😡', '🤯', '😭', '🥳', '👀', '💩', '❤️'];

let O = null; // açık oda oturumu
const odaYolu = code => `${KOK}/oda/${code}`;
export const yol = p => `${odaYolu(O.code)}/${p}`;
export const pidOf = uid => uid.slice(0, 10);
const sunucuSaati = () => Date.now() + db.fark();
const uidOf = pid => Object.keys(O?.uye || {}).find(u => O.uye[u].r === 'o' && pidOf(u) === pid);

/* ───────── kimlik ───────── */
let girisP = null;
/** Cihazın görünmez kimliği. Kullanıcı bir şey yapmaz. */
export function giris() {
  return (girisP ||= db
    .giris()
    .then(uid => {
      if (me.uid !== uid) {
        me.uid = uid;
        me.pid = pidOf(uid);
        meKaydet();
      }
      return uid;
    })
    .catch(e => {
      girisP = null;
      throw e;
    }));
}
/** Teknik hatayı kullanıcının anlayacağı cümleye çevirir */
export function acikla(e) {
  const c = String(e?.code || '') + ' ' + String(e?.message || e);
  if (/restricted-operation|operation-not-allowed|configuration-not-found/.test(c))
    return 'Oyun sunucusunda misafir girişi kapalı. Kurulumun tamamlanması gerekiyor.';
  if (/permission.denied/i.test(c)) return 'Sunucu izin vermedi. Uygulamayı kapatıp yeniden aç.';
  if (/network|offline|timeout|zaman/i.test(c)) return 'İnternet bağlantısı yok ya da çok yavaş.';
  if (/too-many-requests/.test(c)) return 'Çok fazla deneme yapıldı, birkaç dakika sonra tekrar dene.';
  return 'Bağlanılamadı, tekrar dene.';
}
const izinYok = e => /permission/i.test(String(e?.message || e));
const sureli = (p, ms = 12000) =>
  Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('zaman aşımı')), ms))]);

/* ───────── bağlantı ───────── */
db.connected(v => {
  app.online = v;
  document.body.classList.toggle('offline', !v);
  if (v && O?.uyeyim) {
    varYaz(); // kopunca sunucu bizi listeden siler; dönünce yeniden yazılır
    if (app.isHost) {
      O.tam = ''; // kopukken birikenler tek seferde gider
      yayinla();
    }
  }
  render();
});
const varYolu = () => (O.role === 'screen' ? 'ekranlar/' : 'var/') + me.uid;
function varYaz() {
  const p = yol(varYolu());
  db.onDisconnect(p)?.catch?.(() => {});
  db.set(p, db.TS).catch(() => {});
}

function dinle(p, cb, eklenen) {
  const o = O;
  const f = (...x) => O === o && cb(...x);
  const hata = e => O === o && !izinYok(e) && kaydet(e, 'dinleme ' + p.split('/')[0]);
  const kapat = (eklenen ? db.onAdded : db.on)(yol(p), f, hata);
  o.subs.push(kapat);
  return kapat;
}

/* ───────── kurma ve katılma ───────── */
let mesgul = false;
/** Aynı anda tek oda işlemi: çift dokunuş ikinci odayı açmaz */
async function tekIs(yazi, f) {
  if (mesgul) return;
  mesgul = true;
  app.bekleme = yazi;
  render();
  try {
    return await f();
  } catch (e) {
    kaydet(e, yazi);
    toast(acikla(e), 5000);
  } finally {
    mesgul = false;
    app.bekleme = null;
    render();
  }
}

export const odaKur = () =>
  tekIs('Oda kuruluyor…', async () => {
    await sureli(giris(), 20000);
    let code = null;
    for (let i = 0; i < 12 && !code; i++) {
      const c = String(1000 + Math.floor(Math.random() * 9000));
      const m = await sureli(db.get(`${odaYolu(c)}/meta`));
      if (m) {
        if (sunucuSaati() - m.son < BAYAT) continue;
        await db.remove(odaYolu(c)).catch(() => {});
      }
      await sureli(
        db.set(`${odaYolu(c)}/meta`, { kur: db.TS, son: db.TS, ver: APP_VERSION, ev: { u: me.uid, n: 1 } }),
      ).then(
        () => (code = c),
        e => {
          if (i > 9 || !izinYok(e)) throw e;
        },
      );
    }
    if (!code) throw new Error('boş oda kodu bulunamadı');
    const S = newRoom(code, me.pid);
    apply(S, me.pid, { t: 'join', name: me.name, av: me.av });
    ac(code, 'player');
    await evSahibiOl(S, 1);
  });

export const odaGir = (code, role = 'player') =>
  tekIs('Odaya bağlanılıyor…', async () => {
    code = String(code || '').trim();
    if (!/^\d{4,6}$/.test(code)) return toast('Oda kodu 4 haneli olmalı');
    await sureli(giris(), 20000);
    const m = await sureli(db.get(`${odaYolu(code)}/meta`));
    if (!m || sunucuSaati() - m.son > BAYAT) {
      unut(code);
      const onizleme = ORTAM !== 'canli';
      if (await otekiOrtamda(code))
        return toast(
          onizleme
            ? 'Bu oda canlı uygulamada açılmış. İki cihazda da aynı adresi aç.'
            : 'Bu oda önizlemede açılmış. İki cihazda da aynı uygulamayı aç.',
          8000,
        );
      return toast(onizleme ? 'Bu kodla önizlemede açık oda yok' : 'Bu kodla açık oda yok');
    }
    ac(code, role);
  });

/** Bir cihaz önizlemede, öteki canlı uygulamadaysa kod bulunmaz; nedenini söyleyebilmek için öteki ortama bakılır */
async function otekiOrtamda(code) {
  const bak = p => sureli(db.get(p), 4000).catch(() => null);
  const taze = t => t > 0 && sunucuSaati() - t < BAYAT;
  if (ORTAM === 'canli') return taze((await bak(`ag/deneme/oda/${code}/meta`))?.son);
  const [canli, eski] = await Promise.all([bak(`ag/canli/oda/${code}/meta`), bak(`rooms/${code}/meta`)]);
  return taze(canli?.son) || taze(eski?.created);
}

function unut(code) {
  if (LS('lastRoom', null)?.code === code) SV('lastRoom', null);
  SV(
    'recentRooms',
    LS('recentRooms', []).filter(r => r.code !== code),
  );
}

function ac(code, role) {
  kapat();
  O = {
    code,
    role,
    subs: [],
    meta: null,
    uyeyim: false,
    uye: {},
    varlar: {},
    ekranlar: {},
    adlar: {},
    n: 0,
    ek: {},
    tam: '',
    son: {},
    tazele: new Set(),
    fxN: 0,
    fxSon: [],
    fxGor: null,
    tepki: null,
    ongoru: [],
    istekler: {},
    basla: Date.now(),
  };
  Object.assign(app, {
    code,
    role,
    screen: 'room',
    S: null,
    T: null,
    chat: [],
    presence: {},
    isHost: false,
    skew: 0,
    cizgi: [],
  });
  app.ui.unread = 0;
  document.body.classList.toggle('tvmode', role === 'screen');
  const kimden = role === 'screen' ? 'ekran' : 'oda';
  const ayni = history.state?.room === code;
  history.replaceState(
    ayni ? history.state : null,
    '',
    `?${kimden}=${code}${SEKME ? '&tab=' + SEKME : ''}${korunan()}`,
  );
  if (!ayni && role !== 'screen') history.pushState({ room: code }, '', location.href);
  if (role === 'player') {
    SV('lastRoom', { code, role, at: Date.now() });
    SV('recentRooms', [{ code, at: Date.now() }, ...LS('recentRooms', []).filter(r => r.code !== code)].slice(0, 5));
  }
  dinle('meta', metaGeldi);
  if (role === 'dev') {
    dinle('tam', tamGeldi);
    ortakDinle();
  } else dinle('uye/' + me.uid, uyelikGeldi);
  O.saat = setInterval(yokla, 2000);
  render();
}
/** Test adreslerindeki ek bilgiler sayfa yenilenince kaybolmasın */
const korunan = () => {
  const q = new URLSearchParams(location.search);
  return ['yerel', 'deneme', 'sunucu', 'kimlik']
    .filter(k => q.has(k))
    .map(k => '&' + k + (q.get(k) ? '=' + encodeURIComponent(q.get(k)) : ''))
    .join('');
};

function kapat() {
  if (!O) return;
  O.subs.forEach(f => f());
  O.cizgiKapat?.();
  clearInterval(O.saat);
  clearInterval(O.dongu);
  clearTimeout(O.bekle);
  O = null;
  app.isHost = false;
  app.T = null;
}

function metaGeldi(m) {
  if (!m) {
    if (!O.meta || O.ayriliyor) return;
    toast('Oda kapandı');
    return ayril({ odaYok: true });
  }
  O.meta = m;
  if (surumBak(m.ver)) return;
  sahipMi();
}
/** Bende eski sürüm varsa sayfa yenilenir; sahibinde eskiyse ona haber verilir. */
function surumBak(v) {
  if (verLess(APP_VERSION, v)) {
    // oyunun ortasında sayfa yenilenmez; oyun bitince geçilir (ana sürüm farklıysa beklenmez)
    if (O.uyeyim && app.S?.phase === 'game' && parseInt(v) === parseInt(APP_VERSION)) return void (O.sonraYenile = v);
    return yenile(v);
  }
  if (O.uyeyim && !app.isHost && verLess(v, APP_VERSION) && !O.haber) {
    O.haber = 1;
    db.set(yol('yukselt'), APP_VERSION).catch(() => {});
  }
  return false;
}
function yenile(v) {
  if (sessionStorage.getItem('yenilendi' + v)) return false;
  sessionStorage.setItem('yenilendi' + v, '1');
  location.reload();
  return true;
}
export const verLess = (a, b) => {
  const x = String(a).split('.').map(Number),
    y = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0);
  return false;
};

function uyelikGeldi(u) {
  if (u) {
    if (O.uyeyim) return;
    O.uyeyim = true;
    clearTimeout(O.bekle);
    O.beklemeYazi = null;
    varYaz();
    if (!app.isHost) dinle('gor/' + me.uid, gorGeldi);
    ortakDinle();
    if (app.dev) devDinle();
    if (O.meta) surumBak(O.meta.ver);
    return sahipMi();
  }
  if (app.isHost || O.sahipOluyor || O.ayriliyor) return;
  if (O.uyeyim) {
    toast('Odadan çıkarıldın');
    return ayril({ uyeDegil: true });
  }
  istek();
}
function istek() {
  const o = O;
  const a = o.role === 'screen' ? { t: 'ekran' } : { t: 'join', name: me.name, av: me.av };
  db.set(yol('istek/' + me.uid), { a: JSON.stringify(a), t: db.TS }).catch(() => {
    if (O !== o || o.uyeyim) return;
    toast('Bu odaya şu an girilemiyor', 4000);
    ayril({ uyeDegil: true });
  });
  clearTimeout(o.bekle);
  o.bekle = setTimeout(cevapYok, 6000);
}
/** İstek cevapsız: odada kimse kalmadıysa yönetim yeni gelene geçer, yoksa beklenir. */
async function cevapYok() {
  const o = O;
  if (!o || o.uyeyim || app.isHost) return;
  if (o.role === 'player' && o.meta && (await devral())) return;
  if (O !== o || o.uyeyim) return;
  o.beklemeYazi = 'Oda sahibi şu an bağlı değil. Dönünce kendiliğinden katılacaksın.';
  o.bekle = setTimeout(istek, 6000);
  render();
}
export const beklemeYazi = () => O?.beklemeYazi;
/** Üstteki bağlantı şeridi: sorun yoksa boş */
export const baglantiYazi = () =>
  !O
    ? ''
    : !app.online
      ? 'Bağlantı koptu, yeniden bağlanılıyor'
      : !app.isHost && O.kopuk && Date.now() - O.kopuk > 2500
        ? 'Oda sahibi bağlı değil, yönetim devrediliyor'
        : '';

/* ───────── herkesin dinlediği kanallar ───────── */
function ortakDinle() {
  dinle('var', varGeldi);
  dinle('fx', fxGeldi);
  dinle('tepki', tepkiGeldi);
  dinle('chat', chatGeldi, true);
}
function gorGeldi(raw) {
  if (app.isHost || !raw) return;
  const S = durum(raw);
  if (!S) return kaydet('oda durumu okunamadı', 'gor');
  durumKoy(S);
}
function tamGeldi(raw) {
  if (app.isHost) return;
  if (!raw) return;
  const T = (app.T = durum(raw));
  if (!T) return;
  if (T.devAck && T.devAck.at !== O.ack) {
    O.ack = T.devAck.at;
    if (O.devBekle) {
      clearTimeout(O.devBekle);
      O.devBekle = null;
      toast('✓ Uygulandı', 1000);
    }
  }
  if (O.role === 'dev') durumKoy(gorunum(T, null));
  else render();
}
function durumKoy(S) {
  if (O.sonraYenile && S.phase !== 'game') yenile(O.sonraYenile);
  app.S = ongor(S);
  if (S.sf !== undefined) app.skew = db.fark() - S.sf;
  for (const [p, x] of Object.entries(S.players)) O.adlar[p] = { name: x.name, av: x.av };
  cizgiBak(S);
  render();
}
/** Sohbette ayrılmış oyuncunun da adı görünsün */
export const kisi = pid => app.S?.players[pid] || O?.adlar[pid] || { name: 'Oyuncu', av: '🙂' };

function varGeldi(v) {
  const once = O.varlar;
  O.varlar = v || {};
  app.presence = {};
  for (const u of Object.keys(O.varlar)) {
    app.presence[pidOf(u)] = true;
    if (!once[u]) O.tazele.add(u);
  }
  if (app.isHost) {
    kopukIsaretle();
    yayinla();
  } else yokla();
  render();
}
/** Bağlı olmayan oyuncular işaretlenir; yerlerine kısa süre sonra otomatik oynanır */
function kopukIsaretle() {
  for (const p of Object.keys(app.T.players)) bagli(app.T, p, p === me.pid || !!app.presence[p]);
}
function ekranGeldi(v) {
  const once = O.ekranlar;
  O.ekranlar = v || {};
  for (const u of Object.keys(O.ekranlar)) if (!once[u]) O.tazele.add(u);
  if (app.isHost) yayinla();
}
function fxGeldi(raw) {
  if (app.isHost) return;
  let f = null;
  try {
    f = JSON.parse(raw);
  } catch {}
  if (O.fxGor === null) return (O.fxGor = f?.n || 0); // odaya girmeden önceki efektler oynamaz
  if (!f || !Array.isArray(f.l)) return;
  for (const [n, kind, data] of f.l) if (n > O.fxGor) doFx(kind, data);
  O.fxGor = f.n;
}
function doFx(kind, data) {
  if (kind === 'sound') play(data);
  else effect(kind, data);
}
function tepkiGeldi(h) {
  h ||= {};
  const once = O.tepki;
  O.tepki = Object.fromEntries(Object.entries(h).map(([u, x]) => [u, x.t]));
  if (!once) return;
  for (const [u, x] of Object.entries(h)) if (u !== me.uid && once[u] !== x.t) tepkiGoster(pidOf(u), x);
}
function tepkiGoster(pid, x) {
  const pl = app.S?.players[pid];
  if (!pl) return;
  if (x.o)
    return GAMES[x.o] && pid !== me.pid && toast(`${pl.av} ${pl.name}: "${GAMES[x.o].name}" oynayalım mı?`, 3500);
  if (x.s) {
    if (!Object.hasOwn(SOUNDS, x.s)) return;
    play(x.s);
    return effect('react', { e: SOUNDS[x.s].split(' ')[0], av: pl.av });
  }
  if (REACTS.includes(x.e)) effect('react', { e: x.e, av: pl.av });
}
let sonTepki = 0;
/** e: emoji, s: ses, o: önerilen oyun */
export function tepkiVer(x) {
  if (!O || O.role !== 'player' || Date.now() - sonTepki < 250) return;
  sonTepki = Date.now();
  const v = { e: x.e || '🙋', t: db.TS };
  if (x.s) v.s = x.s;
  if (x.o) v.o = x.o;
  db.set(yol('tepki/' + me.uid), v).catch(e => kaydet(e, 'tepki'));
  tepkiGoster(me.pid, v);
}
function chatGeldi(k, m) {
  if (!m?.m) return;
  const x = { k, pid: pidOf(m.u), text: metin(m.m, 120), at: m.t };
  app.chat.push(x);
  if (app.chat.length > 80) {
    const eski = app.chat.shift();
    if (app.isHost) db.remove(yol('chat/' + eski.k)).catch(() => {});
  }
  if (!app.ui.chat && Date.now() - O.basla > 1500 && x.pid !== me.pid) {
    app.ui.unread++;
    play('pop');
  }
  if (app.isHost) kodBak(x);
  render();
}
export function chatYaz(t) {
  t = metin(t, 120);
  if (t && O?.uyeyim)
    db.push(yol('chat'), { u: me.uid, m: t, t: db.TS }).catch(e => (kaydet(e, 'sohbet'), toast('Mesaj gönderilemedi')));
}

/* ───────── Çiz Bil: çizgiler oyunun durumuna girmez, doğrudan çizenden herkese gider ───────── */
function cizgiBak(S) {
  const acik = S.phase === 'game' && S.gameId === 'ciz';
  if (acik && !O.cizgiKapat) {
    const o = O;
    const kapatici = db.on(yol('cizgi'), v => {
      if (O !== o) return;
      const by = {};
      app.cizgi = [];
      for (const k of Object.keys(v || {}).sort()) {
        const z = v[k];
        let s = by[z.i];
        if (!s) app.cizgi.push((s = by[z.i] = { id: z.i, c: z.c, w: z.w, p: [], k: [] }));
        for (let i = 0; i + 1 < z.p.length; i += 2) s.p.push(parseInt(z.p.slice(i, i + 2), 36) / 999);
        s.k.push(k);
      }
      cizgiDegisti?.();
    });
    O.cizgiKapat = () => {
      kapatici();
      app.cizgi = [];
      O.cizgiKapat = null;
    };
  } else if (!acik) O.cizgiKapat?.();
}
let cizgiDegisti = null;
export const cizim = {
  liste: () => app.cizgi || [],
  degisince: f => (cizgiDegisti = f),
  yaz(id, c, w, pts) {
    const p = pts
      .map(n =>
        Math.max(0, Math.min(999, Math.round(n * 999)))
          .toString(36)
          .padStart(2, '0'),
      )
      .join('');
    for (let i = 0; i < p.length; i += 2400)
      db.push(yol('cizgi'), { i: id, c, w, p: p.slice(i, i + 2400) }).catch(e => kaydet(e, 'çizgi'));
  },
  geri() {
    const s = app.cizgi.at(-1);
    if (s) db.update(yol('cizgi'), Object.fromEntries(s.k.map(k => [k, null]))).catch(e => kaydet(e, 'çizgi'));
  },
  sil: () => db.remove(yol('cizgi')).catch(e => kaydet(e, 'çizgi')),
};

/* ───────── ev sahipliği ───────── */
function sahipMi() {
  const ev = O.meta?.ev;
  if (!ev) return;
  if (app.isHost) {
    if (ev.u !== me.uid || ev.n !== O.n) oyuncuyaDon();
  } else if (ev.u === me.uid && O.role === 'player' && O.uyeyim && !O.devraliyor)
    evSahibiOl(null, ev.n).catch(e => izinYok(e) || kaydet(e, 'ev sahipliği'));
}
/** Yönetim başkasına geçti: aynı odada oyuncu olarak kal */
function oyuncuyaDon() {
  const S = app.S;
  ac(O.code, 'player');
  app.S = S;
}

/** Ev sahibi kopmuşsa sıradaki bağlı oyuncu devralır */
function yokla() {
  const S = app.S,
    ev = O?.meta?.ev;
  if (!O?.uyeyim || !S || !ev || app.isHost || O.role !== 'player' || !app.online || O.devraliyor) return;
  const sessiz = sunucuSaati() - O.meta.son > SESSIZ;
  if (O.varlar[ev.u] && !sessiz) return (O.kopuk = 0);
  if (!O.kopuk) {
    O.kopuk = Date.now();
    setTimeout(render, 2600);
  }
  if (!sessiz && Date.now() - O.kopuk < KOPUK) return;
  const eski = pidOf(ev.u);
  const aday = S.order.find(p => p !== eski && app.presence[p] && !S.players[p].bot);
  if (aday === me.pid) devral();
}
async function devral() {
  const o = O,
    n = o.meta.ev.n + 1;
  o.devraliyor = true;
  try {
    await db.set(yol('meta/ev'), { u: me.uid, n });
    if (O !== o) return true;
    await evSahibiOl(null, n);
    toast('Oda sahibi ayrıldı, yönetim sende 👑', 3500);
    return true;
  } catch (e) {
    if (!izinYok(e)) kaydet(e, 'devralma');
    return false;
  } finally {
    o.devraliyor = false;
    o.kopuk = 0;
  }
}

async function evSahibiOl(S0, n) {
  const o = O;
  if (app.isHost || o.sahipOluyor) return;
  o.sahipOluyor = true;
  try {
    if (!S0) {
      const [tam, uye] = await Promise.all([db.get(yol('tam')), db.get(yol('uye'))]);
      if (O !== o || o.meta?.ev.n > n) return; // bu sırada başkası devralmış
      o.uye = uye || {};
      S0 = durum(tam) || newRoom(o.code, me.pid);
    }
  } finally {
    o.sahipOluyor = false;
  }
  const T = (app.T = S0);
  T.host = me.pid;
  T.turn = null; // sıradaki oyuncunun süresi yeni sahipte baştan başlar
  if (!T.players[me.pid]) apply(T, me.pid, { t: 'join', name: me.name, av: me.av });
  kopukIsaretle();
  app.isHost = true;
  app.skew = 0;
  o.n = n;
  o.fxN = o.fxGor || 0;
  if (!o.uye[me.uid]) {
    o.uye[me.uid] = { r: 'o' };
    o.ek['uye/' + me.uid] = { r: 'o', t: db.TS };
    o.ek['istek/' + me.uid] = null;
  }
  o.ek['meta/ver'] = APP_VERSION;
  o.ek['meta/son'] = db.TS;
  o.nabiz = Date.now();
  dinle('uye', uyelerGeldi);
  dinle('istek', istekGeldi);
  dinle('gelen', gelenGeldi, true);
  dinle('dev', devGeldi, true);
  dinle('ekranlar', ekranGeldi);
  dinle('yukselt', v => v && verLess(APP_VERSION, v) && yenile(v));
  o.subs.push(db.on(`${KOK}/ayar/acik`, c => (o.ayar = c || {})));
  o.dongu = setInterval(() => {
    if (O !== o || !app.isHost) return;
    try {
      tick(T, extra());
      zamanliBak();
    } catch (e) {
      kaydet(e, 'döngü ' + T.gameId);
    }
    if (Date.now() - o.nabiz > NABIZ) {
      o.nabiz = Date.now();
      o.ek['meta/son'] = db.TS;
    }
    yayinla();
  }, 400);
  yayinla();
}
const extra = () => ({ cards: DEFAULT_CARDS });

/** Kendisi ayrılan oyuncu: lobideyse listeden düşer, oyundaysa yerine bilgisayar geçer */
function uyelerGeldi(v) {
  if (!app.isHost) return;
  v ||= {};
  for (const [u, x] of Object.entries(O.uye)) {
    if (v[u] || O.ek['uye/' + u]) continue;
    delete O.uye[u];
    delete O.son[u];
    if (x.r !== 'o' || u === me.uid) continue;
    ayrildi(app.T, pidOf(u));
    yayinla();
  }
}
function istekGeldi(h) {
  if (!app.isHost) return;
  for (const [u, m] of Object.entries(h || {})) {
    if (O.istekler[u] === m.t) continue;
    O.istekler[u] = m.t;
    O.ek['istek/' + u] = null;
    const a = hamle(m.a);
    const ekran = a?.t === 'ekran';
    const sayi = r => Object.values(O.uye).filter(x => x.r === r).length;
    if (a && (ekran ? sayi('e') < EN_COK_EKRAN : a.t === 'join' && sayi('o') < 16)) {
      if (!ekran) apply(app.T, pidOf(u), a);
      O.uye[u] = { r: ekran ? 'e' : 'o' };
      O.ek['uye/' + u] = { r: O.uye[u].r, t: db.TS };
      delete O.son[u];
      O.tazele.add(u);
    } else O.ek['yasak/' + u] = db.TS; // yer yok: isteyen beklemesin
    yayinla();
  }
}
const OYUNCU_ISLERI = ['g', 'join', 'spec', 'cik', 'don', 'oy'];
function gelenGeldi(k, m) {
  if (!app.isHost) return;
  db.remove(yol('gelen/' + k)).catch(() => {});
  if (O.uye[m?.u]?.r !== 'o') return;
  const a = hamle(m.a);
  if (a && OYUNCU_ISLERI.includes(a.t)) uygula(pidOf(m.u), a);
}
function devGeldi(k, m) {
  if (!app.isHost) return;
  db.remove(yol('dev/' + k)).catch(() => {});
  const a = hamle(m?.a);
  if (a?.t === 'dev') uygula(null, a, true); // yazabilen tek kişi PIN'i doğrulanmış geliştirici (kural)
}

/** Hamleyi oyunun tamamına uygular (yalnız ev sahibinde) */
function uygula(pid, a, dev) {
  const T = app.T;
  try {
    apply(T, pid, dev ? { ...a, dev: true } : a, extra());
  } catch (e) {
    kaydet(e, `hamle ${T.gameId || ''} ${a.x || a.t}`);
  }
  if (dev) T.devAck = { at: Date.now(), op: a.op };
  if (T.host !== me.pid) return devret(T.host);
  yayinla();
}
async function devret(pid, ek = {}) {
  const o = O,
    u = uidOf(pid),
    T = app.T;
  if (!u) return void (T.host = me.pid);
  T.host = pid;
  clearInterval(o.dongu);
  try {
    await db.update(odaYolu(o.code), { ...o.ek, 'meta/ev': { u, n: o.n + 1 }, tam: JSON.stringify(saf(T)), ...ek });
  } catch (e) {
    kaydet(e, 'devir');
  }
  if (O === o && !o.ayriliyor) oyuncuyaDon();
}

/* ───────── yayın ───────── */
const saf = ({ _fx, _league, _album, _log, ...T }) => T;
function yayinla() {
  const o = O;
  if (!o || o.yq) return;
  o.yq = true;
  queueMicrotask(() => {
    o.yq = false;
    if (O === o && app.isHost) gonder(o);
  });
}
function gonder(o) {
  const T = app.T,
    ek = o.ek;
  const fark = Math.round(db.fark());
  if (Math.abs(fark - (T.sf ?? 1e9)) > 80) T.sf = fark;
  // oyundan çıkarılan oyuncunun erişimi de kapanır
  for (const [u, x] of Object.entries(o.uye))
    if (x.r === 'o' && (!T.players[pidOf(u)] || T.players[pidOf(u)].gitti)) {
      delete o.uye[u];
      delete o.son[u];
      Object.assign(ek, {
        ['uye/' + u]: null,
        ['gor/' + u]: null,
        ['var/' + u]: null,
        ['ses/' + u]: null,
        ['yasak/' + u]: db.TS,
      });
    }
  if (T._fx?.length) {
    T._fx.forEach(f => {
      o.fxN = Math.max(o.fxN + 1, Math.round(sunucuSaati())); // sahip değişse de artmaya devam eder
      o.fxSon.push([o.fxN, f.kind, f.data]);
      doFx(f.kind, f.data);
    });
    o.fxSon = o.fxSon.slice(-12);
    ek.fx = JSON.stringify({ n: o.fxN, l: o.fxSon });
  }
  (T._log || []).forEach(l =>
    db
      .push(`${KOK}/gecmis`, {
        oda: o.code,
        oyun: l.game,
        ps: l.players.join(', ').slice(0, 200),
        kz: l.winner.slice(0, 150),
        t: db.TS,
      })
      .catch(e => kaydet(e, 'geçmiş')),
  );
  T._fx = T._log = T._league = T._album = undefined;
  const tam = JSON.stringify(saf(T));
  if (!app.online) return benimGorunum(o); // kopukken yalnız kendi ekranı ilerler
  o.ek = {};
  const yeni = tam !== o.tam;
  if (yeni) {
    o.tam = tam;
    ek.tam = tam;
    const oz = JSON.stringify({
      h: T.players[T.host]?.name || '',
      n: T.order.filter(p => T.players[p] && !T.players[p].bot).length,
      o: T.phase === 'game' ? T.gameId : null,
    });
    if (oz !== o.ozet) ek.ozet = o.ozet = oz;
    const cz = (T.phase === 'game' && T.gameId === 'ciz' && T.g.phase === 'draw' && uidOf(T.g.drawer)) || null;
    if (cz !== o.cizer) {
      if (cz) ek.cizgi = null; // yeni çizim temiz sayfayla başlar
      ek.cizer = o.cizer = cz;
    }
  }
  if (yeni || o.tazele.size)
    for (const [u, x] of Object.entries(o.uye)) {
      if (u === me.uid || (!o.varlar[u] && !o.ekranlar[u] && !o.tazele.has(u))) continue; // bağlı değil: dönünce gönderilir
      const g = JSON.stringify(gorunum(T, x.r === 'o' ? pidOf(u) : null));
      if (g !== o.son[u]) ek['gor/' + u] = o.son[u] = g;
    }
  o.tazele.clear();
  benimGorunum(o);
  if (Object.keys(ek).length)
    db.update(odaYolu(o.code), ek).catch(e => {
      if (O !== o) return;
      kaydet(e, 'yayın');
      Object.assign(o, { tam: '', son: { [me.uid]: o.son[me.uid] } }); // sonraki yayın her şeyi yeniden gönderir
    });
}
/** Ev sahibi de ekranında yalnız kendi görmesi gerekeni görür */
function benimGorunum(o) {
  const g = JSON.stringify(gorunum(app.T, me.pid));
  if (g === o.son[me.uid]) return;
  o.son[me.uid] = g;
  durumKoy(durum(g));
}

/* ───────── hamle gönderme ───────── */
export function send(a) {
  if (!O) return;
  if (app.isHost) return uygula(me.pid, a);
  if (O.role !== 'player' || !O.uyeyim) return;
  if (a.t === 'g') {
    a = { ...a, n: ++hamleNo };
    if (GAMES[app.S?.gameId]?.ongor?.(app.S.g, a)) {
      O.ongoru.push({ a, at: Date.now() });
      app.S = ongor(app.S);
      render();
    }
  }
  const o = O;
  db.push(yol('gelen'), { u: me.uid, a: JSON.stringify(a), t: db.TS }).catch(e => {
    o.ongoru = o.ongoru.filter(x => x.a !== a);
    kaydet(e, 'gönderme');
    toast('Hamlen gönderilemedi, tekrar dene');
  });
}
let hamleNo = Math.floor(Date.now() / 1000) % 1e6; // sayfa yenilense de artar
/** Sonucu belli olan hamle, ev sahibinin cevabı beklenmeden bu ekranda uygulanır; cevap gelince gerçeği geçer */
function ongor(S) {
  if (!O || app.isHost || !O.ongoru.length) return S;
  const simdi = Date.now();
  O.ongoru = O.ongoru.filter(x => x.a.n > (S.hn || 0) && simdi - x.at < 3000);
  const G = GAMES[S.gameId];
  for (const { a } of O.ongoru) {
    if (S.phase !== 'game' || !G?.ongor?.(S.g, a) || a.n <= (S.ongN || 0)) continue;
    const K = structuredClone(S);
    try {
      const bos = () => {};
      G.act(K.g, me.pid, a, {
        S: K,
        now: simdi,
        name: p => K.players[p]?.name || '?',
        ids: () => activeIds(K, G),
        fx: bos,
        say: bos,
        end: bos,
        mola: bos,
      });
      K.ongN = a.n;
      S = K;
    } catch (e) {
      kaydet(e, 'öngörü ' + S.gameId);
    }
  }
  return S;
}
/** Geliştirici girişi oda açıkken yapıldıysa oyunun tamamı da dinlenir (kural yalnız ona izin verir) */
export function devDinle() {
  if (O?.uyeyim && O.role === 'player' && !app.isHost) dinle('tam', tamGeldi);
}
export function devSend(a) {
  if (!app.dev) return toast('Geliştirici girişi yok');
  const m = { t: 'dev', ...a };
  if (app.isHost) return uygula(me.pid, hamle(m), true);
  const o = O;
  db.push(yol('dev'), { u: me.uid, a: JSON.stringify(m) }).catch(() =>
    toast('Komut gönderilemedi: geliştirici girişini yenile', 4000),
  );
  clearTimeout(o.devBekle);
  o.devBekle = setTimeout(() => {
    o.devBekle = null;
    if (O === o) toast(`Komut ev sahibine (${app.S?.players[app.S.host]?.name || '?'}) ulaşmadı`, 4000);
  }, 4000);
}

/* ───────── gizli kodlar ve zamanlı sürprizler ───────── */
const olay = ev => {
  apply(app.T, me.pid, { t: 'dev', dev: true, op: 'event', ev }, extra());
  yayinla();
};
export const kodOzet = t => sha('ag-kod:' + tr(t));
async function kodBak(m) {
  const kodlar = Object.values(O.ayar?.kodlar || {});
  if (!kodlar.length || !app.T) return;
  const h = await kodOzet(m.text);
  const c = kodlar.find(k => k.h === h);
  if (!c || !app.isHost) return;
  const used = (app.T.codesUsed ||= {}),
    key = h.slice(0, 12) + m.pid;
  if (used[key]) return;
  used[key] = 1;
  olay({
    text: `${kisi(m.pid).name} gizli kodu buldu! ${c.text || ''}`,
    em: c.em || '🔑',
    pts: +c.pts || 0,
    target: m.pid,
    fx: c.fx || 'confetti',
  });
}
let sonZaman = 0;
function zamanliBak() {
  if (Date.now() - sonZaman < 20000) return;
  sonZaman = Date.now();
  const list = Object.entries(O.ayar?.zamanli || {});
  if (!list.length) return;
  const d = new Date(),
    iki = n => String(n).padStart(2, '0');
  const md = `${iki(d.getMonth() + 1)}-${iki(d.getDate())}`,
    hm = `${iki(d.getHours())}:${iki(d.getMinutes())}`;
  const T = app.T,
    fired = (T.sched ||= {});
  for (const [id, s] of list) {
    if (s.date !== md || (s.time && hm < s.time) || fired[id + md]) continue;
    fired[id + md] = 1;
    const tgt =
      s.target && s.target !== 'all' ? T.order.find(p => nameKey(T.players[p]?.name) === nameKey(s.target)) : 'all';
    if (tgt)
      olay({ text: s.text, em: s.em || '🎂', pts: +s.pts || 0, target: tgt, fx: s.fx || 'confetti', sound: 'fanfare' });
  }
}

/* ───────── ayrılma ───────── */
/** Ana sayfaya dön: oda kapanmaz, oyuncu yerini korur, istediği zaman geri döner. */
export function kucult() {
  ayril({ kal: true });
  toast('Oda açık kalıyor. Ana sayfadan geri dönebilirsin.');
}
export function ayril({ kal = false, odaYok = false, uyeDegil = false } = {}) {
  const o = O;
  if (!o) return;
  o.ayriliyor = true;
  voiceLeave();
  setMood('calm');
  document.body.classList.remove('tvmode');
  if (!odaYok && !uyeDegil && o.role !== 'dev') {
    const ek = { [varYolu()]: null };
    if (!kal) ek['uye/' + me.uid] = null;
    const sessiz = p => p.catch(e => kaydet(e, 'ayrılma'));
    if (app.isHost) {
      const T = app.T;
      const sira = T.order.find(p => p !== me.pid && app.presence[p] && !T.players[p].bot && uidOf(p));
      if (sira) {
        if (kal) bagli(T, me.pid, false);
        else ayrildi(T, me.pid);
        devret(sira, ek);
      } else if (!kal) sessiz(db.remove(odaYolu(o.code)));
      else sessiz(db.update(odaYolu(o.code), { ...o.ek, 'meta/son': db.TS, ...ek }));
    } else if (o.uyeyim) sessiz(db.update(odaYolu(o.code), ek));
    else sessiz(db.remove(yol('istek/' + me.uid)));
  }
  const ekran = o.role === 'screen';
  if (kal) SV('lastRoom', { code: o.code, role: o.role, at: Date.now(), min: true });
  else unut(o.code);
  kapat();
  if (ekran)
    return void setTimeout(
      () => (location.href = location.pathname + (korunan() ? '?' + korunan().slice(1) : '')),
      300,
    );
  Object.assign(app, { code: null, S: null, role: null, screen: o.role === 'dev' ? 'dev' : 'home', recentInfo: null });
  app.ui.devOpen = false;
  history.replaceState(
    null,
    '',
    location.pathname + (korunan() || SEKME ? '?' + (korunan() + (SEKME ? '&tab=' + SEKME : '')).slice(1) : ''),
  );
  render();
}

/** "Odaların" listesi için kısa bilgi: üye olmadığımız ya da kapanmış oda null döner */
export async function odaOzeti(code) {
  await giris();
  try {
    return JSON.parse(await db.get(`${odaYolu(code)}/ozet`));
  } catch (e) {
    if (e instanceof SyntaxError || izinYok(e)) return null;
    throw e;
  }
}
