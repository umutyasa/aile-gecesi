// Aynı soru aynı evde tekrar tekrar çıkmasın: sorulanlar oyunu kuran telefonda tutulur, önce sorulmamışlar gelir.
import { shuffle } from '../util.js';

const bellek = {};
const oku = ad => {
  try {
    return JSON.parse(globalThis.localStorage?.getItem('soruldu_' + ad)) || bellek[ad] || [];
  } catch {
    return bellek[ad] || [];
  }
};
/** Kısa özet: listede metnin kendisi yerine bu saklanır */
const ozet = s => {
  let h = 5381;
  for (const c of String(s)) h = ((h * 33) ^ c.codePointAt(0)) >>> 0;
  return h.toString(36);
};
const kimlik = x => ozet(Array.isArray(x) ? x[0] : x);

/** ad listesinden n tane: önce hiç çıkmayanlar, yetmezse en eskiden çıkanlar */
export function taze(ad, liste, n) {
  const eski = oku(ad),
    sira = new Map(eski.map((k, i) => [k, i]));
  const sec = shuffle(liste)
    .map(x => [x, sira.get(kimlik(x)) ?? -1])
    .sort((a, b) => a[1] - b[1])
    .slice(0, n)
    .map(x => x[0]);
  const yeni = sec.map(kimlik),
    son = [...eski.filter(k => !yeni.includes(k)), ...yeni].slice(-600);
  bellek[ad] = son;
  try {
    globalThis.localStorage?.setItem('soruldu_' + ad, JSON.stringify(son));
  } catch {}
  return shuffle(sec);
}
