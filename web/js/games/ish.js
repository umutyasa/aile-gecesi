import { A, board, hostBtn, title } from './common.js';
import { bekle } from './parca.js';
import { esc, pick, norm, tr, ALPHA_EASY } from '../util.js';
import { ISH_CATS, ISH_DEFAULT } from '../data/words.js';

const firstOk = (s, L) => {
  const n = tr(s);
  return n.length > 1 && n.startsWith(L);
};

export const ish = {
  id: 'ish',
  name: 'İsim Şehir Hayvan',
  icon: '📝',
  cat: 'grup',
  min: 2,
  max: 8,
  badge: 'Kelime Canavarı',
  desc: 'Rastgele harfle tüm kategorileri en hızlı sen doldur.',
  options: [
    { k: 'rounds', l: 'Tur', v: [3, 5, 7, 10], d: 5 },
    { k: 'time', l: 'Süre (sn)', v: [60, 90, 120, 180], d: 90 },
    { k: 'cats', l: 'Kategoriler', multi: ISH_CATS, d: ISH_DEFAULT },
  ],
  init(ctx, o) {
    const g = {
      ps: ctx.ids(),
      cats: (o.cats?.length ? o.cats : ISH_DEFAULT).slice(0, 10),
      rounds: o.rounds || 5,
      time: o.time || 90,
      round: 0,
      used: [],
      score: {},
      gold: {},
    };
    g.ps.forEach(p => (g.score[p] = 0));
    next(g);
    return g;
  },
  act(g, p, a, ctx) {
    if (!g.ps.includes(p)) return;
    if (a.x === 'ans' && (g.phase === 'write' || g.phase === 'grace')) {
      if (!g.cats.includes(a.k)) return;
      (g.ans[p] ||= {})[a.k] = String(a.v || '').slice(0, 30);
      return;
    }
    if (a.x === 'stop' && g.phase === 'write') {
      if (!g.cats.every(c => g.ans[p]?.[c]?.trim())) return; // bütün kutular dolmadan STOP yok
      g.phase = 'grace';
      g.stopBy = p;
      g.end = Date.now() + 2500;
      ctx.fx('sound', 'buzz');
      return;
    }
    if (a.x === 'vote' && g.phase === 'vote' && a.p !== p && g.ps.includes(a.p) && g.cats.includes(a.k)) {
      const k = a.p + '|' + a.k;
      const o = (g.votes[k] ||= {});
      o[p] ? delete o[p] : (o[p] = 1);
      return;
    }
    if (a.x === 'ready' && g.phase === 'vote') {
      g.ready[p] = 1;
      if (g.ps.every(q => g.ready[q])) score(g, ctx);
      return;
    }
    if (a.x === 'score' && g.phase === 'vote' && p === ctx.S.host) return score(g, ctx);
    if (a.x === 'next' && g.phase === 'score' && p === ctx.S.host) {
      if (g.round >= g.rounds)
        return ctx.end(g.score, {
          album: `İsim Şehir Hayvan: ${ctx.name(Object.entries(g.score).sort((a, b) => b[1] - a[1])[0][0])} kazandı`,
        });
      next(g);
    }
  },
  tick(g, ctx) {
    if (g.phase === 'write' && Date.now() > g.end) {
      g.phase = 'grace';
      g.end = Date.now() + 2500;
      g.stopBy = null;
    } else if (g.phase === 'grace' && Date.now() > g.end) {
      g.phase = 'vote';
      g.votes = {};
      g.ready = {};
    }
  },
  item(g, id, pid, ctx) {
    if (id === 'altin' && g.ps.includes(pid)) {
      g.gold[pid] = 1;
      ctx.say(`${ctx.name(pid)} Altın Harf buldu! Bu turun puanı 2 kat`, '✨');
    }
  },
  items: [{ id: 'altin', n: 'Altın Harf (tur puanı 2x)' }],
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    const me = v.me,
      L = g.letter,
      mine = g.ans[me] || {},
      icinde = g.ps.includes(me),
      bas = title(ish, `Tur ${g.round}/${g.rounds}`);
    const harf = `<b class="ish-harf" data-k="L${g.round}">${L}</b>`;
    if (g.phase === 'write' || g.phase === 'grace') {
      const dur = g.phase === 'grace';
      if (!icinde)
        return `${bas}<div class="orta">${harf}<div class="card tablo">${g.ps.map(p => `<div class="tsat" data-k="${p}"><span></span><span class="tav" style="--c:${v.col(p)}">${v.av(p)}</span><span class="tad">${esc(v.name(p))}</span><span class="tpuan">${Object.values(g.ans[p] || {}).filter(Boolean).length}/${g.cats.length}</span></div>`).join('')}</div></div>`;
      return `${bas}<div class="orta basa ish-yaz"><div class="ish-bas">${harf}<p class="${dur ? 'dur' : ''}">${dur ? (g.stopBy ? `${g.stopBy === me ? 'Sen' : esc(v.name(g.stopBy))} dur dedi!` : 'Süre doldu!') : `<b>${L}</b> ile başlayan kelimeler yaz`}</p></div><div class="ish-form">${g.cats.map(c => `<label><span>${esc(c)}</span><input data-live="${esc(JSON.stringify({ t: 'g', x: 'ans', k: c }))}" data-keep="ish-${g.startAt}-${g.round}-${esc(c)}" value="${esc(mine[c] || '')}" autocomplete="off" autocapitalize="characters" enterkeyhint="next" placeholder="${L}" ${dur ? 'readonly' : ''}></label>`).join('')}</div></div>${dur ? '' : `<div class="alt"><button class="btn big danger" ${A({ t: 'g', x: 'stop' })} data-needfill=".ish-form input">Dur! Hepsini doldurdum</button></div>`}`;
    }
    const oylama = g.phase === 'vote';
    const tablo = `<div class="ish-table">${g.cats
      .map(
        c =>
          `<section class="card"><h4>${esc(c)}</h4>${g.ps
            .map(p => {
              const val = (g.ans[p] || {})[c] || '',
                k = p + '|' + c,
                vs = Object.keys(g.votes[k] || {}).length,
                gecersiz = !firstOk(val, L),
                puan = oylama ? null : (g.rs[p]?.[c] ?? 0),
                dokun = oylama && icinde && p !== me && val && !gecersiz;
              return `<${dokun ? 'button' : 'div'} class="ishr ${!val ? 'bos' : gecersiz || puan === 0 ? 'bad' : ''} ${oylama && g.votes[k]?.[me] ? 'myvote' : ''}" ${dokun ? A({ t: 'g', x: 'vote', p, k: c }) : ''}><span class="tav" style="--c:${v.col(p)}">${v.av(p)}</span><b>${esc(val) || 'Boş'}</b>${vs && oylama ? `<i class="itiraz" aria-label="${vs} itiraz">✕ ${vs}</i>` : ''}${puan === null ? '' : `<i class="tart ${puan ? '' : 'bos'}">${puan ? '+' : ''}${puan}</i>`}</${dokun ? 'button' : 'div'}>`;
            })
            .join('')}</section>`,
      )
      .join('')}</div>`;
    if (oylama)
      return `${bas}<div class="orta basa"><p class="ipucu ortala">Yanlış bulduğun cevaba dokun. Çoğunluk itiraz ederse puan alamaz.</p>${tablo}</div><div class="alt">${icinde && !g.ready[me] ? `<button class="btn big" ${A({ t: 'g', x: 'ready' })}>Kontrol ettim</button>` : `${icinde ? bekle('Diğerleri bakıyor') : ''}${hostBtn(v, 'Hemen puanla', { t: 'g', x: 'score' }, 'genis')}`}</div>`;
    return `${bas}<div class="orta basa">${board(v, g.score, '', Object.fromEntries(g.ps.map(p => [p, g.rs[p]._t])))}${tablo}</div><div class="alt">${hostBtn(v, g.round >= g.rounds ? 'Sonuçlar' : 'Sonraki tur', { t: 'g', x: 'next' }, 'big')}</div>`;
  },
};

function next(g) {
  g.round++;
  const pool = ALPHA_EASY.filter(x => !g.used.includes(x));
  g.letter = pick(pool.length ? pool : ALPHA_EASY);
  g.used.push(g.letter);
  g.phase = 'write';
  g.end = Date.now() + g.time * 1000;
  g.ans = {};
  g.votes = {};
  g.ready = {};
  g.stopBy = null;
  g.gold = {};
}

function score(g, ctx) {
  const L = g.letter,
    rs = {};
  g.ps.forEach(p => (rs[p] = {}));
  for (const c of g.cats) {
    const valid = {};
    for (const p of g.ps) {
      const val = (g.ans[p] || {})[c] || '';
      const vs = Object.keys(g.votes[p + '|' + c] || {}).length;
      const others = g.ps.length - 1;
      if (firstOk(val, L) && !(vs > 0 && vs * 2 >= others)) valid[p] = norm(val);
      rs[p][c] = 0;
    }
    const vals = Object.values(valid);
    for (const [p, val] of Object.entries(valid))
      rs[p][c] = vals.length === 1 ? 20 : vals.filter(x => x === val).length > 1 ? 5 : 10;
  }
  for (const p of g.ps) {
    let t = Object.values(rs[p]).reduce((a, b) => a + b, 0);
    if (g.gold[p]) t *= 2;
    g.score[p] += t;
    rs[p]._t = t;
  }
  g.rs = rs;
  g.phase = 'score';
  ctx.fx('sound', 'ding');
}
