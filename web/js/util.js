/** 1500 → 1.500 */
export const sayi = n => (+n || 0).toLocaleString('tr-TR');
export const esc = s =>
  String(s ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const shuffle = a => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
export const range = n => Array.from({ length: n }, (_, i) => i);
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const tr = s =>
  String(s || '')
    .toLocaleUpperCase('tr-TR')
    .trim();
export const norm = s => tr(s).replace(/\s+/g, ' ');
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const AVATARS = [
  '🦁',
  '🐯',
  '🐻',
  '🐼',
  '🦊',
  '🐸',
  '🐵',
  '🐧',
  '🦉',
  '🐙',
  '🦄',
  '🐲',
  '🐺',
  '🐮',
  '🐷',
  '🐔',
  '🦖',
  '🐢',
  '🐝',
  '🦋',
  '👑',
  '🤖',
  '👻',
  '🎃',
  '👽',
  '🧙',
  '🧛',
  '🥷',
  '🦸',
  '🧜',
  '🤠',
  '😎',
];
export const COLORS = ['#ff5d73', '#ffb020', '#3ddc84', '#4aa8ff', '#b06cff', '#ff7ad9', '#2fd6c8', '#ff8a3d'];
/** Aynı renklerin tahtaya ve taşa sürülen koyu hâli */
export const BOYA = ['#e02038', '#f2a100', '#1fae5c', '#1c7fe6', '#8a3ff0', '#f04fb4', '#12b3a6', '#f0641a'];
/** Rengin sırası: üç boyutlu taşların (kz0-7, em0-7) numarası */
export const tasNo = c => Math.max(0, COLORS.indexOf(c));
export const ALPHA = 'ABCÇDEFGHIİJKLMNOÖPRSŞTUÜVYZ'.split('');
export const ALPHA_EASY = 'ABCÇDEFGHİKLMNOÖPRSŞTUÜYZ'.split('');
export const RANK_PTS = [10, 7, 5, 3, 2, 1, 1, 1];

// sıralama: {pid:puan} -> [[pid,puan,rank]]
export function ranking(scores) {
  const arr = Object.entries(scores || {}).sort((a, b) => b[1] - a[1]);
  let rank = 0,
    prev = null;
  return arr.map(([p, s], i) => {
    if (s !== prev) {
      rank = i;
      prev = s;
    }
    return [p, s, rank];
  });
}
export const fmtTime = ms => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}`;
};
export const nameKey = n => tr(n).replace(/[.#$[\]/]/g, '_') || 'OYUNCU';
export async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
