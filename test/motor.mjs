// Oyun akışı: çıkan, kopan, atılan ve dalgın oyuncu; ortak karar; geri sayım; kişiye özel süre.
import { newRoom, apply, tick, bagli, ayrildi, GERI } from '../web/js/engine.js';
import { GAMES } from '../web/js/games/index.js';
import { gorunum } from '../web/js/games/gizle.js';
let kayma = 0;
const saat = Date.now;
Date.now = () => saat() + kayma;
let kirmizi = 0,
  deneme = 0;
const dogru = (ad, v, ek = '') => {
  deneme++;
  if (!v) {
    kirmizi++;
    console.log('KIRMIZI', ad, ek);
  }
};
const kur = (n, id, opts = {}) => {
  kayma = 0;
  const S = newRoom('1', 'p0');
  for (let i = 0; i < n; i++) apply(S, 'p' + i, { t: 'join', name: 'Kişi' + i, av: '🐼' });
  apply(S, 'p0', { t: 'turnlimit', v: 20 });
  apply(S, 'p0', { t: 'start', game: id, opts });
  return S;
};
const ilerle = (S, ms) => {
  for (let i = 0; i < ms; i += 400) {
    kayma += 400;
    tick(S);
  }
};
const SONRAKI = { sonkart: ['over', 'next'], otuzbir: ['rev', 'next'], sayi: ['rev', 'next'], casus: ['done', 'next'] };
const sirada = S => {
  try {
    return (GAMES[S.gameId].waiting?.(S.g, { S }) || []).filter(p => S.players[p]);
  } catch {
    return [];
  }
};

/* sıradaki atılınca ya da ayrılınca hiçbir oyun kilitlenmez */
for (const G of Object.values(GAMES).filter(G => !G.tool))
  for (const yol of ['at', 'ayril']) {
    const S = kur(Math.min(G.max, Math.max(G.min + 1, 4)), G.id, { min: 30, rounds: 1, hands: 1 });
    ilerle(S, 4000);
    for (let i = 0; i < 40 && S.phase === 'game' && !sirada(S).some(p => p !== 'p0'); i++) ilerle(S, 800);
    const giden = sirada(S).find(p => p !== 'p0') || 'p1';
    yol === 'at' ? apply(S, 'p0', { t: 'kick', pid: giden }) : ayrildi(S, giden);
    let n = 0;
    for (; S.phase === 'game' && n < 60000; n++) {
      kayma += 700;
      tick(S);
      S.g?.tabs?.forEach(t => t.phase === 'over' && !t.done && apply(S, 'p0', { t: 'g', x: 'nexthand' }));
      const [asama, x] = SONRAKI[G.id] || [];
      if (asama && S.g?.phase === asama) apply(S, 'p0', { t: 'g', x });
      // oylama ve onay isteyen sözcük oyunlarında kalanlar düğmeye basar
      if (S.phase === 'game' && n % 40 === 39)
        for (const p of S.order)
          for (const a of [{ x: 'next' }, { x: 'cont' }, { x: 'ok' }, { x: 'done' }, { x: 'devam' }, { x: 'bitir' }])
            if (S.phase === 'game') apply(S, p, { t: 'g', ...a });
    }
    dogru(`${G.id}: sıradaki ${yol} → oyun bitiyor`, S.phase !== 'game', `aşama ${S.g?.phase}, ${n} adım`);
    dogru(`${G.id}: giden yeni oyuna alınmıyor`, (apply(S, 'p0', { t: 'next' }), !S.players[giden]));
  }

/* çıkan oyuncunun oyundaki yeri: casus kalkarsa tur biter, köylü köyden, kelimeci zincirden düşer, emlakta teklifi silinir */
{
  const hazir = (id, uygun) => {
    for (;;) {
      const S = kur(4, id);
      ilerle(S, GERI + 800);
      if (uygun(S.g)) return S;
    }
  };
  let S = hazir('casus', g => g.spy !== 'p0');
  ayrildi(S, S.g.spy);
  dogru('casus kalkınca tur biter, masa kazanır', S.g.phase === 'done' && S.g.res.who === 'town', S.g.phase);
  S = hazir('casus', g => g.asker !== 'p0' && g.asker !== g.spy);
  const soran = S.g.asker;
  ayrildi(S, soran);
  dogru('soran kalkınca soru başkasına geçer', S.g.asker !== soran && S.g.phase === 'play');
  S = hazir('vampir', g => g.role.p1 === 'koylu' || g.role.p1 === 'vampir');
  ayrildi(S, 'p1');
  dogru('vampir: çıkan köyden ayrılmış sayılır', !S.g.alive.p1);
  S = hazir('zincir', () => true);
  ayrildi(S, 'p2');
  dogru('zincir: çıkanın canı biter', S.g.lives.p2 === 0);
  S = hazir('emlak', () => true);
  S.g.offers.push({ id: 1, from: 'p0', to: 'p1' }, { id: 2, from: 'p1', to: 'p0' });
  ayrildi(S, 'p1');
  dogru('emlak: çıkana yapılan teklif silinir', !S.g.offers.some(o => o.to === 'p1'));
}

/* geri sayım bitmeden hamle yok, sonrasında var */
{
  const S = kur(2, 'xox');
  const ilk = S.g.m.p[0];
  apply(S, ilk, { t: 'g', x: 'mv', i: 4 });
  const once = JSON.stringify(S.g.m);
  kayma += GERI + 50;
  tick(S);
  const L = GAMES.xox.view(S.g, {
    me: ilk,
    S,
    ids: S.order,
    name: p => p,
    av: () => '',
    col: () => '',
    no: () => 0,
    now: Date.now(),
  });
  const a = JSON.parse(
    (L.match(/data-a="([^"]+)"/g) || []).map(x => x.slice(8, -1).replace(/&quot;/g, '"')).find(x => /"i":4/.test(x)),
  );
  apply(S, ilk, a);
  dogru('3-2-1 bitince hamle geçerli', JSON.stringify(S.g.m) !== once);
  const B = kur(2, 'xox');
  apply(B, B.g.m.p[0], a);
  dogru(
    '3-2-1 sürerken hamle yok',
    !JSON.stringify(B.g.m).includes(B.g.m.p[0] + '"') || B.g.m.b?.every?.(x => !x) !== false,
  );
}
/* bütün oyun saatleri geri sayım kadar ileri */
{
  const S = kur(3, 'bilgi');
  dogru('soru süresi geri sayımda işlemiyor', S.g.end === undefined || S.g.end - S.basla > 5000, S.g.end - S.basla);
}
/* süre kişiye özel */
{
  const S = kur(3, 'kim');
  ilerle(S, 4000);
  const t0 = { ...S.turn.t };
  ilerle(S, 8000);
  apply(S, 'p0', { t: 'g', x: 'vote', p: 'p1' });
  tick(S);
  dogru('birinin oyu ötekinin süresini yenilemiyor', S.turn.t.p1 === t0.p1 && S.turn.t.p2 === t0.p2);
}
/* kopan: 8 sn sonra otomatik, 20 sn sonra yerine bilgisayar, dönünce geri alır */
{
  const S = kur(3, 'pisti');
  ilerle(S, 3000);
  bagli(S, 'p1', false);
  ilerle(S, 10000);
  dogru('kısa kopmada yer korunuyor', !S.players.p1.yb);
  ilerle(S, 14000);
  dogru('uzun kopmada yerine bilgisayar', S.players.p1.yb === true);
  bagli(S, 'p1', true);
  dogru('dönen yerini geri aldı', !S.players.p1.yb && !S.players.p1.off);
}
/* dalgın oyuncu */
{
  const S = kur(2, 'pisti');
  ilerle(S, 95000);
  dogru('üst üste süresi dolanın yerine bilgisayar', S.players.p1.yb === true);
  ilerle(S, 2000);
  for (let i = 0; i < 40 && S.phase === 'game' && !sirada(S).includes('p1'); i++) ilerle(S, 400);
  apply(S, 'p1', { t: 'g', x: 'play', c: S.g?.tabs?.[0].hands.p1[0] });
  dogru('dokununca yerini geri alıyor', !S.players.p1.yb);
}
/* oyundan çık / dön */
{
  const S = kur(3, 'pisti');
  ilerle(S, 3000);
  apply(S, 'p1', { t: 'cik' });
  dogru(
    'oyundan çıkanın yerine bilgisayar, kişi odada',
    S.players.p1.yb && S.phase === 'game' && S.order.includes('p1'),
  );
  apply(S, 'p1', { t: 'don' });
  dogru('oyuna dönüş', !S.players.p1.yb);
  for (const p of ['p0', 'p1', 'p2']) apply(S, p, { t: 'cik' });
  dogru('herkes çıkınca oyun kapanıyor', S.phase === 'lobby' && S.order.length === 3);
}
/* ortak karar */
{
  const S = kur(4, 'pisti');
  S.tot.p2 = 7;
  ilerle(S, 3000);
  apply(S, 'p1', { t: 'oy', k: 'kapat' });
  apply(S, 'p1', { t: 'oy', k: 'kapat' });
  dogru('tek oyuncu oyunu kapatamıyor', S.phase === 'game');
  apply(S, 'p2', { t: 'oy', k: 'kapat' });
  dogru('yarısı yetmiyor', S.phase === 'game');
  apply(S, 'p3', { t: 'oy', k: 'kapat' });
  dogru('çoğunluk kapatıyor, puanlar duruyor', S.phase === 'lobby' && S.tot.p2 === 7 && S.order.length === 4);
  apply(S, 'p0', { t: 'start', game: 'pisti', opts: {} });
  apply(S, 'p0', { t: 'oy', k: 'bastan' });
  dogru('ev sahibi hemen baştan başlatıyor', S.phase === 'game');
  apply(S, 'p0', { t: 'oy', k: 'kapat' });
  dogru('ev sahibi hemen kapatıyor', S.phase === 'lobby');
  apply(S, 'p0', { t: 'start', game: 'pisti', opts: {} });
  apply(S, 'p0', { t: 'dev', dev: true, op: 'endgame' });
  dogru('sonuç ekranı', S.phase === 'result', S.phase);
  for (const p of ['p1', 'p2', 'p3']) apply(S, p, { t: 'oy', k: 'tekrar' });
  dogru('çoğunlukla tekrar oynanıyor', S.phase === 'game' && S.gameId === 'pisti');
  apply(S, 'p1', { t: 'oy', k: '__proto__' });
  apply(S, 'p1', { t: 'oy', k: 'constructor' });
  dogru('uydurma oy zararsız', S.phase === 'game');
}
/* çoktan gitmiş kişi yeni oyuna alınmaz, dönerse sonrakine girer */
{
  const S = kur(4, 'pisti');
  bagli(S, 'p3', false);
  kayma += 60000;
  apply(S, 'p0', { t: 'lobby' });
  apply(S, 'p0', { t: 'start', game: 'pisti', opts: {} });
  dogru('uzun süredir yok olan oyunda değil', !JSON.stringify(S.g).includes('"p3"') && !!S.players.p3);
  bagli(S, 'p3', true);
  apply(S, 'p0', { t: 'lobby' });
  apply(S, 'p0', { t: 'start', game: 'pisti', opts: {} });
  dogru('dönen sonraki oyunda', JSON.stringify(S.g).includes('"p3"'));
}
/* bilgisayara karşı tek kişilik düelloda ve görünümde bozulma yok */
{
  const S = kur(1, 'xox');
  dogru('tek kişi bilgisayara karşı', S.phase === 'game' && !!S.players.bot);
  dogru('görünüm okunuyor', !!gorunum(S, 'p0').g);
}
console.log(`oyun akışı: ${deneme} deneme, ${kirmizi} kırmızı`);
if (kirmizi) process.exit(1);
