// Göndermeden önce yapılan seçimler (atılacak kartlar, taş). Yalnız bu telefonda durur;
// ekran yenilense, mesaj gelse de kaybolmaz.
const S = new Map();
/** ad: oyuna ve ele özgü ad. gecerli: hâlâ seçilebilir olanlar */
export function secili(ad, gecerli) {
  let s = S.get(ad);
  if (!s) {
    if (S.size > 40) S.clear();
    S.set(ad, (s = new Set()));
  }
  if (gecerli) for (const x of s) if (!gecerli.includes(x)) s.delete(x);
  return s;
}
export const yenidenCiz = () => document.dispatchEvent(new Event('yeniden-ciz'));
/** Ekrandaki harekete bağlı ses (oyun kuralından gelenler ctx.fx ile gider) */
export const ses = ad => document.dispatchEvent(new CustomEvent('ses', { detail: ad }));
