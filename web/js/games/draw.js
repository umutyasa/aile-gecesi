import { A, akan, title } from './common.js';
import { yaz, bekle, kutular } from './parca.js';
import { taze } from './taze.js';
import { esc, shuffle } from '../util.js';
import { CIZ } from '../data/words.js';
import { close } from './party.js';

const PAL = ['#1f2421', '#d62828', '#ee8a2b', '#f6c81e', '#2f9f5d', '#1e6fd9', '#8a4bd0', '#8a5a34'];
const BOY = [5, 12, 26];
const ARA = 6000;

export const ciz = {
  id: 'ciz',
  name: 'Çiz Bil',
  cat: 'grup',
  min: 2,
  max: 8,
  badge: 'Picasso',
  desc: 'Biri çizer, diğerleri kendi telefonundan tahmin eder.',
  options: [
    { k: 'tur', l: 'Kişi başı çizim', v: [1, 2, 3], d: 1 },
    { k: 'time', l: 'Süre (sn)', v: [60, 80, 100], d: 80 },
  ],
  init(ctx, o) {
    const ps = shuffle(ctx.ids());
    const g = {
      ps,
      total: ps.length * (o.tur || 1),
      turn: -1,
      time: o.time || 80,
      score: Object.fromEntries(ps.map(p => [p, 0])),
      feed: [],
    };
    this._n(g);
    return g;
  },
  _n(g) {
    g.turn++;
    g.drawer = g.ps[g.turn % g.ps.length];
    g.phase = 'choose';
    g.choices = taze('kelime', CIZ, 3);
    g.word = null;
    g.guessed = {};
    g.feed = [];
    g.end = Date.now() + 15000;
    g.hint = '';
  },
  act(g, p, a, ctx) {
    if (a.x === 'choose' && g.phase === 'choose' && p === g.drawer && g.choices.includes(a.w))
      return this._start(g, a.w);
    if (a.x === 'guess' && g.phase === 'draw' && p !== g.drawer && g.ps.includes(p) && !g.guessed[p]) {
      const t = String(a.f?.v || '')
        .trim()
        .slice(0, 30);
      if (!t) return;
      if (close(t, g.word)) {
        const n = Object.keys(g.guessed).length;
        const pts = Math.max(3, 10 - n * 2);
        g.guessed[p] = pts;
        g.score[p] += pts;
        g.score[g.drawer] += 2;
        g.feed.push({ p, ok: 1 });
        ctx.fx('sound', 'ding');
        if (g.ps.filter(x => x !== g.drawer).every(x => g.guessed[x])) this._rev(g);
      } else g.feed.push({ p, t });
      if (g.feed.length > 30) g.feed.shift();
      return;
    }
    if (a.x === 'next' && g.phase === 'rev' && p === ctx.S.host) this._adv(g, ctx);
  },
  _start(g, w) {
    g.word = w;
    g.phase = 'draw';
    g.hint = w.replace(/[^ ]/g, '·');
    g.end = Date.now() + g.time * 1000;
    g.cizBas = Date.now();
  },
  _rev(g) {
    g.phase = 'rev';
    g.revAt = Date.now();
  },
  _adv(g, ctx) {
    if (g.turn + 1 >= g.total)
      return ctx.end(g.score, {
        album: `Çiz Bil: ${ctx.name(Object.entries(g.score).sort((a, b) => b[1] - a[1])[0][0])} usta ressam`,
      });
    this._n(g);
  },
  tick(g, ctx) {
    const now = Date.now();
    if (g.phase === 'choose' && now > g.end) this._start(g, g.choices[0]);
    else if (g.phase === 'draw') {
      const f = (now - g.cizBas) / (g.time * 1000);
      const n = f > 0.75 ? 2 : f > 0.5 ? 1 : 0;
      const idx = [...g.word].map((c, i) => i).filter(i => g.word[i] !== ' ');
      const show = new Set(idx.filter((_, k) => k % 3 === 0).slice(0, n));
      g.hint = [...g.word].map((c, i) => (c === ' ' ? ' ' : show.has(i) ? c.toLocaleUpperCase('tr-TR') : '·')).join('');
      if (now > g.end) this._rev(g);
    } else if (g.phase === 'rev' && now - g.revAt > ARA) this._adv(g, ctx);
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    const me = v.me,
      dr = me === g.drawer,
      rev = g.phase === 'rev',
      bas = title(ciz, `Çizim ${g.turn + 1}/${g.total}`),
      cizen = `${v.av(g.drawer)} ${esc(v.name(g.drawer))}`;
    if (g.phase === 'choose')
      return `${bas}<div class="orta">${dr ? '<p class="soru">Ne çizeceksin?</p>' : `<div class="anlatici" style="--c:${v.col(g.drawer)}"><span class="jeton">${v.av(g.drawer)}</span><b>${esc(v.name(g.drawer))}</b></div>${bekle('Çizeceği kelimeyi seçiyor')}`}</div>${dr ? `<div class="alt ciz-sec">${g.choices.map(w => `<button class="btn big" ${A({ t: 'g', x: 'choose', w })}>${esc(w)}</button>`).join('')}</div>` : ''}`;
    const kelime = dr || rev ? g.word.toLocaleUpperCase('tr-TR') : g.hint;
    const bildi = g.guessed[me];
    const alt = rev
      ? akan(v, g.turn + 1 >= g.total ? 'Sonuçlar' : 'Sonraki çizim', { t: 'g', x: 'next' }, g.revAt, ARA, v.isHost)
      : dr
        ? `<div class="ciz-alet"><div class="renkler">${PAL.map(c => `<button class="rk" data-color="${c}" aria-label="Renk" style="--c:${c}"></button>`).join('')}</div><div class="aletler">${BOY.map((b, i) => `<button class="arac" data-size="${b}" aria-label="Kalınlık ${i + 1}"><i style="--b:${6 + i * 7}px"></i></button>`).join('')}<button class="arac" data-color="#ffffff" aria-label="Silgi"><u></u></button><span class="spacer"></span><button class="btn sm" data-ciz="geri">Geri al</button><button class="btn sm" data-ciz="sil">Temizle</button></div></div>`
        : g.ps.includes(me) && !bildi
          ? yaz({ t: 'g', x: 'guess' }, 'Tahminini yaz', 'Gönder', 'data-clear')
          : '';
    return `${bas}<div class="orta ciz-orta">${kutular(kelime, rev ? 'win' : 'ufak')}<div class="tuval" data-persist="ciz-${g.startAt}-${g.turn}"><canvas width="720" height="720"></canvas></div><div class="tahminler">${g.feed
      .slice(-4)
      .map(
        (f, i, a) =>
          `<span class="${f.ok ? 'bildi' : ''}" data-k="f${g.feed.length - a.length + i}.${f.p}.${esc(f.t || '')}">${v.av(f.p)} ${f.ok ? 'bildi!' : esc(f.t)}</span>`,
      )
      .join(
        '',
      )}</div>${rev || dr ? '' : `<p class="olay ${bildi ? 'iyi' : ''}">${bildi ? `Bildin! +${bildi}` : `${cizen} çiziyor`}</p>`}</div>${alt ? `<div class="alt">${alt}</div>` : ''}`;
  },
  /** kanal: çizgiler oyun durumuna girmez, çizenin telefonundan doğrudan herkese akar (bkz. oda.js cizim) */
  mount(root, v, send, S, kanal) {
    const g = S.g,
      wrap = root.querySelector('.tuval');
    if (!wrap || !kanal) return;
    const cv = wrap.querySelector('canvas'),
      cx = cv.getContext('2d');
    const W = cv.width,
      H = cv.height;
    const st = (wrap._st ||= { cizilen: null, benim: new Set(), color: PAL[0], size: BOY[0] });
    const parca = (s, bas) => {
      cx.lineCap = cx.lineJoin = 'round';
      cx.strokeStyle = s.c;
      cx.lineWidth = s.w;
      cx.beginPath();
      for (let i = bas; i < s.p.length; i += 2) {
        const x = s.p[i] * W,
          y = s.p[i + 1] * H;
        i > bas ? cx.lineTo(x, y) : cx.moveTo(x, y);
      }
      if (s.p.length === 2) cx.lineTo(s.p[0] * W + 0.1, s.p[1] * H);
      cx.stroke();
    };
    // yalnız yeni gelen parça çizilir; geri alma ya da temizlemede baştan
    const guncelle = () => {
      const list = kanal.liste(),
        son = st.cizilen;
      const ayni =
        son &&
        son.length <= list.length &&
        son.every(
          (x, i) => x.id === list[i].id && (i === son.length - 1 ? x.n <= list[i].p.length : x.n === list[i].p.length),
        );
      if (!ayni) {
        cx.fillStyle = '#fff';
        cx.fillRect(0, 0, W, H);
      }
      list.forEach((s, i) => {
        const n = ayni ? (son[i]?.n ?? 0) : 0;
        if (ayni && st.benim.has(s.id)) return; // çizerken ekrana zaten kondu
        if (s.p.length > n) parca(s, Math.max(0, n - 2));
      });
      if (!ayni && st.cur) parca(st.cur, 0);
      st.cizilen = list.map(s => ({ id: s.id, n: s.p.length }));
    };
    kanal.degisince(() => wrap.isConnected && guncelle());
    guncelle();
    if (v.me !== g.drawer || g.phase !== 'draw') return;
    const secili = () => {
      root.querySelectorAll('[data-color]').forEach(b => b.classList.toggle('on', b.dataset.color === st.color));
      root.querySelectorAll('[data-size]').forEach(b => b.classList.toggle('on', +b.dataset.size === st.size));
    };
    secili();
    root.querySelectorAll('[data-color]').forEach(
      b =>
        (b.onclick = () => {
          const silgi = b.dataset.color === '#ffffff';
          if (silgi && st.color !== '#ffffff') st.size = BOY[2];
          else if (!silgi && st.color === '#ffffff') st.size = BOY[0];
          st.color = b.dataset.color;
          secili();
        }),
    );
    root.querySelectorAll('[data-size]').forEach(b => (b.onclick = () => ((st.size = +b.dataset.size), secili())));
    root.querySelectorAll('[data-ciz]').forEach(b => (b.onclick = () => kanal[b.dataset.ciz]()));
    if (wrap._bound) return;
    wrap._bound = true;
    let buf = [],
      timerId = null;
    const flush = () => {
      if (!st.cur || !buf.length) return;
      kanal.yaz(st.cur.id, st.cur.c, st.cur.w, buf);
      buf = [];
    };
    const ekle = e => {
      const r = cv.getBoundingClientRect();
      const sinir = n => Math.max(0, Math.min(1, n));
      const p = [sinir((e.clientX - r.left) / r.width), sinir((e.clientY - r.top) / r.height)];
      st.cur.p.push(...p);
      buf.push(...p);
      parca(st.cur, Math.max(0, st.cur.p.length - 4));
    };
    cv.onpointerdown = e => {
      e.preventDefault();
      cv.setPointerCapture(e.pointerId);
      st.cur = { id: Math.random().toString(36).slice(2, 8), c: st.color, w: st.size, p: [] };
      st.benim.add(st.cur.id);
      ekle(e);
      clearInterval(timerId);
      timerId = setInterval(flush, 120);
    };
    cv.onpointermove = e => st.cur && ekle(e);
    cv.onpointerup = cv.onpointercancel = () => {
      if (!st.cur) return;
      flush();
      clearInterval(timerId);
      st.cur = null;
    };
  },
};
