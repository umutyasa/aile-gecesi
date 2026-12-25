// Oyun dışındaki ekranlar: ana sayfa, lobi, oyun seçimi, çark, sonuç, ayarlar.
import { app, me, stats, LS, render } from './durum.js';
import { db } from './db.js';
import { APP_VERSION, ORTAM, EKRAN } from './config.js';
import { odaOzeti } from './oda.js';
import { activeIds, buradakiler } from './engine.js';
import { GAMES, CATS } from './games/index.js';
import { META } from './games/meta.js';
import { gicon, ui } from './icons.js';
import { esc, sayi, AVATARS, ranking } from './util.js';
import { rapor, hataSayisi } from './errlog.js';
import { A_, alttan, ayarSatirlari, anahtar } from './kabuk.js';
import { azHareket } from './hareket.js';

const renk = id => META[id]?.c || '#555';
const kisiSay = G => `${G.min}${G.max > G.min ? '-' + G.max : ''} kişi`;
const sayfaBas = ad =>
  `<header class="sayfa-bas"><button class="ib" data-ui="home" aria-label="Geri">${ui('back')}</button><h2>${ad}</h2></header>`;

/* ───────── ana sayfa ───────── */
const TAS_C = ['var(--red)', 'var(--blue)', 'var(--black)', 'var(--tas-sari)'];
const logo = (ek = '') =>
  `<div class="logo" ${ek} role="banner"><h1 class="sr">Aile Gecesi</h1><i class="uc u-ana-sahne"></i></div>`;
const seviye = st => {
  const xp = st.games * 10 + st.wins * 25,
    lv = Math.floor(Math.sqrt(xp / 15)) + 1,
    alt = 15 * (lv - 1) ** 2;
  return { lv, pct: Math.round(((xp - alt) / (15 * lv ** 2 - alt)) * 100) };
};
const UNVAN = ['Çaylak', 'Oyuncu', 'Usta', 'Şampiyon', 'Efsane', 'Oyun Kralı'];

export function tanisma() {
  return `<div class="home onb">${logo()}
    <div class="card"><h3>${me.name ? 'Adın ve avatarın' : 'Hoş geldin! Seni tanıyalım.'}</h3><p class="muted small">Oyunlarda bu ad ve avatarla görünürsün. İstediğin zaman değiştirebilirsin.</p>
      <label class="sr" for="nm">Adın</label><input id="nm" value="${esc(me.name)}" placeholder="Adın" maxlength="16" autocomplete="off" enterkeyhint="done">
      <div class="avgrid">${AVATARS.map(a => `<button data-av="${a}" class="${a === me.av ? 'on' : ''}" aria-label="Avatar ${a}" aria-pressed="${a === me.av}">${a}</button>`).join('')}</div>
      <button class="btn big" data-ui="onbdone">${me.name ? 'Kaydet' : 'Başlayalım'}</button></div>
  </div>`;
}

/** Son girilen odalar: hâlâ açık olanlar canlı bilgiyle gösterilir. */
function odalarim() {
  const list = LS('recentRooms', []).filter(r => Date.now() - r.at < 864e5);
  if (!list.length) return '';
  if (!app.recentInfo || Date.now() - app.recentInfo._at > 15000) {
    const bilgi = (app.recentInfo = { _at: Date.now() });
    Promise.all(
      list.map(async r => {
        const o = await odaOzeti(r.code).catch(() => undefined); // bağlantı yoksa "bakılıyor" kalır
        if (o !== undefined) bilgi[r.code] = o ? { host: o.h, n: o.n, game: o.o && GAMES[o.o]?.name } : false;
      }),
    ).then(() => app.screen === 'home' && render());
  }
  const acik = list.filter(r => app.recentInfo[r.code] !== false);
  if (!acik.length) return '';
  return `<section class="recent"><h4>Odaların</h4>${acik
    .map(r => {
      const i = app.recentInfo[r.code];
      return `<div class="rroom" data-k="rr${r.code}"><button class="rr-main" data-rejoin="${r.code}"><b class="rr-code">${r.code}</b><span>${i ? `${esc(i.host || '')} ve ${Math.max(0, i.n - 1)} kişi<small>${i.game ? `${esc(i.game)} oynanıyor` : 'Lobide bekliyor'}</small>` : 'Bakılıyor…'}</span><em>Dön</em></button><button class="ib" data-forget="${r.code}" aria-label="Listeden kaldır">${ui('kapat')}</button></div>`;
    })
    .join('')}</section>`;
}
const ekranBekle = () =>
  `<div class="center pad">${app.bekleme ? '<div class="spinner"></div><p>Ortak ekran bağlanıyor…</p>' : `<p><b>${esc(EKRAN)}</b> numaralı açık oda bulunamadı.</p><button class="btn ana" data-ui="yenile">Tekrar dene</button>`}<button class="btn ghost" data-ui="ekrancik">Ana sayfa</button></div>`;

export function ana(guncelleme = '') {
  if (EKRAN) return ekranBekle();
  if (app.ui.onb) return tanisma();
  const st = stats(),
    L = seviye(st);
  const b = app.bekleme;
  return `<div class="home">
    <button class="profil" data-ui="editprof" aria-label="Profilini düzenle"><span class="pav">${me.av}</span><span class="pinfo"><b>${esc(me.name)}</b><small>${UNVAN[Math.min(UNVAN.length - 1, Math.floor((L.lv - 1) / 3))]}, seviye ${L.lv}</small><i class="xp"><u style="width:${L.pct}%"></u></i></span><span class="profil-st"><b>${st.wins}</b><small>galibiyet</small></span></button>
    ${logo('data-ui="logo"')}
    ${ORTAM === 'canli' ? '' : '<div class="card warn small center"><b>Önizleme.</b> Buradaki odalar canlı uygulamadakilerden ayrıdır.</div>'}
    <div class="ana-dugme"><button class="btn big" data-ui="create" ${b ? 'disabled' : ''}>${b ? `<span class="mini-spin"></span> ${b}` : `${ui('plus')} Oda kur`}</button>
    <form class="joinf" data-join><input name="c" inputmode="numeric" maxlength="4" placeholder="Oda kodu" aria-label="Oda kodu" autocomplete="off" enterkeyhint="go" value="${esc(new URLSearchParams(location.search).get('oda') || '')}"><button class="btn" ${b ? 'disabled' : ''}>Katıl</button></form></div>
    ${odalarim()}${guncelleme}
    <nav class="altmenu"><button data-ui="howto">${ui('kitap')}<span>Oyunlar</span></button><button data-ui="screen">${ui('tv')}<span>TV'de aç</span></button><button data-ui="settings">${ui('gear')}<span>Ayarlar</span></button></nav>
    ${db.local ? '<p class="small muted center">Test modu: sadece bu cihazdaki sekmeler arasında çalışır.</p>' : ''}
  </div>`;
}

export function nasil() {
  return `${sayfaBas('Oyunlar')}
  <div class="card"><ol class="steps"><li>Bir kişi <b>Oda kur</b>'a basar, 4 haneli kod çıkar.</li><li>Diğerleri kendi telefonundan kodu yazıp katılır.</li><li>Odayı kuran oyunu seçer ya da <b>Oyun Gecesi</b> ile çarkı çevirir.</li></ol></div>
  ${CATS.map(([cat, ad]) => {
    const gs = Object.values(GAMES).filter(G => G.cat === cat);
    return gs.length
      ? `<h3 class="cat">${ad}</h3>${gs.map(G => `<details class="card rule" data-k="r${G.id}" style="--gc:${renk(G.id)}"><summary><span class="gi">${gicon(G.id)}</span><span><b>${G.name}</b><small>${kisiSay(G)}${META[G.id]?.m ? `, ${META[G.id].m} dk` : ''}</small></span></summary><ul>${(META[G.id]?.r || []).map(r => `<li>${esc(r)}</li>`).join('')}</ul></details>`).join('')}`
      : '';
  }).join('')}`;
}

export function ayarlar() {
  return `${sayfaBas('Ayarlar')}
  <div class="mgrup">${ayarSatirlari()}<button class="msatir" data-ui="azhareket" aria-pressed="${azHareket()}">${ui('yenile')}<span>Hareketi azalt</span>${anahtar(azHareket())}</button></div>
  <div class="mgrup"><button class="msatir" data-ui="editprof">${ui('kisi')}<span>Adım ve avatarım</span></button><button class="msatir" data-ui="sorun">${ui('help')}<span>Sorun bildir</span>${hataSayisi() ? `<small>${hataSayisi()} kayıt</small>` : ''}</button>${app.dev ? `<button class="msatir" data-ui="devtools">${ui('gear')}<span>Geliştirici araçları</span></button>` : ''}</div>
  <p class="center small muted">Sürüm ${APP_VERSION}${ORTAM === 'canli' ? '' : ' önizleme'}${window.AndroidApp ? ', uygulama ' + (window.AndroidApp.version?.() || '') : ''}<br>Emoji resimleri: Microsoft Fluent Emoji (MIT)</p>`;
}

/** Sorun bildir: rapor önce kullanıcıya gösterilir, yalnız kendisi paylaşırsa gider */
export function sorun() {
  return `${sayfaBas('Sorun bildir')}
  <div class="card"><label for="snot">Ne oldu?</label><textarea id="snot" data-keep="snot" rows="3" maxlength="400" placeholder="Örnek: Okeyde taş atınca ekran dondu"></textarea>
  <div class="row"><button class="btn ana" data-ui="sorungonder">Gönder</button><button class="btn ghost" data-ui="sorunkopya">Kopyala</button></div>
  <small class="muted">Aşağıdaki bilgiler bu cihazda durur. Sen göndermedikçe kimseye gitmez. Ad, oda kodu ve sohbet yazılmaz.</small></div>
  <pre class="card small rapor">${esc(rapor(app.keep.snot || ''))}</pre>
  ${hataSayisi() ? '<button class="btn ghost sm" data-ui="sorunsil">Kayıtları sil</button>' : ''}`;
}

/* ───────── lobi ───────── */
const GRUP = [
  ['one', 'Önerilen'],
  ['kart', 'Kart'],
  ['tahta', 'Tahta ve taş'],
  ['kelime', 'Kelime'],
  ['parti', 'Parti'],
];
const GRUPTA = {
  kart: ['pisti', 'batak', 'sonkart', 'papaz', 'yalanci', 'otuzbir', 'yazboz'],
  tahta: ['okey', 'emlak', 'kizma', 'tombala', 'dama', 'xox', 'dort', 'amiral', 'hafiza'],
  kelime: ['ish', 'tabu', 'ciz', 'adam', 'zincir', 'avi', 'emoji', 'sinema'],
  parti: ['bilgi', 'casus', 'vampir', 'blof', 'kim', 'sayi', 'refleks', 'patates', 'tkm'],
};
/** Önerilen: bu kişi sayısına uyanlar; en çok oynadıkların önde, son oynanan sonda */
function onerilen(n, S) {
  const fav = stats().fav,
    son = S.last?.gameId;
  const varsayilan = [
    'okey',
    'emlak',
    'sonkart',
    'ciz',
    'ish',
    'tabu',
    'casus',
    'pisti',
    'bilgi',
    'kizma',
    'batak',
    'tombala',
    'xox',
    'dama',
  ];
  const puan = id => (fav[id] || 0) * 3 + (varsayilan.length - varsayilan.indexOf(id)) / 4 - (id === son ? 6 : 0);
  return varsayilan
    .filter(id => n >= GAMES[id].min || GAMES[id].bots)
    .sort((a, b) => puan(b) - puan(a))
    .slice(0, 9);
}
export function lobi(S) {
  const n = activeIds(S).length,
    host = S.players[S.host],
    insan = S.order.filter(p => !S.players[p]?.bot).length;
  let h = `<div class="lobi">`;
  if (insan < 2)
    h += `<section class="davet"><div><b>Kodu paylaş, herkes katılsın</b><div class="davet-kod" aria-label="Oda kodu ${app.code}">${[...app.code].map((d, i) => `<span style="--tc:${TAS_C[i % 4]}">${d}</span>`).join('')}</div></div><button class="btn ana sm" data-ui="share">${ui('share')} Çağır</button></section>${ORTAM === 'canli' ? '' : '<p class="card warn small center"><b>Önizleme odası.</b> Öteki cihazlar da önizlemeyi açmalı, canlı uygulamadan bu odaya girilemez.</p>'}`;
  else
    h += `<h2 class="lobi-bas">${app.isHost ? 'Ne oynuyoruz?' : `Oyunu ${esc(host?.name || '')} seçiyor`}<small>${app.isHost ? `${n} oyuncu masada` : 'Beğendiğin oyuna dokunup önerebilirsin'}</small></h2>`;
  const grup = GRUP.some(([k]) => k === app.ui.cat) ? app.ui.cat : 'one';
  h += `<nav class="catbar" role="tablist">${GRUP.map(([k, l]) => `<button role="tab" aria-selected="${grup === k}" class="${grup === k ? 'on' : ''}" data-cat="${k}">${l}</button>`).join('')}</nav>`;
  const list = grup === 'one' ? onerilen(n, S) : GRUPTA[grup];
  h += `<div class="ggrid" data-k="gg${grup}">${list
    .map(id => {
      const G = GAMES[id],
        az = n < G.min && !G.bots;
      return `<button class="gcard ${az ? 'dis' : ''}" data-k="g${id}" data-game="${id}" style="--gc:${renk(id)}"><span class="gi">${gicon(id)}</span><b>${G.name}</b><small>${az ? `en az ${G.min} kişi` : `${G.min}-${G.max} kişi`}</small></button>`;
    })
    .join('')}</div>`;
  if (app.isHost)
    h += `<div class="lobi-alt"><button class="gece" data-ui="gece"><span class="gece-ik">${ui('wheel')}</span><span><b>Oyun Gecesi</b><small>Oyunları çark seçsin</small></span></button><button class="btn ghost bot-ekle" data-ui="addbot" ${n >= 8 ? 'disabled' : ''}>${ui('bot')} Bilgisayar ekle</button></div>`;
  else
    h += `<div class="lobi-alt"><button class="btn ghost" ${A_({ t: 'spec', v: !S.players[me.pid]?.spec })}>${S.players[me.pid]?.spec ? 'Oyuna katıl' : 'Sadece izle'}</button></div>`;
  h += puanTablosu(S, S.tot, 'Bu akşamın puanları');
  return h + '</div>';
}

/** Seçilen oyunun penceresi: ayarlar ve başlatma */
export function oyunPenceresi(S) {
  const G = GAMES[app.ui.sel];
  if (!G) return '';
  const n = activeIds(S, G).length,
    o = app.ui.opts,
    eksik = G.min - n,
    tekBasina = G.cat === 'duel' && G.min === 1;
  const botla = app.isHost && eksik > 0 && G.bots;
  return alttan(
    'sel',
    `<div class="sheet-oyun" style="--gc:${renk(G.id)}"><span class="gi">${gicon(G.id)}</span><div><h3>${G.name}</h3><small>${kisiSay(G)}${META[G.id]?.m ? `, yaklaşık ${META[G.id].m} dakika` : ''}</small></div><button class="ib" data-ui="closesel" aria-label="Kapat">${ui('kapat')}</button></div>
    <ul class="rules">${(META[G.id]?.r || [G.desc]).map(r => `<li>${esc(r)}</li>`).join('')}</ul>
    ${(app.isHost ? G.options || [] : []).map(op => `<div class="opt"><h5>${op.l}</h5><div class="haplar">${op.multi ? op.multi.map(x => `<button class="pill ${(o[op.k] || op.d).includes(x) ? 'on' : ''}" data-optm="${op.k}" data-v="${esc(x)}">${esc(x)}</button>`).join('') : op.v.map(x => `<button class="pill ${(o[op.k] ?? op.d) === x ? 'on' : ''}" data-opt="${op.k}" data-v="${esc(JSON.stringify(x))}">${esc(op.f ? op.f(x) : String(x))}</button>`).join('')}</div></div>`).join('')}
    <div class="sheet-alt">${
      !app.isHost
        ? `<button class="btn big" data-ui="suggest">Bunu oynayalım</button>`
        : eksik > 0 && !botla && !tekBasina
          ? `<p class="warn center">En az ${G.min} oyuncu gerekli, şu an ${n} kişi var.</p><button class="btn big" disabled>Başlat</button>`
          : `<button class="btn big" data-ui="startsel" data-bot="${botla ? eksik : 0}">${ui('play')} ${botla ? `${eksik} bilgisayar ekle ve başlat` : 'Başlat'}</button>`
    }</div>`,
  );
}
export const gecePenceresi = () =>
  alttan(
    'gece',
    `<div class="sheet-bas"><h3>Oyun Gecesi</h3><button class="ib" data-ui="gece" aria-label="Kapat">${ui('kapat')}</button></div>
    <p class="muted">Çark sırayla oyun seçer, puanlar birikir. Sonunda şampiyon belli olur, ödül ve ceza kartları açılır.</p>
    <h5>Kaç oyun?</h5><div class="haplar">${[3, 5, 7, 10].map(x => `<button class="pill ${x === app.ui.nightN ? 'on' : ''}" data-gece="${x}">${x}</button>`).join('')}</div>
    <div class="sheet-alt"><button class="btn big" data-ui="night">${ui('wheel')} Geceyi başlat</button></div>`,
  );

function puanTablosu(S, tot, ad) {
  const r = ranking(Object.fromEntries(S.order.filter(p => S.players[p]).map(p => [p, tot?.[p] || 0])));
  if (!r.some(x => x[1])) return '';
  return `<section class="card tablo"><h4>${ad}</h4>${r
    .map(
      ([p, s, sira]) =>
        `<div class="tsat ${p === me.pid ? 'ben' : ''}" data-k="${p}"><b class="tsira s${sira}">${sira + 1}</b><span class="tav jeton" style="--c:${S.players[p].color}">${S.players[p].av}</span><span class="tad">${esc(S.players[p].name)}</span><b class="tpuan" data-say="${s}">${sayi(s)}</b></div>`,
    )
    .join('')}</section>`;
}

/* ───────── çark ───────── */
export function cark(S) {
  const w = S.night?.wheel,
    oynanan = S.night.played.length;
  const pool =
    w?.pool ||
    Object.values(GAMES)
      .filter(G => !G.long && !G.tool && !S.night.played.includes(G.id) && activeIds(S).length >= G.min)
      .map(G => G.id)
      .slice(0, 12);
  const n = pool.length,
    ri = w ? pool.indexOf(w.result) : -1,
    rot = w ? 360 * 6 - (ri * 360) / n - 180 / n : 0;
  let h = `<div class="cark-ekran"><h2>Oyun Gecesi<small>${w ? '' : `Kalan oyun: ${S.night.count - oynanan}`}</small></h2>
    <div class="wheel-wrap"><div class="pointer" aria-hidden="true"></div><i class="uc u-cark-cerceve cark-cerceve"></i><i class="uc u-cark-gobek cark-gobek"></i><div class="wheel ${w ? 'spin' : ''}" style="--rot:${rot}deg;--n:${n}">${pool.map((id, i) => `<div class="seg" style="--i:${i}"><span>${gicon(id)}</span></div>`).join('')}</div></div>`;
  if (w) h += `<div class="cark-sonuc"><span class="gi">${gicon(w.result)}</span><b>${GAMES[w.result].name}</b></div>`;
  else
    h += app.isHost
      ? `<button class="btn big" ${A_({ t: 'spin' })}>Çarkı çevir</button>`
      : '<p class="center muted">Oda sahibi çarkı çevirecek.</p>';
  h += puanTablosu(S, S.night.tot, 'Gecenin puanları');
  if (app.isHost && !w) h += `<button class="btn ghost" ${A_({ t: 'lobby' })}>Geceyi bitir</button>`;
  return h + '</div>';
}

/* ───────── sonuç ───────── */
export function sonuc(S) {
  const L = S.last,
    r = ranking(L.raw).filter(([p]) => S.players[p]),
    uc = r.slice(0, 3),
    ben = r.find(([p]) => p === me.pid),
    kazandim = L.winners.includes(me.pid);
  const duz = [uc[1], uc[0], uc[2]];
  let h = `<div class="sonuc"><h2 class="sonuc-bas ${kazandim ? 'kupali' : ''}">${kazandim ? '<i class="uc u-s-kupa"></i>Kazandın!' : ben ? esc(L.title) || 'Oyun bitti' : esc(L.title) || 'Oyun bitti'}${L.note ? `<small>${esc(L.note)}</small>` : ''}</h2>
    <div class="podium">${duz
      .map(x =>
        x
          ? `<div class="pd p${x[2]}" data-k="pd${x[0]}"><span class="pd-av jeton" style="--c:${S.players[x[0]].color}">${S.players[x[0]].av}${x[2] === 0 ? `<u>👑</u>` : ''}</span><b>${esc(S.players[x[0]].name)}</b><i><u class="uc u-md-${x[2] + 1}" role="img" aria-label="${x[2] + 1}. sıra"></u></i></div>`
          : '<div class="pd bos"></div>',
      )
      .join('')}</div>`;
  if (L.surprise) h += `<div class="card center surprise">${L.surprise.em} ${esc(L.surprise.text)}</div>`;
  if (S.streak?.n >= 2 && S.players[S.streak.pid])
    h += `<p class="streak">🔥 ${esc(S.players[S.streak.pid].name)} üst üste ${S.streak.n}. kez kazandı</p>`;
  const tot = S.night ? S.night.tot : S.tot;
  h += `<section class="card tablo"><div class="tsat tbas"><span></span><span></span><span>Oyuncu</span><small>Oyun</small><small>Kazanç</small><small>${S.night ? 'Gece' : 'Toplam'}</small></div>${r
    .map(
      ([p, s, sira]) =>
        `<div class="tsat dokum ${p === me.pid ? 'ben' : ''}" data-k="${p}"><b class="tsira s${sira}">${sira + 1}</b><span class="tav jeton" style="--c:${S.players[p].color}">${S.players[p].av}</span><span class="tad">${esc(S.players[p].name)}</span><span>${sayi(s)}</span><b class="tart">+${L.pts[p] ?? 0}</b><b class="tpuan" data-say="${tot[p] || 0}" data-once="${(tot[p] || 0) - (L.pts[p] ?? 0)}">${sayi(tot[p] || 0)}</b></div>`,
    )
    .join('')}</section>`;
  if (app.role === 'player') {
    const hak = buradakiler(S),
      isteyen = S.oy ? hak.filter(p => S.oy.ev[p]) : [],
      benIstedim = !!S.oy?.ev[me.pid];
    const isteyenler = isteyen.length
      ? `<span class="isteyen">${isteyen.map(p => S.players[p].av).join('')}</span>`
      : '';
    const dugme = (k, ad, sinif) =>
      `<button class="btn ${sinif}" data-ui="oy" data-oy="${k}" ${benIstedim && S.oy.k === k ? 'disabled' : ''}>${ad}${S.oy?.k === k ? isteyenler : ''}</button>`;
    h += `<div class="alt">${
      S.night
        ? dugme('devam', S.night.played.length >= S.night.count ? 'Gecenin sonucu' : 'Sıradaki oyun', 'big')
        : dugme('tekrar', 'Tekrar oyna', 'big') + dugme('devam', 'Lobiye dön', 'ghost')
    }${benIstedim ? `<small class="center muted">Diğerleri bekleniyor: ${isteyen.length}/${Math.floor(hak.length / 2) + 1}</small>` : ''}</div>`;
  }
  return h + '</div>';
}

export function geceSonu(S) {
  const E = S.night.end,
    sam = E.ranks[0]?.[0];
  const kart = (tur, simge, ad, x) =>
    x
      ? `<button class="acilir ${tur}" data-flip><span class="on">${simge}<small>${ad}</small><b>${esc(S.players[x.pid]?.name || '')}</b><em>Dokun, aç</em></span><span class="arka">${esc(x.card)}</span></button>`
      : '';
  return `<div class="sonuc"><h2 class="sonuc-bas">Gecenin şampiyonu</h2><div class="sampiyon"><span class="pd-av jeton" style="--c:${S.players[sam]?.color || '#e0a100'}">${S.players[sam]?.av || '🏆'}<u>👑</u></span><b>${esc(S.players[sam]?.name || '')}</b></div>
    <div class="acilirlar">${kart('odul', '🎁', 'Ödül kartı', E.odul)}${kart('ceza', '😈', 'Ceza kartı', E.ceza)}</div>
    ${puanTablosu(S, S.night.tot, 'Gece sıralaması')}
    ${app.isHost ? `<div class="alt"><button class="btn big" ${A_({ t: 'lobby' })}>Lobiye dön</button></div>` : ''}</div>`;
}
