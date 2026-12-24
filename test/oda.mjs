// Birden çok telefon, gerçek Firebase SDK'sı ve gerçek kurallarla: kurma, katılma, kopma, devir, atılma, ortak ekran, güvenlik.
import { site, tarayici, telefon, bekle } from './yardimci/site.mjs';
import { rtdb } from './yardimci/rtdb.mjs';
import { grup, dogru, bitir } from './yardimci/dene.mjs';

const srv = await rtdb({ saatFarki: 7000 }); // sunucu saati telefonlardan 7 sn ileri: süreler yine doğru olmalı
const w = await site({ ek: 'ws://localhost:*' });
const b = await tarayici();
const hatalar = [];
const kimlik = ad =>
  ad
    .normalize('NFD')
    .replace(/[^a-zA-Z]/g, '')
    .toLowerCase()
    .padEnd(28, 'x');
const tel = async (ad, sec = {}) =>
  telefon(b, w.adres, {
    ad,
    q: `deneme&sunucu=${await srv.hat(ad)}&kimlik=${kimlik(ad)}${sec.ek || ''}`,
    hatalar,
    ...sec,
  });
const D = 'ag/deneme/oda/';
const st = (p, f) => p.evaluate(`(() => { const app = window.__app, S = app.S; return (${f}); })()`);
const olur = (p, f, ms) => bekle(p, `(() => { const app = window.__app, S = app.S; return !!(${f}); })()`, null, ms);
const katil = async (p, kod) => {
  await p.fill('input[name=c]', kod);
  await p.click('form[data-join] button');
};
/** Sayfanın içinden, uygulamanın kendi bağlantısıyla doğrudan veritabanı işlemi (kurcalanmış uygulama gibi) */
const saldirilar = [];
const saldir = (p, f, arg) => (
  saldirilar.push(arg),
  p.evaluate(`(async () => {
    const { db } = await import('/js/db.js');
    try {
      const v = await Promise.race([(${f})(db, ${JSON.stringify(arg)}), new Promise((_, r) => setTimeout(() => r(new Error('süre')), 4000))]);
      return ['oldu', v];
    } catch (e) {
      return ['engellendi', String(e.message || e).slice(0, 80)];
    }
  })()`)
);
const id = p => pidler.get(p);
const pidler = new Map();

/* ───────── */ grup('Kurma ve katılma');
const A = await tel('Umut');
await A.evaluate(() => [1, 2, 3].forEach(() => document.querySelector('[data-ui=create]').click()));
dogru('oda kuruldu', await olur(A, `S?.phase === 'lobby' && app.isHost`));
dogru(
  'üç kez dokunmak tek oda açtı',
  Object.keys(srv.oku('ag/deneme/oda')).length === 1,
  Object.keys(srv.oku('ag/deneme/oda')),
);
const kod = await st(A, 'app.code');
const B = await tel('Ömer'),
  C = await tel('Ayşe');
await katil(B, kod);
await katil(C, kod);
dogru(
  'üç kişi birbirini görüyor',
  (await olur(B, 'S?.order.length === 3')) &&
    (await olur(C, 'S?.order.length === 3')) &&
    (await olur(A, 'S?.order.length === 3')),
);
for (const p of [A, B, C]) pidler.set(p, await st(p, 'app.me.pid'));
dogru(
  'adlar doğru',
  (await st(C, 'S.order.map(p => S.players[p].name).join()')) === 'Umut,Ömer,Ayşe',
  await st(C, 'S.order.map(p => S.players[p].name).join()'),
);
dogru('kimse kopuk görünmüyor', await olur(C, 'S.order.every(p => !S.players[p].off)'));

/* ───────── */ grup('Gizli bilgi ve hamle');
await A.click('[data-game=batak]');
await A.click('[data-ui=startsel]');
dogru('Batak herkeste başladı', (await olur(B, `S.phase === 'game'`)) && (await olur(C, `S.phase === 'game'`)));
const eller = p =>
  st(p, 'Object.fromEntries(Object.entries(S.g.tabs[0].hands).map(([k, h]) => [k, h.filter(Boolean).length]))');
for (const [ad, p] of [
  ['ev sahibi', A],
  ['oyuncu B', B],
  ['oyuncu C', C],
]) {
  const e = await eller(p);
  dogru(
    `${ad} yalnız kendi elini görüyor`,
    Object.entries(e).every(([k, n]) => (k === id(p) ? n === 17 : n === 0)),
    e,
  );
}
dogru(
  'oyunun tamamı yalnız ev sahibinde',
  (await st(A, '!!app.T')) && !(await st(B, '!!app.T')) && !(await st(C, '!!app.T')),
);
await A.waitForTimeout(3000);
const ihale = async () => {
  for (const p of [A, B, C]) {
    const d = p.locator('.bidrow .btn.ghost');
    if (await d.count())
      return void (await d
        .first()
        .click()
        .catch(() => {}));
  }
};
for (let i = 0; i < 12 && (await st(A, 'S.g.tabs[0].phase')) === 'bid'; i++) {
  await ihale();
  await A.waitForTimeout(250);
}
for (const p of [A, B, C]) {
  const d = p.locator('main.room .card.center .btn');
  if ((await st(p, 'S.g.tabs[0].phase')) === 'koz' && (await d.count())) await d.first().click();
}
dogru('herkes kendi telefonundan ihale verdi, oyun ilerledi', await olur(C, `S.g.tabs[0].phase === 'play'`));
const oyna = async () => {
  for (const p of [A, B, C]) {
    const k = p.locator('.hand [data-a*=\'"play"\']');
    if (await k.count().catch(() => 0)) {
      await k
        .first()
        .click({ timeout: 1500 })
        .catch(() => {});
      return p;
    }
  }
};
const atilan = p => st(p, 'Object.values(S.g.tabs[0].hands).reduce((n, h) => n + h.length, 0)');
const once = await atilan(A);
// yavaş makinede kartlar ekrana geç gelebilir: üç kart atılana kadar (en çok 12 sn) dener
for (let i = 0, son = Date.now() + 12000; i < 3 && Date.now() < son; await A.waitForTimeout(200)) if (await oyna()) i++;
const sayilar = () => Promise.all([A, B, C].map(atilan));
let say = await sayilar();
for (let i = 0; i < 25 && !(say[0] < once && say.every(n => n === say[0])); i++) {
  await A.waitForTimeout(200);
  say = await sayilar();
}
dogru('kart atıldı ve herkeste aynı', say[0] < once && say.every(n => n === say[0]), { once, say });

/* ───────── */ grup('Ev sahibi koparsa');
srv.kopar('Umut', 26000); // devralma (~8 sn) ve yerine oynama (8 sn) sığsın
let t = Date.now();
dogru('sıradaki oyuncu yönetimi aldı', await olur(B, 'app.isHost', 16000), await st(B, '[app.isHost, app.presence]'));
console.log(`    (${((Date.now() - t) / 1000).toFixed(1)} sn sonra)`);
dogru('diğer oyuncu yeni sahibi tanıdı', await olur(C, `S.host === '${id(B)}'`));
dogru(
  'devralanın ekranında yine yalnız kendi eli var',
  Object.entries(await eller(B)).every(([k, n]) => k === id(B) || n === 0),
  await eller(B),
);
const o1 = await atilan(B);
for (let i = 0; i < 4; i++) {
  for (const p of [B, C]) {
    const k = p.locator('.hand [data-a*=\'"play"\']');
    if (await k.count())
      await k
        .first()
        .click({ timeout: 1500 })
        .catch(() => {});
  }
  await B.waitForTimeout(400);
}
// kopan oyuncunun yerine 8 sn sonra otomatik oynanır
dogru(
  'oyun kopan oyuncuya rağmen sürüyor',
  await olur(B, `Object.values(S.g.tabs[0].hands).reduce((n, h) => n + h.length, 0) < ${o1}`, 15000),
);
dogru(
  'dönen eski sahip oyuncu oldu',
  await olur(A, `!app.isHost && app.online && S.host === '${id(B)}'`, 45000),
  await st(A, '[app.isHost, app.online, S.host]'),
);
await B.waitForTimeout(1500);
const iz = p =>
  st(
    p,
    'JSON.stringify([S.phase, S.g.tabs[0].ti, S.g.tabs[0].won, Object.values(S.g.tabs[0].hands).map(h => h.length)])',
  );
const [ia, ib, ic] = await Promise.all([A, B, C].map(iz));
dogru('oda ikiye bölünmedi: üç ekran da aynı', ia === ib && ib === ic, [ia, ib, ic]);
dogru('dönen oyuncu kopuk görünmüyor', await olur(C, `!S.players['${id(A)}'].off`));
dogru(
  'eski sahip artık oyunu yazamıyor',
  (await saldir(A, `(db, y) => db.set(y, '{}')`, `${D}${kod}/tam`))[0] === 'engellendi',
);

/* ───────── */ grup('Oyuncu kopar, sayfa yenilenir');
srv.kopar('Ayşe', 2500);
dogru('kopan oyuncu işaretlendi', await olur(B, `S.players['${id(C)}'].off`, 4000));
dogru('dönünce işareti kalktı', await olur(B, `!S.players['${id(C)}'].off`, 15000));
const elC = await st(C, `JSON.stringify(S.g.tabs[0].hands['${id(C)}'])`);
await C.reload();
dogru(
  'sayfayı yenileyen oyuncu eliyle geri döndü',
  await olur(C, `S?.g?.tabs?.[0].hands['${id(C)}']?.length`),
  await st(C, 'app.S?.phase'),
);
dogru(
  'eli değişmemiş',
  JSON.parse(elC).length - JSON.parse(await st(C, `JSON.stringify(S.g.tabs[0].hands['${id(C)}'])`)).length <= 1,
);
await B.reload();
dogru(
  'sayfayı yenileyen ev sahibi yönetimi koruyor',
  await olur(B, 'app.isHost && S?.g', 9000),
  await st(B, '[app.isHost, app.S?.phase]'),
);
dogru('diğerleri oyunda kaldı', (await st(C, 'S.phase')) === 'game');

/* ───────── */ grup('Ortak ekran');
const TV = await tel('TV', { ctx: A.context(), ek: `&ekran=${kod}` });
dogru('ortak ekran oyuna bağlandı', await olur(TV, `S?.phase === 'game' && app.role === 'screen'`));
dogru(
  'aynı tarayıcıdaki oyuncunun eli televizyonda yok',
  Object.values(await eller(TV)).every(n => n === 0),
  await eller(TV),
);
dogru('ortak ekran oyuncu sayılmıyor', (await st(TV, 'S.order.length')) === 3);

/* ───────── */ grup('Yabancı ve kurcalanmış uygulama');
const X = await tel('Yabancı');
await X.waitForTimeout(500);
const Y = `${D}${kod}`;
dogru(
  'ölçüm sağlam: izinli okuma aynı yolla çalışıyor',
  (await saldir(X, '(db, y) => db.get(y)', `${Y}/meta`))[0] === 'oldu',
);
for (const [ad, f, a] of [
  ['bütün odaları listeleme', '(db, y) => db.get(y)', 'ag/deneme/oda'],
  ['oyunun tamamını okuma', '(db, y) => db.get(y)', `${Y}/tam`],
  ['başkasının elini okuma', '(db, y) => db.get(y)', `${Y}/gor/${kimlik('Ayşe')}`],
  ['odayı silme', '(db, y) => db.remove(y)', Y],
  ['oyunu bitirme', `(db, y) => db.set(y, '{}')`, `${Y}/tam`],
  ['ev sahipliğini alma', `(db, y) => db.set(y, { u: '${kimlik('Yabancı')}', n: 99 })`, `${Y}/meta/ev`],
  [
    'ev sahibi adına hamle',
    `(db, y) => db.push(y, { u: '${kimlik('Ömer')}', a: '{"t":"abort"}', t: db.TS })`,
    `${Y}/gelen`,
  ],
  ['sese gizlice girme', `(db, y) => db.set(y, { m: 0, t: db.TS })`, `${Y}/ses/${kimlik('Yabancı')}`],
  ['ses sinyali okuma', '(db, y) => db.get(y)', `${Y}/rtc/${kimlik('Ayşe')}`],
  ['PIN özetini okuma', '(db, y) => db.get(y)', 'ag/deneme/ayar/pin'],
  ['geçmişi okuma', '(db, y) => db.get(y)', 'ag/deneme/gecmis'],
  ['sohbeti okuma', '(db, y) => db.get(y)', `${Y}/chat`],
])
  dogru(`yabancı: ${ad}`, /permission/i.test((await saldir(X, f, a))[1]));
for (const [ad, f, a] of [
  ['oyunun tamamını okuma', '(db, y) => db.get(y)', `${Y}/tam`],
  ['başkasının görünümünü okuma', '(db, y) => db.get(y)', `${Y}/gor/${kimlik('Umut')}`],
  [
    'başkası adına hamle',
    `(db, y) => db.push(y, { u: '${kimlik('Umut')}', a: '{"t":"g","x":"pass"}', t: db.TS })`,
    `${Y}/gelen`,
  ],
  ['başkasını atma', '(db, y) => db.remove(y)', `${Y}/uye/${kimlik('Umut')}`],
  ['bağlı sahibin yerine geçme', `(db, y) => db.set(y, { u: '${kimlik('Ayşe')}', n: 99 })`, `${Y}/meta/ev`],
  [
    'geliştirici komutu',
    `(db, y) => db.push(y, { u: '${kimlik('Ayşe')}', a: '{"t":"dev","op":"endgame"}' })`,
    `${Y}/dev`,
  ],
])
  dogru(`oyuncu: ${ad}`, /permission/i.test((await saldir(C, f, a))[1]));
await saldir(
  C,
  `(db, y) => Promise.all(['{"t":"abort"}','{"t":"kick","pid":"${id(A)}"}','{"t":"dev","dev":true,"op":"endgame"}','{"t":"lobby"}','bozuk','[]','{"t":"g","x":"play","c":{"__proto__":1}}'].map(a => db.push(y, { u: '${kimlik('Ayşe')}', a, t: db.TS })))`,
  `${Y}/gelen`,
);
await B.waitForTimeout(700);
dogru(
  'oyuncunun gönderdiği yönetici komutları işlemedi',
  (await st(B, 'S.phase')) === 'game' && (await st(B, 'S.order.length')) === 3,
);

/* ───────── */ grup('Zararlı metin (ad, avatar, sohbet, tepki, duyuru)');
const KOTU = '<img src=x onerror="window.__vuruldu=1">';
await saldir(
  C,
  `(db, y) => db.push(y, { u: '${kimlik('Ayşe')}', a: JSON.stringify({ t: 'join', name: ${JSON.stringify(KOTU)}, av: ${JSON.stringify(KOTU)} }), t: db.TS })`,
  `${Y}/gelen`,
);
await saldir(C, `(db, y) => db.push(y, { u: '${kimlik('Ayşe')}', m: ${JSON.stringify(KOTU)}, t: db.TS })`, `${Y}/chat`);
await saldir(C, `(db, y) => db.set(y, { e: '<img src=x>', t: db.TS })`, `${Y}/tepki/${kimlik('Ayşe')}`);
await A.click('[data-ui=chat]');
await A.waitForTimeout(500);
// ev sahibi kurcalanmışsa: görünümün içine etiket koyar
const gor = JSON.parse(srv.oku(`${Y}/gor/${kimlik('Umut')}`));
for (const p of gor.order)
  Object.assign(gor.players[p], { av: KOTU, color: 'red"><img src=x onerror=window.__vuruldu=1>', name: KOTU });
gor.banner = { em: KOTU, text: KOTU, at: Date.now() + 9e4 };
gor.g.tabs[0].msg = KOTU;
gor.g.tabs[0].bid = KOTU;
gor.g.tabs[0].hand = KOTU;
gor.last = null;
srv.yaz(`${Y}/gor/${kimlik('Umut')}`, JSON.stringify(gor));
await A.waitForTimeout(700);
for (const [ad, p] of [
  ['ev sahibi', B],
  ['oyuncu', A],
  ['ortak ekran', TV],
]) {
  const r = await p.evaluate(() => ({
    calisti: !!window.__vuruldu,
    resim: document.querySelectorAll('#app img, #fx img').length,
  }));
  dogru(`${ad} ekranında kod çalışmadı, etiket eklenmedi`, !r.calisti && !r.resim, r);
}
dogru(
  'kurcalanmış ad temizlendi',
  !(await st(B, `S.players['${id(C)}'].name`)).includes('<') && (await st(B, `S.players['${id(C)}'].av`)) === '🙂',
  await st(B, `S.players['${id(C)}']`),
);
await A.click('.drawer [data-ui=chat]');

/* ───────── */ grup('Ayrılma, geri dönme, atılma');
await B.click('[data-ui=leave]');
dogru(
  'ev sahibi ana sayfaya dönünce yönetim hemen geçti',
  (await olur(A, 'app.isHost', 4000)) || (await olur(C, 'app.isHost', 4000)),
);
dogru('oyun kapanmadı', (await st(C, 'S.phase')) === 'game');
dogru(
  '"Odaların" listesinde oda canlı bilgiyle görünüyor',
  await bekle(B, k => document.querySelector(`[data-rejoin="${k}"]`)?.textContent.includes('oynanıyor'), kod),
  await B.locator('.recent')
    .textContent()
    .catch(() => 'yok'),
);
await B.click(`[data-rejoin="${kod}"]`);
dogru(
  'geri dönen oyuncu yerine oturdu',
  await olur(B, `S?.phase === 'game' && !app.isHost && S.g.tabs[0].hands['${id(B)}'].some(Boolean)`),
);
const H = (await st(A, 'app.isHost')) ? A : C,
  U = H === A ? C : A;
await H.click('.hostmenu summary');
await H.click('[data-a*=\'"abort"\']');
dogru(
  'ev sahibi oyunu kapattı, herkes lobide',
  (await olur(B, `S.phase === 'lobby'`)) && (await olur(U, `S.phase === 'lobby'`)),
);
await H.click(`.players [data-kick="${id(B)}"]`);
dogru('atılan oyuncu ana sayfada', await olur(B, `app.screen === 'home'`));
dogru(
  'atılan oyuncunun erişimi kapandı',
  (await saldir(B, '(db, y) => db.get(y)', `${Y}/gor/${kimlik('Ömer')}`))[0] === 'engellendi' &&
    !srv.oku(`${Y}/gor/${kimlik('Ömer')}`),
);
await katil(B, kod);
await B.waitForTimeout(1500);
dogru('atılan hemen geri giremedi', (await st(B, 'app.screen')) === 'home' && (await st(H, 'S.order.length')) === 2);
await U.click('[data-ui=react]');
await U.click('[data-ui=leaveroom]');
dogru('tamamen ayrılan oyuncu listeden düştü', await olur(H, 'S.order.length === 1'), await st(H, 'S.order'));

/* ───────── */ grup('Boş odaya dönme');
await H.click('[data-ui=leave]');
await H.waitForTimeout(400);
dogru('oda açık bekliyor', !!srv.oku(`${Y}/meta`) && !srv.oku(`${Y}/var/${kimlik(H === A ? 'Umut' : 'Ayşe')}`));
await katil(X, kod);
dogru(
  'boş odaya gelen yeni kişi yönetimi aldı',
  await olur(X, 'app.isHost && S?.phase', 14000),
  await st(X, '[app.isHost, app.screen]'),
);
await H.click(`[data-rejoin="${kod}"]`);
dogru(
  'ilk sahibi oyuncu olarak döndü',
  await olur(H, `!app.isHost && S?.order.length === 2`),
  await st(H, '[app.isHost, S?.order]'),
);

/* ───────── */ grup('Genel');
// beklenen redler: saldırı denemeleri, atılanın geri girişi, sahipliği kaybedenin eski dinleyicileri
const red = srv.kayit.red
  .filter(
    r =>
      !/^yabanc|omer\S+ (oku|yaz) \S+(gor|istek)\/omer|(umut|ayse)\S+ oku \S+\/(uye|istek|gelen|dev|yukselt|tam)$/.test(
        r,
      ),
  )
  .filter(r => !saldirilar.some(y => r.includes(y)));
dogru('kurallar uygulamanın hiçbir işlemini yanlışlıkla engellemedi', !red.length, red);
dogru('sayfa hatası ve güvenlik kuralı ihlali yok', !hatalar.length, hatalar);
await b.close();
w.kapat();
await srv.kapat();
bitir('oda testleri');
