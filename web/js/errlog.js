// Hata kaydı: yalnız bu cihazda durur, kullanıcı "Sorun bildir" deyip kendisi göndermedikçe hiçbir yere gitmez.
// Ad, oda kodu, sohbet ve eldeki kartlar yazılmaz.
import { APP_VERSION, ORTAM } from './config.js';
import { LS, SV, app } from './durum.js';

const EN_COK = 30;
let kayitlar = null,
  yaz = null;
const liste = () => (kayitlar ||= LS('hatalar', []));

/** Bir hatayı kaydeder. yer: nerede olduğu (ör. "hamle okey") */
export function kaydet(e, yer = '') {
  const m = String(e?.message || e || 'bilinmeyen').slice(0, 200);
  const iz = String(e?.stack || '')
    .split('\n')
    .slice(1, 4)
    .map(s => s.trim().replace(/https?:\/\/[^\s)]*\//g, ''))
    .join(' < ')
    .slice(0, 300);
  const L = liste(),
    son = L.at(-1);
  if (son && son.m === m && son.yer === yer) {
    son.n = (son.n || 1) + 1;
    son.t = Date.now();
  } else {
    L.push({
      t: Date.now(),
      m,
      yer,
      iz,
      ekran: app.screen,
      oyun: app.S?.phase === 'game' ? app.S.gameId : undefined,
      v: APP_VERSION,
    });
    if (L.length > EN_COK) L.shift();
  }
  clearTimeout(yaz);
  yaz = setTimeout(() => SV('hatalar', L), 500);
  console.warn('[kayıt]', yer, e);
}
addEventListener('error', e => e.message && kaydet(e.error || e.message, 'sayfa'));
addEventListener('unhandledrejection', e => kaydet(e.reason, 'söz'));

export const hataSayisi = () => liste().length;
export const temizle = () => SV('hatalar', (kayitlar = []));

/** Paylaşılabilir rapor metni */
export function rapor(not = '') {
  const s = t => new Date(t).toLocaleString('tr-TR');
  return [
    `Aile Gecesi sorun bildirimi`,
    `Sürüm: ${APP_VERSION}${ORTAM === 'canli' ? '' : ' (önizleme)'}${window.AndroidApp ? ' · uygulama ' + (window.AndroidApp.version?.() || '?') : ' · tarayıcı'}`,
    `Cihaz: ${navigator.userAgent}`,
    `Ekran: ${innerWidth}x${innerHeight} @${devicePixelRatio}`,
    `Zaman: ${s(Date.now())}`,
    `Yer: ${app.screen}${app.S?.phase === 'game' ? ' · ' + app.S.gameId : ''}`,
    `Not: ${not.trim() || '-'}`,
    '',
    liste().length ? 'Son hatalar:' : 'Kayıtlı hata yok.',
    ...liste().map(
      k =>
        `• ${s(k.t)} [${k.v}] ${k.yer}${k.oyun ? ' (' + k.oyun + ')' : ''}: ${k.m}${k.n ? ` ×${k.n}` : ''}${k.iz ? `\n   ${k.iz}` : ''}`,
    ),
  ].join('\n');
}
