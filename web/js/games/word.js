import { A, board, hostBtn, title } from './common.js';
import { yaz, bekle, yuzler, kutular } from './parca.js';
import { taze } from './taze.js';
import { ses } from './secim.js';
import { esc, sayi, pick, shuffle, tr, norm, ALPHA, range } from '../util.js';
import { CIZ, TABU, FILMLER, TR_FREQ } from '../data/words.js';

const zero = ps => Object.fromEntries(ps.map(p => [p, 0]));
const isHost = (p, ctx) => p === ctx.S.host;
const ad = (v, p) => (p === v.me ? 'Sen' : esc(v.name(p)));
const best = (ctx, sc) => ctx.name(Object.entries(sc).sort((a, b) => b[1] - a[1])[0]?.[0]);

/* ───────── ADAM ASMACA ───────── */
export const adam = {
  id: 'adam',
  name: 'Adam Asmaca',
  icon: '🪢',
  cat: 'grup',
  min: 2,
  max: 8,
  badge: 'Harf Avcısı',
  desc: 'Biri kelime seçer, diğerleri kardan adam erimeden harf harf bulur.',
  init(ctx) {
    const ps = shuffle(ctx.ids());
    const g = { ps, r: -1, score: zero(ps) };
    this._n(g);
    return g;
  },
  _n(g) {
    g.r++;
    g.setter = g.ps[g.r % g.ps.length];
    g.phase = 'set';
    g.word = '';
    g.got = [];
    g.miss = [];
    g.gi = 0;
    g.res = null;
  },
  guessers(g) {
    return g.ps.filter(p => p !== g.setter);
  },
  act(g, p, a, ctx) {
    if (a.x === 'set' && g.phase === 'set' && p === g.setter) {
      const w = a.rand ? taze('kelime', CIZ, 1)[0] : String(a.f?.v || '');
      const W = tr(w)
        .replace(/[^A-ZÇĞİÖŞÜ ]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (W.length < 2 || W.length > 24) return;
      g.word = W;
      g.phase = 'play';
      return;
    }
    if (g.phase !== 'play') {
      if (a.x === 'next' && g.phase === 'res' && isHost(p, ctx)) {
        if (g.r + 1 >= g.ps.length) return ctx.end(g.score, { album: `Adam Asmaca: ${best(ctx, g.score)} kazandı` });
        this._n(g);
      }
      return;
    }
    const gs = this.guessers(g),
      cur = gs[g.gi % gs.length];
    if (p !== cur) return;
    if (a.x === 'letter') {
      const L = a.l;
      if (!ALPHA.includes(L) || g.got.includes(L) || g.miss.includes(L)) return;
      const n = [...g.word].filter(c => c === L).length;
      if (n) {
        g.got.push(L);
        g.score[p] += n;
        ctx.fx('sound', 'ding');
      } else {
        g.miss.push(L);
        g.gi++;
        ctx.fx('sound', 'buzz');
      }
    } else if (a.x === 'solve') {
      if (norm(a.f?.v) === g.word) {
        g.score[p] += 5;
        g.got = [...new Set(g.word.replace(/ /g, ''))];
      } else {
        g.miss.push('✗');
        g.gi++;
      }
    }
    const done = [...g.word].every(c => c === ' ' || g.got.includes(c));
    if (done) {
      g.phase = 'res';
      g.res = 'win';
      ctx.fx('sound', 'tada');
    } else if (g.miss.length >= 7) {
      g.phase = 'res';
      g.res = 'hang';
      g.score[g.setter] += 5;
      ctx.fx('sound', 'boo');
    }
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    const me = v.me,
      bas = title(adam, `Kelime ${g.r + 1}/${g.ps.length}`),
      secen = me === g.setter;
    if (g.phase === 'set')
      return `${bas}<div class="orta">${kardan(0)}<p class="olay">${secen ? 'Diğerlerinin bulacağı kelimeyi yaz' : `${v.av(g.setter)} ${esc(v.name(g.setter))} kelime seçiyor`}</p></div>${
        secen
          ? `<div class="alt">${yaz({ t: 'g', x: 'set' }, 'Gizli kelime', 'Tamam', 'type="password" maxlength="24"')}<button class="btn ghost genis" ${A({ t: 'g', x: 'set', rand: 1 })}>Rastgele kelime seç</button></div>`
          : ''
      }`;
    const gs = this.guessers(g),
      cur = gs[g.gi % gs.length],
      bitti = g.phase === 'res',
      sira = me === cur && !bitti;
    const kelime = [...g.word].map(c => (c === ' ' || g.got.includes(c) || bitti || secen ? c : '·')).join('');
    const h = `${bas}<div class="orta">${kardan(bitti && g.res === 'hang' ? 7 : g.miss.length)}${kutular(kelime, bitti ? g.res : '')}<p class="olay ${bitti ? (g.res === 'win' ? 'iyi' : 'kotu') : ''}">${bitti ? (g.res === 'win' ? 'Kelime bulundu!' : 'Kardan adam eridi!') : `${7 - g.miss.length} yanlış hakkı kaldı`}</p>${bitti ? board(v, g.score) : ''}</div>`;
    if (bitti)
      return `${h}<div class="alt">${hostBtn(v, g.r + 1 >= g.ps.length ? 'Sonuçlar' : 'Sonraki kelime', { t: 'g', x: 'next' }, 'big')}</div>`;
    return `${h}<div class="alt"><div class="harfler">${ALPHA.map(L => `<button class="harf ${g.got.includes(L) ? 'var' : g.miss.includes(L) ? 'yok' : ''}" ${sira && !g.got.includes(L) && !g.miss.includes(L) ? A({ t: 'g', x: 'letter', l: L }) : 'disabled'}>${L}</button>`).join('')}</div>${sira ? yaz({ t: 'g', x: 'solve' }, 'Kelimeyi buldum', 'Söyle', 'data-clear') : ''}</div>`;
  },
};
/** Kardan adam: her yanlışta bir parçası gider, 7. yanlışta erir */
function kardan(n) {
  const yok = k => (n > k ? ' class="gitti"' : ' class="duran"');
  const boy = 1 - n * 0.075;
  return `<svg class="kardan n${n}" viewBox="0 0 200 190" role="img" aria-label="Kardan adam, ${n} yanlış"><circle class="gunes" cx="172" cy="30" r="${12 + n * 2.6}"/><ellipse class="su" cx="100" cy="176" rx="${46 + n * 7}" ry="${5 + n * 1.1}"/><g class="govde" style="transform:scaleY(${n >= 7 ? 0.06 : boy})"><g${yok(3)}><path class="dal" d="M62 98 30 76M40 83l-6-13M40 83l-14 0"/></g><g${yok(4)}><path class="dal" d="M138 98l32-22M160 83l6-13M160 83l14 0"/></g><circle class="kar" cx="100" cy="136" r="40"/><circle class="kar" cx="100" cy="88" r="28"/><circle class="kar" cx="100" cy="51" r="21"/><g${yok(5)}><circle cx="100" cy="80" r="3.2"/><circle cx="100" cy="94" r="3.2"/><circle cx="100" cy="126" r="3.6"/></g><circle cx="92" cy="47" r="2.8"/><circle cx="108" cy="47" r="2.8"/><path class="agiz" d="${n > 4 ? 'M91 63q9-7 18 0' : 'M91 60q9 7 18 0'}"/><g${yok(2)}><path class="havuc" d="M100 51l22 5-21 4z"/></g><g${yok(1)}><path class="atki" d="M80 68q20 11 40 0l2 9q-22 12-44 0zM112 74l12 27-10 4-9-27z"/></g><g${yok(0)}><path class="sapka" d="M74 33h52v6H74zM84 8h32v26H84z"/><path class="serit-k" d="M84 26h32v6H84z"/></g></g></svg>`;
}

/* ───────── KELİME ZİNCİRİ ───────── */
const lastL = w => {
  const s = tr(w).replace(/[^A-ZÇĞİÖŞÜ]/g, '');
  let c = s.at(-1);
  if (c === 'Ğ') c = s.at(-2);
  return c;
};
export const zincir = {
  id: 'zincir',
  name: 'Kelime Zinciri',
  icon: '🔗',
  cat: 'grup',
  min: 2,
  max: 8,
  badge: 'Zincirin Halkası',
  desc: 'Önceki kelimenin son harfiyle yeni kelime söyle. Süre bitince can gider!',
  options: [{ k: 'lives', l: 'Can', v: [1, 2, 3], d: 2 }],
  init(ctx, o) {
    const ps = shuffle(ctx.ids());
    const first = pick(['ELMA', 'KİTAP', 'ARABA', 'DENİZ', 'KALEM', 'MASA', 'ÇİÇEK']);
    return {
      ps,
      lives: Object.fromEntries(ps.map(p => [p, o.lives || 2])),
      out: [],
      words: [{ w: first }],
      turnP: ps[0],
      end: Date.now() + 20000,
      veto: {},
      score: zero(ps),
      turnTime: 20,
    };
  },
  alive(g) {
    return g.ps.filter(p => g.lives[p] > 0);
  },
  cur(g) {
    return g.turnP;
  },
  nextOf(g, p) {
    const n = g.ps.length;
    let i = g.ps.indexOf(p);
    for (let k = 0; k < n; k++) {
      i = (i + 1) % n;
      if (g.lives[g.ps[i]] > 0) return g.ps[i];
    }
    return p;
  },
  lose(g, p, ctx, why) {
    g.lives[p]--;
    g.msg = `${ctx.name(p)}: ${why}`;
    ctx.fx('sound', 'buzz');
    if (g.lives[p] <= 0) {
      g.out.push(p);
      if (g.turnP === p) g.turnP = this.nextOf(g, p);
    }
    const al = this.alive(g);
    if (al.length <= 1) {
      const order = [...g.out];
      const sc = {};
      order.forEach((x, i) => (sc[x] = i));
      al.forEach(x => (sc[x] = order.length + 5));
      return ctx.end(sc, { album: `Kelime Zinciri: ${al[0] ? ctx.name(al[0]) : '?'} ayakta kaldı` });
    }
    g.end = Date.now() + g.turnTime * 1000;
  },
  act(g, p, a, ctx) {
    const cur = this.cur(g),
      last = g.words.at(-1);
    if (a.x === 'word' && p === cur) {
      const w = tr(a.f?.v || '')
        .replace(/[^A-ZÇĞİÖŞÜ]/g, '')
        .slice(0, 24);
      if (w.length < 3) {
        g.err = { p, t: 'En az 3 harf' };
        return;
      }
      if (w[0] !== lastL(last.w)) {
        g.err = { p, t: `${lastL(last.w)} harfiyle başlamalı` };
        return;
      }
      if (g.words.some(x => x.w === w)) {
        g.err = { p, t: 'Bu kelime söylendi' };
        return;
      }
      g.words.push({ w, p });
      g.err = null;
      g.veto = {};
      g.msg = '';
      g.score[p]++;
      ctx.fx('sound', 'pop');
      g.turnP = this.nextOf(g, p);
      g.turnTime = Math.max(8, 20 - Math.floor(g.words.length / 4) * 2);
      g.end = Date.now() + g.turnTime * 1000;
      return;
    }
    if (a.x === 'veto' && last.p && p !== last.p && this.alive(g).includes(p)) {
      g.veto[p] = 1;
      const others = this.alive(g).filter(x => x !== last.p);
      if (Object.keys(g.veto).length * 2 >= others.length) {
        g.words.pop();
        g.score[last.p]--;
        g.veto = {};
        this.lose(g, last.p, ctx, `"${last.w}" kabul edilmedi`);
      }
    }
  },
  tick(g, ctx) {
    if (Date.now() > g.end) {
      const c = g.turnP;
      g.turnP = this.nextOf(g, c);
      this.lose(g, c, ctx, 'süre doldu');
    }
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    const cur = this.cur(g),
      last = g.words.at(-1),
      me = v.me,
      L = lastL(last.w),
      oy = Object.keys(g.veto).length,
      itiraz = last.p && me !== last.p && this.alive(g).includes(me);
    return `${title(zincir, `${g.words.length} kelime`)}<div class="orta"><div class="zincir">${g.words
      .slice(-5)
      .map((x, i, a) => {
        const k = g.words.length - a.length + i;
        return `<span class="${i === a.length - 1 ? 'son' : ''}" data-k="z${k}" data-u="z${k}" ${x.p ? `data-nereden="${x.p}"` : ''}>${x.p ? `<i>${v.av(x.p)}</i>` : ''}${i === a.length - 1 ? `${esc(x.w.slice(0, x.w.lastIndexOf(L)))}<em>${L}</em>${esc(x.w.slice(x.w.lastIndexOf(L) + 1))}` : esc(x.w)}</span>`;
      })
      .join(
        '',
      )}</div><p class="olay" data-k="o${g.words.length}${g.err ? g.err.t : ''}">${g.err?.p === me ? `<span class="olmadi">${esc(g.err.t)}</span>` : me === cur ? `<b class="harf-buyuk">${L}</b> ile başlayan kelime` : g.msg ? esc(g.msg) : ''}</p>${
      itiraz
        ? `<button class="btn ghost sm ortala" ${A({ t: 'g', x: 'veto' })}>"${esc(last.w)}" diye kelime yok${oy ? ` (${oy})` : ''}</button>`
        : ''
    }</div>${me === cur ? `<div class="alt">${yaz({ t: 'g', x: 'word' }, `${L} ile başlayan kelime`, 'Söyle', 'data-clear autocapitalize="characters"')}</div>` : ''}`;
  },
  ayrildi(g, p, ctx) {
    if (g.lives[p] > 0) {
      g.lives[p] = 1;
      this.lose(g, p, ctx, 'masadan kalktı');
    }
  },
};

/* ───────── KELİME AVI ───────── */
const LEN_PTS = n => (n >= 8 ? 11 : n === 7 ? 7 : n === 6 ? 5 : n === 5 ? 3 : n === 4 ? 2 : 1);
function onGrid(grid, N, w) {
  const L = [...w];
  const dfs = (i, r, c, seen) => {
    if (r < 0 || c < 0 || r >= N || c >= N || seen.has(r * N + c) || grid[r * N + c] !== L[i]) return false;
    if (i === L.length - 1) return true;
    seen.add(r * N + c);
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) if ((dr || dc) && dfs(i + 1, r + dr, c + dc, seen)) return true;
    seen.delete(r * N + c);
    return false;
  };
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (dfs(0, r, c, new Set())) return true;
  return false;
}
/** Kelime çıkabilsin diye harflerin üçte biri ile yarısı arası sesli olur */
function harfTablosu(N) {
  for (;;) {
    const t = range(N * N).map(() => pick(TR_FREQ)),
      sesli = t.filter(c => 'AEIİOÖUÜ'.includes(c)).length / t.length;
    if (sesli >= 0.36 && sesli <= 0.5) return t;
  }
}
export const avi = {
  id: 'avi',
  name: 'Kelime Avı',
  icon: '🔤',
  cat: 'grup',
  min: 1,
  max: 8,
  badge: 'Sözlük',
  desc: 'Harf tablosunda yan yana harflerden kelime bul. Herkesin bulduğu sayılmaz!',
  options: [
    { k: 'n', l: 'Tablo', v: [4, 5], d: 4 },
    { k: 'time', l: 'Süre (sn)', v: [90, 120, 180], d: 120 },
  ],
  init(ctx, o) {
    const N = o.n || 4;
    return {
      ps: ctx.ids(),
      N,
      grid: harfTablosu(N),
      words: {},
      phase: 'play',
      end: Date.now() + (o.time || 120) * 1000,
      veto: {},
      ready: {},
    };
  },
  act(g, p, a, ctx) {
    if (a.x === 'w' && g.phase === 'play' && g.ps.includes(p)) {
      const w = tr(a.f?.v || a.w || '').replace(/[^A-ZÇĞİÖŞÜ]/g, '');
      const list = (g.words[p] ||= []);
      if (w.length < 3) {
        g.err = { p, t: 'En az 3 harf' };
        return;
      }
      if (list.includes(w)) {
        g.err = { p, t: 'Zaten var' };
        return;
      }
      if (!onGrid(g.grid, g.N, w)) {
        g.err = { p, t: 'Tabloda yok' };
        return;
      }
      list.push(w);
      g.err = null;

      return;
    }
    if (a.x === 'veto' && g.phase === 'vote' && g.ps.includes(p)) {
      if (!Object.values(g.words).some(l => l.includes(a.w))) return;
      const o = (g.veto[a.w] ||= {});
      o[p] ? delete o[p] : (o[p] = 1);
      return;
    }
    if (a.x === 'ready' && g.phase === 'vote' && g.ps.includes(p)) {
      g.ready[p] = 1;
      if (g.ps.every(x => g.ready[x])) this._score(g, ctx);
      return;
    }
    if (a.x === 'score' && g.phase === 'vote' && isHost(p, ctx)) this._score(g, ctx);
  },
  _score(g, ctx) {
    const cnt = {};
    Object.values(g.words)
      .flat()
      .forEach(w => (cnt[w] = (cnt[w] || 0) + 1));
    const sc = {};
    g.det = {};
    g.ps.forEach(p => {
      sc[p] = 0;
      g.det[p] = (g.words[p] || []).map(w => {
        const bad =
          Object.keys(g.veto[w] || {}).filter(x => x !== p).length * 2 >= Math.max(1, g.ps.length - 1) &&
          g.ps.length > 1;
        const dup = cnt[w] > 1;
        const pts = bad || dup ? 0 : LEN_PTS(w.length);
        sc[p] += pts;
        return [w, pts, bad ? 'iptal' : dup ? 'ortak' : ''];
      });
    });
    ctx.end(sc, { album: `Kelime Avı: ${best(ctx, sc)} en çok kelimeyi buldu` });
  },
  tick(g) {
    if (g.phase === 'play' && Date.now() > g.end) g.phase = g.ps.length > 1 ? 'vote' : ((this._solo = 1), 'vote');
  },
  forceEnd(g, ctx) {
    this._score(g, ctx);
  },
  view(g, v) {
    const me = v.me,
      icinde = g.ps.includes(me);
    const tablo = `<div class="lgrid n${g.N} ${g.phase === 'play' ? 'acik' : 'kucuk'}" data-lgrid><svg viewBox="0 0 ${g.N * 100} ${g.N * 100}" aria-hidden="true" data-persist="cizgi"><polyline/></svg>${g.grid.map((c, i) => `<b class="lc" data-i="${i}" data-k="l${i}"><i>${c}</i></b>`).join('')}</div>`;
    if (g.phase === 'play') {
      const w = g.words[me] || [];
      return `${title(avi, icinde ? `${w.length} kelime buldun` : '')}<div class="orta">${icinde ? `<div class="av-soz" data-lsel data-persist="secim"></div>` : ''}${tablo}<p class="olay" data-k="a${w.length}${g.err?.t || ''}">${g.err?.p === me ? `<span class="olmadi">${esc(g.err.t)}</span>` : w.length ? `<span class="iyi">${esc(w.at(-1))} +${LEN_PTS(w.at(-1).length)}</span>` : icinde ? 'Parmağını harflerin üstünde kaydır' : ''}</p><div class="kelimeler">${w
        .slice()
        .reverse()
        .map(x => `<span data-k="${esc(x)}">${esc(x)}</span>`)
        .join('')}</div></div>`;
    }
    const cnt = {};
    Object.values(g.words)
      .flat()
      .forEach(w => (cnt[w] = (cnt[w] || 0) + 1));
    return `${title(avi, 'Kelime kontrolü')}<div class="orta basa">${tablo}<p class="ipucu ortala">Olmayan kelimeye dokun, çoğunluk isterse silinir. Birden çok kişinin bulduğu kelime puan getirmez.</p>${g.ps
      .map(
        p =>
          `<div class="card av-k"><b>${v.av(p)} ${ad(v, p)}</b><div class="kelimeler">${
            (g.words[p] || [])
              .map(w => {
                const oy = Object.keys(g.veto[w] || {}).length,
                  t = p !== me && icinde;
                return `<${t ? 'button' : 'span'} class="${cnt[w] > 1 ? 'ortak' : ''} ${oy ? 'oylu' : ''} ${g.veto[w]?.[me] ? 'oyum' : ''}" ${t ? A({ t: 'g', x: 'veto', w }) : ''}>${esc(w)}${oy ? ` <i>${oy}</i>` : ''}</${t ? 'button' : 'span'}>`;
              })
              .join('') || '<small>Kelime bulamadı</small>'
          }</div></div>`,
      )
      .join(
        '',
      )}</div><div class="alt">${icinde && !g.ready[me] ? `<button class="btn big" ${A({ t: 'g', x: 'ready' })}>Kontrol ettim</button>` : `${icinde ? bekle('Diğerleri bakıyor') : ''}${hostBtn(v, 'Hemen puanla', { t: 'g', x: 'score' }, 'genis')}`}</div>`;
  },
  /** Harfler parmakla çizilerek ya da tek tek dokunarak seçilir */
  mount(root, v, send, S) {
    const grid = root.querySelector('[data-lgrid].acik'),
      yazi = root.querySelector('[data-lsel]');
    if (!grid || !yazi) return;
    // bulunca ve olmayınca yalnız bu telefonda ses çıkar
    const say = (S.g.words[v.me] || []).length,
      hata = S.g.err?.t;
    if (AV.say !== undefined && say === AV.say + 1) ses('ding');
    else if (hata && hata !== AV.hata) ses('buzz');
    Object.assign(AV, { say, hata });
    const N = S.g.N,
      harf = S.g.grid;
    Object.assign(AV, {
      ciz() {
        grid.querySelectorAll('.lc').forEach(b => {
          const k = AV.yol.indexOf(+b.dataset.i);
          b.classList.toggle('on', k >= 0);
          b.classList.toggle('uc', k >= 0 && k === AV.yol.length - 1);
        });
        grid
          .querySelector('polyline')
          .setAttribute('points', AV.yol.map(i => `${(i % N) * 100 + 50},${Math.floor(i / N) * 100 + 50}`).join(' '));
        yazi.textContent = AV.yol.map(i => harf[i]).join('');
      },
      gonder() {
        if (AV.yol.length >= 3) send({ t: 'g', x: 'w', w: AV.yol.map(i => harf[i]).join('') });
        AV.yol = [];
        AV.ciz();
      },
      /** Komşuysa ekler; bir önceki harfe dönülürse sonuncuyu bırakır */
      ekle(i) {
        const son = AV.yol.at(-1);
        if (i === son) return;
        if (i === AV.yol.at(-2)) AV.yol.pop();
        else if (AV.yol.includes(i)) return;
        else if (
          son !== undefined &&
          (Math.abs(Math.floor(son / N) - Math.floor(i / N)) > 1 || Math.abs((son % N) - (i % N)) > 1)
        )
          return;
        else AV.yol.push(i);
        AV.ciz();
        navigator.vibrate?.(5);
      },
    });
    if (grid._av) return AV.ciz();
    grid._av = true;
    // harfin ortasına yakın geçilince seçilir: çaprazda yandaki harfe takılmaz
    const bul = (x, y) => {
      const r = grid.getBoundingClientRect(),
        k = r.width / N,
        c = Math.floor((x - r.left) / k),
        s = Math.floor((y - r.top) / k);
      if (c < 0 || s < 0 || c >= N || s >= N) return -1;
      return Math.hypot(x - r.left - (c + 0.5) * k, y - r.top - (s + 0.5) * k) < k * 0.4 ? s * N + c : -1;
    };
    let kaydi = false;
    grid.onpointerdown = e => {
      const i = bul(e.clientX, e.clientY);
      if (i < 0) return;
      e.preventDefault();
      grid.setPointerCapture(e.pointerId);
      kaydi = false;
      AV.basili = true;
      // tek tek dokunarak seçerken son harfe yeniden dokunmak gönderir
      if (AV.yol.length && i === AV.yol.at(-1)) return void ((AV.basili = false), AV.gonder());
      const once = AV.yol.length;
      if (once) AV.ekle(i);
      if (!once || AV.yol.at(-1) !== i) {
        AV.yol = [i];
        AV.ciz();
      }
    };
    grid.onpointermove = e => {
      if (!AV.basili) return;
      const i = bul(e.clientX, e.clientY);
      if (i < 0 || i === AV.yol.at(-1)) return;
      kaydi = true;
      AV.ekle(i);
    };
    grid.onpointerup = grid.onpointercancel = () => {
      AV.basili = false;
      if (kaydi) AV.gonder();
    };
  },
};
const AV = { yol: [], basili: false };

/* ───────── TAKIMLI ANLATICI MOTORU (Tabu / Sessiz Sinema) ───────── */
function teamGame(cfg) {
  return {
    ...cfg,
    cat: 'takim',
    min: 4,
    max: 8,
    options: [
      { k: 'tur', l: 'Takım başı tur', v: [2, 3, 4], d: 3 },
      { k: 'time', l: 'Süre (sn)', v: [45, 60, 90], d: 60 },
    ],
    init(ctx, o) {
      const ps = shuffle(ctx.ids());
      const teams = [ps.filter((_, i) => i % 2 === 0), ps.filter((_, i) => i % 2 === 1)];
      return {
        ps,
        teams,
        ts: [0, 0],
        tour: o.tur || 3,
        time: o.time || 60,
        k: 0,
        ni: [0, 0],
        deck: taze(cfg.id, cfg.deck(), 60),
        phase: 'ready',
        card: null,
        log: [],
      };
    },
    team(g) {
      return g.k % 2;
    },
    narr(g) {
      const t = this.team(g);
      return g.teams[t][g.ni[t] % g.teams[t].length];
    },
    draw(g) {
      g.card = g.deck.pop() || shuffle(cfg.deck())[0];
    },
    act(g, p, a, ctx) {
      const t = this.team(g),
        n = this.narr(g);
      if (a.x === 'go' && g.phase === 'ready' && (p === n || isHost(p, ctx))) {
        g.phase = 'play';
        g.end = Date.now() + g.time * 1000;
        g.pass = 0;
        g.round = { ok: 0, bad: 0 };
        this.draw(g);
        ctx.fx('sound', 'whoosh');
        return;
      }
      if (g.phase === 'play') {
        const opp = g.teams[1 - t].includes(p);
        if (a.x === 'ok' && p === n) {
          g.ts[t]++;
          g.round.ok++;
          g.log.push(['ok', g.card[0]]);
          ctx.fx('sound', 'ding');
          this.draw(g);
        } else if (a.x === 'bad' && (p === n || opp) && cfg.taboo) {
          g.ts[t]--;
          g.round.bad++;
          g.log.push(['bad', g.card[0]]);
          ctx.fx('sound', 'buzz');
          this.draw(g);
        } else if (a.x === 'pass' && p === n && g.pass < 3) {
          g.pass++;
          g.log.push(['pass', g.card[0]]);
          this.draw(g);
        }
        return;
      }
      if (a.x === 'next' && g.phase === 'over' && (p === n || isHost(p, ctx))) this._adv(g, ctx);
    },
    _adv(g, ctx) {
      const t = this.team(g);
      g.ni[t]++;
      g.k++;
      g.log = [];
      if (g.k >= g.tour * 2) {
        const sc = {};
        g.teams.forEach((tm, i) => tm.forEach(p => (sc[p] = g.ts[i])));
        return ctx.end(sc, {
          title: g.ts[0] === g.ts[1] ? 'Berabere bitti' : `${g.ts[0] > g.ts[1] ? 'Mavi' : 'Kırmızı'} takım kazandı`,
          album: `${cfg.name}: ${g.ts[0]} - ${g.ts[1]}`,
        });
      }
      g.phase = 'ready';
    },
    tick(g) {
      if (g.phase === 'play' && Date.now() > g.end) {
        g.phase = 'over';
      }
    },
    forceEnd(g, ctx) {
      const sc = {};
      g.teams.forEach((tm, i) => tm.forEach(p => (sc[p] = g.ts[i])));
      ctx.end(sc);
    },
    view(g, v) {
      const t = this.team(g),
        n = this.narr(g),
        me = v.me,
        benimT = g.teams[0].includes(me) ? 0 : g.teams[1].includes(me) ? 1 : -1;
      const takimlar = `<div class="takimlar">${g.teams
        .map(
          (l, i) =>
            `<div class="t${i} ${i === t ? 'oynayan' : ''}"><small>${['Mavi', 'Kırmızı'][i]}</small><b data-say="${g.ts[i]}">${sayi(g.ts[i])}</b><span>${yuzler(v, l)}</span></div>`,
        )
        .join('')}</div>`;
      const bas = title(this, `Tur ${Math.floor(g.k / 2) + 1}/${g.tour}`),
        anlatan = me === n,
        rakip = benimT === 1 - t;
      if (g.phase === 'ready')
        return `${bas}<div class="orta">${takimlar}<div class="anlatici" style="--c:${v.col(n)}"><span>${v.av(n)}</span><b>${ad(v, n)}</b></div><p class="olay">${anlatan ? 'Sen anlatıyorsun, hazır olunca başla' : benimT === t ? 'Hazır ol, sen tahmin edeceksin' : rakip && cfg.taboo ? 'Rakip oynuyor, yasak kelimeyi sen yakala' : 'Hazırlanıyor'}</p></div>${anlatan || v.isHost ? `<div class="alt"><button class="btn big" ${A({ t: 'g', x: 'go' })}>Başla</button></div>` : ''}`;
      if (g.phase === 'play') {
        const gorur = anlatan || rakip;
        return `${bas}<div class="orta">${takimlar}${
          gorur
            ? `<div class="soz-kart" data-k="${g.log.length}"><b>${esc(g.card[0])}</b>${
                cfg.taboo
                  ? `<ul>${g.card
                      .slice(1)
                      .map(x => `<li>${esc(x)}</li>`)
                      .join('')}</ul>`
                  : `<p>${esc(cfg.hint || '')}</p>`
              }</div>`
            : `<div class="anlatici dinle" style="--c:${v.col(n)}"><span>${v.av(n)}</span><b>${cfg.guessText}</b></div>`
        }<p class="olay">${g.log.length ? `${g.log.at(-1)[0] === 'ok' ? 'Bilindi' : g.log.at(-1)[0] === 'bad' ? 'Tabu!' : 'Pas'}: ${esc(g.log.at(-1)[1])}` : ''}</p></div>${
          anlatan
            ? `<div class="alt"><button class="btn big bildi" ${A({ t: 'g', x: 'ok' })}>Bildiler</button><div class="grid2">${cfg.taboo ? `<button class="btn danger" ${A({ t: 'g', x: 'bad' })}>Tabu dedim</button>` : ''}<button class="btn ${cfg.taboo ? '' : 'genis'}" ${g.pass >= 3 ? 'disabled' : A({ t: 'g', x: 'pass' })}>Pas (${3 - g.pass})</button></div></div>`
            : rakip && cfg.taboo
              ? `<div class="alt"><button class="btn big danger" ${A({ t: 'g', x: 'bad' })}>Tabu! Yasak kelime söyledi</button></div>`
              : ''
        }`;
      }
      return `${bas}<div class="orta">${takimlar}<p class="olay">Süre bitti: ${g.round.ok} bildiler${g.round.bad ? `, ${g.round.bad} tabu` : ''}</p><div class="kelimeler ozet">${g.log.map(([k, w]) => `<span class="${k}">${esc(w)}</span>`).join('')}</div></div><div class="alt">${hostBtn(v, g.k + 1 >= g.tour * 2 ? 'Sonuçlar' : 'Sıra diğer takımda', { t: 'g', x: 'next' }, 'big', anlatan || v.isHost)}</div>`;
    },
  };
}
export const tabu = teamGame({
  id: 'tabu',
  name: 'Tabu',
  icon: '🚫',
  badge: 'Anlatım Ustası',
  taboo: true,
  desc: 'Yasaklı kelimeleri kullanmadan anlat, takımın bilsin.',
  deck: () => TABU,
  guessText: 'Dinle, tahmin et!',
});
export const sinema = teamGame({
  id: 'sinema',
  name: 'Sessiz Sinema',
  icon: '🎬',
  badge: 'Oscar Adayı',
  taboo: false,
  desc: 'Konuşmadan canlandır, takımın film/diziyi bilsin.',
  deck: () => FILMLER.map(f => [f]),
  hint: 'Konuşmak yasak! Sadece hareketle anlat.',
  guessText: 'İzle, tahmin et!',
});
