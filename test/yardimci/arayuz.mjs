// Ekrandaki yollar tek yerde: arayüz değişince testlerde yalnız burası değişir.
export const onayla = p => p.click('.pencere .btn:not([data-hayir])');
/** Üst çubuktaki menüden bir iş */
export async function menuden(p, is) {
  await p.click('.ust [data-ui=menu]');
  await p.click(`.modal [data-ui=${is}]`);
}
/** Ev sahibi oyunu herkes için kapatır */
export async function oyunuKapat(p) {
  await p.click('.ust [data-ui=menu]');
  await p.click('.modal [data-oy=kapat]');
  await onayla(p);
}
export async function baslat(p, oyun, secenek) {
  // oyun önerilenlerde yoksa kendi grubunda aranır
  for (const g of ['kart', 'tahta', 'kelime', 'parti']) {
    if (await p.locator(`[data-game=${oyun}]`).count()) break;
    await p.click(`[data-cat=${g}]`);
    await p.waitForTimeout(120);
  }
  await p.click(`[data-game=${oyun}]`);
  if (secenek) await p.click(`[data-opt=${secenek[0]}][data-v="${secenek[1]}"]`).catch(() => {});
  await p.click('[data-ui=startsel]');
}
/** Kişi kartından odadan çıkarma */
export async function cikar(p, pid) {
  await p.click(`.koltuklar [data-kisi="${pid}"]`);
  await p.click(`[data-kick="${pid}"]`);
  await onayla(p);
}
