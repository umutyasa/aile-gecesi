// Geliştirici kilidi, sesli sohbet, Çiz Bil çizimi, donan telefon, sorun bildirme: gerçek SDK ve kurallarla.
import { site, tarayici, telefon, bekle } from './yardimci/site.mjs';
import { rtdb } from './yardimci/rtdb.mjs';
import { grup, dogru, bitir, yokla } from './yardimci/dene.mjs';

const srv = await rtdb();
srv.yaz('config', {
  events: { e1: { text: 'Eski sürpriz', em: '🎉', pts: 3, target: 'all' } },
  codes: { k1: { code: 'ABRA', text: 'Kapı açıldı', pts: 5 } },
});
const w = await site({ ek: 'ws://localhost:*' });
const b = await tarayici([
  '--use-fake-ui-for-media-stream',
  '--use-fake-device-for-media-stream',
  '--autoplay-policy=no-user-gesture-required',
]);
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
    permissions: ['microphone', 'clipboard-read', 'clipboard-write'],
    ...sec,
  });
const st = (p, f) => p.evaluate(`(() => { const app = window.__app, S = app.S; return (${f}); })()`);
const olur = (p, f, ms) => bekle(p, `(() => { const app = window.__app, S = app.S; return !!(${f}); })()`, null, ms);
const katil = async (p, kod) => {
  await p.fill('input[name=c]', kod);
  await p.click('form[data-join] button');
};
const D = 'ag/deneme/oda/';
const A = await tel('Umut'),
  B = await tel('Ömer'),
  C = await tel('Ayşe');
await A.click('[data-ui=create]');
await olur(A, `S?.phase === 'lobby'`);
const kod = await st(A, 'app.code');
await katil(B, kod);
await katil(C, kod);
await olur(A, 'S.order.length === 3');
const id = {};
for (const [k, p] of Object.entries({ A, B, C })) id[k] = await st(p, 'app.me.pid');

/* ───────── */ grup('Biri önizlemede, öteki canlı uygulamadaysa');
{
  const yazi = (p, y) =>
    bekle(p, y => [...document.querySelectorAll('.toast')].some(t => t.textContent.includes(y)), y);
  const yazilar = p => p.locator('.toast').allInnerTexts();
  const uyari = p => p.locator('main.room .card.warn', { hasText: 'Önizleme odası' }).count();
  dogru('kalabalık önizleme odasında uyarı yok', !(await uyari(A)));
  const canli = await tel('Canlı', { q: `sunucu=${await srv.hat('Canlı')}&kimlik=${kimlik('Canlı')}` });
  await katil(canli, kod);
  dogru(
    'canlıdaki cihaza odanın önizlemede olduğu söyleniyor',
    await yazi(canli, 'önizlemede açılmış'),
    await yazilar(canli),
  );
  await canli.click('[data-ui=create]');
  await olur(canli, `S?.phase === 'lobby'`);
  dogru('canlı odada önizleme uyarısı yok', !(await uyari(canli)));
  const on = await tel('Yalnız');
  await katil(on, await st(canli, 'app.code'));
  dogru(
    'önizlemedeki cihaza odanın eski uygulamada olduğu söyleniyor',
    await yazi(on, 'eski uygulamada'),
    await yazilar(on),
  );
  const bos = ['1111', '2222', '3333'].find(k => k !== kod && !srv.oku(`ag/canli/oda/${k}`));
  srv.yaz(`rooms/${bos}`, { meta: { created: Date.now(), host: 'p1' }, state: '{}' });
  await bekle(on, () => !document.querySelector('.toast'), null, 12000);
  await katil(on, bos);
  dogru('v1.11.1 odası da tanınıyor', await yazi(on, 'eski uygulamada'), await yazilar(on));
  srv.yaz(`rooms/${bos}`, null);
  await bekle(on, () => !document.querySelector('.toast'), null, 12000);
  await katil(on, bos);
  dogru('hiç açılmamış kod', await yazi(on, 'önizlemede açık oda yok'), await yazilar(on));
  await on.click('[data-ui=create]');
  await olur(on, `S?.phase === 'lobby'`);
  dogru('tek kişilik önizleme odasında uyarı var', (await uyari(on)) === 1);
  await on.context().close();
  await canli.context().close();
}

/* ───────── */ grup('Geliştirici kilidi');
const devEkran = async p => {
  await p.click('[data-ui=leave]');
  await p.waitForSelector('[data-ui=logo]');
  for (let i = 0; i < 7; i++) await p.click('[data-ui=logo]');
  await p.waitForSelector('[data-devlogin] input[name=pin]');
};
await devEkran(B);
dogru('ilk girişte PIN belirleme isteniyor', await B.locator('[name=pin2]').isVisible());
await B.fill('[name=pin]', '1234');
await B.evaluate(() => document.querySelector('[data-devlogin]').removeAttribute('novalidate'));
dogru(
  '4 haneli PIN kabul edilmiyor',
  (await B.evaluate(() => !document.querySelector('[name=pin]').checkValidity())) ||
    (await B.locator('.toast').count()) > 0,
);
await B.fill('[name=pin]', 'gizli-pin-2026');
await B.fill('[name=pin2]', 'gizli-pin-2026');
await B.click('[data-devlogin] button');
dogru(
  'PIN belirlendi, geliştirici ekranı açıldı',
  await bekle(B, () => !!window.__app.dev && !!document.querySelector('[data-devlogout]')),
  await B.locator('#app').innerText(),
);
const pin = srv.oku('ag/deneme/ayar/pin');
dogru(
  'sunucuda PIN değil özeti duruyor',
  /^[0-9a-f]{64}$/.test(pin) && !JSON.stringify(srv.oku('ag')).includes('gizli-pin'),
);
dogru(
  'eski sürprizler ve kodlar taşındı',
  srv.oku('ag/deneme/ayar/acik/olaylar/e1/text') === 'Eski sürpriz' &&
    !!srv.oku('ag/deneme/ayar/acik/kodlar/k1/h') &&
    !JSON.stringify(srv.oku('ag/deneme/ayar/acik')).includes('ABRA'),
);
dogru('açık oda listede', await bekle(B, k => document.body.innerText.includes(k), kod));
await devEkran(C);
dogru('ikinci cihazda PIN soruluyor (yeniden belirlenemiyor)', !(await C.locator('[name=pin2]').count()));
await C.fill('[name=pin]', 'yanlis-pin-1');
await C.click('[data-devlogin] button');
dogru(
  'yanlış PIN reddedildi',
  (await bekle(C, () => document.querySelector('.toast')?.textContent.includes('PIN yanlış'))) &&
    !(await st(C, 'app.dev')),
);
dogru('yanlış PIN girenin yetkisi yok', !srv.oku(`ag/deneme/gelistirici/${kimlik('Ayşe')}`));
await C.click('[data-ui=home]');
await C.click(`[data-rejoin="${kod}"]`);
await B.click('[data-ui=home]');
await B.click(`[data-rejoin="${kod}"]`);
await olur(B, 'S?.order.length === 3');
await olur(C, 'S?.order.length === 3');
await A.click('[data-game=casus]');
await A.click('[data-ui=startsel]');
await olur(B, `S.phase === 'game'`);
dogru(
  'geliştirici oyuncu olarak girince röntgeni görüyor',
  await bekle(B, () => /Casus:.*Yer:/s.test(document.querySelector('.xray')?.innerText || '')),
  await B.locator('.xray').allInnerTexts(),
);
dogru('normal oyuncuda röntgen yok, bilgi de gelmemiş', !(await C.locator('.xray').count()) && !(await st(C, 'app.T')));
await B.click('[data-ui=devpanel]');
await B.click('[data-devpts="5"]');
dogru('geliştirici komutu işledi', await olur(A, `S.tot['${id.A}'] === 5`), await st(A, 'S.tot'));
dogru('geliştirici komutunun izi diğerlerine gitmiyor', !(await st(C, `'devAck' in S || 'devShow' in S`)));
await B.click('.devdrawer [data-ui=devpanel]');
await A.click('.hostmenu summary');
await A.click('[data-a*=\'"abort"\']');
await olur(B, `S.phase === 'lobby'`);
// sohbetten gizli kod
await C.click('[data-ui=chat]');
await C.fill('[data-chat] input', 'abra');
await C.click('[data-chat] button');
dogru('gizli kod sohbetten çalıştı', await olur(C, `S.banner?.text.includes('Kapı açıldı')`), await st(C, 'S.banner'));
dogru('sohbet herkese adıyla ulaştı', await olur(B, `app.chat.at(-1)?.text === 'abra'`));
await C.click('.drawer [data-ui=chat]');
// görünmez izleme
const Dv = await tel('Gizli');
for (let i = 0; i < 7; i++) await Dv.click('[data-ui=logo]');
await Dv.fill('[name=pin]', 'gizli-pin-2026');
await Dv.click('[data-devlogin] button');
await bekle(Dv, () => document.querySelector('[data-devjoin]'));
await Dv.click(`[data-devjoin="${kod}"]`);
dogru('görünmez giriş odayı görüyor', await olur(Dv, 'S?.order.length === 3'));
dogru('görünmez giriş oyuncu listesine girmiyor', (await st(A, 'S.order.length')) === 3);

/* ───────── */ grup('Çiz Bil: çizgiler');
const TV = await tel('TV', { ek: `&ekran=${kod}` });
await olur(TV, `S?.phase === 'lobby'`);
await A.click('[data-game=ciz]');
await A.click('[data-ui=startsel]');
await olur(TV, `S.phase === 'game'`);
const cizen = await st(A, 'S.g.drawer');
const [P, IZ] = cizen === id.A ? [A, B] : cizen === id.B ? [B, C] : [C, A];
await P.waitForTimeout(3100);
await P.locator('[data-a*=\'"choose"\']').first().click();
for (const p of [P, IZ, TV]) await olur(p, `S.g.phase === 'draw' && S.g.word`);
const kelime = await st(P, 'S.g.word');
dogru('kelime yalnız çizende', kelime && !kelime.includes('·') && (await st(IZ, 'S.g.word')).includes('·'), [
  kelime,
  await st(IZ, 'S.g.word'),
]);
const yaz0 = srv.kayit.inen;
const ciz = async (p, noktalar) => {
  const r = await p.locator('.canvas-wrap canvas').boundingBox();
  await p.mouse.move(r.x + noktalar[0][0] * r.width, r.y + noktalar[0][1] * r.height);
  await p.mouse.down();
  for (const [x, y] of noktalar) await p.mouse.move(r.x + x * r.width, r.y + y * r.height, { steps: 12 });
  await p.mouse.up();
};
await ciz(P, [
  [0.2, 0.2],
  [0.8, 0.2],
  [0.8, 0.8],
]);
await ciz(P, [
  [0.2, 0.8],
  [0.5, 0.5],
]);
const koyu = p =>
  p.evaluate(() => {
    const c = document.querySelector('.canvas-wrap canvas');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] < 100) n++;
    return n;
  });
let kP, kI, kT;
dogru(
  'çizim izleyende ve ortak ekranda aynı',
  await yokla(async () => {
    [kP, kI, kT] = [await koyu(P), await koyu(IZ), await koyu(TV)];
    return kP > 1000 && Math.abs(kP - kI) / kP < 0.03 && Math.abs(kP - kT) / kP < 0.03;
  }),
  [kP, kI, kT],
);
console.log(`    (iki çizgi için sunucudan inen: ${((srv.kayit.inen - yaz0) / 1024).toFixed(1)} KB)`);
await P.click('[data-ciz=geri]');
let k2;
dogru('geri al yalnız son çizgiyi sildi', await yokla(async () => (k2 = await koyu(IZ)) < kI && k2 > kI * 0.4), [
  kI,
  k2,
]);
await P.click('[data-ciz=sil]');
dogru('temizle herkeste temizledi', await yokla(async () => (await koyu(IZ)) === 0 && (await koyu(TV)) === 0));
dogru(
  'çizmeyen çizemiyor',
  /permission/i.test(
    await IZ.evaluate(async y => {
      const { db } = await import('/js/db.js');
      return db.push(y, { i: 'a', c: '#111111', w: 5, p: 'aabb' }).then(
        () => 'oldu',
        e => String(e.message),
      );
    }, `${D}${kod}/cizgi`),
  ),
);
await A.click('.hostmenu summary');
await A.click('[data-a*=\'"abort"\']');
await olur(B, `S.phase === 'lobby'`);

/* ───────── */ grup('Sesli sohbet');
for (const p of [A, B]) await p.click('[data-ui=voice]');
const uyeSes = p =>
  p.evaluate(async () => {
    const v = await import('/js/voice.js');
    return Object.keys(v.voiceState().members).length;
  });
const bagli = p => p.evaluate(() => document.querySelectorAll('#voicebox audio').length);
dogru(
  'iki kişi seste ve birbirini görüyor',
  await yokla(async () => (await uyeSes(A)) === 2 && (await uyeSes(B)) === 2, 12000),
  [await uyeSes(A), await uyeSes(B)],
);
dogru(
  'ses bağlantısı kuruldu',
  (await bekle(A, () => document.querySelectorAll('#voicebox audio').length === 1)) &&
    (await bekle(B, () => document.querySelectorAll('#voicebox audio').length === 1)),
  [await bagli(A), await bagli(B)],
);
// oyuncu listesinde görünmeyen biri sese yazamaz; sunucu izin verse bile telefonlar bağlanmaz
srv.yaz(`${D}${kod}/ses/${kimlik('Hayalet')}`, { m: 0, t: 1 });
srv.yaz(`${D}${kod}/rtc/${kimlik('Umut')}/x1`, { f: kimlik('Hayalet'), d: JSON.stringify({ t: 'offer', sdp: 'v=0' }) });
await A.waitForTimeout(3500);
dogru('listede görünmeyen kimseyle ses bağlantısı kurulmadı', (await bagli(A)) === 1);
await C.click('[data-ui=voice]');
dogru(
  'üçüncü kişi katılınca herkes üç kişi',
  await bekle(A, () => document.querySelectorAll('#voicebox audio').length === 2),
);
await B.click('[data-ui=voice]');
dogru(
  'sesten çıkan listeden düştü',
  (await bekle(A, () => document.querySelectorAll('#voicebox audio').length === 1)) &&
    (await yokla(() => !srv.oku(`${D}${kod}/ses/${kimlik('Ömer')}`))),
);
await C.click('[data-ui=leave]');
dogru('odadan çıkan sesten de çıktı', await yokla(() => !srv.oku(`${D}${kod}/ses/${kimlik('Ayşe')}`)));
await C.click(`[data-rejoin="${kod}"]`);
await olur(C, 'S?.order.length === 3');

/* ───────── */ grup('Sorun bildirme');
await C.click('[data-ui=leave]');
await C.click('[data-ui=settings]');
await C.click('[data-ui=sorun]');
await C.fill('#snot', 'Deneme notu');
await C.click('[data-ui=sorunkopya]');
const rapor = await C.evaluate(() => navigator.clipboard.readText());
dogru('rapor kopyalandı', /Aile Gecesi sorun bildirimi/.test(rapor) && /Deneme notu/.test(rapor), rapor.slice(0, 200));
dogru('raporda ad ve oda kodu yok', !rapor.includes('Ayşe') && !rapor.includes(kod));
await C.click('[data-ui=home]');
await C.click(`[data-rejoin="${kod}"]`);
await olur(C, 'S?.order.length === 3');

/* ───────── */ grup('Kurulum sayfası');
{
  const { readFileSync } = await import('node:fs');
  const kurallar = readFileSync(new URL('../database.rules.json', import.meta.url), 'utf8');
  const ac = async sunucu => {
    const p = await C.context().newPage();
    p.on('pageerror', e => hatalar.push('kurulum: ' + e.message));
    await p.goto(`${w.adres}kurulum.html?deneme&sunucu=${sunucu}&kimlik=${kimlik('Kurulum')}`);
    return p;
  };
  const p = await ac(srv.adres);
  await p.click('#kopyala');
  dogru('kurallar eksiksiz kopyalanıyor', (await p.evaluate(() => navigator.clipboard.readText())) === kurallar);
  await p.click('#denetle');
  dogru(
    'kurulum tamamsa hepsi yeşil',
    await bekle(
      p,
      () =>
        document.querySelectorAll('#sonuc div').length === 4 &&
        !document.querySelector('#sonuc').textContent.includes('❌'),
    ),
    await p.locator('#sonuc').innerText(),
  );
  await p.close();
  const eskiKural = await rtdb({ kural: { rules: { '.read': false, '.write': false, config: { '.read': true } } } });
  const p2 = await ac(eskiKural.adres);
  await p2.click('#denetle');
  dogru(
    'kurallar yapıştırılmamışsa söylüyor',
    await bekle(p2, () => document.querySelector('#sonuc').textContent.includes('Yeni kurallar henüz yok')),
    await p2.locator('#sonuc').innerText(),
  );
  await p2.close();
  await eskiKural.kapat();
}

/* ───────── */ grup('Ev sahibinin telefonu donarsa (ekran kilidi)');
await A.click('[data-game=xox]');
await A.click('[data-ui=startsel]');
await olur(C, `S.phase === 'game'`);
const cdp = await A.context().newCDPSession(A);
await cdp.send('Page.enable');
const t0 = Date.now();
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
const donma = A.evaluate(() => {
  const s = Date.now();
  while (Date.now() - s < 50000);
}).catch(() => {});
dogru('donan sahibin yerine başkası geçti', await olur(B, 'app.isHost', 60000), await st(B, 'app.isHost'));
console.log(`    (${((Date.now() - t0) / 1000).toFixed(0)} sn sonra)`);
await donma;
dogru(
  'uyanan telefon oyuncu olarak döndü',
  await olur(A, `!app.isHost && S.host === '${id.B}'`, 15000),
  await st(A, '[app.isHost, S.host]'),
);

/* ───────── */ grup('Genel');
dogru('sayfa hatası ve güvenlik kuralı ihlali yok', !hatalar.length, hatalar);
await b.close();
w.kapat();
await srv.kapat();
bitir('özel testler');
