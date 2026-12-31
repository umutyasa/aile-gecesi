import { A, timer, title } from './common.js';
import { olay } from './kart.js';
import { esc, pick, shuffle, range } from '../util.js';

function card() {
  for (let tries = 0; tries < 50; tries++) {
    const rows = range(3).map(() => shuffle(range(9)).slice(0, 5));
    const colCount = range(9).map(c => rows.filter(r => r.includes(c)).length);
    if (colCount.some(x => x === 0)) continue;
    const grid = range(3).map(() => Array(9).fill(null));
    for (let c = 0; c < 9; c++) {
      const lo = c === 0 ? 1 : c * 10,
        hi = c === 8 ? 90 : c * 10 + 9;
      const rs = range(3).filter(r => rows[r].includes(c));
      const nums = shuffle(range(hi - lo + 1).map(x => x + lo))
        .slice(0, rs.length)
        .sort((a, b) => a - b);
      rs.forEach((r, i) => (grid[r][c] = nums[i]));
    }
    return grid;
  }
}
const HIZLAR = [2, 3, 4, 6, 9]; // iki sayı arası, saniye
const rowDone = (row, has) => row.filter(n => n !== null).every(has);

function secimEkrani(g, v) {
  const benim = g.secenek[v.me],
    sec = benim ? g.sec[v.me] : undefined,
    secen = g.ps.filter(p => g.sec[p] !== undefined).length;
  return `${title(tombala, 'Kart seçimi')}<div class="orta"><div class="tb-secim"><p class="olay">${!benim ? 'Oyuncular kartını seçiyor' : sec === undefined ? 'Kartını seç' : 'Seçtin, istersen değiştir'}</p>${g.secBit ? timer(g.secBit) : ''}</div><div class="tb-secen" aria-label="${secen}/${g.ps.length} kişi seçti">${g.ps
    .map(
      p =>
        `<span class="${g.sec[p] !== undefined ? 'tamam' : ''}" data-k="s${p}"><i class="jeton" style="--c:${v.col(p)}">${v.av(p)}</i>${benim ? '' : `<b>${esc(v.name(p))}</b>`}</span>`,
    )
    .join('')}</div></div>${
    benim
      ? `<div class="alt tb-uclu ${sec === undefined ? '' : 'secildi'}">${benim
          .map(
            (k, i) =>
              `<button class="tb-kart ${sec === i ? 'on' : ''}" data-k="k${i}" aria-pressed="${sec === i}" aria-label="${i + 1}. kart: ${k.flat().filter(Boolean).join(', ')}" ${A({ t: 'g', x: 'sec', i })}><span class="tk" style="--c:${v.col(v.me)}">${k
                .map(r => `<span class="tk-s">${r.map(n => (n === null ? '<i></i>' : `<b>${n}</b>`)).join('')}</span>`)
                .join('')}</span></button>`,
          )
          .join('')}</div>`
      : ''
  }`;
}

export const tombala = {
  id: 'tombala',
  name: 'Tombala',
  cat: 'grup',
  min: 2,
  max: 8,
  badge: 'Tombala Kralı',
  desc: 'Üç karttan birini seçersin, sayıları uygulama çeker. Çinko ve tombala otomatik.',
  options: [
    { k: 'speed', l: 'Kaç saniyede bir sayı çekilsin?', v: ['Elle', ...HIZLAR], d: 4 },
    { k: 'secSn', l: 'Kart seçme süresi (saniye)', v: [5, 10, 15], d: 10 },
  ],
  init(ctx, o) {
    const ps = ctx.ids();
    const g = {
      ps,
      cards: {},
      bag: shuffle(range(90).map(x => x + 1)),
      drawn: [],
      wins: { c1: [], c2: [], t: [] },
      phase: 'sec',
      secenek: {}, // herkesin yalnız kendi gördüğü üç kart
      sec: {},
      speed: o.speed ?? 4,
      secSn: o.secSn ?? 10,
      last: null,
      bonus: {},
      score: Object.fromEntries(ps.map(p => [p, 0])),
    };
    const cikan = new Set(); // aynı kart iki kez dağıtılmaz
    ps.forEach(
      p =>
        (g.secenek[p] = range(3).map(() => {
          let k;
          do k = card();
          while (cikan.has(k.join()));
          cikan.add(k.join());
          return k;
        })),
    );
    return g;
  },
  /** Seçim bitti: seçmeyene ilk kartı verilir, çekiliş başlar */
  basla(g, ctx) {
    g.ps.forEach(p => (g.cards[p] = g.secenek[p][g.sec[p] ?? 0]));
    g.phase = 'play';
    delete g.secenek;
    delete g.sec;
    delete g.secBit;
    g.startAt = Date.now();
    g.nextAt = typeof g.speed === 'number' ? Date.now() + 3000 : null;
    ctx.fx('sound', 'pop');
  },
  draw(g, ctx) {
    if (g.phase !== 'play' || !g.bag.length) return;
    let n;
    if (g.force) {
      n = g.force;
      g.bag = g.bag.filter(x => x !== n);
      g.force = null;
    } else n = g.bag.pop();
    g.drawn.push(n);
    g.last = n;
    ctx.fx('sound', 'pop');
    const has = p => x => g.drawn.includes(x) || (g.bonus[p] || []).includes(x);
    const stage = !g.wins.c1.length ? 'c1' : !g.wins.c2.length ? 'c2' : 't';
    const hit = [];
    for (const p of g.ps) {
      const done = g.cards[p].filter(r => rowDone(r, has(p))).length;
      if ((stage === 'c1' && done >= 1) || (stage === 'c2' && done >= 2) || (stage === 't' && done >= 3)) hit.push(p);
    }
    if (hit.length) {
      g.wins[stage] = hit;
      const pts = { c1: 5, c2: 10, t: 20 }[stage];
      hit.forEach(p => (g.score[p] += pts));
      const nm = { c1: '1. ÇİNKO', c2: '2. ÇİNKO', t: 'TOMBALA' }[stage];
      ctx.say(`${nm}! ${hit.map(ctx.name).join(', ')}`, stage === 't' ? '🎉' : '🔔');
      ctx.fx('confetti');
      if (stage === 't') {
        g.phase = 'done';
        g.doneAt = Date.now();
      }
    }
    g.at = Date.now();
    if (typeof g.speed === 'number') g.nextAt = Date.now() + g.speed * 1000;
  },
  act(g, p, a, ctx) {
    if (a.x === 'sec' && g.phase === 'sec' && g.secenek[p]) {
      if (!Number.isInteger(a.i) || !g.secenek[p][a.i]) return;
      g.sec[p] = a.i;
      if (g.ps.every(q => g.sec[q] !== undefined)) this.basla(g, ctx);
      return;
    }
    if (a.x === 'draw' && p === ctx.S.host && g.speed === 'Elle') return this.draw(g, ctx);
    if (a.x === 'pause' && p === ctx.S.host) {
      g.paused = !g.paused;
      if (!g.paused && typeof g.speed === 'number') g.nextAt = Date.now() + 2000;
      return;
    }
    // hız oyun sürerken de değişir; rövanşta aynı kalır
    if (a.x === 'hiz' && p === ctx.S.host && g.phase === 'play' && HIZLAR.includes(g.speed)) {
      g.speed = HIZLAR[(HIZLAR.indexOf(g.speed) + 1) % HIZLAR.length];
      if (g.opts) g.opts.speed = g.speed;
      g.at = Date.now();
      if (!g.paused) g.nextAt = Date.now() + g.speed * 1000;
      return;
    }
    if (a.x === 'end' && p === ctx.S.host && g.phase === 'done')
      ctx.end(g.score, { album: `Tombala: ${g.wins.t.map(ctx.name).join(', ')} tombala yaptı` });
  },
  tick(g, ctx) {
    if (g.phase === 'sec') {
      g.secBit ||= Date.now() + g.secSn * 1000; // süre geri sayım bitince başlar
      for (const p of g.ps) {
        const x = ctx.S.players[p];
        if (!x || x.bot || x.yb || x.gitti) g.sec[p] ??= 0;
      }
      if (Date.now() > g.secBit || g.ps.every(p => g.sec[p] !== undefined)) this.basla(g, ctx);
      return;
    }
    if (g.phase === 'play' && !g.paused && g.nextAt && Date.now() > g.nextAt) this.draw(g, ctx);
    if (g.phase === 'done' && Date.now() - g.doneAt > 8000)
      ctx.end(g.score, { album: `Tombala: ${g.wins.t.map(ctx.name).join(', ')} tombala yaptı` });
  },
  items: [
    { id: 'sans', n: 'Şans Sayısı (kartından 1 sayı işaretlenir)' },
    { id: 'sonraki', n: 'Sonraki sayı onun kartından gelsin' },
  ],
  item(g, id, pid, ctx) {
    const nums = (g.cards[pid] || [])
      .flat()
      .filter(n => n && !g.drawn.includes(n) && !(g.bonus[pid] || []).includes(n));
    if (!nums.length) return;
    if (id === 'sans') {
      (g.bonus[pid] ||= []).push(pick(nums));
      ctx.say(`${ctx.name(pid)} gizli bir şans sayısı buldu! 🍀`, '🍀');
    }
    if (id === 'sonraki') g.force = pick(nums);
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    if (g.phase === 'sec') return secimEkrani(g, v);
    const c = g.cards[v.me],
      W = g.wins,
      cikti = new Set(g.drawn);
    const kart = (p, buyuk) => {
      const var_ = n => cikti.has(n) || (g.bonus[p] || []).includes(n);
      return `<div class="tk ${buyuk ? 'buyuk' : ''}" style="--c:${v.col(p)}">${g.cards[p]
        .map(
          r =>
            `<div class="tk-s ${rowDone(r, var_) ? 'cinko' : ''}">${r
              .map(n =>
                n === null
                  ? '<i></i>'
                  : `<b class="${var_(n) ? 'pul-var' : ''} ${n === g.last ? 'yeni' : ''}">${n}</b>`,
              )
              .join('')}</div>`,
        )
        .join('')}</div>`;
    };
    const hedef = [
      ['c1', '1. çinko', 5],
      ['c2', '2. çinko', 10],
      ['t', 'Tombala', 20],
    ];
    const sirada = hedef.find(([k]) => !W[k].length);
    // hedefe kaç sayı kaldığı: en dolu satırlardan sayılır
    let kalan = '';
    if (c && sirada && g.phase === 'play') {
      const eksik = c
        .map(r => r.filter(n => n !== null && !cikti.has(n) && !(g.bonus[v.me] || []).includes(n)).length)
        .sort((a, b) => a - b);
      const n = eksik.slice(0, { c1: 1, c2: 2, t: 3 }[sirada[0]]).reduce((a, b) => a + b, 0);
      kalan = `${sirada[1]} için ${n} sayı kaldı`;
    }
    const sure = g.nextAt && g.phase === 'play' && !g.paused ? g.nextAt - (g.at || g.startAt || 0) : 0;
    const top = `<div class="tb-ust"><i class="uc u-tb-torba tb-torba"></i><div class="tb-top" data-k="${g.last}">${sure > 0 ? `<svg class="hlk" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.9" style="animation-duration:${sure}ms;animation-delay:${Math.min(0, (g.at || g.startAt || v.now) - v.now)}ms"/></svg>` : ''}<i class="uc u-tb-tas"></i><b class="t${Math.floor((g.last || 0) / 10) % 5}">${g.last ?? '?'}</b></div><div class="tb-son">${g.drawn
      .slice(-7, -1)
      .reverse()
      .map(n => `<span data-k="${n}" data-u="tb${n}" class="t${Math.floor(n / 10) % 5}">${n}</span>`)
      .join('')}</div></div>`;
    const oduller = `<div class="tb-odul">${hedef.map(([k, ad, p]) => `<span class="${W[k].length ? 'alindi' : sirada?.[0] === k ? 'sirada' : ''}"><b>${W[k].map(q => v.av(q)).join('') || `${p} puan`}</b>${ad}</span>`).join('')}</div>`;
    const pano = `<div class="tb-pano">${range(90)
      .map(n => `<i class="${cikti.has(n + 1) ? 'var' : ''}">${n + 1}</i>`)
      .join('')}</div>`;
    const h = `${title(tombala, `${g.drawn.length} sayı çekildi`)}<div class="orta">${top}${oduller}${olay(g.phase === 'done' ? `Tombala: ${W.t.map(v.name).join(', ')}` : g.paused ? 'Çekiliş durdu' : kalan)}${
      c
        ? ''
        : `${pano}<div class="tb-kartlar">${g.ps.map(p => `<div><b>${v.av(p)} ${esc(v.name(p))}</b>${kart(p)}</div>`).join('')}</div>`
    }</div>`;
    const dugme = !v.isHost
      ? ''
      : g.phase === 'done'
        ? `<button class="btn big" ${A({ t: 'g', x: 'end' })}>Sonuçlar</button>`
        : g.speed === 'Elle'
          ? `<button class="btn big" ${A({ t: 'g', x: 'draw' })}>Sayı çek</button>`
          : `<div class="tb-dugme"><button class="btn ghost sm" ${A({ t: 'g', x: 'pause' })}>${g.paused ? 'Sürdür' : 'Durdur'}</button><button class="btn ghost sm" aria-label="Çekiliş hızını değiştir" ${A({ t: 'g', x: 'hiz' })}>Hız: ${g.speed} sn</button></div>`;
    return h + (c || dugme ? `<div class="alt tb-alt">${c ? kart(v.me, true) : ''}${dugme}</div>` : '');
  },
};
