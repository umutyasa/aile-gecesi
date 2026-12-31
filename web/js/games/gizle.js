// Kim neyi görüyor: her oyuncunun telefonuna yalnız kendi görmesi gereken bilgi gider.
// GIZLE[oyun](g, me) → g'nin o kişiye gösterilecek hâli. me = null: ortak ekran ya da izleyici.
// Kural: başkasının gizli bilgisi hiç gönderilmez; sayısı gerekiyorsa boş yer tutucu gider.
const bos = a => Array(a?.length || 0).fill(0);
/** Herkesin elinden yalnız benimki; diğerlerinin yalnız adedi */
const eller = (h, me) => Object.fromEntries(Object.entries(h || {}).map(([p, x]) => [p, p === me ? x : bos(x)]));
/** Verilen cevap/oy: benimki açık, diğerleri "verdi" */
const verdi = (o, me) => Object.fromEntries(Object.entries(o || {}).map(([p, x]) => [p, p === me ? x : 1]));
const yalniz = (o, me) => (o && o[me] !== undefined ? { [me]: o[me] } : {});
/** Soru listesi: yalnız sıradaki */
const siradaki = (qs, i, f = q => q) => (qs || []).map((q, k) => (k === i ? f(q) : 0));
const masalar = f => (g, me) => ({ ...g, tabs: g.tabs.map(t => f(t, me)) });
const mac = f => (g, me) => (g.m ? { ...g, m: f(g.m, me) } : g);

export const GIZLE = {
  ish: (g, me) =>
    g.phase === 'write' || g.phase === 'grace'
      ? {
          ...g,
          ans: Object.fromEntries(
            Object.entries(g.ans).map(([p, a]) => [
              p,
              p === me ? a : Object.fromEntries(Object.entries(a).map(([k, v]) => [k, v ? 1 : 0])),
            ]),
          ),
        }
      : g,
  casus(g, me) {
    if (g.phase === 'done') return { ...g, opts: [] };
    const casus = me === g.spy;
    return {
      ...g,
      spy: casus || g.phase === 'spyguess' ? g.spy : 0,
      loc: casus || !g.ps.includes(me) ? null : g.loc,
      opts: casus ? g.opts : [],
      votes: verdi(g.votes, me),
    };
  },
  ciz(g, me) {
    const acik = me === g.drawer || g.phase === 'rev';
    return {
      ...g,
      choices: me === g.drawer && g.phase === 'choose' ? g.choices : [],
      word: acik || !g.word ? g.word : '·'.repeat(g.word.length),
    };
  },
  blof(g, me) {
    const qs = siradaki(g.qs, g.i, q => [q[0]]);
    if (g.phase === 'reveal') return { ...g, qs, err: {} };
    return {
      ...g,
      qs,
      fake: verdi(g.fake, me),
      err: yalniz(g.err, me),
      pick: verdi(g.pick, me),
      opts: Array.isArray(g.opts) ? g.opts.map(o => ({ t: o.t, by: o.by.includes(me) ? [me] : [] })) : undefined,
    };
  },
  kim: (g, me) => ({
    ...g,
    qs: siradaki(g.qs, g.i),
    titles: [],
    ...(g.phase === 'vote' ? { votes: verdi(g.votes, me), cnt: undefined, win: undefined } : {}),
  }),
  bilgi(g, me) {
    const acik = g.phase === 'rev';
    return {
      ...g,
      qs: siradaki(g.qs, g.i, q => (acik ? q : { q: q.q, o: q.o })),
      ans: acik ? g.ans : Object.fromEntries(Object.entries(g.ans).map(([p, a]) => [p, p === me ? { i: a.i } : 1])),
    };
  },
  emoji(g, me) {
    // cevap gitmez; ipucu açıldıkça yalnız ipucunun kendisi gider
    const maske = a =>
      !g.hint
        ? ''
        : a
            .split(' ')
            .map(w => w[0] + (g.hint > 1 ? '·'.repeat(w.length - 1) : ''))
            .join(' ');
    return {
      ...g,
      qs: siradaki(g.qs, g.i, q => (g.phase === 'rev' ? q : [q[0], maske(q[1]), q[2]])),
      tries: yalniz(g.tries, me),
    };
  },
  sayi: (g, me) => ({
    ...g,
    qs: siradaki(g.qs, g.i, q => (g.phase === 'rev' ? q : [q[0], 0, q[2]])),
    ans: g.phase === 'rev' ? g.ans : verdi(g.ans, me),
  }),
  refleks: (g, me) => ({
    ...g,
    goAt: undefined,
    trap: undefined,
    ms: g.phase === 'rev' ? g.ms : yalniz(g.ms, me),
  }),
  patates: g => ({ ...g, boom: undefined }),
  adam: (g, me) =>
    me === g.setter || g.phase === 'res'
      ? g
      : { ...g, word: [...g.word].map(c => (c === ' ' || g.got.includes(c) ? c : '·')).join('') },
  avi: (g, me) =>
    g.phase === 'play' ? { ...g, words: eller(g.words, me), err: g.err?.p === me ? g.err : null } : { ...g, err: null },
  zincir: (g, me) => ({ ...g, err: g.err?.p === me ? g.err : null }),
  tabu: takim,
  sinema: takim,
  tombala: (g, me) => ({
    ...g,
    bag: [],
    force: undefined,
    ...(g.phase === 'sec' ? { secenek: yalniz(g.secenek, me), sec: verdi(g.sec, me) } : {}),
    ...(g.cards[me] ? { cards: { [me]: g.cards[me] } } : {}),
  }),
  vampir(g, me) {
    if (g.phase === 'over') return { ...g, shield: undefined };
    const benim = g.role[me],
      ben = benim === 'vampir';
    const gorulen = p => p === me || (ben && g.role[p] === 'vampir') || (g.phase === 'dusk' && p === g.hanged);
    return {
      ...g,
      shield: undefined,
      role: Object.fromEntries(g.ps.filter(gorulen).map(p => [p, g.role[p]])),
      night: ben
        ? Object.fromEntries(Object.entries(g.night).filter(([p]) => g.role[p] === 'vampir'))
        : yalniz(g.night, me),
      seen: yalniz(g.seen, me),
      sezi: yalniz(g.sezi, me), // kimin seçim yaptığı rolünü ele verir
      votes: g.phase === 'day' ? verdi(g.votes, me) : {},
    };
  },
  tkm: mac((m, me) => ({ ...m, ch: verdi(m.ch, me) })),
  hafiza: mac(m => ({ ...m, cards: m.cards.map((c, i) => (m.open.includes(i) || m.got[i] !== undefined ? c : 0)) })),
  amiral: mac((m, me) => ({
    ...m,
    // rakip denizde yalnız atış yapılan kareler: 99 batan geminin karesi, 50 yalnız isabet, -1 boş
    occ: m.occ.map((o, y) =>
      m.p[y] === me
        ? o
        : o.map((s, i) => (!m.shots[y][i] || s < 0 ? -1 : o.every((x, j) => x !== s || m.shots[y][j]) ? 99 : 50)),
    ),
  })),
  pisti: masalar((t, me) => ({
    ...t,
    d: bos(t.d),
    hands: eller(t.hands, me),
    cap: eller(t.cap, null),
    pile: t.pile.map((c, i) => (i >= t.pile.length - 4 ? c : 0)),
    al: t.al && { ...t.al, cs: t.al.cs.map((c, i) => (i >= t.al.cs.length - 4 ? c : 0)) },
  })),
  batak: masalar((t, me) => ({ ...t, hands: eller(t.hands, me) })),
  okey: masalar((t, me) => ({
    ...t,
    d: bos(t.d),
    racks: eller(t.racks, me),
    err: yalniz(t.err, me),
    disc: Object.fromEntries(
      Object.entries(t.disc).map(([p, x]) => [p, x.map((c, i) => (i >= x.length - (p === me ? 5 : 1) ? c : 0))]),
    ),
  })),
  sonkart: (g, me) => ({
    ...g,
    deck: bos(g.deck),
    hands: eller(g.hands, me),
    disc: g.disc.slice(-1),
    drawn: g.ps[g.ti] === me ? g.drawn : null,
    f4: g.f4 ? { by: g.f4.by } : g.f4,
  }),
  papaz: (g, me) => ({ ...g, hands: eller(g.hands, me) }),
  yalanci: (g, me) => ({
    ...g,
    hands: eller(g.hands, me),
    pile: bos(g.pile),
    last: g.last ? { p: g.last.p, r: g.last.r, at: g.last.at, cs: bos(g.last.cs) } : g.last,
  }),
  otuzbir: (g, me) => ({ ...g, d: bos(g.d), hands: g.phase === 'play' ? eller(g.hands, me) : g.hands }),
  emlak: (g, me) => ({
    ...g,
    forceDice: undefined,
    curse: {},
    auc: g.auc && { ...g.auc, lim: undefined },
    pl: Object.fromEntries(
      Object.entries(g.pl).map(([p, x]) => [
        p,
        p === me
          ? x
          : {
              ...x,
              mis: undefined,
              cards: [],
              st: {},
              ins: undefined,
              free: undefined,
              killer: undefined,
              gp: undefined,
            },
      ]),
    ),
    offers: g.offers.filter(o => o.to === me || o.from === me),
  }),
};
function takim(g, me) {
  const t = g.k % 2,
    anlatan = g.teams[t][g.ni[t] % g.teams[t].length];
  const gorur = me === anlatan || g.teams[1 - t].includes(me);
  // log yalnız geçilmiş kartları tutar: bilindi, tabu, pas
  return { ...g, deck: [], card: g.phase === 'play' && gorur ? g.card : null };
}

/** Odanın tamamından bir kişinin görünümü */
export function gorunum(S, me) {
  const { _fx, _league, _album, _log, devAck, devNack, devShow, codesUsed, sched, mods, turn, hn, g, ...o } = S;
  o.g = g ? (GIZLE[S.gameId]?.(g, me) ?? g) : null;
  if (me && hn?.[me]) o.hn = hn[me];
  if (turn && g) {
    // kimin beklendiği rol ele verebilir: vampir gecesinde herkes yalnız kendini görür, yalancıda şüphelenen belli olmaz
    let ps = turn.ps || [];
    if (S.gameId === 'vampir' && g?.phase === 'night') ps = ps.filter(p => p === me);
    if (S.gameId === 'yalanci') ps = ps.filter(p => p === g.ps[g.ti]);
    if (S.gameId === 'emlak' && !g.vote) ps = ps.filter(p => p === g.ps[g.ti] || p === me);
    o.turn = { ps, t: Object.fromEntries(ps.map(p => [p, turn.t?.[p]])) };
  }
  return o;
}
