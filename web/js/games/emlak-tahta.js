// Emlak Kralı: tahta, tapular, kartlar ve hesaplar. Kurallar emlak.js'te, ekran emlak-ekran.js'te.
export const GC = ['#8a5a34', '#3ba7dd', '#c63a7e', '#ee8a2b', '#d13530', '#e0b012', '#1f7d47', '#3a57cc'];
/** Grup rengi ve üstüne yazılacak yazının rengi (açık renklerde koyu yazı) */
export const boya = gr => `--g:${GC[gr]}${[1, 3, 5].includes(gr) ? ';--gy:#14221c' : ''}`;
const P = (n, gr, coast = 0, kisa = '') => ({ k: 'p', n, gr, coast, kisa });
// 7 x 11 kareli dik tahta: köşeler 0, 6, 16 ve 22
export const BOARD = [
  { k: 'start', n: 'Başla', e: '🏁' },
  P('Hakkari', 0),
  { k: 'kader', n: 'Kader', e: '📦' },
  P('Şırnak', 0),
  { k: 'tax', n: 'Vergi', e: '💸' },
  P('Sivas', 1),
  { k: 'jail', n: 'Hapis', e: '🚔' },
  P('Erzurum', 1),
  P('Kars', 1),
  P('Trabzon', 2, 1),
  { k: 'sans', n: 'Şans', e: '❓' },
  P('Rize', 2, 1),
  P('Samsun', 2, 1),
  P('Konya', 3),
  P('Kayseri', 3),
  P('Eskişehir', 3),
  { k: 'pot', n: 'Piyango', e: '🎰' },
  P('Bursa', 4),
  { k: 'kader', n: 'Kader', e: '📦' },
  P('Gaziantep', 4, 0, 'Antep'),
  P('Adana', 4),
  P('Antalya', 5, 1),
  { k: 'gojail', n: 'Hapse git', e: '👮' },
  P('Muğla', 5, 1),
  P('Çeşme', 5, 1),
  P('İzmir', 6, 1),
  P('Ankara', 6),
  { k: 'sans', n: 'Şans', e: '❓' },
  P('Kadıköy', 6, 1),
  { k: 'borsa', n: 'Borsa', e: '📈' },
  P('Bebek', 7, 1),
  P('Boğaziçi', 7, 1),
];
export const KARE = BOARD.length;
export const ADIM = 130; // piyonun bir karelik adımı (ms)
const GBASE = [60, 100, 140, 180, 220, 260, 300, 360];
BOARD.forEach((s, i) => {
  if (s.k !== 'p') return;
  const grup = BOARD.filter(x => x.gr === s.gr);
  s.i = i;
  s.price = GBASE[s.gr] + (grup.at(-1) === s ? 20 : 0);
  s.hc = 50 * (1 + Math.floor(s.gr / 2));
});
export const GRUP = GC.map((_, gr) => BOARD.filter(s => s.gr === gr).map(s => s.i));
export const JAIL = BOARD.findIndex(s => s.k === 'jail');
/** Karenin yeri [satır, sütun]: dik ekranda 11 satır 7 sütun, yatayda 7 satır 11 sütun */
export const dik = i => (i <= 6 ? [11, 7 - i] : i <= 16 ? [17 - i, 1] : i <= 22 ? [1, i - 15] : [i - 21, 7]);
export const yatik = i => (i <= 6 ? [7 - i, 1] : i <= 16 ? [1, i - 5] : i <= 22 ? [i - 15, 11] : [7, 33 - i]);

export const KIRA = [1, 5, 15, 30, 40, 55]; // arsa, 1-4 ev, otel
export const STOCKS = [
  { id: 'thy', n: 'Türk Hava', e: '✈️' },
  { id: 'cay', n: 'Çay A.Ş.', e: '🍵' },
  { id: 'sim', n: 'Simit Holding', e: '🥯' },
];
export const SAB = {
  yikim: { n: 'Belediye yıkımı', e: '🏚️', d: 'Rakibin en büyük binasından bir kat yıkılır' },
  grev: { n: 'Kira grevi', e: '✊', d: 'Rakip 2 tur kira alamaz' },
  haciz: { n: 'Haciz', e: '⛓️', d: 'Rakibin bir tapusu 1 tur kira getirmez' },
};
export const MISSIONS = [
  { id: 'karadeniz', n: 'Trabzon, Rize ve Samsun senin olsun' },
  { id: 'iflas', n: 'Bir oyuncuyu iflas ettir' },
  { id: 'otel', n: '2 otel dik' },
  { id: 'grup', n: 'Bir renk grubunun tamamı senin olsun' },
  { id: 'ihale', n: '3 açık artırma kazan' },
  { id: 'tapu', n: 'Aynı anda 6 tapun olsun' },
  { id: 'hisse', n: 'Aynı anda 10 hissen olsun' },
];
export const EVENTS = [
  { id: 'kriz', n: 'Ekonomik kriz', e: '📉', d: 'Kiralar 3 tur yarıya indi, borsa çöktü.' },
  { id: 'turizm', n: 'Turizm sezonu', e: '🏖️', d: 'Sahil şehirlerinde kira 3 tur iki kat.' },
  { id: 'deprem', n: 'Deprem', e: '🌋', d: 'Sigortası olmayan binalar ikişer kat yıkıldı:' },
  { id: 'secim', n: 'Seçim', e: '🗳️', d: 'Herkes oy verir, kazanan kural 3 tur geçerli.' },
];
export const LAWS = [
  { id: 'vergisiz', n: 'Vergi yok' },
  { id: 'kira2', n: 'Kiralar iki kat' },
  { id: 'maas', n: "Başla'dan geçen 400 ₺ alır" },
];

export const tl = n => `${Math.round(n).toLocaleString('tr-TR')} ₺`;
export const alive = g => g.ps.filter(p => !g.pl[p].ghost);
export const others = (g, p) => alive(g).filter(x => x !== p);
export const ownedBy = (g, p) =>
  Object.keys(g.own)
    .filter(i => g.own[i] === p || g.co[i] === p)
    .map(Number);
/** Servetin dökümü: nakit, tapu, bina, hisse */
export function dokum(g, p) {
  const pl = g.pl[p],
    d = { nakit: pl.m, tapu: 0, bina: 0, hisse: 0, adet: 0 };
  if (pl.ghost) return { nakit: 0, tapu: 0, bina: 0, hisse: 0, adet: 0 };
  for (const i of ownedBy(g, p)) {
    const pay = g.co[i] ? 0.5 : 1;
    d.tapu += BOARD[i].price * pay;
    d.bina += (g.h[i] || 0) * BOARD[i].hc * pay;
    d.adet++;
  }
  STOCKS.forEach(s => (d.hisse += (pl.st[s.id] || 0) * g.sp[s.id]));
  return d;
}
export const worth = (g, p) => {
  const d = dokum(g, p);
  return Math.round(d.nakit + d.tapu + d.bina + d.hisse);
};
export const groupOwner = (g, gr) => {
  const o = g.own[GRUP[gr][0]];
  return o !== undefined && GRUP[gr].every(i => g.own[i] === o && !g.co[i]) ? o : null;
};
export function rentOf(g, i, h = g.h[i] || 0) {
  const s = BOARD[i];
  let r = Math.round(s.price / 10) * KIRA[h];
  if (!h && groupOwner(g, s.gr)) r *= 2;
  if (g.ev.kriz) r = Math.round(r / 2);
  if (g.ev.turizm && s.coast) r *= 2;
  if (g.law?.id === 'kira2') r *= 2;
  return r;
}
/** Şu an ev dikilebilir mi: grubun tamamı benim, evler dengeli, param yetiyor */
export const dikilir = (g, p, i) =>
  g.own[i] === p &&
  groupOwner(g, BOARD[i].gr) === p &&
  (g.h[i] || 0) < 5 &&
  (g.h[i] || 0) <= Math.min(...GRUP[BOARD[i].gr].map(k => g.h[k] || 0)) &&
  g.pl[p].m >= BOARD[i].hc;
