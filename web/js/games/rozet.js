// Oyuncu şeridinde herkesin altında görünen kısa bilgi: kart sayısı, puan, can, para.
// ROZET[oyun](g, p) → [tür, değer]. Tür görünümü seçer: kart | puan | can | para | ev | yok.
const masa = f => (g, p) => {
  const t = g.tabs.find(t => t.ps.includes(p));
  return t && f(t, p);
};
const kart = h => ['kart', h?.length ?? 0];
// düellolar: maçtakinin taşı ve sayısı, diğerlerinin galibiyeti
const mac = f => (g, p) => {
  const i = g.m?.p.indexOf(p) ?? -1;
  return i >= 0 ? f(g.m, i, g.wins[p] || 0) : ['puan', g.wins[p] || 0];
};
const ROZET = {
  xox: mac((m, i, w) => [i ? 'o' : 'x', w]),
  dort: mac((m, i, w) => [i ? 'sari' : 'kirmizi', w]),
  hafiza: mac((m, i) => ['es', m.sc[i]]),
  tkm: mac((m, i, w) => ['puan', w]),
  amiral: mac((m, i, w) => ['puan', w]),
  dama: mac((m, i) => [i ? 'siyah' : 'beyaz', m.b.filter(x => x && (x - 1) % 2 === i).length]),
  zincir: (g, p) => ['can', g.lives[p]],
  vampir: (g, p) => (g.alive[p] ? null : ['yok', 'elendi']),
  tabu: (g, p) => ['takim', g.teams[0].includes(p) ? 'Mavi' : 'Kırmızı', g.teams[0].includes(p) ? 0 : 1],
  kizma: masa((t, p) => ['ev', `${t.pc[t.seat[p]].filter(r => r >= 40).length}/4`]),
  emlak: (g, p) => (g.pl[p]?.ghost ? ['yok', 'iflas'] : ['para', g.pl[p]?.m ?? 0]),
  pisti: masa((t, p) => kart(t.cap[p])),
  batak: masa((t, p) =>
    t.phase === 'play' && t.bidder
      ? ['el', t.bidder === p ? `${t.won[p]}/${t.bid}` : t.won[p]]
      : t.bids[p] !== undefined && t.phase === 'bid'
        ? ['el', t.bids[p] || 'pas']
        : ['puan', t.score[p]],
  ),
  okey: masa((t, p) => ['puan', t.score[p]]),
  sonkart: (g, p) => kart(g.hands[p]),
  papaz: (g, p) => (g.out.includes(p) ? ['tamam', 'bitti'] : kart(g.hands[p])),
  yalanci: (g, p) => kart(g.hands[p]),
  yazboz: (g, p) => {
    const i = g.cols.indexOf(p);
    return i < 0 ? null : ['puan', g.rows.reduce((s, r) => s + r[i], 0)];
  },
};
ROZET.sinema = ROZET.tabu;

export function rozet(S, p) {
  const g = S.g;
  if (!g) return null;
  try {
    const r = ROZET[S.gameId]?.(g, p);
    if (r !== undefined) return r;
    if (g.wins && g.m) return ['puan', g.wins[p] ?? 0];
    return g.score?.[p] === undefined ? null : ['puan', g.score[p]];
  } catch {
    return null;
  }
}
/** Herkesin aynı anda cevap verdiği oyunlar: veren kişinin yanında onay işareti çıkar */
export const ESZAMANLI = new Set(['bilgi', 'sayi', 'kim', 'blof', 'casus', 'vampir', 'otuzbir', 'tkm']);
