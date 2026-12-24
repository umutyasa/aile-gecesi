import { A, F, timer, chip, chips, board, waiting, hostBtn, title } from './common.js';
import { esc, pick, shuffle, tr, norm, ALPHA, range } from '../util.js';
import { CIZ, TABU, FILMLER, TR_FREQ } from '../data/words.js';

const zero = ps => Object.fromEntries(ps.map(p => [p, 0]));
const isHost = (p, ctx) => p === ctx.S.host;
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
  desc: 'Biri kelime seçer, diğerleri sırayla harf tahmin eder.',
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
      const w = a.rand ? pick(CIZ) : String(a.f?.v || '');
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
    const me = v.me;
    let h = title(adam, `${g.r + 1}/${g.ps.length}`) + `<div class="center">Kelimeyi seçen: ${chip(v, g.setter)}</div>`;
    if (g.phase === 'set')
      return (
        h +
        (me === g.setter
          ? `<form class="row" ${F({ t: 'g', x: 'set' })}><input name="v" type="password" placeholder="Gizli kelime" autocomplete="off" maxlength="24"><button class="btn">Tamam</button></form><button class="btn ghost" ${A({ t: 'g', x: 'set', rand: 1 })}>🎲 Rastgele kelime</button>`
          : '<div class="card center">Kelime seçiliyor… 🤫</div>')
      );
    const gs = this.guessers(g),
      cur = gs[g.gi % gs.length];
    const parts = ['○', '|', '/', '\\', '/', '\\', '☠'];
    h += `<div class="hang">${range(7)
      .map(i => `<span class="${i < g.miss.length ? 'on' : ''}">${parts[i]}</span>`)
      .join('')}<small>${g.miss.length}/7</small></div>`;
    h += `<div class="word big center">${[...g.word].map(c => (c === ' ' ? '&nbsp;&nbsp;' : g.got.includes(c) || g.phase === 'res' || me === g.setter ? `<u>${c}</u>` : '<u>&nbsp;</u>')).join(' ')}</div>`;
    if (g.phase === 'play') {
      h += `<div class="center">Sıra: ${chip(v, cur)}</div>`;
      h += `<div class="keys">${ALPHA.map(L => `<button class="key ${g.got.includes(L) ? 'ok' : g.miss.includes(L) ? 'no' : ''}" ${me === cur && !g.got.includes(L) && !g.miss.includes(L) ? A({ t: 'g', x: 'letter', l: L }) : 'disabled'}>${L}</button>`).join('')}</div>`;
      if (me === cur)
        h += `<form class="row" ${F({ t: 'g', x: 'solve' })}><input name="v" placeholder="Kelimeyi biliyorum…" autocomplete="off" data-clear><button class="btn ghost">Tahmin</button></form>`;
    } else
      h +=
        `<div class="center big">${g.res === 'win' ? '🎉 Bulundu!' : '☠️ Adam asıldı!'}</div>` +
        board(v, g.score) +
        hostBtn(v, 'Sonraki ▶', { t: 'g', x: 'next' }, 'big');
    return h;
  },
};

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
      g.score[p]++;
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
      me = v.me;
    let h =
      title(zincir) +
      `<div class="chips">${g.ps.map(p => chip(v, p, ` ${'❤️'.repeat(Math.max(0, g.lives[p]))}${g.lives[p] <= 0 ? '💀' : ''}`)).join('')}</div>`;
    h += `<div class="chain">${g.words
      .slice(-6)
      .map(x => `<span>${esc(x.w)}</span>`)
      .join('<i>→</i>')}</div>`;
    h += `<div class="letter pop" data-k="${g.words.length}">${lastL(last.w)}</div><div class="center">Sıra: ${chip(v, cur)} ${timer(g.end, 1)}</div>`;
    if (g.msg) h += `<div class="muted small center">${esc(g.msg)}</div>`;
    if (me === cur)
      h += `<form class="row" ${F({ t: 'g', x: 'word' })}><input name="v" placeholder="${lastL(last.w)} ile başlayan kelime" autocomplete="off" data-clear autofocus><button class="btn">Gönder</button></form>${g.err?.p === me ? `<div class="warn">${esc(g.err.t)}</div>` : ''}`;
    if (last.p && me !== last.p && this.alive(g).includes(me))
      h += `<button class="btn ghost sm" ${A({ t: 'g', x: 'veto' })}>🚫 "${esc(last.w)}" diye kelime yok (${Object.keys(g.veto).length})</button>`;
    return h;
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
      grid: range(N * N).map(() => TR_FREQ[Math.floor(Math.random() * TR_FREQ.length)]),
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
    const me = v.me;
    let h = title(avi) + `<div class="center">${g.phase === 'play' ? timer(g.end, 1) : 'Kontrol zamanı'}</div>`;
    h += `<div class="lgrid n${g.N}" data-lgrid>${g.grid.map((c, i) => `<button class="lc" data-i="${i}">${c}</button>`).join('')}</div>`;
    if (g.phase === 'play' && g.ps.includes(me)) {
      h += `<div class="center word" data-lsel></div><form class="row" ${F({ t: 'g', x: 'w' })}><input name="v" placeholder="Kelime yaz veya harflere dokun" autocomplete="off" data-clear data-lin><button class="btn">Ekle</button></form>${g.err?.p === me ? `<div class="warn">${esc(g.err.t)}</div>` : ''}`;
      h += `<div class="card small">Bulduğun (${(g.words[me] || []).length}): ${(g.words[me] || []).map(esc).join(', ')}</div><div class="small muted">${g.ps
        .filter(p => p !== me)
        .map(p => `${v.av(p)} ${(g.words[p] || []).length}`)
        .join(' · ')}</div>`;
    } else if (g.phase === 'vote') {
      const cnt = {};
      Object.values(g.words)
        .flat()
        .forEach(w => (cnt[w] = (cnt[w] || 0) + 1));
      h += `<div class="muted small center">Gerçek olmayan kelimeye dokun (çoğunluk iptal eder). Ortak bulunanlar zaten sayılmaz.</div>`;
      h += g.ps
        .map(
          p =>
            `<div class="card">${chip(v, p)}<div class="wlist">${(g.words[p] || []).map(w => `<button class="wtag ${cnt[w] > 1 ? 'dup' : ''} ${Object.keys(g.veto[w] || {}).length ? 'voted' : ''}" ${p !== me ? A({ t: 'g', x: 'veto', w }) : ''}>${esc(w)} ${Object.keys(g.veto[w] || {}).length ? '👎' + Object.keys(g.veto[w]).length : ''}</button>`).join('') || '—'}</div></div>`,
        )
        .join('');
      h += g.ready[me]
        ? waiting(v, g.ps, g.ready)
        : `<button class="btn big" ${A({ t: 'g', x: 'ready' })}>✅ Tamam</button>`;
      h += hostBtn(v, 'Hemen puanla', { t: 'g', x: 'score' }, 'ghost');
    }
    return h;
  },
  mount(root, v, send, S) {
    const grid = root.querySelector('[data-lgrid]');
    if (!grid || S.g.phase !== 'play') return;
    const N = S.g.N,
      inp = root.querySelector('[data-lin]'),
      lab = root.querySelector('[data-lsel]');
    let path = [];
    const upd = () => {
      grid.querySelectorAll('.lc').forEach(b => b.classList.toggle('on', path.includes(+b.dataset.i)));
      const w = path.map(i => S.g.grid[i]).join('');
      if (lab) lab.textContent = w;
      if (inp) inp.value = w;
    };
    grid.querySelectorAll('.lc').forEach(
      b =>
        (b.onclick = () => {
          const i = +b.dataset.i,
            last = path.at(-1);
          if (path.at(-1) === i) {
            send({ t: 'g', x: 'w', w: path.map(j => S.g.grid[j]).join('') });
            path = [];
            return upd();
          }
          if (path.includes(i)) {
            path = path.slice(0, path.indexOf(i) + 1);
            return upd();
          }
          if (
            last === undefined ||
            (Math.abs(Math.floor(last / N) - Math.floor(i / N)) <= 1 && Math.abs((last % N) - (i % N)) <= 1)
          )
            path.push(i);
          else path = [i];
          upd();
        }),
    );
  },
};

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
        deck: shuffle(cfg.deck()),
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
          title: `Takım ${g.ts[0] > g.ts[1] ? 'Mavi' : g.ts[1] > g.ts[0] ? 'Kırmızı' : '—'} kazandı`,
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
        myT = g.teams[0].includes(me) ? 0 : g.teams[1].includes(me) ? 1 : -1;
      const TN = ['🔵 Mavi', '🔴 Kırmızı'];
      let h =
        title(this, `Tur ${Math.floor(g.k / 2) + 1}/${g.tour}`) +
        `<div class="teams">${g.teams.map((tm, i) => `<div class="team t${i} ${i === t ? 'act' : ''}"><b>${TN[i]} ${g.ts[i]}</b>${tm.map(p => `<span>${v.av(p)} ${esc(v.name(p))}</span>`).join('')}</div>`).join('')}</div>`;
      h += `<div class="center">Anlatan: ${chip(v, n)} (${TN[t]})</div>`;
      if (g.phase === 'ready')
        h +=
          me === n || v.isHost
            ? `<button class="btn big" ${A({ t: 'g', x: 'go' })}>▶ Başla</button>`
            : `<div class="card center">${myT === t ? 'Hazır ol, tahmin edeceksin!' : 'Rakip takım oynayacak. Kurallara uyulmazsa sen yakalayacaksın!'}</div>`;
      else if (g.phase === 'play') {
        h += `<div class="center">${timer(g.end, 1)}</div>`;
        const seeCard = me === n || myT === 1 - t || (v.isScreen && false);
        if (seeCard)
          h += `<div class="tcard pop"><div class="tw">${esc(g.card[0])}</div>${cfg.taboo ? `<div class="tb">${g.card.slice(1).map(esc).join('<br>')}</div>` : `<div class="muted small">${esc(cfg.hint || '')}</div>`}</div>`;
        else h += `<div class="card center big">${cfg.guessText}</div>`;
        if (me === n)
          h += `<div class="grid3"><button class="btn big" ${A({ t: 'g', x: 'ok' })}>✅ Bildi</button>${cfg.taboo ? `<button class="btn big danger" ${A({ t: 'g', x: 'bad' })}>❌ Tabu</button>` : ''}<button class="btn big ghost" ${A({ t: 'g', x: 'pass' })} ${g.pass >= 3 ? 'disabled' : ''}>⏭ Pas (${3 - g.pass})</button></div>`;
        else if (myT === 1 - t && cfg.taboo)
          h += `<button class="btn big danger" ${A({ t: 'g', x: 'bad' })}>🚨 TABU! Yasaklı kelime söyledi</button>`;
      } else {
        h += `<div class="card"><b>Süre bitti!</b><br>${g.log.map(([k, w]) => `${k === 'ok' ? '✅' : k === 'bad' ? '❌' : '⏭'} ${esc(w)}`).join(' · ') || '—'}</div>`;
        h += me === n || v.isHost ? `<button class="btn big" ${A({ t: 'g', x: 'next' })}>Sonraki takım ▶</button>` : '';
      }
      return h;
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
  guessText: '🗣️ Dinle ve tahmin et!',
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
  guessText: '🎭 İzle ve tahmin et!',
});
