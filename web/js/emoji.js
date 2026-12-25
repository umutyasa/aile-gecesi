// Emoji her telefonda başka çizilir. Yazıdaki emojiler burada tek elden, üç boyutlu resimleriyle değiştirilir;
// resmi olmayan ya da inmeyen emoji yazı olarak kalır.
import { LISTE } from './emoji-liste.js';

const VAR = new Set(LISTE.split(' '));
const kod = e =>
  [...e]
    .filter(c => c !== '\uFE0F')
    .map(c => c.codePointAt(0).toString(16).padStart(4, '0'))
    .join('-');
const RESIM = String.raw`\p{RI}\p{RI}|\p{Extended_Pictographic}(?:\p{EMod}|\uFE0F)?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*`;
// etiketlerin içi (nitelikler), seçim listesi ve çizimler (svg) olduğu gibi kalır
const TARA = new RegExp(
  String.raw`<(option|textarea|svg)\b[\s\S]*?</\1>|<(?:[^>"']|"[^"]*"|'[^']*')*>|(${RESIM})`,
  'gu',
);
const ILK = new RegExp(RESIM, 'u');
const bellek = new Map();
const resim = e => {
  let r = bellek.get(e);
  if (r === undefined) {
    r = VAR.has(e) ? `<img class="e3" src="img/e/${kod(e)}.webp" alt="${e}" draggable="false" decoding="async">` : e;
    bellek.set(e, r);
  }
  return r;
};
/** Hazır (güvenli) HTML içindeki emojileri resme çevirir */
export const resimli = html => (ILK.test(html) ? html.replace(TARA, (h, _, e) => (e ? resim(e) : h)) : html);

// resim inmezse (çevrimdışı ilk açılış) yerine emojinin kendisi yazılır
globalThis.addEventListener?.(
  'error',
  o => {
    const e = o.target;
    if (e?.classList?.contains('e3')) e.replaceWith(e.alt);
  },
  true,
);
