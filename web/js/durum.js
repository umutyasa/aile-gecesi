// Uygulamanın ortak durumu ve cihazda saklanan bilgiler.
import { ORTAM, SEKME, EKRAN } from './config.js';
import { AVATARS, pick, esc } from './util.js';
import { resimli } from './emoji.js';
import { ad, avatar } from './temiz.js';

const ham = k => {
  try {
    return JSON.parse(localStorage.getItem(k));
  } catch {
    return null;
  }
};
// önizleme kendi kayıtlarını tutar; canlının oda listesine karışmaz
const on = k => (ORTAM === 'canli' ? '' : ORTAM + ':') + k + SEKME;
export const LS = (k, d) => ham(on(k)) ?? d;
export const SV = (k, v) => {
  try {
    localStorage.setItem(on(k), JSON.stringify(v));
  } catch {}
};

const kayit = LS('me', null) || ham('me' + SEKME) || {};
/** pid: oyundaki kısa kimlik. uid: sunucunun verdiği görünmez cihaz kimliği. */
export const me = {
  pid: kayit.uid ? kayit.pid : '',
  uid: kayit.uid || '',
  name: ad(kayit.name),
  av: avatar(kayit.av || pick(AVATARS)),
};
export const meKaydet = () => SV('me', me);

/** Profil istatistikleri: eski sürümde kimliğe bağlıydı, artık cihaza bağlı */
export const stats = () =>
  LS('stats', null) || (kayit.pid && ham('stats_' + kayit.pid)) || { games: 0, wins: 0, fav: {} };
export const statsKaydet = st => SV('stats', st);

export const app = {
  me,
  screen: 'home',
  code: null,
  role: EKRAN ? 'screen' : null, // player | screen | dev
  S: null, // bu cihazın görebildiği oda
  T: null, // odanın tamamı: yalnız ev sahibinde ve PIN'i doğrulanmış geliştiricide
  skew: 0,
  isHost: false,
  online: true,
  bekleme: null, // kurma/katılma sürerken gösterilen yazı
  ui: { sel: null, opts: {}, chat: false, react: false, unread: 0, nightN: 5 },
  chat: [],
  presence: {},
  dev: null,
  keep: {},
};
/** Ev sahibinin saatine göre şimdi */
export const now = () => Date.now() + app.skew;

let ciz = () => {};
export const setRender = f => (ciz = f);
export const render = () => ciz();

/** Kısa bildirim; yenisi gelince eskisi kalkar, üst üste binmez */
export const toast = (t, ms = 2500) => {
  document.querySelector('.toast')?.remove();
  const d = document.createElement('div');
  d.className = 'toast';
  d.setAttribute('role', 'status');
  d.innerHTML = resimli(esc(t));
  document.body.appendChild(d);
  setTimeout(() => d.remove(), ms);
};
