// Geliştirici araçları: oynarken gizli bilgiyi görme (röntgen) ve her oyuna özel kolaylıklar.
import { esc, pick, shuffle } from '../util.js';
import { BOARD } from './emlak.js';

const SYM = { S: '♠', H: '♥', D: '♦', C: '♣' };
const card = c => `<span class="xc ${c[0] === 'H' || c[0] === 'D' ? 'r' : ''}">${c.slice(1)}${SYM[c[0]] || ''}</span>`;
const UNO = { R: '#e53935', Y: '#fbc02d', G: '#43a047', B: '#1e88e5' };
const uno = c =>
  `<span class="xc" style="color:${UNO[c[0]] || '#fff'}">${c === 'W' ? '🌈' : c === 'F' ? '+4' : c.slice(1).replace('S', '⊘').replace('R', '⇄').replace('D', '+2')}</span>`;
const TC = { S: '#ddd', M: '#4aa8ff', K: '#ff5a5a', Y: '#ffd166' };
const tile = x =>
  x[0] === 'F'
    ? '<span class="xc">★</span>'
    : `<span class="xc" style="color:${TC[x[0]]}">${parseInt(x.slice(1))}</span>`;
const others = (ps, me) => ps.filter(p => p !== me);
const hands = (v, ps, me, H, f) =>
  others(ps, me)
    .map(p => `<div>${v.av(p)} ${esc(v.name(p))}: ${(H[p] || []).map(f).join(' ')}</div>`)
    .join('');
const myTab = (g, me) => g.tabs?.find(t => t.ps.includes(me)) || g.tabs?.[0];

// Röntgen: sadece geliştiricinin ekranında görünür
export const XRAY = {
  casus: (g, v) => `Casus: <b>${esc(v.name(g.spy))}</b> · Yer: <b>${esc(g.loc)}</b>`,
  vampir: (g, v) => g.ps.map(p => `${v.av(p)} ${esc(v.name(p))}: <b>${g.role[p]}</b>`).join(' · '),
  bilgi: g => (g.qs[g.i] ? `Doğru cevap: <b>${esc(g.qs[g.i].a)}</b>` : ''),
  blof: g => (g.qs[g.i] ? `Gerçek cevap: <b>${esc(g.qs[g.i][1])}</b>` : ''),
  emoji: g => (g.qs[g.i] ? `Cevap: <b>${esc(g.qs[g.i][1])}</b>` : ''),
  sayi: g => (g.qs[g.i] ? `Cevap: <b>${g.qs[g.i][1]}</b>` : ''),
  ciz: g => (g.word ? `Kelime: <b>${esc(g.word)}</b>` : `Seçenekler: ${(g.choices || []).map(esc).join(', ')}`),
  adam: g => (g.word ? `Kelime: <b>${esc(g.word)}</b>` : ''),
  tabu: g => (g.card ? `Kart: <b>${esc(g.card[0])}</b>` : ''),
  sinema: g => (g.card ? `Film: <b>${esc(g.card[0])}</b>` : ''),
  tombala: g => `Sıradaki sayı: <b>${g.force || g.bag?.at(-1) || '-'}</b>`,
  patates: g => (g.boom ? `Patlamaya: <b>${Math.max(0, Math.round((g.boom - Date.now()) / 1000))} sn</b>` : ''),
  refleks: g =>
    g.phase === 'wait'
      ? `Yeşile: <b>${Math.max(0, ((g.goAt - Date.now()) / 1000).toFixed(1))} sn</b>${g.trap ? ' (tuzak tur)' : ''}`
      : '',
  pisti: (g, v, me) => {
    const t = myTab(g, me);
    return (
      hands(v, t.ps, me, t.hands, card) +
      `<div>Destedeki sıradakiler: ${t.d.slice(-4).reverse().map(card).join(' ')}</div>`
    );
  },
  batak: (g, v, me) => {
    const t = myTab(g, me);
    return hands(v, t.ps, me, t.hands, card);
  },
  okey: (g, v, me) => {
    const t = myTab(g, me);
    return (
      hands(v, t.ps, me, t.racks, tile) + `<div>Ortadan sıradaki: ${t.d.slice(-3).reverse().map(tile).join(' ')}</div>`
    );
  },
  sonkart: (g, v, me) =>
    hands(v, g.ps, me, g.hands, uno) +
    `<div>Destedeki sıradakiler: ${g.deck.slice(-3).reverse().map(uno).join(' ')}</div>`,
  papaz: (g, v, me) => hands(v, g.ps, me, g.hands, card),
  yalanci: (g, v, me) =>
    hands(v, g.ps, me, g.hands, card) +
    (g.last ? `<div>Son atılan gerçekte: ${g.last.cs.map(card).join(' ')}</div>` : ''),
  otuzbir: (g, v, me) =>
    hands(v, g.ps, me, g.hands, card) + `<div>Sıradaki kart: ${g.d?.length ? card(g.d.at(-1)) : '-'}</div>`,
  emlak: (g, v, me) =>
    others(g.ps, me)
      .filter(p => !g.pl[p].ghost)
      .map(
        p =>
          `<div>${v.av(p)} ${esc(v.name(p))}: görev "${esc(g.pl[p].mis.n)}"${g.pl[p].cards.length ? ', kartlar: ' + g.pl[p].cards.join(', ') : ''}</div>`,
      )
      .join(''),
  amiral: (g, v, me) => {
    const m = g.m;
    if (!m) return '';
    const op = m.p.indexOf(me) >= 0 ? 1 - m.p.indexOf(me) : 1;
    const occ = m.occ[op];
    return `<div class="xbs">${occ.map((s, i) => `<i class="${s >= 0 ? (m.shots[op][i] ? 'h' : 's') : ''}"></i>`).join('')}</div>`;
  },
  hafiza: g =>
    g.m
      ? `<div class="xmem">${g.m.cards.map((c, i) => `<i class="${g.m.got[i] !== undefined ? 'g' : ''}">${c}</i>`).join('')}</div>`
      : '',
  tkm: (g, v, me) => {
    const m = g.m;
    if (!m) return '';
    const op = m.p.find(p => p !== me);
    return m.ch[op] ? `Rakibin seçimi: <b>${{ t: '✊', k: '✋', m: '✌️' }[m.ch[op]]}</b>` : 'Rakip henüz seçmedi';
  },
};

// Oyuna özel kolaylıklar (geliştirici panelinde "Kolaylık" bölümü). p: hedef oyuncu
const swapIn = (hand, want, pool) => {
  const i = pool.findIndex(want);
  if (i < 0 || !hand.length) return false;
  const j = Math.floor(Math.random() * hand.length);
  [hand[j], pool[i]] = [pool[i], hand[j]];
  return true;
};
const tabOf = (g, p) => g.tabs?.find(t => t.ps.includes(p));
const score = (g, p, n, key = 'score') => {
  if (g[key] && g[key][p] !== undefined) g[key][p] += n;
};
const DUEL_WIN = {
  id: 'kazan',
  n: 'Maçı hedefe kazandır',
  f: (g, p, ctx) => {
    if (g.m && !g.m.win && g.m.p.includes(p)) {
      g.m.win = p;
      g.m.winAt = Date.now();
      g.wins[p] = (g.wins[p] || 0) + 1;
    }
  },
};

export const TOOLS = {
  xox: [DUEL_WIN],
  dort: [DUEL_WIN],
  dama: [DUEL_WIN],
  tkm: [DUEL_WIN],
  hafiza: [DUEL_WIN],
  amiral: [DUEL_WIN],
  okey: [
    {
      id: 'okey',
      n: 'Hedefe okey taşı ver',
      f: (g, p) => {
        const t = tabOf(g, p);
        if (!t) return;
        const key = t.ok.c + t.ok.n;
        swapIn(t.racks[p], x => x.slice(0, -1) === key, t.d);
      },
    },
    {
      id: 'okeysira',
      n: 'Ortadan çekeceği taş okey olsun',
      f: (g, p) => {
        const t = tabOf(g, p);
        if (!t) return;
        const key = t.ok.c + t.ok.n;
        const i = t.d.findIndex(x => x.slice(0, -1) === key);
        if (i >= 0) t.d.push(t.d.splice(i, 1)[0]);
      },
    },
  ],
  sonkart: [
    {
      id: 'joker',
      n: 'Hedefe Renk Seç kartı ver',
      f: g => {},
      g2: (g, p) => {
        const h = g.hands[p];
        if (h) swapIn(h, c => c === 'W', g.deck);
      },
    },
    {
      id: 'ceza4',
      n: 'Hedefe 4 kart çektir',
      g2: (g, p) => {
        for (let i = 0; i < 4 && g.deck.length; i++) g.hands[p]?.push(g.deck.pop());
      },
    },
  ],
  batak: [
    {
      id: 'as',
      n: 'Hedefin eline as ver',
      f: (g, p) => {
        const t = tabOf(g, p);
        if (!t) return;
        const o = t.ps.find(q => q !== p && t.hands[q].some(c => c.endsWith('A')));
        if (!o) return;
        const ai = t.hands[o].findIndex(c => c.endsWith('A'));
        const h = t.hands[p],
          j = h.findIndex(c => !c.endsWith('A'));
        if (j < 0) return;
        [h[j], t.hands[o][ai]] = [t.hands[o][ai], h[j]];
      },
    },
  ],
  pisti: [
    {
      id: 'vale',
      n: 'Hedefin eline vale ver',
      f: (g, p) => {
        const t = tabOf(g, p);
        if (t) swapIn(t.hands[p], c => c.endsWith('J'), t.d);
      },
    },
  ],
  kizma: [
    {
      id: 'ileri',
      n: 'Hedefin öndeki taşı 6 ilerlesin',
      f: (g, p) => {
        const t = tabOf(g, p);
        if (!t) return;
        const s = t.seat[p];
        const pcs = t.pc[s];
        const k = pcs
          .map((r, i) => [r, i])
          .filter(([r]) => r >= 0 && r + 6 <= 43)
          .sort((a, b) => b[0] - a[0])[0];
        if (k) pcs[k[1]] += 6;
      },
    },
  ],
  papaz: [
    {
      id: 'kurtul',
      n: 'Hedefteki papazı başkasına geçir',
      g2: (g, p) => {
        const h = g.hands[p];
        const i = h?.findIndex(c => c.endsWith('K'));
        if (i < 0 || i === undefined) return;
        const o = g.ps.find(q => q !== p && !g.out.includes(q));
        if (!o) return;
        g.hands[o].push(h.splice(i, 1)[0]);
        g.hands[o] = shuffle(g.hands[o]);
      },
    },
  ],
  yalanci: [
    {
      id: 'temizle',
      n: 'Hedefin 3 kartını yığına at',
      g2: (g, p) => {
        const h = g.hands[p];
        if (h && h.length > 3) g.pile.push(...h.splice(0, 3));
      },
    },
  ],
  otuzbir: [
    {
      id: 'as',
      n: 'Hedefin çekeceği kart iyi gelsin',
      g2: (g, p) => {
        const need =
          31 -
          (g.hands[p] || []).reduce(
            (a, c) => a + (c.slice(1) === 'A' ? 1 : ['J', 'Q', 'K'].includes(c.slice(1)) ? 10 : +c.slice(1)),
            0,
          );
        const i = g.d.findIndex(c => {
          const r = c.slice(1);
          const val = r === 'A' ? 11 : ['J', 'Q', 'K'].includes(r) ? 10 : +r;
          return val <= need && val >= need - 3;
        });
        if (i >= 0) g.d.push(g.d.splice(i, 1)[0]);
      },
    },
  ],
  casus: [
    {
      id: 'casus',
      n: 'Bu turda casus hedef olsun',
      g2: (g, p) => {
        if (g.phase === 'play' && g.ps.includes(p)) g.spy = p;
      },
    },
  ],
  vampir: [
    {
      id: 'koru',
      n: 'Hedef bu gece ölmesin',
      g2: (g, p) => {
        (g.shield ||= {})[p] = g.day;
      },
    },
  ],
  bilgi: [{ id: 'puan', n: 'Hedefe +500 puan', g2: (g, p) => score(g, p, 500) }],
  blof: [{ id: 'puan', n: 'Hedefe +3 puan', g2: (g, p) => score(g, p, 3) }],
  kim: [{ id: 'puan', n: 'Hedefe +2 puan', g2: (g, p) => score(g, p, 2) }],
  emoji: [{ id: 'puan', n: 'Hedefe +3 puan', g2: (g, p) => score(g, p, 3) }],
  sayi: [{ id: 'puan', n: 'Hedefe +3 puan', g2: (g, p) => score(g, p, 3) }],
  ciz: [{ id: 'puan', n: 'Hedefe +10 puan', g2: (g, p) => score(g, p, 10) }],
  adam: [
    {
      id: 'harf',
      n: 'Kelimeden bir harf aç',
      g2: g => {
        const l = [...new Set(g.word || '')].find(c => c !== ' ' && !g.got.includes(c));
        if (l) g.got.push(l);
      },
    },
  ],
  zincir: [
    {
      id: 'can',
      n: 'Hedefe +1 can',
      g2: (g, p) => {
        if (g.lives[p] > 0) g.lives[p]++;
      },
    },
  ],
  avi: [
    {
      id: 'sure',
      n: '+30 saniye',
      g2: g => {
        if (g.phase === 'play') g.end += 30000;
      },
    },
  ],
  refleks: [
    {
      id: 'hiz',
      n: 'Hedef bu turu 120 ms ile alsın',
      g2: (g, p) => {
        if (g.ms) g.ms[p] = 120;
      },
    },
  ],
  patates: [
    {
      id: 'kurtar',
      n: 'Bombayı hedeften uzaklaştır',
      g2: (g, p) => {
        if (g.holder === p) g.holder = pick(g.ps.filter(q => q !== p));
      },
    },
  ],
  tabu: [
    {
      id: 'puan',
      n: 'Hedefin takımına +3',
      g2: (g, p) => {
        const i = g.teams.findIndex(t => t.includes(p));
        if (i >= 0) g.ts[i] += 3;
      },
    },
  ],
  sinema: [
    {
      id: 'puan',
      n: 'Hedefin takımına +3',
      g2: (g, p) => {
        const i = g.teams.findIndex(t => t.includes(p));
        if (i >= 0) g.ts[i] += 3;
      },
    },
  ],
};

export function attachTools(GAMES) {
  for (const [id, list] of Object.entries(TOOLS)) {
    const G = GAMES[id];
    if (!G) continue;
    const old = G.item,
      oldItems = G.items || [];
    G.items = [...oldItems, ...list.map(x => ({ id: x.id, n: x.n }))];
    G.item = (g, itemId, pid, ctx) => {
      const t = list.find(x => x.id === itemId);
      if (!t) return old?.(g, itemId, pid, ctx);
      (t.g2 || t.f)(g, pid, ctx);
      ctx.fx('sound', 'magic');
    };
  }
}
