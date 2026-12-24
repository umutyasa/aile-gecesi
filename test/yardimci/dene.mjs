// Küçük test düzeni: her deneme adıyla yazılır, biri kırmızıysa süreç hata koduyla biter.
let kirmizi = 0,
  toplam = 0;
const t0 = Date.now();
export const grup = ad => console.log(`\n── ${ad}`);
export function dogru(ad, kosul, ek = '') {
  toplam++;
  if (!kosul) kirmizi++;
  console.log(
    `${kosul ? '  ✓' : '  ✗ KIRMIZI'} ${ad}${kosul || !ek ? '' : ' · ' + (typeof ek === 'string' ? ek : JSON.stringify(ek))}`,
  );
  return kosul;
}
/** Koşul gerçekleşene kadar yoklar: başka telefona ya da sunucuya ulaşması beklenen her şey bununla denenir */
export async function yokla(f, ms = 8000) {
  const son = Date.now() + ms;
  for (;;) {
    if (await Promise.resolve(f()).catch(() => false)) return true;
    if (Date.now() > son) return false;
    await new Promise(r => setTimeout(r, 80));
  }
}
export function bitir(ad) {
  console.log(`\n${ad}: ${toplam} deneme, ${kirmizi} kırmızı, ${Math.round((Date.now() - t0) / 1000)} sn`);
  process.exit(kirmizi ? 1 : 0);
}
