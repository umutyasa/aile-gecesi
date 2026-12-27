// Zar atışı: gelen sayı her zaman üst yüzde mi, yüzler gerçek zardaki gibi mi dizili, zarlar düz ve alanın içinde mi duruyor.
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.document = { hidden: false, documentElement: { classList: { toggle() {} } } };
const { anlar, atis, ustEksen, yuzler } = await import('../web/js/zar3b.js');
const { bitir, dogru, grup } = await import('./yardimci/dene.mjs');

const YON = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];
const det = (a, b, c) =>
  a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);

grup('Zar');
let ust = 0,
  yedi = 0,
  dizi = 0,
  deneme = 0;
for (let n = 1; n <= 6; n++)
  for (let e = 0; e < 3; e++)
    for (const yn of [1, -1])
      for (let k = 0; k < 4; k++) {
        const Y = yuzler(n, [e, yn], () => k / 4 + 0.01),
          y = v => YON[Y.indexOf(v)];
        deneme++;
        ust += Y[e * 2 + (yn > 0 ? 0 : 1)] === n;
        yedi += [0, 2, 4].every(i => Y[i] + Y[i + 1] === 7);
        dizi += new Set(Y).size === 6 && det(y(1), y(2), y(3)) === 1;
      }
dogru('sayı üst yüze yazılıyor', ust === deneme, [ust, deneme]);
dogru('karşılıklı yüzlerin toplamı 7', yedi === deneme, [yedi, deneme]);
dogru('1, 2, 3 gerçek zardaki yönde dizili', dizi === deneme, [dizi, deneme]);
const hiz = yuzler('b', [2, 1], () => 0.3);
dogru('hız zarında otobüs üstte, altı yüz tamam', hiz[4] === 7 && [...hiz].sort().join() === '0,0,1,2,3,7', hiz);

const alanlar = [
  ['Emlak Kralı', [4.7, 2.4], 2],
  ['Emlak Kralı, hız zarıyla', [4.7, 2.4], 3],
  ['Kızma Birader', [2.6, 1.7], 1],
];
for (const [ad, alan, adet] of alanlar) {
  const kotu = [],
    takilan = [],
    ani = [];
  let uzun = 0;
  for (let i = 0; i < 250; i++) {
    const A = atis(1766700000 + i * 7919, adet, alan, 'sag');
    uzun = Math.max(uzun, A.sure);
    A.Z.forEach((d, k) => {
      const duz = ustEksen(d.son.slice(3))[2],
        egik = ustEksen(d.q)[2],
        icte = Math.abs(d.p[0]) < alan[0] + 0.3 && Math.abs(d.p[1]) < alan[1] + 0.3;
      const ayri = A.Z.every((x, j) => j === k || Math.hypot(d.p[0] - x.p[0], d.p[1] - x.p[1]) > 2);
      if (duz < 0.9999 || egik < 0.9999 || !icte || !ayri || d.p[2] > 1.05)
        kotu.push([i, k, duz, egik, icte, ayri, d.p[2]]);
      // zar gelir gelmez durmaz, kenarının üstünde asılı kalmaz
      const [son, , asili] = anlar(d, alan);
      if (son < 0.35) ani.push([i, k, son]);
      if (asili > 0.2) takilan.push([i, k, asili]);
    });
  }
  dogru(`${ad}: 250 atışta zarlar düz, ayrı ve alanın içinde`, !kotu.length, kotu.slice(0, 3));
  dogru(`${ad}: zar gelir gelmez durmuyor`, ani.length < 250 * adet * 0.05, [ani.length, ani.slice(0, 3)]);
  dogru(`${ad}: zar eğik asılı kalmıyor`, takilan.length < 250 * adet * 0.02, [takilan.length, takilan.slice(0, 3)]);
  dogru(`${ad}: atış uzamıyor`, uzun < 2, uzun);
}
bitir('zar');
