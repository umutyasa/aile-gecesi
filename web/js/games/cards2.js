import { A, chip, board, waiting, title } from './common.js';
import { cardHtml } from './cards.js';
import { esc, pick, shuffle, range } from '../util.js';

const zero = ps => Object.fromEntries(ps.map(p => [p, 0]));
const isHost = (p, ctx) => p === ctx.S.host;
const SU = ['S', 'H', 'D', 'C'];
const RK = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const RKN = { A: 'As', J: 'Vale', Q: 'Kız', K: 'Papaz' };
const rname = r => RKN[r] || r;
const deck52 = () => shuffle(SU.flatMap(s => RK.map(r => s + r)));
const rank = c => c.slice(1);
const back = n => `<span class="pc-back">${n}</span>`;

/* ═════════ SON KART (UNO kuralları) ═════════ */
const UC = { R: '#e53935', Y: '#fbc02d', G: '#43a047', B: '#1e88e5' };
const UN = { R: 'Kırmızı', Y: 'Sarı', G: 'Yeşil', B: 'Mavi' };
const unoDeck = () => {
  const d = [];
  for (const c of 'RYGB') {
    d.push(c + '0');
    for (let i = 0; i < 2; i++) {
      for (let n = 1; n <= 9; n++) d.push(c + n);
      d.push(c + 'S', c + 'R', c + 'D');
    }
  }
  for (let i = 0; i < 4; i++) d.push('W', 'F');
  return shuffle(d);
};
const ucol = c => (c === 'W' || c === 'F' ? null : c[0]);
const uval = c => (c === 'W' || c === 'F' ? c : c.slice(1));
const ulabel = v => ({ S: '⊘', R: '⇄', D: '+2', W: '🌈', F: '+4' })[v] || v;
const upts = c => {
  const v = uval(c);
  return v === 'W' || v === 'F' ? 50 : 'SRD'.includes(v) ? 20 : +v;
};
export const unoCard = (c, attrs = '', cls = '', col) => {
  const k = ucol(c) || col;
  return `<button class="uno ${ucol(c) ? '' : 'wild'} ${cls}" data-k="${c}" style="--u:${k ? UC[k] : '#222'}" ${attrs}><b>${ulabel(uval(c))}</b></button>`;
};

export function canPlay(t, c) {
  if (c === 'W' || c === 'F') return true;
  const top = t.disc.at(-1);
  return ucol(c) === t.color || uval(c) === uval(top);
}
function draw(t, p, n) {
  for (let i = 0; i < n; i++) {
    if (!t.deck.length) {
      const top = t.disc.pop();
      t.deck = shuffle(t.disc);
      t.disc = [top];
    }
    if (!t.deck.length) return;
    t.hands[p].push(t.deck.pop());
  }
}
const nextI = (t, k = 1) => (t.ti + t.dir * k + t.ps.length * 4) % t.ps.length;

export const sonkart = {
  id: 'sonkart',
  name: 'Son Kart',
  icon: '🟥',
  cat: 'kart',
  min: 2,
  max: 8,
  badge: 'Son Kart Kralı',
  desc: 'UNO kuralları: rengi ya da sayıyı eşleştir, +2, +4, yön değiştir, pas. Tek kart kalınca UNO! demeyi unutma.',
  options: [{ k: 'rounds', l: 'El sayısı', v: [1, 3, 5], d: 3 }],
  init(ctx, o) {
    const g = { ps: shuffle(ctx.ids()), rounds: o.rounds || 3, round: 0, score: zero(ctx.ids()) };
    this.deal(g);
    return g;
  },
  deal(g) {
    g.round++;
    g.deck = unoDeck();
    g.hands = {};
    g.ps.forEach(p => (g.hands[p] = g.deck.splice(0, 7)));
    let first;
    do {
      first = g.deck.pop();
      if (!/^[RYGB]\d$/.test(first)) g.deck.unshift(first);
    } while (!/^[RYGB]\d$/.test(first));
    g.disc = [first];
    g.color = ucol(first);
    g.dir = 1;
    g.ti = 0;
    g.phase = 'play';
    g.drawn = null;
    g.uno = null;
    g.said = {};
    g.msg = '';
    const v = uval(first);
    if (v === 'R') g.dir = -1;
    if (v === 'S') g.ti = 1 % g.ps.length;
    if (v === 'D') {
      draw(g, g.ps[0], 2);
      g.ti = 1 % g.ps.length;
    }
  },
  act(g, p, a, ctx) {
    if (a.x === 'uno') {
      if (g.hands[p]?.length <= 2) {
        g.said[p] = 1;
        if (g.uno === p) g.uno = null;
        ctx.say(`${ctx.name(p)}: UNO!`, '🟥');
        ctx.fx('sound', 'korna');
      }
      return;
    }
    if (a.x === 'catch' && g.uno && p !== g.uno && g.ps.includes(p)) {
      draw(g, g.uno, 2);
      g.msg = `🚨 ${ctx.name(p)} yakaladı! ${ctx.name(g.uno)} UNO demedi, 2 kart çekti`;
      ctx.fx('sound', 'siren');
      g.uno = null;
      return;
    }
    if (a.x === 'next' && g.phase === 'over' && isHost(p, ctx)) {
      if (g.round >= g.rounds)
        return ctx.end(g.score, {
          album: `Son Kart: ${ctx.name(Object.entries(g.score).sort((a, b) => b[1] - a[1])[0][0])} kazandı`,
        });
      return this.deal(g);
    }
    const cur = g.ps[g.ti];
    if (p !== cur) return;
    if (g.phase === 'color' && a.x === 'color' && UC[a.c]) {
      g.color = a.c;
      g.msg = `${ctx.name(p)} rengi ${UN[a.c]} yaptı`;
      if (g.f4) {
        g.phase = 'f4';
        g.drawn = null;
        g.ti = nextI(g);
        return;
      }
      g.phase = 'play';
      return this.advance(g, ctx, 0);
    }
    // +4'e itiraz (resmi kural): yasa dışı oynandıysa atan 4, değilse itiraz eden 6 kart çeker
    if (g.phase === 'f4' && (a.x === 'accept' || a.x === 'challenge')) {
      const by = g.f4.by;
      if (a.x === 'accept') {
        draw(g, p, 4);
        g.msg = `💥 ${ctx.name(p)} 4 kart çekti`;
        ctx.fx('shake');
        g.f4 = null;
        g.phase = 'play';
        return this.advance(g, ctx, 0);
      }
      if (!g.f4.legal) {
        draw(g, by, 4);
        g.msg = `🕵️ İtiraz haklı! ${ctx.name(by)} kuralı çiğnemişti, 4 kartı o çekti`;
        ctx.fx('sound', 'siren');
        g.f4 = null;
        g.phase = 'play';
        return;
      }
      draw(g, p, 6);
      g.msg = `😬 İtiraz boşa çıktı, ${ctx.name(p)} 6 kart çekti`;
      ctx.fx('sound', 'boo');
      g.f4 = null;
      g.phase = 'play';
      return this.advance(g, ctx, 0);
    }
    if (g.phase !== 'play') return;
    if (a.x === 'draw' && !g.drawn) {
      if (g.uno && g.uno !== p) g.uno = null;
      draw(g, p, 1);
      g.drawn = g.hands[p].at(-1);
      ctx.fx('sound', 'card');
      if (!canPlay(g, g.drawn)) {
        g.msg = `${ctx.name(p)} kart çekti`;
        this.advance(g, ctx, 0);
      }
      return;
    }
    if (a.x === 'pass' && g.drawn) return this.advance(g, ctx, 0);
    if (a.x === 'play') {
      const h = g.hands[p],
        i = h.indexOf(a.c);
      if (i < 0 || !canPlay(g, a.c)) return;
      if (g.drawn && a.c !== g.drawn) return;
      if (g.uno && g.uno !== p) g.uno = null;
      const legal4 = !h.some(c => c !== a.c && ucol(c) === g.color);
      h.splice(i, 1);
      g.disc.push(a.c);
      ctx.fx('sound', 'card');
      if (h.length === 1 && !g.said[p]) g.uno = p;
      if (h.length !== 1) delete g.said[p];
      if (!h.length) return this.win(g, p, ctx);
      const v = uval(a.c);
      if (v === 'W' || v === 'F') {
        g.f4 = v === 'F' ? { by: p, legal: legal4 } : null;
        g.phase = 'color';
        g.drawn = null;
        return;
      }
      g.color = ucol(a.c);
      let skip = 0;
      if (v === 'S') {
        skip = 1;
        g.msg = `⊘ ${ctx.name(g.ps[nextI(g)])} pas geçti`;
      }
      if (v === 'R') {
        if (g.ps.length === 2) skip = 1;
        else g.dir *= -1;
        g.msg = '⇄ Yön değişti';
      }
      if (v === 'D') {
        draw(g, g.ps[nextI(g)], 2);
        skip = 1;
        g.msg = `+2: ${ctx.name(g.ps[nextI(g)])} 2 kart çekti`;
      }
      this.advance(g, ctx, skip);
    }
  },
  advance(g, ctx, skip) {
    g.drawn = null;
    g.ti = nextI(g, 1 + (skip || 0));
  },
  win(g, p, ctx) {
    let pts = 0;
    g.ps.forEach(q => {
      if (q !== p) pts += g.hands[q].reduce((a, c) => a + upts(c), 0);
    });
    g.score[p] += pts;
    g.phase = 'over';
    g.winner = p;
    g.msg = `🎉 ${ctx.name(p)} eli bitirdi! +${pts}`;
    ctx.fx('confetti');
    ctx.fx('sound', 'tada');
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    const me = v.me,
      cur = g.ps[g.ti],
      my = g.hands[me],
      top = g.disc.at(-1),
      myTurn = cur === me && g.phase !== 'over';
    let h = title(sonkart, `El ${g.round}/${g.rounds}`);
    h += `<div class="opps">${g.ps
      .filter(q => q !== me)
      .map(
        q =>
          `<div class="${q === cur ? 'cur' : ''}">${chip(v, q)} ${back(g.hands[q].length)}${g.hands[q].length === 1 ? '<b class="warn">UNO</b>' : ''}</div>`,
      )
      .join('')}</div>`;
    h += `<div class="uno-table"><div class="uno-deck">${back(g.deck.length)}</div>${unoCard(top, 'disabled', 'top', g.color)}<div class="uno-col" style="--u:${UC[g.color]}">${UN[g.color]}</div><div class="uno-dir">${g.dir > 0 ? '↻' : '↺'}</div></div>`;
    if (g.msg) h += `<div class="center small"><b>${esc(g.msg)}</b></div>`;
    if (g.uno && g.uno !== me && g.ps.includes(me))
      h += `<button class="btn big danger" ${A({ t: 'g', x: 'catch' })}>🚨 ${esc(v.name(g.uno))} UNO demedi! Yakala</button>`;
    if (g.phase === 'over')
      return (
        h +
        board(v, g.score, 'Puanlar') +
        (v.isHost
          ? `<button class="btn big" ${A({ t: 'g', x: 'next' })}>${g.round >= g.rounds ? 'Sonuçlar' : 'Sonraki el ▶'}</button>`
          : '')
      );
    if (myTurn && g.phase === 'f4')
      h += `<div class="card center"><h4>${esc(v.name(g.f4.by))} sana +4 attı</h4><p class="small muted">Elinde önceki renkten kart varken attığını düşünüyorsan itiraz et. Haklıysan 4 kartı o çeker, haksızsan sen 6 çekersin.</p><div class="grid2"><button class="btn" ${A({ t: 'g', x: 'accept' })}>Kabul (+4)</button><button class="btn danger" ${A({ t: 'g', x: 'challenge' })}>İtiraz et</button></div></div>`;
    else if (myTurn && g.phase === 'color')
      h += `<div class="card center"><h4>Renk seç</h4><div class="grid2">${Object.keys(UC)
        .map(
          c =>
            `<button class="btn" style="background:${UC[c]};color:#fff;box-shadow:0 5px 0 #0005" ${A({ t: 'g', x: 'color', c })}>${UN[c]}</button>`,
        )
        .join('')}</div></div>`;
    else h += `<div class="center">${myTurn ? '<b class="ok">Sıra sende!</b>' : `Sıra: ${chip(v, cur)}`}</div>`;
    if (my) {
      h += `<div class="hand uno-hand">${my
        .map(c => {
          const ok = myTurn && g.phase === 'play' && canPlay(g, c) && (!g.drawn || c === g.drawn);
          return unoCard(c, ok ? A({ t: 'g', x: 'play', c }) : 'disabled', ok ? 'can' : '');
        })
        .join('')}</div>`;
      h += `<div class="row center">${myTurn && g.phase === 'play' && !g.drawn ? `<button class="btn ghost" ${A({ t: 'g', x: 'draw' })}>🂠 Kart çek</button>` : ''}${myTurn && g.drawn ? `<button class="btn ghost" ${A({ t: 'g', x: 'pass' })}>Pas geç</button>` : ''}${my.length <= 2 && !g.said[me] ? `<button class="btn danger" ${A({ t: 'g', x: 'uno' })}>UNO!</button>` : ''}</div>`;
    }
    return h;
  },
};

/* ═════════ PAPAZ KAÇTI ═════════ */
function dropPairs(hand) {
  const by = {};
  hand.forEach(c => (by[rank(c)] ||= []).push(c));
  const out = [];
  Object.values(by).forEach(list => {
    if (list.length % 2) out.push(list[0]);
  });
  return out;
}
export const papaz = {
  id: 'papaz',
  name: 'Papaz Kaçtı',
  icon: '🤴',
  cat: 'kart',
  min: 2,
  max: 8,
  badge: 'Papazdan Kaçan',
  desc: 'Sırayla yanındakinden kapalı kart çek, eşlerini at. Sonunda elinde papaz kalan kaybeder.',
  init(ctx) {
    const ps = shuffle(ctx.ids());
    let d = deck52();
    const kings = d.filter(c => rank(c) === 'K');
    d = d.filter(c => c !== kings[0]);
    const hands = Object.fromEntries(ps.map(p => [p, []]));
    d.forEach((c, i) => hands[ps[i % ps.length]].push(c));
    ps.forEach(p => (hands[p] = shuffle(dropPairs(hands[p]))));
    const g = {
      ps,
      hands,
      out: [],
      ti: 0,
      msg: 'Eşler otomatik atıldı. Sıradaki oyuncunun kartlarından birini seç!',
      last: null,
    };
    this.fix(g);
    return g;
  },
  active(g) {
    return g.ps.filter(p => !g.out.includes(p));
  },
  fix(g) {
    g.ps.forEach(p => {
      if (!g.hands[p].length && !g.out.includes(p)) g.out.push(p);
    });
    const al = this.active(g);
    if (al.length > 1) {
      while (g.out.includes(g.ps[g.ti])) g.ti = (g.ti + 1) % g.ps.length;
    }
  },
  target(g) {
    let i = g.ti;
    do {
      i = (i + 1) % g.ps.length;
    } while (g.out.includes(g.ps[i]));
    return g.ps[i];
  },
  act(g, p, a, ctx) {
    const cur = g.ps[g.ti];
    if (a.x !== 'pick' || p !== cur) return;
    const t = this.target(g),
      th = g.hands[t];
    if (!Number.isInteger(a.i) || !th[a.i]) return;
    const c = th.splice(a.i, 1)[0];
    const mh = g.hands[p];
    const pair = mh.find(x => rank(x) === rank(c));
    if (pair) {
      mh.splice(mh.indexOf(pair), 1);
      g.msg = `${ctx.name(p)} eş buldu (${rname(rank(c))})`;
      ctx.fx('sound', 'ding');
    } else {
      mh.push(c);
      g.hands[p] = shuffle(mh);
      g.msg = `${ctx.name(p)}, ${ctx.name(t)}'den kart çekti`;
      if (rank(c) === 'K') ctx.fx('sound', 'evil');
    }
    g.last = { p, t };
    g.ti = (g.ti + 1) % g.ps.length;
    this.fix(g);
    const al = this.active(g);
    if (al.length <= 1) {
      const loser = al[0];
      const sc = {};
      g.out.forEach((q, i) => (sc[q] = 100 - i));
      if (loser) sc[loser] = 0;
      ctx.say(`🤴 Papaz ${loser ? ctx.name(loser) : '?'}'de kaldı!`, '🤴');
      ctx.fx('sound', 'boo');
      ctx.end(sc, {
        title: `Papaz ${loser ? ctx.name(loser) : ''}'de kaldı!`,
        album: `Papaz Kaçtı: papaz ${loser ? ctx.name(loser) : ''}'de kaldı`,
      });
    }
  },
  view(g, v) {
    const me = v.me,
      cur = g.ps[g.ti],
      t = this.target(g),
      my = g.hands[me];
    let h =
      title(papaz) +
      `<div class="opps">${g.ps
        .filter(q => q !== me)
        .map(
          q =>
            `<div class="${q === cur ? 'cur' : ''}">${chip(v, q)} ${g.out.includes(q) ? '✅' : back(g.hands[q].length)}</div>`,
        )
        .join('')}</div>`;
    h += `<div class="center small">${esc(g.msg)}</div>`;
    if (me === cur)
      h += `<div class="card center"><b>${esc(v.name(t))}</b>'in kartlarından birini seç:<div class="hand">${g.hands[t].map((_, i) => `<button class="pc-card backside" ${A({ t: 'g', x: 'pick', i })}>?</button>`).join('')}</div></div>`;
    else h += `<div class="center">Sıra: ${chip(v, cur)} → ${chip(v, t)}</div>`;
    if (my)
      h += `<div class="center small">Senin kartların (${my.length})${g.out.includes(me) ? ' ✅ Kurtuldun!' : ''}</div><div class="hand">${my.map(c => cardHtml(c, 'disabled', rank(c) === 'K' ? 'king' : '')).join('')}</div>`;
    return h;
  },
};

/* ═════════ YALANCI ═════════ */
export const yalanci = {
  id: 'yalanci',
  name: 'Yalancı',
  icon: '🤞',
  cat: 'kart',
  min: 3,
  max: 8,
  badge: 'Poker Surat',
  desc: 'Sırayla kartları kapalı at ve "3 tane 7" de. Yalan olabilir! İnanmayan "Yalan!" der, kaybeden yığını alır.',
  init(ctx) {
    const ps = shuffle(ctx.ids());
    const d = deck52();
    const hands = Object.fromEntries(ps.map(p => [p, []]));
    d.forEach((c, i) => hands[ps[i % ps.length]].push(c));
    ps.forEach(p => hands[p].sort((a, b) => RK.indexOf(rank(a)) - RK.indexOf(rank(b))));
    return { ps, hands, pile: [], last: null, ti: 0, ri: 0, msg: '', done: [], reveal: null };
  },
  act(g, p, a, ctx) {
    if (a.x === 'play' && p === g.ps[g.ti] && !g.reveal) {
      const cs = [...new Set(Array.isArray(a.cs) ? a.cs : [])].filter(c => g.hands[p].includes(c));
      if (!cs.length || cs.length > 4) return;
      if (g.last) {
        this.settle(g);
        if (g.done.length) return this.checkWin(g, ctx);
      } // önceki atış sorgusuz kabul
      g.hands[p] = g.hands[p].filter(c => !cs.includes(c));
      g.pile.push(...cs);
      g.last = { p, cs, r: RK[g.ri], at: Date.now() };
      g.msg = `${ctx.name(p)}: "${cs.length} tane ${rname(RK[g.ri])}"`;
      ctx.fx('sound', 'card');
      g.ri = (g.ri + 1) % 13;
      g.ti = this.nextP(g, g.ti);
      return;
    }
    if (a.x === 'yalan' && g.last && p !== g.last.p && !g.reveal && g.ps.includes(p)) {
      const lie = g.last.cs.some(c => rank(c) !== g.last.r);
      const loser = lie ? g.last.p : p;
      g.hands[loser].push(...g.pile);
      g.hands[loser].sort((a, b) => RK.indexOf(rank(a)) - RK.indexOf(rank(b)));
      g.reveal = { cs: g.last.cs, lie, by: p, liar: g.last.p, at: Date.now() };
      g.msg = lie
        ? `🤥 YALAN! ${ctx.name(g.last.p)} yığını aldı (${g.pile.length} kart)`
        : `😇 Doğruymuş! ${ctx.name(p)} yığını aldı (${g.pile.length} kart)`;
      ctx.fx('sound', lie ? 'boo' : 'tada');
      g.pile = [];
      g.last = null;
      this.checkWin(g, ctx);
    }
  },
  settle(g) {
    const lp = g.last.p;
    g.last = null;
    if (!g.hands[lp].length && !g.done.includes(lp)) g.done.push(lp);
  },
  nextP(g, i) {
    let k = i;
    do {
      k = (k + 1) % g.ps.length;
    } while (g.done.includes(g.ps[k]) && g.done.length < g.ps.length);
    return k;
  },
  checkWin(g, ctx) {
    g.ps.forEach(p => {
      if (!g.hands[p].length && !g.done.includes(p) && g.last?.p !== p) g.done.push(p);
    });
    const left = g.ps.filter(p => !g.done.includes(p));
    if (g.done.length) {
      const sc = {};
      g.ps.forEach(p => (sc[p] = -g.hands[p].length));
      g.done.forEach((p, i) => (sc[p] = 100 - i));
      ctx.end(sc, { title: `${ctx.name(g.done[0])} elini bitirdi!`, album: `Yalancı: ${ctx.name(g.done[0])} kazandı` });
    }
  },
  tick(g, ctx) {
    if (g.reveal && Date.now() - g.reveal.at > 4000) g.reveal = null;
    // son kartını atan, 8 sn içinde kimse itiraz etmezse kazanır
    if (g.last && !g.hands[g.last.p].length && Date.now() - g.last.at > 8000) {
      this.settle(g);
      this.checkWin(g, ctx);
    }
  },
  forceEnd(g, ctx) {
    const sc = {};
    g.ps.forEach(p => (sc[p] = -g.hands[p].length));
    ctx.end(sc);
  },
  view(g, v) {
    const me = v.me,
      cur = g.ps[g.ti],
      my = g.hands[me];
    let h =
      title(yalanci) +
      `<div class="opps">${g.ps
        .filter(q => q !== me)
        .map(q => `<div class="${q === cur ? 'cur' : ''}">${chip(v, q)} ${back(g.hands[q].length)}</div>`)
        .join('')}</div>`;
    h += `<div class="pile">${g.pile.length ? back(g.pile.length) : '<span class="muted">Yığın boş</span>'}</div>`;
    if (g.msg) h += `<div class="center"><b>${esc(g.msg)}</b></div>`;
    if (g.reveal) h += `<div class="card center pop">${g.reveal.cs.map(c => cardHtml(c, 'disabled')).join('')}</div>`;
    if (g.last && g.last.p !== me && my)
      h += `<button class="btn big danger" ${A({ t: 'g', x: 'yalan' })}>🤥 YALAN!</button>`;
    h += `<div class="center">${me === cur ? `<b class="ok">Sıra sende:</b> <b>${rname(RK[g.ri])}</b> atman gerekiyor (yalan da söyleyebilirsin)` : `Sıra: ${chip(v, cur)} · ${rname(RK[g.ri])} atacak`}</div>`;
    if (my)
      h += `<div class="hand" data-ysel>${my.map(c => cardHtml(c, `data-c="${c}"`)).join('')}</div>${me === cur && !g.reveal ? `<button class="btn big" data-yplay disabled>Seçilenleri at</button>` : ''}`;
    return h;
  },
  mount(root, v, send) {
    const hand = root.querySelector('[data-ysel]');
    if (!hand) return;
    const btn = root.querySelector('[data-yplay]');
    const sel = new Set();
    hand.querySelectorAll('[data-c]').forEach(
      b =>
        (b.onclick = () => {
          const c = b.dataset.c;
          sel.has(c) ? sel.delete(c) : sel.size < 4 && sel.add(c);
          b.classList.toggle('sel', sel.has(c));
          if (btn) {
            btn.disabled = !sel.size;
            btn.textContent = sel.size ? `${sel.size} kart at` : 'Seçilenleri at';
          }
        }),
    );
    if (btn)
      btn.onclick = () => {
        if (sel.size) send({ t: 'g', x: 'play', cs: [...sel] });
      };
  },
};

/* ═════════ 31 ═════════ */
export const val31 = hand => {
  let s = 0,
    a = 0;
  hand.forEach(c => {
    const r = rank(c);
    if (r === 'A') {
      a++;
      s += 11;
    } else s += ['J', 'Q', 'K'].includes(r) ? 10 : +r;
  });
  while (s > 31 && a--) s -= 10;
  return s;
};
export const otuzbir = {
  id: 'otuzbir',
  name: '31',
  icon: '🃏',
  cat: 'kart',
  min: 1,
  max: 8,
  badge: '31 Ustası',
  desc: "Kart çekerek 31'e en yakın ol. 31'i geçen yanar! As 1 ya da 11 sayılır.",
  options: [{ k: 'rounds', l: 'El sayısı', v: [3, 5, 8], d: 5 }],
  init(ctx, o) {
    const g = { ps: ctx.ids(), rounds: o.rounds || 5, round: 0, score: zero(ctx.ids()) };
    this.deal(g);
    return g;
  },
  deal(g) {
    g.round++;
    g.d = shuffle([...deck52(), ...deck52()]);
    g.hands = {};
    g.st = {};
    g.ps.forEach(p => (g.hands[p] = [g.d.pop(), g.d.pop()]));
    g.phase = 'play';
    g.gain = null;
  },
  act(g, p, a, ctx) {
    if (a.x === 'next' && g.phase === 'rev' && isHost(p, ctx)) {
      if (g.round >= g.rounds)
        return ctx.end(g.score, {
          album: `31: ${ctx.name(Object.entries(g.score).sort((a, b) => b[1] - a[1])[0][0])} kazandı`,
        });
      return this.deal(g);
    }
    if (g.phase !== 'play' || !g.ps.includes(p) || g.st[p]) return;
    if (a.x === 'hit') {
      g.hands[p].push(g.d.pop());
      ctx.fx('sound', 'card');
      const v = val31(g.hands[p]);
      if (v > 31) {
        g.st[p] = 'bust';
        ctx.fx('sound', 'boom');
      } else if (v === 31) g.st[p] = 'stand';
    }
    if (a.x === 'stand') g.st[p] = 'stand';
    if (g.ps.every(q => g.st[q])) this.reveal(g, ctx);
  },
  reveal(g, ctx) {
    g.phase = 'rev';
    g.gain = {};
    const ok = g.ps.filter(p => g.st[p] !== 'bust');
    const best = Math.max(...ok.map(p => val31(g.hands[p])), -1);
    g.ps.forEach(p => {
      const v = val31(g.hands[p]);
      g.gain[p] = v > 31 ? -1 : v === best ? (v === 31 ? 5 : 3) : 0;
      g.score[p] += g.gain[p];
    });
    ctx.fx('sound', 'drum');
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    const me = v.me,
      my = g.hands[me];
    let h = title(otuzbir, `El ${g.round}/${g.rounds}`);
    if (g.phase === 'play') {
      if (my) {
        const val = val31(my);
        h += `<div class="center big">${val}${val > 31 ? ' 💥 YANDIN' : val === 31 ? ' 🎯' : ''}</div><div class="hand">${my.map(c => cardHtml(c, 'disabled')).join('')}</div>`;
        if (!g.st[me])
          h += `<div class="grid2"><button class="btn big" ${A({ t: 'g', x: 'hit' })}>🂠 Kart çek</button><button class="btn big ghost" ${A({ t: 'g', x: 'stand' })}>✋ Dur</button></div>`;
      }
      h +=
        waiting(v, g.ps, g.st) +
        `<div class="small center">${g.ps.map(p => `${v.av(p)} ${g.hands[p].length} kart${g.st[p] === 'bust' ? ' 💥' : g.st[p] ? ' ✋' : ''}`).join(' · ')}</div>`;
    } else {
      h += g.ps
        .map(
          p =>
            `<div class="card"><div class="row">${chip(v, p)}<b class="big">${val31(g.hands[p])}</b><span class="pts">${g.gain[p] > 0 ? '+' : ''}${g.gain[p]}</span></div><div class="hand">${g.hands[p].map(c => cardHtml(c, 'disabled')).join('')}</div></div>`,
        )
        .join('');
      h +=
        board(v, g.score) +
        (v.isHost
          ? `<button class="btn big" ${A({ t: 'g', x: 'next' })}>${g.round >= g.rounds ? 'Sonuçlar' : 'Sonraki el ▶'}</button>`
          : '');
    }
    return h;
  },
};
