// Zar alanı. Zarlar WebGL ile atılır (zar3b.js); o çalışmazsa aynı yerde sonucu üstte duran hazır zar resmi görünür.
//   ad: alanın kimliği · L: sayılar (hız zarı: 'b' otobüs, 0 boş, 11-13 artı bir-üç) · k: atışın zamanı
//   yon: zarların geldiği taraf (sag, alt) · zemin: altındaki yüzeyin rengi (zarın altına vuran ışık)
/** Zarın elden çıkıp sonucun okunmasına kadar geçen süre (ms); piyon bundan sonra yürür */
export const ZAR_SURE = 1300;

const HIZ = { b: 'Otobüs', 0: 'boş', 11: '+1', 12: '+2', 13: '+3' };
export const zarlar = (ad, L, k = 0, { yon = 'sag', zemin = '#17683f' } = {}) =>
  `<span class="zarlar" role="img" aria-label="Zar: ${L.map(n => HIZ[n] ?? n).join(', ')}" data-ad="${ad}" data-zar="${L.join()}" data-at="${k}" data-yon="${yon}" data-zemin="${zemin}">${L.map(
    (n, i) =>
      HIZ[n] === undefined
        ? `<i class="uc u-zar${n}" data-k="z${k}${i}"></i>`
        : `<i class="hiz-pul" data-k="z${k}${i}">${HIZ[n]}</i>`,
  ).join('')}<span class="zar-tuval" data-k="tuval" data-persist="${ad}"></span></span>`;
