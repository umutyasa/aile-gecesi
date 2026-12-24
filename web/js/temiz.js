// Başka telefondan gelen hiçbir şeye güvenilmez: ad, avatar, hamle ve oda durumu burada temizlenir.
import { AVATARS } from './util.js';

const YASAK_ANAHTAR = /^(__proto__|prototype|constructor)$|[<>"'&`]/;
const GORUNMEZ = /[\u0000-\u001f\u007f-\u009f\u200b\u200c\u200e\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g;

export const metin = (s, n) =>
  String(s ?? '')
    .replace(GORUNMEZ, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, n);
export const ad = s => metin(s, 16);
export const avatar = a => (AVATARS.includes(a) || a === '🤖' ? a : '🙂');
const renk = c => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#8d99ae');

/** Hamle: küçük, düz bir nesne olmalı. Uygun değilse null. */
export function hamle(ham) {
  let a;
  try {
    a = typeof ham === 'string' ? JSON.parse(ham) : ham;
  } catch {
    return null;
  }
  const f = (v, d) => {
    if (v === null || typeof v === 'boolean') return v;
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    if (typeof v === 'string') return v.slice(0, 300);
    if (typeof v !== 'object' || d > 3) return null;
    if (Array.isArray(v)) return v.slice(0, 64).map(x => f(x, d + 1));
    const o = {};
    for (const k of Object.keys(v).slice(0, 40))
      if (!/^(__proto__|prototype|constructor|dev)$/.test(k)) o[k] = f(v[k], d + 1);
    return o;
  };
  return a && typeof a === 'object' && !Array.isArray(a) && typeof a.t === 'string' ? f(a, 0) : null;
}

/** Ev sahibinden gelen oda durumu: ekrana etiket (HTML) sokabilecek hiçbir şey kalmaz. */
export function durum(ham) {
  let S;
  try {
    S = JSON.parse(ham);
  } catch {
    return null;
  }
  const f = (v, d) => {
    if (typeof v === 'string') return v.replace(/</g, '‹').replace(/>/g, '›').replace(/"/g, '”');
    if (!v || typeof v !== 'object') return v;
    if (d > 14) return null;
    if (Array.isArray(v)) return v.map(x => f(x, d + 1));
    const o = {};
    for (const k of Object.keys(v)) if (!YASAK_ANAHTAR.test(k)) o[k] = f(v[k], d + 1);
    return o;
  };
  S = f(S, 0);
  if (!S || typeof S.players !== 'object' || !Array.isArray(S.order)) return null;
  for (const p of Object.values(S.players)) {
    p.name = ad(p.name) || 'Oyuncu';
    p.av = avatar(p.av);
    p.color = renk(p.color);
  }
  S.order = S.order.filter(p => S.players[p]);
  return S;
}
