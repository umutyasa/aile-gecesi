import { esc, sayi, shuffle, pick } from '../util.js';

export const A = o => `data-a="${esc(JSON.stringify(o))}"`;
export const F = o => `data-f="${esc(JSON.stringify(o))}"`;
export const timer = (end, big) => `<span class="timer${big ? ' big' : ''}" data-end="${end}"></span>`;
export const chip = (v, p, extra = '') =>
  `<span class="chip" style="--c:${v.col(p)}">${v.av(p)} ${esc(v.name(p))}${extra}</span>`;
export const chips = (v, ps, mark = () => '') =>
  `<div class="chips">${ps.map(p => chip(v, p, mark(p))).join('')}</div>`;
/** Puan tablosu: ara ekranlarda ve sonuçta aynı görünür. art: { oyuncu: bu elde aldığı } */
export const board = (v, scores, baslik = '', art = null) => {
  const r = Object.entries(scores || {}).sort((a, b) => b[1] - a[1]);
  return `<div class="card tablo">${baslik ? `<h4>${baslik}</h4>` : ''}${r
    .map(
      ([p, s], i) =>
        `<div class="tsat ${p === v.me ? 'ben' : ''}" data-k="t${p}" data-u="t${p}"><span class="tsira s${i}">${i + 1}</span><span class="tav" style="--c:${v.col(p)}">${v.av(p)}</span><span class="tad">${esc(v.name(p))}</span><span class="tpuan">${art?.[p] ? `<i class="tart">${art[p] > 0 ? '+' : ''}${art[p]}</i>` : ''}<b data-say="${s}">${sayi(s)}</b></span></div>`,
    )
    .join('')}</div>`;
};
export const waiting = (v, ps, done) =>
  `<div class="muted small">Bekleniyor: ${
    ps
      .filter(p => done[p] === undefined || done[p] === null || done[p] === false)
      .map(p => v.av(p) + ' ' + esc(v.name(p)))
      .join(', ') || '—'
  }</div>`;
/** Ara ekranı ilerleten düğme. Kendiliğinden ilerleyecekse kalan süre düğmenin içinde akar. */
export function hostBtn(v, label, a, cls = '', yetkili = v.isHost, masa = 0) {
  const s = v.S?.ileri?.['m' + masa];
  const sure = s && s.x === a.x ? `--sure:${s.ms}ms;--gec:${Math.min(0, s.at - v.now)}ms` : '';
  if (yetkili)
    return `<button class="btn ${cls} ${sure ? 'akan' : ''}" style="${sure}" ${A(a)}><span>${label}</span></button>`;
  return sure ? `<div class="akan-bilgi" style="${sure}"><span>Birazdan devam ediyor</span></div>` : '';
}
/** Süresi belli bir ara ekranı ilerleten düğme (bas ms'de başladı, ms sonra kendiliğinden geçer) */
export const akan = (v, label, a, bas, ms, yetkili) => {
  const s = `--sure:${ms}ms;--gec:${Math.min(0, bas - v.now)}ms`;
  return yetkili
    ? `<button class="btn big akan" data-k="akan${bas}" style="${s}" ${A(a)}><span>${label}</span></button>`
    : `<div class="akan-bilgi" data-k="akan${bas}" style="${s}"><span>Birazdan devam ediyor</span></div>`;
};
/** Oyunun adı ve turu üst çubukta gösterilir; ekranı çizen buraya yazar, üst çubuk okur */
export const baslik = { alt: '' };
export const title = (G, alt = '') => {
  baslik.alt = alt;
  return '';
};
export const isPlayer = (g, v) => g.ps?.includes(v.me);

// 2 kişilik oyunlar için turnuva sarmalayıcı. view2 → { tahta, olay, alt }
const ARA = 6000;
export function duel(def) {
  const M = {
    ...def,
    cat: 'duel',
    min: def.bot ? 1 : 2,
    bots: !!def.bot,
    waiting: def.bot ? g => (g.m && !g.m.win ? g.m.p.filter((p, i) => def.bot(g.m, i) != null) : []) : undefined,
    auto: def.bot ? (g, p, ctx, lvl) => (g.m && !g.m.win ? def.bot(g.m, g.m.p.indexOf(p), lvl || 2) : null) : undefined,
    max: 8,
    init(ctx, opts) {
      const ps = shuffle(ctx.ids());
      const g = { ps, wins: Object.fromEntries(ps.map(p => [p, 0])), opts, next: [], draws: 0, round: 0 };
      if (ps.length === 2) {
        g.bo3 = true;
        g.pairs = [[ps[0], ps[1]]];
        g.round = 1;
      } else g.pairs = makePairs(ps, g);
      g.mi = 0;
      startMatch(def, g, ctx);
      return g;
    },
    act(g, pid, a, ctx) {
      if (a.x === 'cont') {
        if (g.m?.win && (g.m.p.includes(pid) || pid === ctx.S.host)) advance(def, g, ctx);
        return;
      }
      if (!g.m || g.m.win || !g.m.p.includes(pid)) return;
      def.act2(g.m, pid, a, ctx);
      if (g.m.win) onWin(g, ctx);
    },
    tick(g, ctx) {
      if (g.m && !g.m.win && def.tick2) {
        def.tick2(g.m, ctx);
        if (g.m.win) onWin(g, ctx);
      }
      if (g.m?.win && Date.now() - g.m.winAt > ARA) advance(def, g, ctx);
    },
    forceEnd(g, ctx) {
      ctx.end(g.wins, { title: 'Turnuva yarıda bitti' });
    },
    view(g, v) {
      const m = g.m,
        kazan = m.win && m.win !== 'draw' ? m.win : null;
      const asama = g.bo3
        ? '2 maç alan kazanır'
        : g.pairs.length === 1 && !g.next.length
          ? 'Final'
          : `Tur ${g.round}, maç ${g.mi + 1}/${g.pairs.length}`;
      const r = def.view2(m, v);
      const son = !m.win
        ? ''
        : m.win === 'draw'
          ? 'Berabere, bir daha!'
          : `${kazan === v.me ? 'Kazandın!' : `${esc(v.name(kazan))} kazandı`}${m.coin ? '<small>İki kez berabere bitti, yazı tura atıldı</small>' : ''}`;
      const alt = m.win
        ? akan(v, 'Devam', { t: 'g', x: 'cont' }, m.winAt, ARA, m.p.includes(v.me) || v.isHost)
        : r.alt || '';
      return `${title(M, asama)}<div class="orta duello">${r.tahta}${son ? `<p class="olay mac-son ${kazan === v.me ? 'ben' : ''}" role="status">${son}</p>` : `<p class="olay" role="status">${r.olay || ''}</p>`}</div>${alt ? `<div class="alt">${alt}</div>` : ''}`;
    },
  };
  return M;
}
function makePairs(ps, g) {
  const pairs = [],
    list = ps.slice();
  g.round++;
  g.next = [];
  while (list.length > 1) pairs.push([list.shift(), list.shift()]);
  if (list.length) g.next.push(list[0]);
  return pairs;
}
function startMatch(def, g, ctx) {
  const [a, b] = g.pairs[g.mi];
  const p = g.flip ? [b, a] : [a, b];
  g.m = { ...def.init2(p[0], p[1], g.opts || {}, ctx), p, win: null };
}
function onWin(g, ctx) {
  g.m.winAt = Date.now();
  if (g.m.win === 'draw') {
    g.draws++;
    if (g.draws >= 2) {
      g.m.win = pick(g.m.p);
      g.m.coin = true;
    } else {
      ctx.fx('sound', 'boing');
      return;
    }
  }
  g.wins[g.m.win] = (g.wins[g.m.win] || 0) + 1;
  ctx.fx('sound', 'win');
}
function advance(def, g, ctx) {
  const w = g.m.win;
  g.flip = !g.flip;
  if (w === 'draw') return startMatch(def, g, ctx);
  g.draws = 0;
  if (g.bo3) {
    const [a, b] = g.pairs[0];
    if (g.wins[a] >= 2 || g.wins[b] >= 2) return finish(g, ctx, w);
    return startMatch(def, g, ctx);
  }
  g.next.push(w);
  g.mi++;
  if (g.mi >= g.pairs.length) {
    if (g.next.length === 1) return finish(g, ctx, g.next[0]);
    g.pairs = makePairs(shuffle(g.next), g);
    g.mi = 0;
  }
  startMatch(def, g, ctx);
}
function finish(g, ctx, champ) {
  const sc = { ...g.wins };
  sc[champ] = (sc[champ] || 0) + 100;
  ctx.end(sc, {
    title: `Şampiyon: ${ctx.name(champ)}`,
    album: `${ctx.name(champ)}, ${g.gname || 'turnuvayı'} kazandı`,
  });
}

// süre yardımcıları
export const secs = (g, k) => g.opts?.[k] || 0;
export const allDone = (ps, done) => ps.every(p => done[p] !== undefined && done[p] !== null);

/** gerçek zar yüzü (noktalı) */
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
export const die = n =>
  `<span class="die">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => `<i class="${PIPS[n]?.includes(k) ? 'on' : ''}"></i>`).join('')}</span>`;
