import { A, F, timer, chip, chips, board, waiting, hostBtn, title } from './common.js';
import { esc, pick, shuffle, norm, tr, ranking } from '../util.js';
import { CASUS_YER, KIM, DOGRULUK, CESARET, EMOJI } from '../data/words.js';
import { BILGI, BILGI_KAT, BLOF, SAYI } from '../data/questions.js';
const KATS = {
  Karışık: null,
  Genel: 'genel',
  Tarih: 'tarih',
  Coğrafya: 'cografya',
  Spor: 'spor',
  Bilim: 'bilim',
  Eğlence: 'eglence',
  Ailemiz: 'aile',
};
const ZOR = { Hepsi: 0, Kolay: 1, Orta: 2, Zor: 3 };

const zero = ps => Object.fromEntries(ps.map(p => [p, 0]));
const isHost = (p, ctx) => p === ctx.S.host;
const top = (ctx, sc) => ctx.name(Object.entries(sc).sort((a, b) => b[1] - a[1])[0]?.[0]);
const customs = (ctx, k) => ctx.custom?.[k] || [];
const roundsOpt = (d, v = [3, 5, 8, 10]) => ({ k: 'rounds', l: 'Tur', v, d });
const deck = (arr, n) => shuffle(arr).slice(0, n);

/* ───────── CASUS ───────── */
export const casus = {
  id: 'casus',
  name: 'Casus',
  icon: '🕵️',
  cat: 'grup',
  min: 3,
  max: 8,
  badge: 'Casus Avcısı',
  desc: 'Herkes aynı yeri biliyor, biri hariç. Sorularla casusu bul!',
  options: [roundsOpt(3, [1, 3, 5]), { k: 'time', l: 'Süre (dk)', v: [4, 6, 8], d: 6 }],
  init(ctx, o) {
    const g = { ps: ctx.ids(), rounds: o.rounds || 3, time: o.time || 6, round: 0, score: zero(ctx.ids()), used: [] };
    this._new(g);
    return g;
  },
  _new(g) {
    g.round++;
    const pool = CASUS_YER.filter(x => !g.used.includes(x));
    g.loc = pick(pool);
    g.used.push(g.loc);
    g.spy = pick(g.ps);
    g.first = pick(g.ps);
    g.phase = 'play';
    g.end = Date.now() + g.time * 60000;
    g.votes = {};
    g.res = null;
    g.opts = shuffle([g.loc, ...shuffle(CASUS_YER.filter(x => x !== g.loc)).slice(0, 15)]);
  },
  act(g, p, a, ctx) {
    if (a.x === 'vote-start' && g.phase === 'play') {
      g.phase = 'vote';
      ctx.fx('sound', 'buzz');
      return;
    }
    if (a.x === 'vote' && g.phase === 'vote' && g.ps.includes(p)) {
      g.votes[p] = a.p;
      if (g.ps.every(q => g.votes[q])) {
        const cnt = {};
        Object.values(g.votes).forEach(x => (cnt[x] = (cnt[x] || 0) + 1));
        const mx = Math.max(...Object.values(cnt));
        const tops = Object.keys(cnt).filter(k => cnt[k] === mx);
        g.accused = tops.length === 1 ? tops[0] : null;
        if (g.accused === g.spy) g.phase = 'spyguess';
        else
          this._fin(
            g,
            'spy',
            g.accused ? `${ctx.name(g.accused)} suçlandı ama casus değildi!` : 'Oylar bölündü, casus kaçtı!',
            ctx,
          );
      }
      return;
    }
    if (a.x === 'guess' && p === g.spy && (g.phase === 'play' || g.phase === 'spyguess')) {
      const ok = a.loc === g.loc;
      this._fin(
        g,
        ok ? 'spy' : 'town',
        ok ? `Casus yeri bildi: ${g.loc}!` : `Casus yanlış tahmin etti (${a.loc}).`,
        ctx,
      );
      return;
    }
    if (a.x === 'next' && g.phase === 'done' && isHost(p, ctx)) {
      if (g.round >= g.rounds) return ctx.end(g.score, { album: `Casus: ${top(ctx, g.score)} en iyi ajandı` });
      this._new(g);
    }
  },
  _fin(g, who, msg, ctx) {
    g.phase = 'done';
    g.res = { who, msg };
    if (who === 'spy') g.score[g.spy] += 4;
    else
      g.ps.forEach(q => {
        if (q !== g.spy) g.score[q] += 2;
      });
    ctx.fx('sound', who === 'spy' ? 'evil' : 'win');
  },
  tick(g, ctx) {
    if (g.phase === 'play' && Date.now() > g.end) g.phase = 'vote';
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    const me = v.me,
      spy = me === g.spy;
    let h = title(casus, `Tur ${g.round}/${g.rounds}`);
    if (g.phase !== 'done' && g.ps.includes(me))
      h += `<div class="flip card center" data-flip><div class="front">👆 Kartını görmek için dokun</div><div class="back">${spy ? '<div class="big">🕵️ CASUSSUN!</div><div class="muted">Yeri bilmiyorsun. Belli etme, soruları dinle ve yeri tahmin et.</div>' : `<div class="muted">Yer</div><div class="big">📍 ${esc(g.loc)}</div><div class="muted small">Casusu bulmak için sorular sor.</div>`}</div></div>`;
    if (g.phase === 'play') {
      h += `<div class="center">${timer(g.end, 1)}</div><div class="card small">İlk soruyu ${chip(v, g.first)} soruyor. Sırayla birbirinize yerle ilgili sorular sorun.</div>`;
      h += `<button class="btn" ${A({ t: 'g', x: 'vote-start' })}>🗳️ Oylamaya geç</button>`;
      if (spy)
        h += `<details class="card"><summary>🎯 Yeri biliyorum! (tahmin et)</summary><div class="grid3">${g.opts.map(l => `<button class="btn ghost sm" ${A({ t: 'g', x: 'guess', loc: l })}>${esc(l)}</button>`).join('')}</div></details>`;
      h += `<details class="card small"><summary>Olası yerler</summary>${CASUS_YER.map(esc).join(' · ')}</details>`;
    } else if (g.phase === 'vote') {
      h += `<div class="card"><h4>Casus kim?</h4>${
        g.ps.includes(me)
          ? `<div class="grid2">${g.ps
              .filter(p => p !== me)
              .map(
                p =>
                  `<button class="btn ${g.votes[me] === p ? '' : 'ghost'}" ${A({ t: 'g', x: 'vote', p })}>${v.av(p)} ${esc(v.name(p))}</button>`,
              )
              .join('')}</div>`
          : ''
      }${waiting(v, g.ps, g.votes)}</div>`;
    } else if (g.phase === 'spyguess') {
      h += `<div class="card center">🚨 Casus yakalandı: ${chip(v, g.spy)}<br>Son şans: casus yeri tahmin ediyor…</div>`;
      if (spy)
        h += `<div class="grid3">${g.opts.map(l => `<button class="btn ghost sm" ${A({ t: 'g', x: 'guess', loc: l })}>${esc(l)}</button>`).join('')}</div>`;
    } else {
      h += `<div class="card center pop"><div class="big">${g.res.who === 'spy' ? '🕵️ Casus kazandı!' : '🎉 Köylüler kazandı!'}</div><div>${esc(g.res.msg)}</div><div>Casus: ${chip(v, g.spy)} · Yer: <b>${esc(g.loc)}</b></div></div>${board(v, g.score)}${hostBtn(v, g.round >= g.rounds ? 'Sonuçlar' : 'Sonraki tur ▶', { t: 'g', x: 'next' }, 'big')}`;
    }
    return h;
  },
};

/* ───────── KİM YAPAR? ───────── */
export const kim = {
  id: 'kim',
  name: 'Kim Yapar?',
  icon: '👉',
  cat: 'parti',
  min: 3,
  max: 8,
  badge: 'Aileyi En İyi Tanıyan',
  desc: 'Komik sorular, herkes birini seçer. Çoğunlukla aynı düşünen puan alır.',
  options: [roundsOpt(8, [5, 8, 12])],
  init(ctx, o) {
    const qs = deck([...customs(ctx, 'kim').map(x => x.q || x), ...KIM], o.rounds || 8);
    return { ps: ctx.ids(), qs, i: 0, phase: 'vote', votes: {}, score: zero(ctx.ids()), titles: [] };
  },
  act(g, p, a, ctx) {
    if (a.x === 'vote' && g.phase === 'vote' && g.ps.includes(p)) {
      g.votes[p] = a.p;
      if (g.ps.every(q => g.votes[q])) {
        const cnt = {};
        Object.values(g.votes).forEach(x => (cnt[x] = (cnt[x] || 0) + 1));
        const mx = Math.max(...Object.values(cnt));
        g.win = Object.keys(cnt).filter(k => cnt[k] === mx);
        g.cnt = cnt;
        g.ps.forEach(q => {
          if (g.win.includes(g.votes[q])) g.score[q] += 1;
        });
        g.titles.push([g.qs[g.i], g.win]);
        g.phase = 'reveal';
        ctx.fx('sound', 'drum');
      }
      return;
    }
    if (a.x === 'next' && g.phase === 'reveal' && isHost(p, ctx)) {
      if (++g.i >= g.qs.length)
        return ctx.end(g.score, {
          album: g.titles
            .slice(0, 3)
            .map(([q, w]) => `${q} → ${w.map(ctx.name).join(', ')}`)
            .join(' | '),
        });
      g.phase = 'vote';
      g.votes = {};
    }
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    let h = title(kim, `${g.i + 1}/${g.qs.length}`) + `<div class="q big center pop">${esc(g.qs[g.i])}</div>`;
    if (g.phase === 'vote') {
      h += g.ps.includes(v.me)
        ? `<div class="grid2">${g.ps.map(p => `<button class="btn ${g.votes[v.me] === p ? '' : 'ghost'}" ${A({ t: 'g', x: 'vote', p })}>${v.av(p)} ${esc(v.name(p))}</button>`).join('')}</div>`
        : '';
      h += waiting(v, g.ps, g.votes);
    } else {
      h += `<div class="card">${Object.entries(g.cnt)
        .sort((a, b) => b[1] - a[1])
        .map(
          ([p, c]) =>
            `<div class="bar" style="--w:${(c / g.ps.length) * 100}%;--c:${v.col(p)}">${v.av(p)} ${esc(v.name(p))} <b>${c}</b></div>`,
        )
        .join('')}</div>`;
      h +=
        `<div class="center big">👑 ${g.win.map(p => chip(v, p)).join(' ')}</div>` +
        board(v, g.score) +
        hostBtn(v, 'Sonraki ▶', { t: 'g', x: 'next' }, 'big');
    }
    return h;
  },
};

/* ───────── BLÖF ───────── */
export const blof = {
  id: 'blof',
  name: 'Blöf',
  icon: '🤥',
  cat: 'parti',
  min: 3,
  max: 8,
  badge: 'Blöf Ustası',
  desc: 'Sahte cevap uydur, herkesi kandır. Gerçeği bul!',
  options: [roundsOpt(5, [3, 5, 8])],
  init(ctx, o) {
    const qs = deck([...customs(ctx, 'blof').map(x => [x.q, x.a]), ...BLOF], o.rounds || 5);
    const g = { ps: ctx.ids(), qs, i: 0, score: zero(ctx.ids()) };
    this._r(g);
    return g;
  },
  _r(g) {
    g.phase = 'write';
    g.fake = {};
    g.pick = {};
    g.end = Date.now() + 90000;
    g.err = {};
  },
  act(g, p, a, ctx) {
    const [q, truth] = g.qs[g.i];
    if (a.x === 'fake' && g.phase === 'write' && g.ps.includes(p)) {
      const t = String(a.f?.v || '')
        .trim()
        .slice(0, 40);
      if (!t) return;
      if (norm(t) === norm(truth)) {
        g.err[p] = 'Bu gerçek cevap! 😮 Başka bir yalan yaz.';
        return;
      }
      g.fake[p] = t;
      delete g.err[p];
      if (g.ps.every(x => g.fake[x])) this._pick(g);
      return;
    }
    if (a.x === 'pick' && g.phase === 'pick' && g.ps.includes(p)) {
      const o = g.opts[a.i];
      if (!o || o.by.includes(p)) return;
      g.pick[p] = a.i;
      if (g.ps.every(x => g.pick[x] !== undefined)) {
        g.ps.forEach(x => {
          const o = g.opts[g.pick[x]];
          if (o.truth) g.score[x] += 2;
          else o.by.forEach(b => (g.score[b] += 1));
        });
        g.phase = 'reveal';
        ctx.fx('sound', 'drum');
      }
      return;
    }
    if (a.x === 'next' && g.phase === 'reveal' && isHost(p, ctx)) {
      if (++g.i >= g.qs.length) return ctx.end(g.score, { album: `Blöf: ${top(ctx, g.score)} en iyi yalancı` });
      this._r(g);
    }
  },
  _pick(g) {
    const [, truth] = g.qs[g.i];
    const m = {};
    Object.entries(g.fake).forEach(([p, t]) => {
      const k = norm(t);
      (m[k] ||= { t, by: [] }).by.push(p);
    });
    g.opts = shuffle([...Object.values(m), { t: truth, by: [], truth: true }]);
    g.phase = 'pick';
  },
  tick(g) {
    if (g.phase === 'write' && Date.now() > g.end) {
      g.ps.forEach(p => {
        if (!g.fake[p]) g.fake[p] = '…';
      });
      this._pick(g);
    }
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    const [q] = g.qs[g.i];
    const me = v.me;
    let h =
      title(blof, `${g.i + 1}/${g.qs.length}`) +
      `<div class="q big center">${esc(q).replace('___', '<u>&nbsp;?&nbsp;</u>')}</div>`;
    if (g.phase === 'write') {
      h += `<div class="center">${timer(g.end)}</div>`;
      if (g.ps.includes(me))
        h += g.fake[me]
          ? `<div class="card center">✍️ Yalanın: <b>${esc(g.fake[me])}</b></div>`
          : `<form class="row" ${F({ t: 'g', x: 'fake' })}><input name="v" maxlength="40" placeholder="İnandırıcı bir yalan yaz…" autocomplete="off" data-keep="blof"><button class="btn">Gönder</button></form>${g.err[me] ? `<div class="warn">${g.err[me]}</div>` : ''}`;
      h += waiting(v, g.ps, g.fake);
    } else if (g.phase === 'pick') {
      h +=
        `<div class="muted small center">Gerçek cevap hangisi?</div><div class="grid1">${g.opts.map((o, i) => `<button class="btn ${g.pick[me] === i ? '' : 'ghost'}" ${o.by.includes(me) ? 'disabled' : A({ t: 'g', x: 'pick', i })}>${esc(o.t)}${o.by.includes(me) ? ' (senin)' : ''}</button>`).join('')}</div>` +
        waiting(v, g.ps, g.pick);
    } else {
      h +=
        `<div class="grid1">${g.opts
          .map((o, i) => {
            const who = g.ps.filter(p => g.pick[p] === i);
            return `<div class="card ${o.truth ? 'ok' : ''}"><b>${esc(o.t)}</b> ${o.truth ? '✅ GERÇEK' : `· ${o.by.map(p => chip(v, p)).join(' ')} uydurdu`}<div class="small">Seçenler: ${who.map(p => v.av(p)).join(' ') || '—'}</div></div>`;
          })
          .join('')}</div>` +
        board(v, g.score) +
        hostBtn(v, 'Sonraki ▶', { t: 'g', x: 'next' }, 'big');
    }
    return h;
  },
};

/* ───────── BİLGİ YARIŞMASI ───────── */
export const bilgi = {
  id: 'bilgi',
  name: 'Bilgi Yarışması',
  icon: '🧠',
  cat: 'grup',
  min: 1,
  max: 8,
  badge: 'Ansiklopedi',
  desc: 'Soru herkese aynı anda gelir. Hızlı ve doğru olan kazanır.',
  options: [
    { k: 'kat', l: 'Kategori', v: Object.keys(KATS), d: 'Karışık' },
    { k: 'zor', l: 'Zorluk', v: Object.keys(ZOR), d: 'Hepsi' },
    roundsOpt(10, [5, 10, 15, 20]),
    { k: 'time', l: 'Süre (sn)', v: [10, 15, 20], d: 15 },
  ],
  init(ctx, o) {
    const aile = customs(ctx, 'bilgi').map(x => [x.q, x.a, x.w1, x.w2, x.w3, 1, 'aile']);
    const all = [
      ...aile,
      ...BILGI.map(q => [...q, 1, 'genel']),
      ...Object.entries(BILGI_KAT).flatMap(([k, list]) => list.map(q => [...q, k])),
    ];
    const k = KATS[o.kat || 'Karışık'],
      z = ZOR[o.zor || 'Hepsi'];
    let pool = all.filter(q => (!k || q[6] === k) && (!z || q[5] === z));
    if (pool.length < 3) pool = all.filter(q => !k || q[6] === k);
    if (pool.length < 3) pool = all;
    const qs = deck(
      pool.map(q => q.slice(0, 5)),
      o.rounds || 10,
    ).map(q => ({ q: q[0], a: q[1], o: shuffle(q.slice(1)) }));
    const g = { ps: ctx.ids(), qs, i: -1, time: o.time || 15, score: zero(ctx.ids()) };
    this._n(g);
    return g;
  },
  _n(g) {
    g.i++;
    g.phase = 'ask';
    g.ans = {};
    g.at = Date.now();
    g.end = g.at + g.time * 1000;
  },
  act(g, p, a, ctx) {
    if (a.x === 'ans' && g.phase === 'ask' && g.ps.includes(p) && g.ans[p] === undefined) {
      const q = g.qs[g.i];
      const ok = q.o[a.i] === q.a;
      const left = Math.max(0, g.end - Date.now());
      g.ans[p] = { i: a.i, ok, pts: ok ? 500 + Math.round((500 * left) / (g.time * 1000)) : 0 };
      if (g.ps.every(x => g.ans[x])) this._rev(g, ctx);
      return;
    }
    if (a.x === 'next' && g.phase === 'rev' && isHost(p, ctx)) this._adv(g, ctx);
  },
  _rev(g, ctx) {
    g.phase = 'rev';
    g.revAt = Date.now();
    Object.entries(g.ans).forEach(([p, r]) => (g.score[p] += r.pts));
    ctx.fx('sound', 'ding');
  },
  _adv(g, ctx) {
    if (g.i + 1 >= g.qs.length) return ctx.end(g.score, { album: `Bilgi Yarışması: ${top(ctx, g.score)} şampiyon` });
    this._n(g);
  },
  tick(g, ctx) {
    if (g.phase === 'ask' && Date.now() > g.end) this._rev(g, ctx);
    else if (g.phase === 'rev' && Date.now() - g.revAt > 5000) this._adv(g, ctx);
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    const q = g.qs[g.i],
      me = v.me,
      my = g.ans[me];
    let h =
      title(bilgi, `Soru ${g.i + 1}/${g.qs.length}`) +
      `<div class="center">${g.phase === 'ask' ? timer(g.end, 1) : ''}</div><div class="q big center">${esc(q.q)}</div>`;
    const cols = ['#e74c3c', '#3498db', '#f1c40f', '#2ecc71'];
    h += `<div class="grid2 quiz">${q.o
      .map((o, i) => {
        const rev = g.phase === 'rev';
        const cls = rev ? (o === q.a ? 'right' : my?.i === i ? 'wrong' : 'dim') : my?.i === i ? 'sel' : '';
        const who = rev
          ? g.ps
              .filter(p => g.ans[p]?.i === i)
              .map(p => v.av(p))
              .join('')
          : '';
        return `<button class="qbtn ${cls}" style="--c:${cols[i]}" ${!rev && g.ps.includes(me) && !my ? A({ t: 'g', x: 'ans', i }) : ''}>${esc(o)} <small>${who}</small></button>`;
      })
      .join('')}</div>`;
    if (g.phase === 'ask') h += waiting(v, g.ps, g.ans);
    else
      h +=
        (my ? `<div class="center big">${my.ok ? `✅ +${my.pts}` : '❌'}</div>` : '') +
        board(v, g.score) +
        hostBtn(v, 'Sonraki ▶', { t: 'g', x: 'next' }, 'ghost');
    return h;
  },
};

/* ───────── SAYI TAHMİNİ ───────── */
export const sayi = {
  id: 'sayi',
  name: 'Sayı Tahmini',
  icon: '🔢',
  cat: 'grup',
  min: 2,
  max: 8,
  badge: 'Tahmin Ustası',
  desc: 'Cevabı bilmesen de olur: en yakın tahmini yapan kazanır.',
  options: [roundsOpt(6, [4, 6, 10])],
  init(ctx, o) {
    return { ps: ctx.ids(), qs: deck(SAYI, o.rounds || 6), i: 0, phase: 'ask', ans: {}, score: zero(ctx.ids()) };
  },
  act(g, p, a, ctx) {
    if (a.x === 'ans' && g.phase === 'ask' && g.ps.includes(p)) {
      const n = parseFloat(String(a.f?.v || '').replace(',', '.'));
      if (isNaN(n)) return;
      g.ans[p] = n;
      if (g.ps.every(x => g.ans[x] !== undefined)) {
        const t = g.qs[g.i][1];
        const r = g.ps.map(x => [x, Math.abs(g.ans[x] - t)]).sort((a, b) => a[1] - b[1]);
        g.gain = {};
        r.forEach(([x, d], i) => {
          let s = [3, 2, 1][i] || 0;
          if (i > 0 && d === r[i - 1][1]) s = g.gain[r[i - 1][0]];
          if (d === 0) s += 2;
          g.gain[x] = s;
          g.score[x] += s;
        });
        g.phase = 'rev';
        ctx.fx('sound', 'drum');
      }
      return;
    }
    if (a.x === 'next' && g.phase === 'rev' && isHost(p, ctx)) {
      if (++g.i >= g.qs.length) return ctx.end(g.score, { album: `Sayı Tahmini: ${top(ctx, g.score)} kazandı` });
      g.phase = 'ask';
      g.ans = {};
    }
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    const [q, t, u] = g.qs[g.i];
    let h = title(sayi, `${g.i + 1}/${g.qs.length}`) + `<div class="q big center">${esc(q)}</div>`;
    if (g.phase === 'ask') {
      h += g.ps.includes(v.me)
        ? g.ans[v.me] !== undefined
          ? `<div class="card center">Tahminin: <b>${g.ans[v.me]}</b> ${esc(u)}</div>`
          : `<form class="row" ${F({ t: 'g', x: 'ans' })}><input name="v" type="number" inputmode="decimal" step="any" placeholder="Tahminin" data-keep="sayi"><button class="btn">Gönder</button></form>`
        : '';
      h += waiting(v, g.ps, g.ans);
    } else {
      h +=
        `<div class="center big pop">Cevap: ${t.toLocaleString('tr-TR')} ${esc(u)}</div><div class="card">${g.ps
          .slice()
          .sort((a, b) => Math.abs(g.ans[a] - t) - Math.abs(g.ans[b] - t))
          .map(
            p =>
              `<div class="sbr">${chip(v, p)} <span>${g.ans[p].toLocaleString('tr-TR')}</span><span class="pts">+${g.gain[p]}</span></div>`,
          )
          .join('')}</div>` +
        board(v, g.score) +
        hostBtn(v, 'Sonraki ▶', { t: 'g', x: 'next' }, 'big');
    }
    return h;
  },
};

/* ───────── EMOJİ BİLMECE ───────── */
const simple = s =>
  norm(s)
    .replace(/[^A-ZÇĞİÖŞÜ0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
export const close = (g, t) => {
  const a = simple(g),
    b = simple(t);
  if (!a) return false;
  return (
    a === b ||
    lev(a, b) <= Math.max(1, Math.floor(b.length / 6)) ||
    (a.length > 4 && b.replace(/ /g, '') === a.replace(/ /g, ''))
  );
};

export const emoji = {
  id: 'emoji',
  name: 'Emoji Bilmece',
  icon: '🤔',
  cat: 'grup',
  min: 1,
  max: 8,
  badge: 'Emoji Dedektifi',
  desc: 'Emojilere bak, filmi ya da atasözünü ilk sen bul.',
  options: [roundsOpt(8, [5, 8, 12])],
  init(ctx, o) {
    const g = { ps: ctx.ids(), qs: deck(EMOJI, o.rounds || 8), i: -1, score: zero(ctx.ids()) };
    this._n(g);
    return g;
  },
  _n(g) {
    g.i++;
    g.phase = 'ask';
    g.ok = {};
    g.tries = {};
    g.end = Date.now() + 45000;
    g.hint = 0;
  },
  act(g, p, a, ctx) {
    if (a.x === 'ans' && g.phase === 'ask' && g.ps.includes(p) && !g.ok[p]) {
      const t = String(a.f?.v || '');
      (g.tries[p] ||= []).push(t.slice(0, 40));
      if (close(t, g.qs[g.i][1])) {
        const n = Object.keys(g.ok).length;
        g.ok[p] = n === 0 ? 3 : n === 1 ? 2 : 1;
        g.score[p] += g.ok[p];
        ctx.fx('sound', 'ding');
        if (g.ps.every(x => g.ok[x])) this._rev(g);
      }
      return;
    }
    if (a.x === 'next' && g.phase === 'rev' && isHost(p, ctx)) {
      if (g.i + 1 >= g.qs.length) return ctx.end(g.score, { album: `Emoji Bilmece: ${top(ctx, g.score)} kazandı` });
      this._n(g);
    }
  },
  _rev(g) {
    g.phase = 'rev';
  },
  tick(g) {
    if (g.phase === 'ask') {
      const left = g.end - Date.now();
      g.hint = left < 15000 ? 2 : left < 30000 ? 1 : 0;
      if (left <= 0) this._rev(g);
    }
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    const [e, ans, cat] = g.qs[g.i],
      me = v.me;
    const hint = g.hint
      ? ans
          .split(' ')
          .map(w => w[0] + (g.hint > 1 ? w.slice(1).replace(/./g, '_') : '…'))
          .join(' ')
      : '';
    let h = title(emoji, `${g.i + 1}/${g.qs.length} · ${cat}`) + `<div class="emoji-q pop">${e}</div>`;
    if (g.phase === 'ask') {
      h += `<div class="center">${timer(g.end)} ${hint ? `<span class="muted">İpucu: ${esc(hint)} (${ans.split(' ').length} kelime)</span>` : ''}</div>`;
      if (g.ps.includes(me))
        h += g.ok[me]
          ? `<div class="card center ok">✅ Bildin! +${g.ok[me]}</div>`
          : `<form class="row" ${F({ t: 'g', x: 'ans' })}><input name="v" placeholder="Cevabın…" autocomplete="off" data-clear><button class="btn">Dene</button></form>${(g.tries[me] || []).length ? `<div class="small muted">Denemeler: ${g.tries[me].slice(-3).map(esc).join(', ')}</div>` : ''}`;
      h += `<div class="small">Bilenler: ${
        Object.keys(g.ok)
          .map(p => v.av(p))
          .join(' ') || '—'
      }</div>`;
    } else
      h +=
        `<div class="center big">${esc(ans)}</div>` +
        board(v, g.score) +
        hostBtn(v, 'Sonraki ▶', { t: 'g', x: 'next' }, 'big');
    return h;
  },
};

/* ───────── DOĞRULUK MU CESARET Mİ ───────── */
export const dc = {
  id: 'dc',
  name: 'Doğruluk mu Cesaret mi',
  icon: '🎯',
  cat: 'parti',
  min: 2,
  max: 8,
  badge: 'Cesur Yürek',
  desc: 'Sıra sana gelince seç: dürüst cevap mı, cesaret görevi mi?',
  options: [{ k: 'tur', l: 'Kişi başı tur', v: [1, 2, 3], d: 2 }],
  init(ctx, o) {
    const ps = shuffle(ctx.ids());
    return {
      ps,
      turn: 0,
      total: ps.length * (o.tur || 2),
      phase: 'choose',
      card: null,
      votes: {},
      score: zero(ps),
      dq: shuffle([...customs(ctx, 'dogruluk').map(x => x.q || x), ...DOGRULUK]),
      cq: shuffle([...customs(ctx, 'cesaret').map(x => x.q || x), ...CESARET]),
    };
  },
  act(g, p, a, ctx) {
    const cur = g.ps[g.turn % g.ps.length];
    if (a.x === 'pick' && g.phase === 'choose' && p === cur) {
      g.kind = a.k;
      g.card = a.k === 'd' ? g.dq.pop() || pick(DOGRULUK) : g.cq.pop() || pick(CESARET);
      g.phase = 'do';
      g.votes = {};
      ctx.fx('sound', 'drum');
      return;
    }
    if (a.x === 'vote' && g.phase === 'do' && p !== cur && g.ps.includes(p)) {
      g.votes[p] = a.v ? 1 : 0;
      const others = g.ps.filter(x => x !== cur);
      if (others.every(x => g.votes[x] !== undefined)) {
        const yes = others.filter(x => g.votes[x]).length;
        g.passed = yes * 2 >= others.length;
        if (g.passed) g.score[cur] += g.kind === 'c' ? 3 : 2;
        g.phase = 'res';
        ctx.fx('sound', g.passed ? 'tada' : 'boo');
      }
      return;
    }
    if (a.x === 'next' && g.phase === 'res' && (isHost(p, ctx) || p === cur)) {
      if (++g.turn >= g.total)
        return ctx.end(g.score, { album: `Doğruluk mu Cesaret mi: ${top(ctx, g.score)} en cesuru` });
      g.phase = 'choose';
    }
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    const cur = g.ps[g.turn % g.ps.length],
      me = v.me;
    let h = title(dc, `${g.turn + 1}/${g.total}`) + `<div class="center">Sıra: ${chip(v, cur)}</div>`;
    if (g.phase === 'choose')
      h +=
        me === cur
          ? `<div class="grid2"><button class="btn big" ${A({ t: 'g', x: 'pick', k: 'd' })}>🗣️ Doğruluk</button><button class="btn big danger" ${A({ t: 'g', x: 'pick', k: 'c' })}>🔥 Cesaret</button></div>`
          : '<div class="card center">Seçim bekleniyor…</div>';
    else {
      h += `<div class="card center pop"><div class="muted">${g.kind === 'd' ? '🗣️ Doğruluk' : '🔥 Cesaret'}</div><div class="big">${esc(g.card)}</div></div>`;
      if (g.phase === 'do')
        h +=
          me !== cur && g.ps.includes(me)
            ? `<div class="grid2"><button class="btn ${g.votes[me] === 1 ? '' : 'ghost'}" ${A({ t: 'g', x: 'vote', v: 1 })}>✅ Yaptı</button><button class="btn ${g.votes[me] === 0 ? 'danger' : 'ghost'}" ${A({ t: 'g', x: 'vote', v: 0 })}>❌ Kaçtı</button></div>` +
              waiting(
                v,
                g.ps.filter(x => x !== cur),
                g.votes,
              )
            : '<div class="muted center">Diğerleri karar veriyor…</div>';
      else
        h +=
          `<div class="center big">${g.passed ? '👏 Başardı!' : '🙈 Kaçtı!'}</div>` +
          board(v, g.score) +
          (v.isHost || me === cur ? `<button class="btn big" ${A({ t: 'g', x: 'next' })}>Sonraki ▶</button>` : '');
    }
    return h;
  },
};

/* ───────── REFLEKS ───────── */
export const refleks = {
  id: 'refleks',
  name: 'Refleks',
  icon: '⚡',
  cat: 'grup',
  min: 2,
  max: 8,
  badge: 'Şimşek',
  desc: 'Ekran yeşil olunca ilk sen bas. Erken basan yanar!',
  options: [roundsOpt(6, [3, 6, 10])],
  init(ctx, o) {
    const g = { ps: ctx.ids(), rounds: o.rounds || 6, round: 0, score: zero(ctx.ids()) };
    this._n(g);
    return g;
  },
  _n(g) {
    g.round++;
    g.phase = 'wait';
    g.goAt = Date.now() + 2500 + Math.random() * 4000;
    g.ms = {};
    g.trap = Math.random() < 0.25;
    g.trapShown = false;
  },
  act(g, p, a, ctx) {
    if (a.x === 'tap' && g.ps.includes(p) && g.ms[p] === undefined && (g.phase === 'wait' || g.phase === 'go')) {
      g.ms[p] = g.phase === 'wait' || a.early ? -1 : Math.max(60, Math.min(5000, +a.ms || 5000));
      if (g.ps.every(x => g.ms[x] !== undefined)) this._rev(g, ctx);
      return;
    }
    if (a.x === 'next' && g.phase === 'rev' && isHost(p, ctx)) {
      if (g.round >= g.rounds) return ctx.end(g.score, { album: `Refleks: ${top(ctx, g.score)} en hızlısı` });
      this._n(g);
    }
  },
  _rev(g, ctx) {
    g.phase = 'rev';
    const ok = g.ps.filter(p => g.ms[p] > 0).sort((a, b) => g.ms[a] - g.ms[b]);
    g.gain = {};
    ok.forEach((p, i) => {
      g.gain[p] = [3, 2, 1][i] || 0;
      g.score[p] += g.gain[p];
    });
    g.ps
      .filter(p => g.ms[p] === -1)
      .forEach(p => {
        g.gain[p] = -1;
        g.score[p] -= 1;
      });
  },
  tick(g, ctx) {
    const now = Date.now();
    if (g.phase === 'wait' && now > g.goAt) {
      g.phase = 'go';
      g.goStart = now;
    } else if (g.phase === 'go' && now - g.goStart > 4000) {
      g.ps.forEach(p => {
        if (g.ms[p] === undefined) g.ms[p] = 9999;
      });
      this._rev(g, ctx);
    }
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    const me = v.me,
      mine = g.ms[me];
    let h = title(refleks, `Tur ${g.round}/${g.rounds}`);
    if (g.phase !== 'rev') {
      const go = g.phase === 'go';
      h += `<button class="reflex ${go ? 'go' : 'wait'}" data-reflex="${g.round}" ${g.ps.includes(me) && mine === undefined ? '' : 'disabled'}>${mine === -1 ? '🔥 Erken bastın!' : mine ? `${mine} ms` : go ? 'BAS!' : 'Bekle… yeşili bekle'}</button>`;
    } else
      h +=
        `<div class="card">${g.ps
          .slice()
          .sort((a, b) => (g.ms[a] < 0 ? 1e9 : g.ms[a]) - (g.ms[b] < 0 ? 1e9 : g.ms[b]))
          .map(
            p =>
              `<div class="sbr">${chip(v, p)}<span>${g.ms[p] === -1 ? '🔥 erken' : g.ms[p] >= 9999 ? '💤' : g.ms[p] + ' ms'}</span><span class="pts">${g.gain[p] > 0 ? '+' : ''}${g.gain[p]}</span></div>`,
          )
          .join('')}</div>` +
        board(v, g.score) +
        hostBtn(v, 'Sonraki ▶', { t: 'g', x: 'next' }, 'big');
    return h;
  },
  mount(root, v, send) {
    const b = root.querySelector('[data-reflex]');
    if (!b || b.disabled) return;
    const key = 'rf' + b.dataset.reflex + b.className;
    if (b.classList.contains('go') && !refleks._t[b.dataset.reflex]) refleks._t[b.dataset.reflex] = performance.now();
    b.onpointerdown = e => {
      e.preventDefault();
      const t0 = refleks._t[b.dataset.reflex];
      send({ t: 'g', x: 'tap', ms: t0 ? Math.round(performance.now() - t0) : 0, early: !t0 });
      b.disabled = true;
    };
  },
  _t: {},
};

/* ───────── SICAK PATATES ───────── */
const SP_CATS = [
  'Meyve say',
  'Hayvan say',
  'Şehir say',
  'Renk say',
  'Futbolcu say',
  'Yemek say',
  'Ülke say',
  'Meslek say',
  'Marka say',
  'Film say',
  'Eşya say',
  'Spor dalı say',
  'Sebze say',
  'Çizgi film karakteri say',
  'Şarkıcı say',
];
export const patates = {
  id: 'patates',
  name: 'Sıcak Patates',
  icon: '💣',
  cat: 'parti',
  min: 3,
  max: 8,
  badge: 'Bomba İmha Uzmanı',
  desc: 'Bomba sendeyken bir kelime söyle ve hemen pasla. Patlarsa yandın!',
  options: [roundsOpt(5, [3, 5, 8])],
  init(ctx, o) {
    const g = { ps: ctx.ids(), rounds: o.rounds || 5, round: 0, score: zero(ctx.ids()) };
    this._n(g);
    return g;
  },
  _n(g) {
    g.round++;
    g.phase = 'play';
    g.cat = pick(SP_CATS);
    g.holder = pick(g.ps);
    g.boom = Date.now() + 15000 + Math.random() * 25000;
    g.passes = 0;
  },
  act(g, p, a, ctx) {
    if (a.x === 'pass' && g.phase === 'play' && p === g.holder) {
      const others = g.ps.filter(x => x !== p);
      g.holder = a.to && others.includes(a.to) ? a.to : pick(others);
      g.passes++;
      ctx.fx('sound', 'whoosh');
      return;
    }
    if (a.x === 'next' && g.phase === 'boom' && isHost(p, ctx)) {
      if (g.round >= g.rounds) return ctx.end(g.score, { album: `Sıcak Patates: ${top(ctx, g.score)} hiç yanmadı` });
      this._n(g);
    }
  },
  tick(g, ctx) {
    if (g.phase === 'play' && Date.now() > g.boom) {
      g.phase = 'boom';
      g.loser = g.holder;
      g.ps.forEach(p => {
        if (p !== g.loser) g.score[p] += 1;
      });
      ctx.fx('shake');
      ctx.fx('sound', 'boom');
    }
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    const me = v.me;
    let h = title(patates, `Tur ${g.round}/${g.rounds}`) + `<div class="q big center">${esc(g.cat)}!</div>`;
    if (g.phase === 'play') {
      h += `<div class="bomb ${g.holder === me ? 'mine' : ''}">💣</div><div class="center">Bomba: ${chip(v, g.holder)}</div>`;
      if (g.holder === me)
        h += `<div class="muted center">Bir ${esc(g.cat.replace(' say', '').toLocaleLowerCase('tr-TR'))} söyle ve pasla!</div><button class="btn big danger" ${A({ t: 'g', x: 'pass' })}>🔥 PASLA</button><div class="grid3">${g.ps
          .filter(p => p !== me)
          .map(
            p =>
              `<button class="btn ghost sm" ${A({ t: 'g', x: 'pass', to: p })}>${v.av(p)} ${esc(v.name(p))}</button>`,
          )
          .join('')}</div>`;
    } else
      h +=
        `<div class="center big pop">💥 BOOM! ${chip(v, g.loser)} yandı!</div>` +
        board(v, g.score) +
        hostBtn(v, 'Sonraki ▶', { t: 'g', x: 'next' }, 'big');
    return h;
  },
};
