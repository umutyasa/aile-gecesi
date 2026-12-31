// Bütün oyunlar baştan sona oynanır. Oyuncular yalnız kendi ekranlarında gördükleri düğmelere basar.
// Her adımda denetlenir:
//  1) her cihaza giden kısıtlı görünüm, ekranda tam olarak eskisi gibi görünür (oyun bozulmaz),
//  2) o görünümde kişinin bilmemesi gereken hiçbir şey yoktur (hile yapılamaz),
//  3) bozuk/uydurma hamleler oyunu çökertmez.
import { newRoom, apply, tick } from '../web/js/engine.js';
import { GAMES } from '../web/js/games/index.js';
import { gorunum, GIZLE } from '../web/js/games/gizle.js';
import { hamle, durum } from '../web/js/temiz.js';

let kayma = 0;
const saat = (
  t => () =>
    t
)(Date.now()); // saat yalnız biz ilerletince ilerler
Date.now = () => saat() + kayma;
const [, , SECIM, TEKRAR = '2'] = process.argv;
const rnd = n => Math.floor(Math.random() * n);
const sec = a => a[rnd(a.length)];
const coz = s =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

const V = (S, me) => ({
  me,
  S,
  isHost: me === S.host,
  isScreen: !me,
  now: Date.now(),
  name: p => S.players[p]?.name || '?',
  av: p => S.players[p]?.av || '❔',
  col: p => S.players[p]?.color || '#888',
  no: p => S.order.indexOf(p) % 8,
  ids: S.order,
});

/* ── Oyuncunun ekranından yapılabilecek hamleler ── */
const YAZI = {
  zincir: h =>
    (h.match(/([A-ZÇĞİÖŞÜ]) ile başlayan/)?.[1] || 'A') +
    'ABCDEFGHI'
      .split('')
      .sort(() => Math.random() - 0.5)
      .join('')
      .slice(0, 4),
  sayi: () => String(rnd(2000)),
  emoji: (h, S) => (rnd(3) ? 'deneme' : S.g.qs[S.g.i][1]),
  ciz: (h, S) => (rnd(3) ? 'deneme' : S.g.word || 'x'),
  adam: (h, S) => (S.g.phase === 'set' ? 'MASA ÖRTÜSÜ' : rnd(4) ? 'YANLIŞ' : S.g.word),
  avi: (h, S) => S.g.grid.slice(0, 3).join(''),
};
function hamleler(S, me) {
  const h = GAMES[S.gameId].view(S.g, V(S, me));
  const L = [...h.matchAll(/data-a="([^"]*)"/g)].map(m => JSON.parse(coz(m[1])));
  for (const [, f, ic] of h.matchAll(/<form[^>]*data-f="([^"]*)"[^>]*>([\s\S]*?)<\/form>/g)) {
    const alan = {};
    for (const [, n] of ic.matchAll(/name="([^"]+)"/g)) alan[n] = YAZI[S.gameId]?.(h, S) ?? 'kelime' + rnd(99);
    L.push({ ...JSON.parse(coz(f)), f: alan });
  }
  for (const [, k] of h.matchAll(/data-live="([^"]*)"/g))
    L.push({ ...JSON.parse(coz(k)), v: rnd(6) ? S.g.letter + 'abc' + rnd(4) : '' });
  if (S.gameId === 'yalanci' && /Atacağın kartları seç/.test(h))
    L.push({ t: 'g', x: 'play', cs: S.g.hands[me].slice(0, 1 + rnd(3)) });
  if (
    S.gameId === 'refleks' &&
    /data-reflex/.test(h) &&
    !/disabled/.test(h.match(/<button class="reflex[^>]*>/)?.[0] || '')
  )
    L.push({ t: 'g', x: 'tap', ms: 150 + rnd(400), early: S.g.phase === 'wait' });
  // önce taş, sonra gideceği yer seçilir; seçim telefonda kaldığı için hamle kuraldan alınır
  if (S.gameId === 'dama' && /data-tas/.test(h)) L.push({ t: 'g', ...GAMES.dama.auto(S.g, me, null, 1) });
  if (S.gameId === 'okey' && /data-taslat/.test(h))
    L.push({ t: 'g', x: 'disc', c: sec(S.g.tabs.find(t => t.ps.includes(me)).racks[me]) });
  if (S.gameId === 'emlak' && S.g.ps[S.g.ti] === me && ['roll', 'act'].includes(S.g.phase) && !rnd(6)) {
    const g = S.g,
      to = sec(g.ps.filter(p => p !== me));
    const mal = p =>
      Object.keys(g.own)
        .filter(i => g.own[i] === p && !g.co[i])
        .map(Number);
    L.push({ t: 'g', x: 'trade', to, give: mal(me).slice(0, 1), get: mal(to).slice(0, 1), f: { gm: '10', tm: '' } });
    const i = mal(me).find(i => !g.h[i]);
    if (i !== undefined) L.push({ t: 'g', x: 'part', i, to });
  }
  return L;
}

/* ── Gizli kalması gerekenler: [açıklama, sızdı mı] ── */
const icinde = (o, x) => JSON.stringify(o).includes(JSON.stringify(x));
const elSizdi = (tam, k, me, H = 'hands') =>
  Object.entries(tam[H]).some(
    ([p, el]) => p !== me && el.some((c, i) => !(tam[H][me] || []).includes(c) && k[H][p][i] !== 0),
  );
const masaEl = (H, ek) => (g, k, me) =>
  g.tabs.flatMap((t, i) => [
    ['başkasının eli', elSizdi(t, k.tabs[i], me, H)],
    ['deste', (k.tabs[i].d || []).some(Boolean)],
    ...(ek?.(t, k.tabs[i], me) || []),
  ]);
const oyA = (g, k, me, alan = 'votes') => Object.entries(k[alan] || {}).some(([p, x]) => p !== me && x !== 1);
const SIZINTI = {
  ish: (g, k, me) =>
    ['write', 'grace'].includes(g.phase)
      ? [
          [
            'başkasının cevabı',
            Object.entries(k.ans).some(([p, a]) => p !== me && Object.values(a).some(x => typeof x === 'string' && x)),
          ],
        ]
      : [],
  casus: (g, k, me) =>
    g.phase === 'done'
      ? []
      : [
          ['casusun kim olduğu', me !== g.spy && g.phase !== 'spyguess' && !!k.spy],
          ['yer (casusa)', me === g.spy && k.loc !== null],
          ['yer (izleyiciye)', !g.ps.includes(me) && icinde(k, g.loc)],
          ['oylar', oyA(g, k, me)],
        ],
  ciz: (g, k, me) =>
    me === g.drawer || g.phase === 'rev'
      ? []
      : [
          ['kelime', !!g.word && icinde(k, g.word)],
          ['seçenekler', k.choices.length > 0],
        ],
  blof: (g, k, me) =>
    g.phase === 'reveal'
      ? [['sonraki sorular', k.qs.some((q, i) => i !== g.i && q)]]
      : [
          ['gerçek cevap', k.qs[g.i].length > 1 || (g.phase === 'pick' && k.opts.some(o => 'truth' in o))],
          ['kimin yazdığı', k.opts?.some(o => o.by.some(p => p !== me))],
          ['başkasının yalanı', Object.entries(k.fake).some(([p, x]) => p !== me && x !== 1)],
          ['seçimler', oyA(g, k, me, 'pick')],
        ],
  kim: (g, k, me) => (g.phase === 'vote' ? [['oylar', oyA(g, k, me)]] : []),
  bilgi: (g, k, me) => [
    ['sonraki sorular', k.qs.some((q, i) => i !== g.i && q)],
    ['doğru cevap', g.phase === 'ask' && 'a' in k.qs[g.i]],
    ['başkasının cevabı', g.phase === 'ask' && oyA(g, k, me, 'ans')],
    ['kendi sonucu erken', g.phase === 'ask' && 'ok' in (k.ans[me] || {})],
  ],
  emoji: (g, k, me) =>
    g.phase === 'ask'
      ? [
          ['cevap', !g.ok[me] && icinde(k, g.qs[g.i][1])],
          ['sonraki sorular', k.qs.some((q, i) => i !== g.i && q)],
        ]
      : [],
  sayi: (g, k, me) =>
    g.phase === 'ask'
      ? [
          ['cevap', k.qs[g.i][1] !== 0],
          ['tahminler', oyA(g, k, me, 'ans')],
        ]
      : [],
  refleks: (g, k) => [
    ['yeşil anı', 'goAt' in k],
    ['tuzak', 'trap' in k],
  ],
  patates: (g, k) => (g.phase === 'play' ? [['patlama anı', 'boom' in k]] : []),
  adam: (g, k, me) =>
    g.phase === 'play' && me !== g.setter
      ? [['harfler', [...k.word].some(c => !' ·'.includes(c) && !g.got.includes(c))]]
      : [],
  avi: (g, k, me) =>
    g.phase === 'play'
      ? [['başkasının kelimeleri', Object.entries(k.words).some(([p, w]) => p !== me && w.some(Boolean))]]
      : [],
  tabu: takim,
  sinema: takim,
  tombala: (g, k, me) => [
    ['torba', k.bag.length > 0],
    ['başkasının kartları', g.phase === 'sec' && Object.keys(k.secenek).some(p => p !== me)],
    ['başkasının seçimi', g.phase === 'sec' && Object.entries(k.sec).some(([p, x]) => p !== me && x !== 1)],
  ],
  vampir(g, k, me) {
    if (g.phase === 'over') return [];
    const ben = g.role[me] === 'vampir';
    return [
      [
        'roller',
        Object.keys(k.role).some(
          p => p !== me && !(ben && g.role[p] === 'vampir') && !(g.phase === 'dusk' && p === g.hanged),
        ),
      ],
      ['gece hamleleri', Object.keys(k.night).some(p => p !== me && !(ben && g.role[p] === 'vampir'))],
      ['kâhinin gördükleri', Object.keys(k.seen).some(p => p !== me)],
      ['oylar', oyA(g, k, me)],
    ];
  },
  tkm: (g, k, me) => (g.m ? [['rakibin seçimi', Object.entries(k.m.ch).some(([p, x]) => p !== me && x !== 1)]] : []),
  hafiza: (g, k) =>
    g.m ? [['kapalı kartlar', k.m.cards.some((c, i) => c && !g.m.open.includes(i) && g.m.got[i] === undefined)]] : [],
  amiral: (g, k, me) =>
    g.m
      ? [
          [
            'rakibin gemileri',
            k.m.occ.some((o, y) => g.m.p[y] !== me && o.some((s, i) => s !== -1 && !g.m.shots[y][i])),
          ],
        ]
      : [],
  pisti: masaEl('hands', (t, k) => [['alınan kartlar', Object.values(k.cap).some(x => x.some(Boolean))]]),
  batak: masaEl('hands'),
  okey: masaEl('racks'),
  sonkart: (g, k, me) => [
    ['başkasının eli', elSizdi(g, k, me)],
    ['deste', k.deck.some(Boolean)],
    ['çekilen kart', g.ps[g.ti] !== me && !!k.drawn],
    ['+4 kuralı', !!k.f4 && 'legal' in k.f4],
  ],
  papaz: (g, k, me) => [['başkasının eli', elSizdi(g, k, me)]],
  yalanci: (g, k, me) => [
    ['başkasının eli', elSizdi(g, k, me)],
    ['yığın', k.pile.some(Boolean)],
    ['atılan kartlar', !!k.last && k.last.cs.some(Boolean)],
  ],
  otuzbir: (g, k, me) => [
    ['deste', k.d.some(Boolean)],
    ['başkasının eli', g.phase === 'play' && Object.entries(k.hands).some(([p, h]) => p !== me && h.some(Boolean))],
  ],
  emlak: (g, k, me) => [
    ['gizli görev', Object.entries(k.pl).some(([p, x]) => p !== me && x.mis)],
    ['sabotaj kartları', Object.entries(k.pl).some(([p, x]) => p !== me && x.cards.length)],
    ['hisseler', Object.entries(k.pl).some(([p, x]) => p !== me && Object.keys(x.st).length)],
    ['başkasına yapılan teklif', k.offers.some(o => o.to !== me && o.from !== me)],
  ],
};
function takim(g, k, me) {
  const t = g.k % 2,
    n = g.teams[t][g.ni[t] % g.teams[t].length];
  return [
    ['sıradaki kelimeler', k.deck.length > 0],
    ['tahmin eden takıma kelime', g.phase === 'play' && me !== n && !g.teams[1 - t].includes(me) && k.card !== null],
  ];
}

/* ── Uydurma hamle ── */
const COP = [
  null,
  true,
  -1,
  1e9,
  NaN,
  0.5,
  '',
  '__proto__',
  'constructor',
  'length',
  [],
  [[]],
  {},
  '<img src=x onerror=1>',
  'p0',
  'S10',
  99,
  { x: { y: {} } },
];
const ALAN = [
  'i',
  'c',
  'p',
  'k',
  'n',
  'l',
  'w',
  'cs',
  'to',
  'v',
  's',
  'id',
  'loc',
  'ms',
  'tab',
  'give',
  'get',
  'from',
  'ok',
];
function bozuk(ornek) {
  const a = { ...ornek };
  for (let i = 0; i < 1 + rnd(3); i++) a[sec(ALAN)] = sec(COP);
  if (!rnd(4)) a.f = sec([null, { v: sec(COP) }, { gm: 'Infinity', tm: '-5' }, 'x']);
  return hamle(JSON.stringify(a)) || { t: 'g' };
}

let kirmizi = 0;
const ozet = {};
const hata = (G, ne, ek = '') => {
  const k = G.id + '|' + ne;
  if (ozet[k]) return void ozet[k]++;
  ozet[k] = 1;
  kirmizi++;
  console.log('KIRMIZI', G.id, ne, ek);
};
function denetle(S, G, izleyenler) {
  for (const me of izleyenler) {
    let tamE;
    try {
      tamE = G.view(S.g, V(S, me));
    } catch (e) {
      hata(G, 'ekran çöktü', e.stack.split('\n').slice(0, 2).join(' | '));
      continue;
    }
    if (tamE.includes('undefined') || tamE.includes('NaN'))
      hata(G, 'ekranda undefined/NaN', me + ' ' + (tamE.match(/.{50}(undefined|NaN).{20}/)?.[0] || ''));
    const js = JSON.stringify(gorunum(S, me));
    const K = JSON.parse(js);
    let kE;
    try {
      kE = G.view(K.g, V(K, me));
    } catch (e) {
      hata(G, 'kısıtlı ekran çöktü', S.g.phase + ' ' + e.stack.split('\n').slice(0, 2).join(' | '));
      continue;
    }
    if (kE !== tamE) {
      let i = 0;
      while (kE[i] === tamE[i]) i++;
      hata(
        G,
        'kısıtlı ekran farklı',
        `${S.g.phase} ${me === null ? 'ekran' : me}\n   tam : …${tamE.slice(Math.max(0, i - 60), i + 80)}\n   kıs.: …${kE.slice(Math.max(0, i - 60), i + 80)}`,
      );
    }
    for (const [ne, sizdi] of SIZINTI[G.id]?.(S.g, K.g, me) || [])
      if (sizdi) hata(G, 'SIZINTI: ' + ne, `${S.g.phase ?? ''} izleyen ${me}`);
    // kimin beklendiği herkese açık; rolü, şüpheyi ya da gizli teklifi ele verdiği yerlerde değil
    const gizliSira = {
      vampir: p => S.g.phase === 'night' && p !== me,
      yalanci: p => p !== S.g.ps[S.g.ti],
      emlak: p => !S.g.vote && p !== me && p !== S.g.ps[S.g.ti],
    }[G.id];
    if (gizliSira && K.turn?.ps.some(gizliSira)) hata(G, 'SIZINTI: sıradaki oyuncular');
    if (!durum(js)) hata(G, 'görünüm okunamadı');
  }
}

const oyunlar = Object.values(GAMES).filter(G => !SECIM || SECIM.split(',').includes(G.id));
let adimT = 0;
for (const G of oyunlar) {
  const boylar = [...new Set([G.min, Math.min(G.max, Math.max(G.min, 4)), G.max])];
  for (const n of boylar)
    for (let r = 0; r < +TEKRAR; r++) {
      kayma = 0;
      const S = newRoom('1234', 'p0');
      for (let i = 0; i < n; i++) apply(S, 'p' + i, { t: 'join', name: 'Oyuncu' + i, av: '🐼' });
      apply(S, 'izle', { t: 'join', name: 'İzleyen', av: '🐼' });
      apply(S, 'izle', { t: 'spec', v: true });
      if (r % 2) apply(S, 'p0', { t: 'turnlimit', v: 0 });
      const opts = Object.fromEntries((G.options || []).filter(o => o.v && rnd(2)).map(o => [o.k, sec(o.v)]));
      try {
        apply(S, 'p0', { t: 'start', game: G.id, opts });
      } catch (e) {
        hata(G, 'başlamadı', e.message);
        continue;
      }
      if (S.phase !== 'game') {
        hata(G, 'başlamadı', S.banner?.text);
        continue;
      }
      const herkes = [...S.order, null];
      const enCok = G.id === 'yazboz' ? 60 : 80000;
      let k = 0;
      for (; S.phase === 'game' && k < enCok; k++) {
        adimT++;
        kayma += rnd(4) ? 300 : 1500;
        try {
          tick(S);
        } catch (e) {
          hata(G, 'döngü hatası', e.stack.split('\n').slice(0, 2).join(' | '));
          break;
        }
        if (S.phase !== 'game') break;
        const p = sec(S.order);
        const L = hamleler(S, p);
        const a = L.length ? sec(L) : { t: 'g', x: 'play' };
        const oynayan = p;
        try {
          if (!rnd(5)) apply(S, sec(S.order), bozuk(a));
          if (S.phase === 'game' && L.length) apply(S, oynayan, hamle(JSON.stringify(a)));
        } catch (e) {
          hata(G, 'hamle hatası', JSON.stringify(a).slice(0, 120) + ' ' + e.stack.split('\n').slice(0, 3).join(' | '));
        }
        delete S._fx;
        if (S.phase === 'game' && (k < 40 || k % (k < 1500 ? 7 : 211) === 0))
          denetle(S, G, k < 10 ? herkes : [sec(herkes), null]);
      }
      // sonuç ekranında ve lobiye dönünce de herkesin görünümü çıkmalı (bekleyen, sıra gibi artıklar kalmamalı)
      for (const son of ['sonuç', 'lobi'])
        try {
          herkes.forEach(p => gorunum(S, p));
          if (son === 'sonuç' && S.phase === 'result') apply(S, 'p0', { t: 'lobby' });
          if (G.sureli?.(S.g)) hata(G, 'süre artığı', son);
        } catch (e) {
          hata(G, son + ' görünümü', e.stack.split('\n').slice(0, 2).join(' | '));
        }
      if (G.id !== 'yazboz' && S.phase !== 'lobby')
        hata(G, 'oyun bitmedi', `${n} kişi, ${k} adım, aşama ${S.g?.phase}`);
    }
}
const gizlisiz = Object.keys(GAMES).filter(id => !GIZLE[id]);
console.log(
  `oyunlar: ${oyunlar.length} oyun, ${adimT} adım, ${kirmizi} kırmızı · gizli bilgisi olmayanlar: ${gizlisiz.join(', ')}`,
);
if (kirmizi) process.exit(1);
