// Odanın her yerinde aynı kalan parçalar: üst çubuk, oyuncu şeridi, sıra satırı, uyarı şeritleri,
// menü, kişi kartı, sohbet ve tepkiler.
import { app, me, now } from './durum.js';
import { ORTAM } from './config.js';
import { baglantiYazi, kisi, REACTS } from './oda.js';
import { buradakiler } from './engine.js';
import { GAMES } from './games/index.js';
import { META } from './games/meta.js';
import { baslik } from './games/common.js';
import { rozet, ESZAMANLI } from './games/rozet.js';
import { gicon, ui } from './icons.js';
import { voiceState } from './voice.js';
import { esc, sayi, tasNo } from './util.js';
import { soundOn, musicOn, titresim, SOUNDS } from './sfx.js';

export const A_ = o => `data-a="${esc(JSON.stringify(o))}"`;
const ib = (u, ik, ad, ek = '', ic = '') =>
  `<button class="ib ${ek}" data-k="ib-${u}" data-ui="${u}" aria-label="${ad}" title="${ad}">${ui(ik)}${ic}</button>`;

/* ───────── üst çubuk ───────── */
/** Oyundayken oyunun adı ve turu, dışındayken oda kodu görünür */
export function ust(S) {
  const G = (S.phase === 'game' || S.phase === 'result') && GAMES[S.gameId];
  const v = voiceState();
  const orta = G
    ? `<button class="ust-ad" data-ui="grules" data-g="${G.id}" title="Nasıl oynanır" style="--gc:${META[G.id]?.c || '#555'}"><span class="gi">${gicon(G.id)}</span><span><b>${G.name}</b><small>${S.phase === 'result' ? 'Oyun bitti' : baslik.alt || 'Nasıl oynanır'}</small></span></button>`
    : `<button class="ust-kod" data-ui="share" title="Oda bağlantısını paylaş"><small>${ORTAM === 'canli' ? 'ODA' : 'ÖN İZLEME'}</small><b>${app.code}</b>${ui('share')}</button>`;
  return `<header class="ust">${ib('menu', 'menu', 'Menü')}${orta}${
    app.role === 'player'
      ? (v.on
          ? ib(
              'mic',
              v.muted ? 'micoff' : 'mic',
              v.muted ? 'Mikrofonu aç' : 'Mikrofonu kapat',
              v.muted ? 'sus' : 'canli',
            )
          : G // oyunda yer dar: sesli sohbet menüde
            ? ''
            : ib('voice', 'headset', 'Sesli sohbete katıl')) +
        ib('react', 'smile', 'Tepki gönder', app.ui.react ? 'acik' : '') +
        ib(
          'chat',
          'chat',
          'Sohbet',
          app.ui.chat ? 'acik' : '',
          app.ui.unread ? `<i class="badge">${app.ui.unread}</i>` : '',
        )
      : ''
  }${app.dev ? '<button class="ib dev" data-ui="devpanel" aria-label="Geliştirici">🛠️</button>' : ''}</header>`;
}

/* ───────── oyuncu şeridi ───────── */
/** Tahtada taşı yürüyen oyunlar: taş, oyuncunun yanında da durur ki kimin hangisi olduğu görünsün */
const TASLI = { emlak: 'em', kizma: 'kz' };
function koltuk(S, p) {
  const x = S.players[p],
    oyun = S.phase === 'game',
    sirada = oyun && S.turn?.ps?.includes(p),
    lim = GAMES[S.gameId]?.sureli?.(S.g) ? 0 : (S.turnLimit ?? 45),
    t = S.turn?.t?.[p],
    ses = voiceState().members[p],
    r = oyun ? rozet(S, p) : null,
    oy = S.oy?.ev[p];
  const halka =
    sirada && lim && t && !x.bot && !x.yb
      ? `<svg class="hlk" data-k="h${t}" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" pathLength="100" style="animation-duration:${lim}s;animation-delay:${Math.min(0, (t - now()) / 1000).toFixed(1)}s"/></svg>`
      : '';
  const cevapladi =
    oyun &&
    !sirada &&
    S.turn?.ps?.length &&
    ESZAMANLI.has(S.gameId) &&
    !(S.gameId === 'vampir' && S.g.phase === 'night') &&
    r?.[0] !== 'yok' &&
    !x.spec &&
    S.g?.ps?.includes(p);
  const durum = x.gitti || x.off ? 'kopuk' : x.yb && !x.bot ? 'bot' : '';
  const alt = r
    ? `<i class="rz rz-${r[0]} ${r[2] === undefined ? '' : 'rz' + r[2]}">${Number.isFinite(r[1]) ? `<b data-say="${r[1]}">${sayi(r[1])}</b>${r[0] === 'para' ? ' ₺' : ''}` : esc(r[1])}</i>`
    : x.spec
      ? '<i class="rz rz-yok">izliyor</i>'
      : '';
  return `<button class="skt ${sirada ? 'sira' : ''} ${durum ? 'uzak' : ''} ${p === me.pid ? 'ben' : ''}" data-k="${p}" data-kisi="${p}" data-yer="${p}" style="--c:${x.color}"><span class="skt-av jeton">${halka}<em>${x.av}</em>${oyun && TASLI[S.gameId] ? `<i class="uc u-${TASLI[S.gameId]}${tasNo(x.color)} skt-tas"></i>` : ''}${p === S.host ? `<u class="skt-tac">👑</u>` : ''}${durum ? `<u class="skt-d">${ui(durum)}</u>` : cevapladi || oy ? `<u class="skt-d ok">${ui('tik')}</u>` : ses ? `<u class="skt-d ${ses.m ? '' : 'ok'}">${ui(ses.m ? 'micoff' : 'mic')}</u>` : ''}</span><b>${esc(p === me.pid ? 'Sen' : x.name)}</b>${alt}</button>`;
}
/** Oyun iki masaya bölündüyse kendi masamdakiler; masam bittiyse ya da izliyorsam herkes */
function masam(S) {
  const L = (S.phase === 'game' && S.g?.tabs) || [],
    t = L.length > 1 && L.find(t => t.ps.includes(me.pid));
  return t && !t.done ? t.ps.filter(p => S.order.includes(p)) : null;
}
/** Oyunda koltuklar oynama sırasına göre ve benden başlayarak dizilir: benden sonraki hep yanımdadır */
function dizilis(S) {
  const g = S.phase === 'game' && S.g,
    masa = g && (g.tabs?.find(t => t.ps.includes(me.pid)) || g.m || g),
    ps = (masa?.ps || masa?.p || []).filter(p => S.order.includes(p));
  if (!ps.length || ESZAMANLI.has(S.gameId)) return S.order;
  const k = Math.max(0, ps.indexOf(me.pid)),
    dizi = [...ps.slice(k), ...ps.slice(0, k)];
  return masam(S) ? dizi : [...dizi, ...S.order.filter(p => !dizi.includes(p))];
}
export const koltuklar = S => {
  const L = dizilis(S);
  return `<div class="koltuklar n${Math.min(8, L.length)}">${L.map(p => koltuk(S, p)).join('')}</div>`;
};

/** Kimin sırası: her oyunda aynı yerde, aynı biçimde */
export function siraSatiri(S) {
  const G = GAMES[S.gameId];
  if (S.phase !== 'game') return '';
  const masa = masam(S),
    ps = (S.turn?.ps || []).filter(p => !masa || masa.includes(p)),
    son = G.sureli?.(S.g) || 0, // oyunun kendi süresi herkese görünür
    lim = son ? 0 : (S.turnLimit ?? 45),
    benim = app.role === 'player' && ps.includes(me.pid) && !S.players[me.pid]?.yb;
  let yazi = '';
  if (benim) yazi = ps.length > 1 || G.min === 1 || ESZAMANLI.has(S.gameId) ? 'Seni bekliyoruz' : 'Sıra sende';
  else if (ps.length === 1)
    yazi = `${esc(S.players[ps[0]]?.name || '')} ${ESZAMANLI.has(S.gameId) ? 'bekleniyor' : 'oynuyor'}`;
  else if (ps.length) yazi = `${ps.length} kişi bekleniyor`;
  const t = S.turn?.t?.[me.pid],
    bit = son > 1 ? son : benim && lim && t ? t + lim * 1000 : 0;
  return `<div class="sira-satir ${benim ? 'ben' : ''}" role="status">${yazi ? `<span>${yazi}</span>` : ''}${bit ? `<b data-end="${bit}" data-sn="1"></b>` : ''}</div>`;
}

/* ───────── uyarı şeritleri ───────── */
const OY_YAZI = {
  kapat: ['oyunu kapatmak istiyor', 'Kapat'],
  bastan: ['oyunu baştan başlatmak istiyor', 'Baştan başla'],
  tekrar: ['tekrar oynamak istiyor', 'Tekrar oyna'],
  devam: ['lobiye dönmek istiyor', 'Lobiye dön'],
};
export function seritler(S) {
  let h = '';
  const bag = baglantiYazi();
  if (bag)
    h += `<div class="serit uyari" data-k="bag">${ui('kopuk')}<span>${bag}</span><i class="mini-spin"></i></div>`;
  const ben = S.players[me.pid];
  if (app.role === 'player' && S.phase === 'game' && ben?.yb)
    h += `<div class="serit yb" data-k="yb">${ui('bot')}<span>${GAMES[S.gameId].auto ? 'Yerine bilgisayar oynuyor' : 'Oyunun dışındasın'}</span><button class="btn sm ana" ${A_({ t: 'don' })}>Oyuna dön</button></div>`;
  if (S.oy && S.phase === 'game' && app.role === 'player') {
    const hak = buradakiler(S),
      n = hak.filter(p => S.oy.ev[p]).length,
      [ne, dugme] = OY_YAZI[S.oy.k];
    h += `<div class="serit" data-k="oy"><span><b>${esc(S.players[S.oy.by]?.name || '')}</b> ${ne} <small>${n}/${Math.floor(hak.length / 2) + 1}</small></span>${S.oy.ev[me.pid] ? '' : `<button class="btn sm ana" ${A_({ t: 'oy', k: S.oy.k })}>${dugme}</button>`}</div>`;
  }
  if (S.banner && now() - S.banner.at < 6000)
    h += `<div class="serit duyuru" data-k="b${S.banner.at}"><em>${S.banner.em || '✨'}</em><span>${esc(S.banner.text)}${S.banner.dev ? ' <small>Geliştirici</small>' : ''}</span></div>`;
  return h ? `<div class="seritler">${h}</div>` : '';
}

/* ───────── alttan açılan pencereler ───────── */
export const alttan = (ad, govde, sinif = '') =>
  `<div class="modal ${sinif}" data-ui="kapat-${ad}"><div class="sheet" role="dialog" aria-modal="true">${govde}</div></div>`;
const satir = (ik, ad, ozellik, ek = '', sinif = '') =>
  `<button class="msatir ${sinif}" ${ozellik}>${ui(ik)}<span>${ad}</span>${ek}</button>`;
export const anahtar = acik => `<i class="anahtar ${acik ? 'on' : ''}" aria-hidden="true"></i>`;
export const ayarSatirlari = () =>
  satir('ses', 'Oyun sesleri', `data-ui="ses" aria-pressed="${soundOn()}"`, anahtar(soundOn())) +
  satir('music', 'Müzik', `data-ui="music" aria-pressed="${musicOn()}"`, anahtar(musicOn())) +
  satir('titre', 'Titreşim', `data-ui="titre" aria-pressed="${titresim()}"`, anahtar(titresim()));

export function menu(S) {
  const oyun = S.phase === 'game',
    G = oyun && GAMES[S.gameId],
    v = voiceState(),
    oyuncu = app.role === 'player',
    ben = S.players[me.pid];
  const oyundaki = oyuncu && oyun && !ben?.yb && JSON.stringify(S.g).includes(me.pid);
  return alttan(
    'menu',
    `<div class="sheet-bas"><h3>Menü</h3><button class="ib" data-ui="menu" aria-label="Kapat">${ui('kapat')}</button></div>
    ${
      G
        ? `<div class="mgrup"><button class="btn ana" data-ui="menu">${ui('play')} Oyuna devam et</button></div>
      <div class="mgrup">${satir('kitap', `${G.name} nasıl oynanır`, `data-ui="grules" data-g="${G.id}"`)}
      ${oyundaki ? satir('kapi', 'Oyundan çık', 'data-ui="oyundancik"', `<small>${G.auto ? 'Yerine bilgisayar oynar' : 'İzleyici olursun'}</small>`) : ''}
      ${oyuncu ? satir('yenile', app.isHost ? 'Baştan başlat' : 'Baştan başlatmayı öner', 'data-ui="oy" data-oy="bastan"') + satir('dur', app.isHost ? 'Oyunu kapat' : 'Oyunu kapatmayı öner', 'data-ui="oy" data-oy="kapat"', '<small>Oda ve puanlar kalır</small>') : ''}</div>`
        : ''
    }
    <div class="mgrup">${ayarSatirlari()}</div>
    <div class="mgrup">${oyuncu ? satir('headset', v.on ? 'Sesli sohbetten çık' : 'Sesli sohbete katıl', 'data-ui="voice"') : ''}${satir('share', 'Arkadaş çağır', 'data-ui="share"', `<small>Oda ${app.code}</small>`)}
    ${app.isHost ? satir('gear', 'Oda ayarları', 'data-ui="odaayar"') : ''}</div>
    <div class="mgrup">${oyuncu ? satir('home', 'Ana sayfa', 'data-ui="leave"', '<small>Oda açık kalır</small>') + satir('kapi', 'Odadan ayrıl', 'data-ui="leaveroom"', '', 'kirmizi') : satir('kapi', 'Çık', 'data-ui="leave"')}</div>`,
  );
}

const SURELER = [
  [0, 'Yok'],
  [20, '20 sn'],
  [30, '30 sn'],
  [45, '45 sn'],
  [60, '60 sn'],
  [90, '90 sn'],
];
const HIZLAR = [
  [0.6, 'Hızlı'],
  [1, 'Normal'],
  [1.5, 'Sakin'],
];
const haplar = (L, v, f) =>
  `<div class="haplar">${L.map(([k, l]) => `<button class="pill ${k === v ? 'on' : ''}" ${f(k)}>${l}</button>`).join('')}</div>`;
export const odaAyar = S =>
  alttan(
    'odaayar',
    `<div class="sheet-bas"><h3>Oda ayarları</h3><button class="ib" data-ui="odaayar" aria-label="Kapat">${ui('kapat')}</button></div>
    <h5>Hamle süresi</h5>${haplar(SURELER, S.turnLimit ?? 45, k => A_({ t: 'turnlimit', v: k }))}
    <p class="ipucu">Süresi dolan oyuncunun yerine otomatik oynanır.</p>
    <h5>Oyun hızı</h5>${haplar(HIZLAR, S.hiz || 1, k => A_({ t: 'hiz', v: k }))}
    <p class="ipucu">Bilgisayarın düşünme süresi ve ara ekranlar buna göre uzar ya da kısalır.</p>`,
  );

export function kisiKarti(S, p) {
  const x = S.players[p];
  if (!x) return '';
  const G = GAMES[S.gameId],
    durum = x.bot
      ? `Bilgisayar, ${['', 'kolay', 'orta', 'zor'][x.lvl || 2]}`
      : x.gitti
        ? 'Odadan ayrıldı'
        : x.off
          ? 'Bağlantısı koptu'
          : x.yb && S.phase === 'game' && G?.auto
            ? 'Yerine bilgisayar oynuyor'
            : x.spec
              ? 'İzliyor'
              : p === S.host
                ? 'Oda sahibi'
                : 'Oyunda';
  return alttan(
    'kisi',
    `<div class="kisi" style="--c:${x.color}"><span class="kisi-av jeton">${x.av}</span><h3>${esc(x.name)}</h3><p>${durum}</p><p class="kisi-puan">${S.tot?.[p] || 0} puan</p></div>
    ${
      app.isHost && p !== me.pid
        ? `<div class="mgrup">${x.bot ? satir('bot', 'Zorluğu değiştir', `data-botlvl="${p}"`, `<small>${['', 'Kolay', 'Orta', 'Zor'][x.lvl || 2]}</small>`) + (S.phase === 'game' ? '' : satir('kapat', 'Bilgisayarı çıkar', `data-rmbot="${p}"`, '', 'kirmizi')) : satir('kapi', 'Odadan çıkar', `data-kick="${p}"`, '', 'kirmizi')}</div>`
        : ''
    }<button class="btn ghost" data-ui="kapat-kisi">Kapat</button>`,
    'dar',
  );
}

/* ───────── sohbet ve tepkiler ───────── */
const HAZIR = ['Hadi!', 'Güzel hamle 👏', 'Bir dakika ✋', 'Şanslısın 🍀', 'Rövanş isterim', 'İyi oyundu'];
export function sohbet() {
  return `<section class="sohbet" aria-label="Sohbet"><div class="sheet-bas"><h3>Sohbet</h3><button class="ib" data-ui="chat" aria-label="Kapat">${ui('kapat')}</button></div><div class="msgs">${
    app.chat
      .slice(-50)
      .map(
        m =>
          `<div class="msg ${m.pid === me.pid ? 'mine' : ''}" data-k="${m.k}"><span>${kisi(m.pid).av}</span><div><small>${esc(kisi(m.pid).name)}</small>${esc(m.text)}</div></div>`,
      )
      .join('') || '<p class="bos">Henüz mesaj yok. Hazır mesajlardan birine dokunabilirsin.</p>'
  }</div><div class="hazir">${HAZIR.map(t => `<button class="pill" data-hazir="${t}">${t}</button>`).join('')}</div>
  <form class="row" data-chat><input name="t" maxlength="120" placeholder="Mesaj yaz" autocomplete="off" enterkeyhint="send"><button class="btn ana kare" aria-label="Gönder">${ui('gonder')}</button></form></section>`;
}
export const tepkiler = () =>
  `<section class="tepkiler" aria-label="Tepki gönder"><div class="tep-em">${REACTS.map(e => `<button data-react="${e}">${e}</button>`).join('')}</div><div class="tep-ses">${Object.entries(
    SOUNDS,
  )
    .map(([k, l]) => `<button class="pill" data-snd="${k}">${l}</button>`)
    .join('')}</div></section>`;
