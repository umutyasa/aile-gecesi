// Kalite karnesi: 33 oyunun oynanışı, oyun dışı ekranlar ve televizyon; her biri birkaç ekran boyunda ölçülür.
// Bakılanlar: yana taşma, ekrana sığma, dokunma alanı, yazı boyu, karşıtlık, pencerelerin ekranda durması.
// node test/kalite.mjs [oyun,oyun]
import { site, tarayici, telefon, bekle } from './yardimci/site.mjs';
import { bitir, dogru, grup } from './yardimci/dene.mjs';
import { olc } from './yardimci/olcum.mjs';

const secim = process.argv[2]?.split(',');
const ADIM = 9;
const w = await site();
const b = await tarayici();
const hatalar = [];

/** Uzun liste gösteren, kaydırılması doğal ekranlar */
const UZUN = {
  ish: ['vote', 'score'],
  avi: ['vote'],
  casus: ['play', 'done'],
  blof: ['pick', 'reveal'],
  vampir: ['over'],
  sayi: ['rev'],
  yazboz: ['oyun'],
};
/** Bilerek küçük ya da soluk olanlar: okey taşının altındaki işaret, masadaki piyon, dar ekranda klavye harfi */
const IZIN = {
  yazi: /^i\. "[■●★◆✿]"/,
  soluk: /"[■●★◆▲✿✦]"|cs-stamp|"Yandı/,
  dokun: /piyon|harf|"[a-zçğıöşü]?" \d+x4\d/i,
};

async function oda(boy, ad = 'Umut') {
  const p = await telefon(b, w.adres, { ad, q: 'yerel&tab=1', hatalar, boy });
  await p.click('[data-ui=create]');
  await bekle(p, () => window.__app.S?.phase === 'lobby');
  await p.evaluate(async () => {
    const { apply } = await import('/js/engine.js');
    const T = window.__app.T;
    ['Mehmet Ali', 'Ayşegül', 'Zeynep Nur'].forEach((ad, i) =>
      apply(T, 'oyuncu' + i, { t: 'join', name: ad, av: ['🦊', '🐼', '🦄'][i] }),
    );
    T.turnLimit = 0;
  });
  return p;
}
const baslat = async (p, id) => {
  await p.evaluate(async id => {
    const { apply } = await import('/js/engine.js');
    const T = window.__app.T,
      ben = window.__app.me.pid;
    apply(T, ben, { t: 'lobby' });
    apply(T, ben, { t: 'start', game: id, opts: {} });
    T.basla = 0;
    T.hiz = 1e3; // kendiliğinden ilerleme kapalı: adımları test atar
  }, id);
  return bekle(p, id => document.body.dataset.game === id, id);
};
/** Beklenen herkes adına bir hamle; hamle yoksa ara ekranı ya da süreyi ilerletir */
const adim = p =>
  p.evaluate(async () => {
    const E = await import('/js/engine.js'),
      { GAMES } = await import('/js/games/index.js');
    const T = window.__app.T,
      G = GAMES[T.gameId],
      ctx = { S: T, name: p => T.players[p]?.name, say() {}, fx() {}, mola() {}, ids: () => T.order, end() {} };
    if (T.phase !== 'game') return;
    T.mola = 0;
    const dene = f => {
      try {
        return f() || [];
      } catch {
        return [];
      }
    };
    let oldu = false;
    for (const p of dene(() => G.waiting?.(T.g, ctx))) {
      for (const x of [].concat(dene(() => G.auto?.(T.g, p, ctx, 2)))) {
        E.apply(T, p, { t: 'g', ...x });
        oldu = true;
      }
      if (oldu && Math.random() < 0.3) break;
    }
    if (oldu) return;
    const L = dene(() => G.ileri?.(T.g));
    for (const { x, p } of L) E.apply(T, p || T.host, { t: 'g', x });
    if (!L.length && T.g?.end) T.g.end = Date.now() - 10;
  });
/** Ekranda çizili olan aşama (ölçüm sırasında değişirse o ölçüm sayılmaz) */
const asama = p =>
  p.evaluate(() => {
    const S = window.__app.S,
      t = S.g?.tabs?.find(t => t.ps.includes(window.__app.me.pid)) || S.g;
    return S.phase === 'game' ? t?.phase || 'oyun' : S.phase;
  });
/** Ölçümü kurallarla karşılaştırır; kusurların listesini döndürür */
function kusur(r, { sigmali = true, uzun = false } = {}) {
  const k = [];
  if (r.yatayN) k.push(`yana taşan: ${r.yatay}`);
  if (sigmali && !uzun && r.dikey > 12) k.push(`${r.dikey} px kaydırma`);
  const ele = (l, izin) => l.filter(x => !izin.test(x));
  const d = ele(r.dokun, IZIN.dokun),
    y = ele(r.kucuk, IZIN.yazi),
    s = ele(r.soluk, IZIN.soluk);
  if (d.length) k.push(`küçük düğme: ${d}`);
  if (y.length) k.push(`küçük yazı: ${y}`);
  if (s.length) k.push(`soluk yazı: ${s}`);
  return k;
}

const BOYLAR = [
  ['küçük telefon', 320, 568],
  ['kısa telefon', 360, 640],
  ['büyük telefon', 412, 892],
  ['yan telefon', 740, 360],
];
/** Her ekran boyu kendi odasında oynar; dördü aynı anda yürür */
async function oyunlariGez([ad, g, y]) {
  const p = await oda([g, y]);
  const L = await p.evaluate(async () => Object.keys((await import('/js/games/index.js')).GAMES));
  const bulunan = [];
  for (const id of L.filter(x => !secim || secim.includes(x))) {
    if (!(await baslat(p, id))) {
      bulunan.push(`${id}: açılmadı`);
      continue;
    }
    await p.waitForTimeout(420);
    const gorulen = new Set();
    for (let i = 0; i < ADIM; i++) {
      const as = await asama(p);
      if (as === 'result') break;
      const uzun = !!UZUN[id]?.includes(as);
      // en küçük ekranda birkaç satır kaydırmak serbesttir: önemli düğmeler altta sabit durur
      const r = await olc(p);
      if ((await asama(p)) === as)
        for (const x of kusur(r, { uzun, sigmali: g !== 320 && y !== 360 })) gorulen.add(`${id} ${as}: ${x}`);
      await adim(p);
      await p.waitForTimeout(260);
    }
    bulunan.push(...gorulen);
  }
  await p.context().close();
  return [ad, g, y, bulunan];
}
grup('Oyunlar');
for (const [ad, g, y, l] of await Promise.all(BOYLAR.map(oyunlariGez))) dogru(`${ad} ${g}x${y}`, !l.length, l);

if (!secim) {
  grup('Oyun dışı ekranlar');
  for (const [ad, g, y] of [BOYLAR[0], ['telefon', 390, 844], BOYLAR[3]]) {
    const p = await oda([g, y]);
    const l = [];
    const bak = async (yer, pencere) => {
      await p.waitForTimeout(330);
      const r = await olc(p);
      l.push(...kusur(r, { sigmali: false }).map(x => `${yer}: ${x}`));
      if (!pencere) return;
      const k = await p.evaluate(s => {
        const r = document.querySelector(s)?.getBoundingClientRect();
        return r && [Math.round(r.top), Math.round(r.bottom), innerHeight];
      }, pencere);
      if (!k || k[0] < -1 || k[1] > k[2] + 1) l.push(`${yer}: pencere ekranın dışında ${k}`);
    };
    // pencerenin dışına dokununca kapanır; tepkiler ve sohbet kendi düğmesiyle
    const kapat = async (ne = '.modal') => {
      if (ne === '.modal') await p.locator(ne).click({ position: { x: 3, y: 3 } });
      else await p.click(ne);
      await p.waitForTimeout(120);
      if (await p.locator('.modal, .sohbet, .tepkiler').count()) l.push(`pencere kapanmadı: ${ne}`);
    };
    await bak('lobi');
    await p.click('[data-cat=tahta]');
    await p.click('[data-game=emlak]');
    await bak('oyun seçenekleri', '.sheet');
    await kapat();
    await p.click('.ust [data-ui=menu]');
    await bak('menü', '.sheet');
    await p.click('.modal [data-ui=odaayar]');
    await bak('oda ayarları', '.sheet');
    await kapat();
    await p.click('.koltuklar [data-kisi=oyuncu1]');
    await bak('kişi kartı', '.sheet');
    await kapat();
    await p.click('.ust [data-ui=chat]');
    await bak('sohbet', '.sohbet');
    await kapat('.sohbet [data-ui=chat]');
    await baslat(p, 'pisti');
    await p.waitForTimeout(300);
    await p.click('.ust .ust-ad');
    await bak('nasıl oynanır', '.sheet');
    await kapat();
    await p.click('.ust [data-ui=react]');
    await bak('tepkiler', '.tepkiler');
    await p.evaluate(async () => {
      const { apply } = await import('/js/engine.js');
      apply(window.__app.T, window.__app.me.pid, { t: 'dev', dev: true, op: 'endgame' });
    });
    await bekle(p, () => window.__app.S.phase === 'result');
    await bak('sonuç');
    if (await p.locator('.tepkiler').count()) l.push('sonuç: tepki penceresi açık kaldı');
    await p.evaluate(async () => {
      const { apply } = await import('/js/engine.js');
      apply(window.__app.T, window.__app.me.pid, { t: 'lobby' });
      apply(window.__app.T, window.__app.me.pid, { t: 'night' });
    });
    await bekle(p, () => window.__app.S.phase === 'wheel');
    await bak('çark');
    await p.context().close();
    dogru(`${ad} ${g}x${y}`, !l.length, l);
  }
}

grup('Televizyon');
{
  const A = await oda([390, 844]);
  const kod = await A.evaluate(() => window.__app.code);
  const TV = await telefon(b, w.adres, { ad: 'TV', q: `yerel&tab=1&ekran=${kod}`, hatalar, ctx: A.context() });
  dogru('ortak ekran bağlandı', await bekle(TV, () => window.__app.S?.order.length === 4));
  const L = await A.evaluate(async () => Object.keys((await import('/js/games/index.js')).GAMES));
  const l = [];
  for (const id of L.filter(x => !secim || secim.includes(x))) {
    await baslat(A, id);
    await bekle(TV, id => window.__app.S?.gameId === id && document.body.dataset.game === id, id);
    for (const [g, y] of [
      [1280, 720],
      [1920, 1080],
    ]) {
      await TV.setViewportSize({ width: g, height: y });
      await TV.waitForTimeout(110);
      const r = await olc(TV);
      if (r.yatayN) l.push(`${id} ${y}: yana taşan ${r.yatay}`);
      if (r.dikey > 12) l.push(`${id} ${y}: ${r.dikey} px ekrana sığmıyor`);
    }
  }
  dogru('her oyun 720 ve 1080 ekrana sığıyor', !l.length, l);
}
dogru('sayfa hatası yok', !hatalar.length, hatalar);
await b.close();
w.kapat();
bitir('kalite karnesi');
