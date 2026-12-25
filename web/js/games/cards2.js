import { A, board, title, hostBtn } from './common.js';
import { kart, arka, el, deste, olay } from './kart.js';
import { secili, ses, yenidenCiz } from './secim.js';
import { esc, shuffle } from '../util.js';

const zero = ps => Object.fromEntries(ps.map(p => [p, 0]));
const isHost = (p, ctx) => p === ctx.S.host;
const SU = ['S', 'H', 'D', 'C'];
const RK = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const RKN = { A: 'As', J: 'Vale', Q: 'Kız', K: 'Papaz' };
const rname = r => RKN[r] || r;
const deck52 = () => shuffle(SU.flatMap(s => RK.map(r => s + r)));
const rank = c => c.slice(1);

/* ═════════ SON KART ═════════ */
// okeyin dört rengi; her rengin ayrı şekli var, renk ayırt edemeyen de oynayabilir
const UC = { R: '#cf2525', Y: '#f0b323', G: '#17783f', B: '#1c66c9' };
const boya = k => `--u:${UC[k]}${k === 'Y' ? ';--y:#3a2600;--koyu:#7a5000' : ''}`;
const SEKIL = { R: '●', Y: '★', G: '▲', B: '■' };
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
const ulabel = v => ({ S: '⊘', R: '⇄', D: '+2', W: '✦', F: '+4' })[v] || v;
const upts = c => {
  const v = uval(c);
  return v === 'W' || v === 'F' ? 50 : 'SRD'.includes(v) ? 20 : +v;
};
export const sonKart = (c, { ek = '', sinif = '', u = c, nereden = '', renk } = {}) => {
  const k = ucol(c) || renk,
    v = uval(c),
    t = ek ? 'button' : 'span';
  return `<${t} class="skart ${ucol(c) ? '' : 'joker'} ${sinif}" data-k="${u}" data-u="${u}" ${nereden ? `data-nereden="${nereden}"` : ''} style="${k ? boya(k) : '--u:#2a2f3a'}" aria-label="${k ? UN[k] + ' ' : ''}${{ S: 'atla', R: 'yön değiştir', D: 'iki çek', W: 'renk değiştir', F: 'dört çek' }[v] || v}" ${ek}><i>${ulabel(v)}<s>${ucol(c) ? SEKIL[k] : ''}</s></i><b>${ulabel(v)}</b></${t}>`;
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
        ctx.say(`${ctx.name(p)}: Son kart!`, '☝️');
        ctx.fx('sound', 'korna');
      }
      return;
    }
    if (a.x === 'catch' && g.uno && p !== g.uno && g.ps.includes(p)) {
      draw(g, g.uno, 2);
      g.msg = `🚨 ${ctx.name(p)} yakaladı! ${ctx.name(g.uno)} "son kart" demedi, 2 kart çekti`;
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
      g.by = p;
      g.atis = (g.atis || 0) + 1;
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
    let h =
      title(sonkart, `El ${g.round}/${g.rounds}`) +
      `<div class="orta"><div class="masa son-masa">${deste(
        g.deck.length,
        myTurn && g.phase === 'play' && !g.drawn ? A({ t: 'g', x: 'draw' }) : '',
        myTurn && g.phase === 'play' && !g.drawn ? 'Kart çek' : '',
      )}${sonKart(top, { sinif: 'ust-kart', nereden: g.by || 'deste', renk: g.color, u: 'yer' + (g.atis || 0) + top })}<div class="son-renk" style="${boya(g.color)}"><b>${SEKIL[g.color]}</b><span>${UN[g.color]}</span><i class="${g.dir > 0 ? '' : 'ters'}" aria-label="Oyun yönü">↻</i></div></div>${olay(g.msg)}`;
    if (g.phase === 'over')
      return (
        h +
        board(v, g.score, 'Puanlar') +
        `</div><div class="alt">${hostBtn(v, g.round >= g.rounds ? 'Sonuçlar' : 'Sonraki el', { t: 'g', x: 'next' }, 'big')}</div>`
      );
    h += '</div>';
    if (!my) return h;
    let ust = '';
    if (g.uno && g.uno !== me)
      ust = `<button class="btn danger genis" ${A({ t: 'g', x: 'catch' })}>${esc(v.name(g.uno))} "son kart" demedi, yakala!</button>`;
    if (myTurn && g.phase === 'f4')
      ust = `<div class="card ihale"><h4>${esc(v.name(g.f4.by))} sana +4 attı</h4><p class="ipucu">Elinde önceki renkten kart vardıysa itiraz et. Haklıysan 4 kartı o çeker, haksızsan sen 6 çekersin.</p><div class="grid2"><button class="btn" ${A({ t: 'g', x: 'accept' })}>4 kart çek</button><button class="btn danger" ${A({ t: 'g', x: 'challenge' })}>İtiraz et</button></div></div>`;
    else if (myTurn && g.phase === 'color')
      ust = `<div class="card ihale"><h4>Rengi seç</h4><div class="renk-s">${Object.keys(UC)
        .map(c => `<button style="${boya(c)}" ${A({ t: 'g', x: 'color', c })}><b>${SEKIL[c]}</b>${UN[c]}</button>`)
        .join('')}</div></div>`;
    else {
      const dugme =
        (myTurn && g.drawn ? `<button class="btn ghost sm" ${A({ t: 'g', x: 'pass' })}>Pas geç</button>` : '') +
        (my.length <= 2 && !g.said[me]
          ? `<button class="btn ana sm" ${A({ t: 'g', x: 'uno' })}>Son kart!</button>`
          : '');
      ust += dugme ? `<div class="el-dugme">${dugme}</div>` : '';
    }
    return (
      h +
      el(
        my
          .map(c => {
            const ok = myTurn && g.phase === 'play' && canPlay(g, c) && (!g.drawn || c === g.drawn);
            return ok
              ? sonKart(c, { ek: A({ t: 'g', x: 'play', c }), sinif: 'oynar', nereden: 'deste' })
              : sonKart(c, { sinif: myTurn ? 'soluk' : '', nereden: 'deste' });
          })
          .join(''),
        my.length,
        ust,
      )
    );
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
      msg: 'Eşler atıldı. Papazı elinde bırakan kaybeder.',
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
      ctx.fx('sound', 'card');
    }
    g.last = { p, t, es: pair ? [pair, c] : null, at: Date.now() };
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
    const es = g.last?.es;
    let h =
      title(papaz) +
      `<div class="orta">${
        me === cur
          ? `<p class="soru">${esc(v.name(t))} kartlarını uzattı, birini çek</p><div class="yelpaze" data-yer="yelpaze" style="--n:${g.hands[t].length}">${g.hands[t].map((_, i) => `<button class="kart arka oynar" style="--i:${i}" data-k="u${t}${i}" aria-label="${i + 1}. kart" ${A({ t: 'g', x: 'pick', i })}></button>`).join('')}</div>`
          : `<div class="masa papaz-masa"><span class="kim-kim"><b>${v.av(cur)}</b>${esc(v.name(cur))}</span>${deste(g.hands[t].length)}<span class="kim-kim"><b>${v.av(t)}</b>${esc(v.name(t))}</span></div>`
      }${es ? `<div class="es-cift" data-k="es${g.last.at}">${es.map(c => kart(c, { sinif: 'mini', u: 'es' + c })).join('')}</div>` : ''}${olay(g.msg)}</div>`;
    if (!my) return h;
    return (
      h +
      el(
        my.map(c => kart(c, { sinif: rank(c) === 'K' ? 'papaz' : '', nereden: 'yelpaze' })).join(''),
        my.length,
        g.out.includes(me) ? '<p class="el-ust"><b>Kurtuldun!</b> Papaz sende kalmadı.</p>' : '',
      )
    );
  },
  /** Papaz kimin eline geçtiyse yalnız onun telefonundan ses gelir; herkese çalsa kimde olduğu anlaşılırdı */
  mount(root, v) {
    const g = v.S.g,
      bende = !!g.hands[v.me]?.some?.(c => c && rank(c) === 'K');
    if (PAPAZ.oyun === g.startAt && bende && !PAPAZ.bende) ses('evil');
    Object.assign(PAPAZ, { oyun: g.startAt, bende });
  },
};
const PAPAZ = { oyun: 0, bende: false };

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
      g.reveal = { cs: g.last.cs, r: g.last.r, lie, by: p, liar: g.last.p, alan: loser, at: Date.now() };
      g.msg = lie
        ? `Yalan! ${ctx.name(g.last.p)} yığını aldı (${g.pile.length} kart)`
        : `Doğruymuş! ${ctx.name(p)} yığını aldı (${g.pile.length} kart)`;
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
    if (g.done.length) {
      const sc = {};
      g.ps.forEach(p => (sc[p] = -g.hands[p].length));
      g.done.forEach((p, i) => (sc[p] = 100 - i));
      ctx.end(sc, { title: `${ctx.name(g.done[0])} elini bitirdi!`, album: `Yalancı: ${ctx.name(g.done[0])} kazandı` });
    }
  },
  tick(g, ctx) {
    if (g.reveal && Date.now() - g.reveal.at > 4000) {
      g.toplandi = { p: g.reveal.alan, k: g.reveal.at };
      g.reveal = null;
    }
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
    const R = rname(RK[g.ri]);
    let h =
      title(yalanci, `${g.pile.length} kart yığında`) +
      `<div class="orta"><div class="masa">${
        g.reveal
          ? `<div class="acik-kart ${g.reveal.lie ? 'yalan' : 'dogru'}">${g.reveal.cs.map(c => kart(c, { masa: true, u: 'a' + c, sinif: 'don' })).join('')}<b class="damga">${g.reveal.lie ? 'YALAN' : 'DOĞRU'}</b></div>`
          : g.pile.length
            ? `<div class="yigin kapali" data-yer="yigin">${g.pile
                .slice(-5)
                .map(
                  (_, i, a) =>
                    `<span class="kart arka y${i}" data-masa data-u="k${g.pile.length - a.length + i}" data-k="k${g.pile.length - a.length + i}" ${g.last ? `data-nereden="${g.last.p}"` : ''}></span>`,
                )
                .join('')}<small>${g.pile.length} kart</small></div>`
            : '<span class="bos-yer">Yığın boş</span>'
      }</div>${olay(g.msg)}<i hidden data-k="${g.toplandi?.k || 0}" data-topla="${g.toplandi?.p || ''}"></i></div>`;
    if (!my) return h;
    const sira = me === cur && !g.reveal,
      sec = secili('yalanci' + g.startAt, my);
    const ust =
      (g.last && g.last.p !== me && !g.reveal
        ? `<button class="btn danger genis" ${A({ t: 'g', x: 'yalan' })}>${esc(v.name(g.last.p))} yalan söylüyor!</button>`
        : '') +
      `<p class="el-ust">${me === cur ? `Sıra <b>${R}</b> kartında, istersen blöf yap` : `${esc(v.name(cur))} <b>${R}</b> atacak`}</p>`;
    return (
      h +
      el(
        my.map(c => kart(c, { ek: `data-sec="${c}"`, sinif: sec.has(c) ? 'sel' : '', nereden: 'yigin' })).join(''),
        my.length,
        ust,
        sira
          ? `<button class="btn big" ${sec.size ? A({ t: 'g', x: 'play', cs: [...sec] }) : 'disabled'}>${sec.size ? `${sec.size} kartı "${R}" diye at` : 'Atacağın kartları seç'}</button>`
          : '',
      )
    );
  },
  mount(root, v, send, S) {
    root.querySelectorAll('[data-sec]').forEach(
      b =>
        (b.onclick = () => {
          const sec = secili('yalanci' + S.g.startAt),
            c = b.dataset.sec;
          sec.has(c) ? sec.delete(c) : sec.size < 4 && sec.add(c);
          yenidenCiz();
        }),
    );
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
    const durum = p => (g.st[p] === 'bust' ? 'Yandı' : g.st[p] ? 'Durdu' : 'Düşünüyor');
    const el31 = (p, acik) =>
      `<div class="o31 ${g.st[p] || ''}" data-k="o${p}"><span class="tav" style="--c:${v.col(p)}">${v.av(p)}</span><span class="tad">${p === me ? 'Sen' : esc(v.name(p))}<small>${acik ? (g.gain[p] > 0 ? `+${g.gain[p]} puan` : g.gain[p] < 0 ? 'Yandı, -1' : 'Kazanamadı') : durum(p)}</small></span><span class="o31-k">${g.hands[p].map((c, i) => (acik ? kart(c, { sinif: 'mini don', u: p + i }) : arka('', 'mini', p + i))).join('')}</span>${acik ? `<b>${val31(g.hands[p])}</b>` : ''}</div>`;
    const h = title(otuzbir, `El ${g.round}/${g.rounds}`);
    if (g.phase !== 'play')
      return `${h}<div class="orta">${g.ps
        .slice()
        .sort((a, b) => g.gain[b] - g.gain[a] || val31(g.hands[b]) - val31(g.hands[a]))
        .map(p => el31(p, true))
        .join(
          '',
        )}</div><div class="alt">${hostBtn(v, g.round >= g.rounds ? 'Sonuçlar' : 'Sonraki el', { t: 'g', x: 'next' }, 'big')}</div>`;
    const val = my ? val31(my) : 0;
    return `${h}<div class="orta">${g.ps
      .filter(p => p !== me)
      .map(p => el31(p, false))
      .join('')}${deste(g.d.length, '', 'Deste')}</div>${
      my
        ? el(
            my.map((c, i) => kart(c, { u: 'b' + i + c, nereden: 'deste' })).join(''),
            my.length,
            `<div class="toplam31 ${val > 31 ? 'yandi' : val === 31 ? 'tam' : ''}"><b data-say="${val}">${val}</b><span>${val > 31 ? 'Yandın!' : val === 31 ? 'Tam 31!' : g.st[me] ? 'Durdun, diğerleri bekleniyor' : `31'e ${31 - val} kaldı`}</span></div>`,
            g.st[me]
              ? ''
              : `<div class="grid2"><button class="btn" ${A({ t: 'g', x: 'stand' })}>Dur</button><button class="btn ana" ${A({ t: 'g', x: 'hit' })}>Kart çek</button></div>`,
          )
        : ''
    }`;
  },
};
