// İskambil masası: bütün kart oyunları aynı kartı, eli ve toplama hareketini kullanır.
import { esc } from '../util.js';

const SIRA = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const RENK = { S: 0, H: 1, D: 2, C: 3 };
const AD = { S: 'Maça', H: 'Kupa', D: 'Karo', C: 'Sinek', A: 'as', J: 'vale', Q: 'kız', K: 'papaz' };
export const SEMBOL = { S: '♠', H: '♥', D: '♦', C: '♣' };
export const kirmizi = c => c[0] === 'H' || c[0] === 'D';
/** Renkli küçük simge (yazı içinde) */
export const sembol = s => `<b class="sem ${kirmizi(s) ? 'k' : ''}">${SEMBOL[s]}</b>`;

/** Açık kart. ek: düğme özellikleri, sinif: sel | soluk | oynar | mini, u: taşınma kimliği, nereden: geldiği yer */
export function kart(c, { ek = '', sinif = '', u = c, nereden = '', masa = false } = {}) {
  const t = ek.includes('data-') ? 'button' : 'span';
  return `<${t} class="kart ${sinif}" style="--x:${SIRA.indexOf(c.slice(1))};--y:${RENK[c[0]]}" data-k="${u}" data-u="${u}" ${nereden ? `data-nereden="${nereden}"` : ''} ${masa ? 'data-masa' : ''} aria-label="${AD[c[0]]} ${AD[c.slice(1)] || c.slice(1)}" ${ek}></${t}>`;
}
export const arka = (ek = '', sinif = '', k = '') =>
  `<${ek ? 'button' : 'span'} class="kart arka ${sinif}" ${k ? `data-k="${k}"` : ''} aria-label="Kapalı kart" ${ek}></${ek ? 'button' : 'span'}>`;
/** Kapalı deste: kalınlığı kalan karta göre */
export const deste = (n, ek = '', yazi = '') =>
  `<${ek ? 'button' : 'div'} class="deste ${n ? '' : 'bos'}" data-yer="deste" style="--kat:${Math.min(5, Math.ceil(n / 9))}" ${ek}>${n ? arka() : ''}<small>${yazi || n}</small></${ek ? 'button' : 'div'}>`;

/** Alttaki el. n büyüyünce iki ya da üç sıraya bölünür; kartların köşesi hep görünür. */
export const el = (icerik, n, ust = '', alt = '') =>
  `<div class="alt">${ust}<div class="el" style="--hep:${Math.max(n, 1)};--n:${n <= 7 ? Math.max(n, 1) : Math.ceil(n / (n > 15 ? 3 : 2))}">${icerik}</div>${alt}</div>`;
/** Oyunun son olayı: hep aynı yerde tek satır */
export const olay = m => `<p class="olay" role="status">${m ? esc(m) : ''}</p>`;

/* Alınan kartlar hemen kaybolmaz: bir süre masada kalır, sonra kazanana doğru toplanır. */
const KAL = 1100;
export function alindi(t, p, cs, ctx) {
  t.al = { p, cs, at: Date.now() };
  ctx.mola(KAL + 350);
}
export function alBitir(t) {
  if (t.al) t.top = { p: t.al.p, k: t.al.at };
  t.al = null;
}
export const alTik = t => t.al && Date.now() - t.al.at > KAL && alBitir(t);
export const toplama = t => `<i hidden data-k="${t.top ? t.top.k : 0}" data-topla="${t.top ? t.top.p : ''}"></i>`;
