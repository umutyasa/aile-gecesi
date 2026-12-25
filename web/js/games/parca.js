// Söz ve parti oyunlarının ortak parçaları: soru kartı, yazı çubuğu, kişi seçimi, sonuç satırları.
import { A, F } from './common.js';
import { esc, sayi } from '../util.js';

/** Fildişi soru kartı. k değişince yeni kart gelir */
export const soru = (metin, { k = '', ust = '', alt = '', sinif = '' } = {}) =>
  `<div class="soru-kart ${sinif}" data-k="${k}">${ust ? `<small>${ust}</small>` : ''}<p>${metin}</p>${alt}</div>`;
/** Başparmağın altındaki yazı çubuğu; ek: input özellikleri */
export const yaz = (is, yer, dugme, ek = '') =>
  `<form class="yaz" ${F(is)}><input name="v" placeholder="${yer}" autocomplete="off" enterkeyhint="send" ${ek}><button class="btn ana">${dugme}</button></form>`;
/** Kişi seçimi. is(p): hamle ya da null (seçilemez) */
export const kisiSec = (v, ps, is, secili, alt = () => '') =>
  `<div class="kisiler n${Math.min(8, ps.length)}">${ps
    .map(p => {
      const a = is(p);
      return `<button class="kisi-k ${secili === p ? 'on' : ''}" data-k="${p}" style="--c:${v.col(p)}" ${a ? A(a) : 'disabled'}><span class="jeton">${v.av(p)}</span><b>${p === v.me ? 'Sen' : esc(v.name(p))}</b>${alt(p)}</button>`;
    })
    .join('')}</div>`;
/** Tur sonu satırları: [oyuncu, ortadaki yazı, kazandığı, ek sınıf] */
export const satirlar = (v, l) =>
  `<div class="card tablo">${l
    .map(
      ([p, orta, art, sinif = ''], i) =>
        `<div class="tsat ${p === v.me ? 'ben' : ''} ${sinif}" data-k="s${p}" style="--i:${i}"><span class="tsira s${i}">${i + 1}</span><span class="tav jeton" style="--c:${v.col(p)}">${v.av(p)}</span><span class="tad">${p === v.me ? 'Sen' : esc(v.name(p))}</span><span class="tpuan"><small>${orta}</small>${art === null ? '' : `<i class="tart ${art < 0 ? 'eksi' : art ? '' : 'bos'}">${art > 0 ? '+' : ''}${sayi(art)}</i>`}</span></div>`,
    )
    .join('')}</div>`;
/** Cevabını verenin gördüğü sakin bekleme satırı */
export const bekle = yazi => `<p class="bekleme">${yazi}<i></i><i></i><i></i></p>`;
export const yuzler = (v, ps) => ps.map(p => `<span title="${esc(v.name(p))}">${v.av(p)}</span>`).join('');
/** Kelimenin harf kutuları; bilinmeyen harf · gelir */
export const kutular = (kelime, sinif = '') =>
  `<div class="kutular ${sinif}" aria-label="${esc(kelime.replaceAll('·', 'boş '))}">${kelime
    .split(' ')
    .map(
      k =>
        `<span>${[...k].map((c, i) => `<i data-k="${i}${c}" class="${c === '·' || c === '_' ? '' : 'acik'}">${c === '·' || c === '_' ? '' : esc(c)}</i>`).join('')}</span>`,
    )
    .join('')}</div>`;
