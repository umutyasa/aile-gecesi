// Veritabanı kurallarının denemesi: yetkisiz her işlem engellenmeli, oyunun kendi işlemleri çalışmalı.
// Varsayılan: hızlı kural yorumlayıcısı. RESMI=localhost:9000 verilirse aynı liste Firebase'in kendi
// veritabanı öykünücüsünde denenir (GitHub Actions'ta her gönderimde çalışır).
import { createRequire } from 'node:module';
import { kurallar } from '../araclar/kurallar.mjs';
const targaryen = createRequire(import.meta.url)('targaryen');

const SA = 36e5;
const t0 = Date.now();
const ozetP = 'a'.repeat(64);
const veri = {
  ag: {
    canli: {
      ayar: { pin: ozetP, pinVar: true, acik: { kodlar: { a: { h: 'x' } } } },
      gelistirici: { dev: ozetP, eskiDev: 'b'.repeat(64) },
      deneme: { yanlis: { h: 'c'.repeat(64), t: t0 - 5000 }, dogru: { h: ozetP, t: t0 - 5000 } },
      gecmis: { g1: { oda: '1234', oyun: 'xox', ps: 'A, B', t: 1 } },
      oda: {
        1234: {
          meta: { kur: t0 - SA, son: t0 - 5000, ver: '2.0.0', ev: { u: 'ev', n: 1 } },
          ozet: '{}',
          uye: { ev: { r: 'o', t: 1 }, ali: { r: 'o', t: 1 }, veli: { r: 'o', t: 1 }, tv: { r: 'e', t: 1 } },
          var: { ev: 1, ali: 1 },
          ekranlar: { tv: 1 },
          yasak: { atilan: t0 - 1000 },
          tam: '{"gizli":"el"}',
          gor: { ev: '{}', ali: '{}', veli: '{}', tv: '{}' },
          chat: { c1: { u: 'ali', m: 'selam', t: 1 } },
          gelen: { g1: { u: 'ali', a: '{}', t: 1 } },
          cizer: 'ali',
          cizgi: { z1: { i: 'a', c: '#111111', w: 5, p: 'aa' } },
          ses: { ev: { m: 0, t: 1 }, ali: { m: 0, t: 1 } },
          rtc: { ali: { m1: { f: 'ev', d: '{}' } } },
        },
        // sahibi kopmuş oda
        2000: {
          meta: { kur: t0 - SA, son: t0 - 9000, ver: '2.0.0', ev: { u: 'ev', n: 3 } },
          uye: { ev: { r: 'o', t: 1 }, ali: { r: 'o', t: 1 }, tv: { r: 'e', t: 1 } },
          var: { ali: 1 },
          tam: '{}',
        },
        // telefonu kilitlenmiş sahip: bağlı görünüyor ama ses vermiyor
        3000: {
          meta: { kur: t0 - SA, son: t0 - 60000, ver: '2.0.0', ev: { u: 'ev', n: 1 } },
          uye: { ev: { r: 'o', t: 1 }, ali: { r: 'o', t: 1 } },
          var: { ev: 1, ali: 1 },
        },
        // herkesin ayrıldığı oda
        4000: {
          meta: { kur: t0 - SA, son: t0 - 9000, ver: '2.0.0', ev: { u: 'ev', n: 1 } },
          uye: { ev: { r: 'o', t: 1 }, tv: { r: 'e', t: 1 } },
          ekranlar: { tv: 1 },
          tam: '{}',
        },
        // unutulmuş oda
        5000: { meta: { kur: 1, son: t0 - 19 * SA, ver: '2.0.0', ev: { u: 'ev', n: 1 } }, tam: '{}' },
        6000: {
          meta: { kur: 1, son: t0, ver: '2.0.0', kilit: true, ev: { u: 'ev', n: 1 } },
          uye: { ali: { r: 'o', t: 1 } },
        },
      },
    },
  },
  rooms: { 1234: { meta: { created: 1, host: 'p1' }, state: '{}' } },
  config: { devpin: 'x' },
  logs: { l1: { at: 1 } },
};
const TS = { '.sv': 'timestamp' };
const O = '/ag/canli/oda/1234';
const degis = f => {
  const v = structuredClone(veri);
  f(v);
  return v;
};
const liste = [];
/** Verilen veritabanı hâlinde yapılacak işlemler. saat: işlemin yapıldığı an (yalnız yorumlayıcıda) */
const ile = (v, saat = t0) => ({
  oku: (u, p) => ({ v, saat, u, p, tur: 'oku' }),
  yaz: (u, p, d) => ({ v, saat, u, p, d, tur: 'yaz' }),
  cok: (u, p, d) => ({ v, saat, u, p, d, tur: 'cok' }),
});
const { oku, yaz, cok } = ile(veri);
const yasak = (ad, ...is) => is.forEach(x => liste.push([ad, false, x]));
const izin = (ad, ...is) => is.forEach(x => liste.push([ad, true, x]));

/* ── Denetimde açık çıkan işlemler (yabancı, girişsiz ve odadaki oyuncu gözünden) ── */
for (const [kim, u] of [
  ['girişsiz', null],
  ['yabancı', 'yabanci'],
]) {
  yasak(`${kim}: odaları listeleme`, oku(u, '/ag/canli/oda'));
  yasak(`${kim}: oyunun tamamını okuma`, oku(u, `${O}/tam`));
  yasak(`${kim}: başkasının elini okuma`, oku(u, `${O}/gor/ali`));
  yasak(`${kim}: oyunu değiştirme`, yaz(u, `${O}/tam`, '{}'));
  yasak(`${kim}: odayı silme`, yaz(u, O, null));
  yasak(`${kim}: ev sahipliğini alma`, yaz(u, `${O}/meta/ev`, { u: u || 'x', n: 2 }));
  yasak(`${kim}: hamle gönderme`, yaz(u, `${O}/gelen/x`, { u: u || 'x', a: '{}', t: TS }));
  yasak(`${kim}: başkası adına hamle`, yaz(u, `${O}/gelen/x`, { u: 'ali', a: '{}', t: TS }));
  yasak(`${kim}: efekt yazma`, yaz(u, `${O}/fx`, 'x'));
  yasak(`${kim}: bağlantı kaydını silme`, yaz(u, `${O}/var/ali`, null));
  yasak(`${kim}: ses sinyali yazma`, yaz(u, `${O}/rtc/ali/x`, { f: u || 'x', d: '{}' }));
  yasak(`${kim}: ses sinyali okuma`, oku(u, `${O}/rtc/ali`));
  yasak(`${kim}: sesli listeye gizlice girme`, yaz(u, `${O}/ses/${u || 'x'}`, { m: 0, t: TS }));
  yasak(`${kim}: kendini üye yazma`, yaz(u, `${O}/uye/${u || 'x'}`, { r: 'o', t: 1 }));
  yasak(`${kim}: sohbet yazma`, yaz(u, `${O}/chat/x`, { u: u || 'x', m: 'a', t: TS }));
  yasak(`${kim}: sohbet okuma`, oku(u, `${O}/chat`));
  yasak(`${kim}: PIN özetini okuma`, oku(u, '/ag/canli/ayar/pin'));
  yasak(`${kim}: PIN özetini değiştirme`, yaz(u, '/ag/canli/ayar/pin', 'd'.repeat(64)));
  yasak(`${kim}: sürpriz ve kod listesini değiştirme`, yaz(u, '/ag/canli/ayar/acik/kodlar', null));
  yasak(`${kim}: geçmişi okuma`, oku(u, '/ag/canli/gecmis'));
  yasak(`${kim}: sahte geçmiş kaydı`, yaz(u, '/ag/canli/gecmis/x', { oda: '1234', oyun: 'xox', ps: 'A', t: TS }));
  yasak(`${kim}: geçmiş silme`, yaz(u, '/ag/canli/gecmis/g1', null));
  yasak(`${kim}: geliştirici komutu`, yaz(u, `${O}/dev/x`, { u: u || 'x', a: '{}' }));
  yasak(`${kim}: eski sürüm verisini toptan silme`, yaz(u, '/rooms', null));
  yasak(`${kim}: eski sürümü kapatma`, yaz(u, '/ag/canli/ayar/eskiKapali', true));
  yasak(`${kim}: başka ortam adı açma`, yaz(u, '/ag/baska/x', 1));
  yasak(`${kim}: kural dışı yol`, yaz(u, '/baska', 1));
  yasak(`${kim}: kurulum işaretine yazma`, yaz(u, '/ag/kural1', 1));
  izin(`${kim}: kurulum işaretini okuma`, oku(u, '/ag/kural1'));
}
yasak('girişsiz: oda var mı bakma', oku(null, `${O}/meta`));
yasak(
  'girişsiz: oda kurma',
  yaz(null, '/ag/canli/oda/7777/meta', { kur: TS, son: TS, ver: '2.0.0', ev: { u: 'x', n: 1 } }),
);
yasak('dev boy oda yazma', yaz('ev', `${O}/tam`, 'a'.repeat(400001)));
yasak(
  'kod dışı oda adı',
  yaz('ali', '/ag/canli/oda/abcd/meta', { kur: TS, son: TS, ver: '2.0.0', ev: { u: 'ali', n: 1 } }),
);
yasak(
  'başkası adına oda kurma',
  yaz('ali', '/ag/canli/oda/7777/meta', { kur: TS, son: TS, ver: '2.0.0', ev: { u: 'veli', n: 1 } }),
);

/* ── Odadaki oyuncu da sınırlı ── */
yasak('oyuncu: oyunun tamamını okuma', oku('ali', `${O}/tam`));
yasak('oyuncu: başkasının görünümünü okuma', oku('ali', `${O}/gor/veli`));
yasak('oyuncu: görünümünü değiştirme', yaz('ali', `${O}/gor/ali`, '{}'));
yasak('oyuncu: başkası adına hamle', yaz('ali', `${O}/gelen/x`, { u: 'veli', a: '{}', t: TS }));
yasak('oyuncu: hamleleri okuma', oku('ali', `${O}/gelen`));
yasak('oyuncu: çok uzun hamle', yaz('ali', `${O}/gelen/x`, { u: 'ali', a: 'a'.repeat(4001), t: TS }));
yasak('oyuncu: başkası adına sohbet', yaz('ali', `${O}/chat/x`, { u: 'veli', m: 'a', t: TS }));
yasak('oyuncu: 121 karakter sohbet', yaz('ali', `${O}/chat/x`, { u: 'ali', m: 'a'.repeat(121), t: TS }));
yasak('oyuncu: sohbete fazladan alan', yaz('ali', `${O}/chat/x`, { u: 'ali', m: 'a', t: TS, av: '<img>' }));
yasak('oyuncu: başkası adına tepki', yaz('ali', `${O}/tepki/veli`, { e: '😂', t: TS }));
yasak('oyuncu: uzun tepki', yaz('ali', `${O}/tepki/ali`, { e: 'x'.repeat(13), t: TS }));
yasak('oyuncu: bağlı ev sahibinin yerine geçme', yaz('ali', `${O}/meta/ev`, { u: 'ali', n: 2 }));
yasak('oyuncu: başkasını odadan atma', yaz('ali', `${O}/uye/veli`, null));
yasak('oyuncu: başkasını bağlı değil gösterme', yaz('ali', `${O}/var/ev`, null));
yasak('ortak ekran: oyuncu gibi bağlı görünme', yaz('tv', `${O}/var/tv`, TS));
izin('ortak ekran: bağlıyım', yaz('tv', `${O}/ekranlar/tv`, TS));
yasak('oyuncu: üye listesini okuma', oku('ali', `${O}/uye`));
yasak('oyuncu: geliştirici komutu', yaz('ali', `${O}/dev/x`, { u: 'ali', a: '{}' }));
yasak('ses listesinde olmayan oyuncu: sinyal yazma', yaz('veli', `${O}/rtc/ali/x`, { f: 'veli', d: '{}' }));
yasak('oyuncu: sahte kimlikle ses sinyali', yaz('ali', `${O}/rtc/ev/x`, { f: 'veli', d: '{}' }));
yasak('oyuncu: başkasını sesten düşürme', yaz('ali', `${O}/ses/ev`, null));
yasak('ortak ekran: sese katılma', yaz('tv', `${O}/ses/tv`, { m: 0, t: TS }));
yasak('ortak ekran: ses listesini okuma', oku('tv', `${O}/ses`));
yasak('çizmeyen oyuncu: çizgi yazma', yaz('veli', `${O}/cizgi/x`, { i: 'a', c: '#111111', w: 5, p: 'aa' }));
yasak('çizen: renge metin sokma', yaz('ali', `${O}/cizgi/x`, { i: 'a', c: 'red;x', w: 5, p: 'aa' }));
yasak('atılan oyuncu: hemen geri girme', yaz('atilan', `${O}/istek/atilan`, { a: '{}', t: TS }));
yasak('kilitli odaya girme', yaz('yabanci', '/ag/canli/oda/6000/istek/yabanci', { a: '{}', t: TS }));
yasak('başkası adına katılma isteği', yaz('yabanci', `${O}/istek/ali`, { a: '{}', t: TS }));
yasak('olmayan odaya katılma isteği', yaz('yabanci', '/ag/canli/oda/7777/istek/yabanci', { a: '{}', t: TS }));
yasak('ev sahibi başkası adına oda devri uydurma', yaz('ev', `${O}/meta/ev`, { u: 'yabanci', n: 2 }));
yasak('sıra numarası atlayarak devralma', yaz('ali', '/ag/canli/oda/2000/meta/ev', { u: 'ali', n: 9 }));
yasak('ortak ekran: ev sahibi olma', yaz('tv', '/ag/canli/oda/2000/meta/ev', { u: 'tv', n: 4 }));
yasak('yabancı: sahibi kopan odayı alma', yaz('yabanci', '/ag/canli/oda/2000/meta/ev', { u: 'yabanci', n: 4 }));

/* ── Geliştirici kilidi ── */
yasak('yanlış PIN denemesiyle yetki', yaz('yanlis', '/ag/canli/gelistirici/yanlis', 'c'.repeat(64)));
yasak('denemesiz doğrudan yetki', yaz('ali', '/ag/canli/gelistirici/ali', ozetP));
yasak(
  '3 saniyeden sık PIN denemesi',
  ile({ ag: { canli: { ayar: { pin: ozetP }, deneme: { x: { h: 'c'.repeat(64), t: t0 - 1000 } } } } }).yaz(
    'x',
    '/ag/canli/deneme/x',
    { h: 'd'.repeat(64), t: TS },
  ),
);
yasak('eski PIN ile yetkili cihaz: oda listesi', oku('eskiDev', '/ag/canli/oda'));
yasak('başkasının yetki kaydını okuma', oku('ali', '/ag/canli/gelistirici/dev'));
yasak('PIN yokken yetki', ile({}).oku('x', '/ag/canli/oda'));
izin('PIN denemesi', yaz('ali', '/ag/canli/deneme/ali', { h: 'd'.repeat(64), t: TS }));
izin('doğru PIN ile yetki', yaz('dogru', '/ag/canli/gelistirici/dogru', ozetP));
izin('ilk PIN belirleme', ile({}).cok('x', '/ag/canli/ayar', { pin: ozetP, pinVar: true }));
yasak('kısa PIN özeti', ile({}).cok('x', '/ag/canli/ayar', { pin: '1234', pinVar: true }));
izin('geliştirici: PIN değiştirme', cok('dev', '/ag/canli/ayar', { pin: 'e'.repeat(64), pinVar: true }));
izin('geliştirici: oda listesi', oku('dev', '/ag/canli/oda'));
izin('geliştirici: oyunun tamamı', oku('dev', `${O}/tam`));
izin('geliştirici: komut', yaz('dev', `${O}/dev/x`, { u: 'dev', a: '{"op":"lobby"}' }));
izin('geliştirici: sürpriz ekleme', yaz('dev', '/ag/canli/ayar/acik/olaylar/x', { text: 'a' }));
izin('geliştirici: geçmiş okuma', oku('dev', '/ag/canli/gecmis'));
izin('geliştirici: geçmişi silme', yaz('dev', '/ag/canli/gecmis', null));
izin('geliştirici: unutulan odayı silme', yaz('dev', '/ag/canli/oda/2000', null));
izin('geliştirici: eski sürümü kapatma', yaz('dev', '/ag/canli/ayar/eskiKapali', true));
izin('geliştirici: eski odaları silme', yaz('dev', '/rooms', null));
izin('geliştirici: eski geçmişi silme', yaz('dev', '/logs', null));
izin('geliştirici: eski ayarları silme', yaz('dev', '/config', null));
yasak('geliştirici: PIN özetini okuma', oku('dev', '/ag/canli/ayar/pin'));

/* ── Oyunun kendi işlemleri ── */
izin('oda var mı bakma', oku('yabanci', `${O}/meta`));
izin(
  'oda kurma',
  yaz('yabanci', '/ag/canli/oda/7777/meta', { kur: TS, son: TS, ver: '2.0.0', ev: { u: 'yabanci', n: 1 } }),
);
izin('unutulmuş odayı silip yenisini kurma', yaz('yabanci', '/ag/canli/oda/5000', null));
yasak(
  'kullanımdaki odanın üstüne kurma',
  yaz('yabanci', `${O}/meta`, { kur: TS, son: TS, ver: '2.0.0', ev: { u: 'yabanci', n: 1 } }),
);
izin('katılma isteği', yaz('yabanci', `${O}/istek/yabanci`, { a: '{"t":"join"}', t: TS }));
izin(
  'atılan, 2 dk sonra',
  ile(degis(v => (v.ag.canli.oda[1234].yasak.atilan = t0 - 130000))).yaz('atilan', `${O}/istek/atilan`, {
    a: '{}',
    t: TS,
  }),
);
izin('ev sahibi: istekleri okuma', oku('ev', `${O}/istek`));
izin(
  'ev sahibi: oyuncu kabulü ve yayın (tek seferde)',
  cok('ev', O, {
    'uye/yabanci': { r: 'o', t: TS },
    'istek/yabanci': null,
    tam: '{}',
    'gor/yabanci': '{}',
    'gor/ali': '{}',
    fx: '[]',
    ozet: '{}',
    'meta/son': TS,
  }),
);
izin('ev sahibi: hamleleri okuma', oku('ev', `${O}/gelen`));
izin('ev sahibi: hamleyi silme', yaz('ev', `${O}/gelen/g1`, null));
izin(
  'ev sahibi: oyuncu çıkarma',
  cok('ev', O, { 'uye/ali': null, 'gor/ali': null, 'var/ali': null, 'ses/ali': null, 'yasak/ali': TS }),
);
izin('ev sahibi: odayı devretme (son yayınla birlikte)', cok('ev', O, { 'meta/ev': { u: 'ali', n: 2 }, tam: '{}' }));
izin('ev sahibi: odayı silme', yaz('ev', O, null));
izin(
  'ev sahibi: geçmiş kaydı',
  yaz('ev', '/ag/canli/gecmis/x', { oda: '1234', oyun: 'xox', ps: 'A, B', kz: 'A', t: TS }),
);
izin('oyuncu: kendi görünümü', oku('ali', `${O}/gor/ali`));
izin('oyuncu: üyeliğini okuma', oku('ali', `${O}/uye/ali`));
izin('henüz üye değil: kendi üyeliğini bekleme', oku('yabanci', `${O}/uye/yabanci`));
izin('oyuncu: hamle', yaz('ali', `${O}/gelen/x`, { u: 'ali', a: '{"t":"g"}', t: TS }));
izin('oyuncu: bağlıyım', yaz('ali', `${O}/var/ali`, TS));
izin('oyuncu: sohbet', yaz('ali', `${O}/chat/x`, { u: 'ali', m: 'merhaba', t: TS }));
izin('oyuncu: tepki', yaz('ali', `${O}/tepki/ali`, { e: '😂', t: TS }));
izin('oyuncu: sesli tepki', yaz('ali', `${O}/tepki/ali`, { e: '👏', s: 'alkis', t: TS }));
izin('oyuncu: oyun önerme', yaz('ali', `${O}/tepki/ali`, { e: '🙋', o: 'okey', t: TS }));
izin('oyuncu: odadan ayrılma', cok('ali', O, { 'uye/ali': null, 'var/ali': null }));
izin('çizen: çizgi', yaz('ali', `${O}/cizgi/x`, { i: 'a', c: '#111111', w: 5, p: 'aabb' }));
izin('çizen: temizleme', yaz('ali', `${O}/cizgi`, null));
izin('ses: katılma', yaz('veli', `${O}/ses/veli`, { m: 0, t: TS }));
izin('ses: katılanlar arası sinyal', yaz('ali', `${O}/rtc/ev/x`, { f: 'ali', d: '{}' }));
izin('ses: kendi sinyalini okuyup silme', oku('ali', `${O}/rtc/ali`), yaz('ali', `${O}/rtc/ali/m1`, null));
izin('ortak ekran: kendi görünümü', oku('tv', `${O}/gor/tv`));
izin('sahibi kopan odayı oyuncunun devralması', yaz('ali', '/ag/canli/oda/2000/meta/ev', { u: 'ali', n: 4 }));
izin('ses vermeyen sahibin yerine geçme', yaz('ali', '/ag/canli/oda/3000/meta/ev', { u: 'ali', n: 2 }));
izin(
  'herkesin ayrıldığı odayı yeni gelenin alması',
  yaz('yabanci', '/ag/canli/oda/4000/meta/ev', { u: 'yabanci', n: 2 }),
);
{
  // devralma sonrası eski sahip hiçbir şey yazamaz
  const devirli = ile(degis(v => (v.ag.canli.oda[2000].meta.ev = { u: 'ali', n: 4 })));
  yasak('eski sahip: devirden sonra yayın', devirli.yaz('ev', '/ag/canli/oda/2000/tam', '{}'));
  izin('yeni sahip: tamamı okuma', devirli.oku('ali', '/ag/canli/oda/2000/tam'));
}

/* ── Eski sürüm (v1.11) kapatılana kadar çalışır, sonra tamamen kapanır ── */
izin('eski sürüm: açıkken oda okuma', oku(null, '/rooms/1234/state'));
izin('eski sürüm: açıkken hamle', yaz(null, '/rooms/1234/inbox/x', { pid: 'p', a: { t: 'join' } }));
{
  const kapali = ile(degis(v => (v.ag.canli.ayar.eskiKapali = true)));
  for (const p of ['/rooms', '/rooms/1234/state', '/config', '/logs', '/aile/ailem'])
    yasak(`eski sürüm kapalı: ${p} okuma`, kapali.oku(null, p));
  for (const [p, x] of [
    ['/rooms/1234', null],
    ['/config/events', null],
    ['/logs/x', 1],
    ['/aile/ailem', 1],
    ['/config/devpin', 'x'],
  ])
    yasak(`eski sürüm kapalı: ${p} yazma`, kapali.yaz('ali', p, x));
}

/* ── Çalıştırma ── */
const yorumla = ({ v, saat, u, p, d, tur }) => {
  const k = targaryen.database(kurallar, v, saat).as(u ? { uid: u } : null);
  return (tur === 'oku' ? k.read(p) : tur === 'yaz' ? k.write(p, d, null, saat) : k.update(p, d, saat)).allowed;
};
const RESMI = process.env.RESMI;
const adres = (p, ek) => `http://${RESMI}${p}.json?ns=demo-aile-default-rtdb${ek}`;
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const belirtec = u =>
  `${b64({ alg: 'none', type: 'JWT' })}.${b64({ sub: u, user_id: u, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600, aud: 'demo-aile', iss: 'https://securetoken.google.com/demo-aile', firebase: { sign_in_provider: 'anonymous', identities: {} } })}.`;
let yuklu = null;
async function resmi({ v, u, p, d, tur }) {
  if (yuklu !== v || tur !== 'oku') {
    const r = await fetch(adres('/', ''), {
      method: 'PUT',
      headers: { authorization: 'Bearer owner' },
      body: JSON.stringify(v),
    });
    if (!r.ok) throw new Error('veri yüklenemedi: ' + (await r.text()));
    yuklu = tur === 'oku' ? v : null;
  }
  const r = await fetch(adres(p, u ? '&auth=' + belirtec(u) : ''), {
    method: { oku: 'GET', yaz: d === null ? 'DELETE' : 'PUT', cok: 'PATCH' }[tur],
    body: tur === 'oku' || d === null ? undefined : JSON.stringify(d),
  });
  const y = await r.text();
  if (!r.ok && !/permission.denied/i.test(y)) throw new Error(`${tur} ${p}: ${r.status} ${y}`);
  return r.ok;
}
let kirmizi = 0;
for (const [ad, beklenen, is] of liste) {
  const sonuc = RESMI ? await resmi(is) : yorumla(is);
  if (sonuc === beklenen) continue;
  kirmizi++;
  console.log(`KIRMIZI  ${ad}: ${sonuc ? 'izin verildi' : 'engellendi'}`);
}
console.log(
  `kurallar (${RESMI ? 'Firebase öykünücüsü' : 'yorumlayıcı'}): ${liste.length} işlem denendi, ${kirmizi} kırmızı`,
);
if (kirmizi) process.exit(1);
