import { A, bilgiSatiri, board, hostBtn } from './common.js';
import { tables } from './tables.js';
import { olay } from './kart.js';
import { surukle, kaydir, atlat } from '../surukle.js';
import { shuffle, esc, pick, range } from '../util.js';

const COLS = ['S', 'M', 'K', 'Y']; // siyah, mavi, kırmızı, sarı
const SEKIL = { S: '◆', M: '■', K: '●', Y: '★' }; // rengi ayırt edemeyen de okusun
const allTiles = () =>
  shuffle([
    ...COLS.flatMap(c => Array.from({ length: 13 }, (_, i) => [c + (i + 1) + 'a', c + (i + 1) + 'b']).flat()),
    'F0a',
    'F0b',
  ]);
export const parse = t => ({ c: t[0], n: parseInt(t.slice(1)) });
const okeyOf = ind => {
  const { c, n } = parse(ind);
  return { c, n: n === 13 ? 1 : n + 1 };
};
export const isOkey = (t, ok) => {
  const x = parse(t);
  return x.c === ok.c && x.n === ok.n;
};
const valueOf = (t, ok) => (t[0] === 'F' ? { c: ok.c, n: ok.n } : parse(t));

export function canFinish(tiles, ok) {
  if (tiles.length !== 14) return false;
  let j = 0;
  const list = [];
  for (const t of tiles) {
    if (t[0] !== 'F' && isOkey(t, ok)) j++;
    else list.push(valueOf(t, ok));
  }
  const key = x => x.c + x.n;
  // çift
  const cnt = {};
  list.forEach(x => (cnt[key(x)] = (cnt[key(x)] || 0) + 1));
  let singles = 0;
  Object.values(cnt).forEach(v => (singles += v % 2));
  if (Object.values(cnt).every(v => v <= 2) && singles <= j && (j - singles) % 2 === 0) return 'cift';
  list.sort((a, b) => COLS.indexOf(a.c) - COLS.indexOf(b.c) || a.n - b.n);
  return solve(list, j) ? 'seri' : false;
}
function removeOne(list, c, n) {
  const i = list.findIndex(x => x.c === c && x.n === n);
  if (i < 0) return null;
  const r = list.slice();
  r.splice(i, 1);
  return r;
}
function solve(list, j) {
  if (!list.length) return true;
  const a = list[0],
    rest = list.slice(1);
  // per (aynı sayı, farklı renk)
  const others = COLS.filter(c => c !== a.c);
  const combos = [[]];
  for (const c of others) {
    const n = combos.length;
    for (let i = 0; i < n; i++) combos.push([...combos[i], c]);
  }
  for (const cs of combos) {
    for (let size = 3; size <= 4; size++) {
      const need = size - 1 - cs.length;
      if (need < 0 || need > j || cs.length > size - 1) continue;
      let r = rest,
        ok = true;
      for (const c of cs) {
        r = removeOne(r, c, a.n);
        if (!r) {
          ok = false;
          break;
        }
      }
      if (ok && solve(r, j - need)) return true;
    }
  }
  // seri
  const tryRun = (startN, L, aPos) => {
    const rec = (k, r, jj) => {
      if (k === L) return solve(r, jj);
      if (k === aPos) return rec(k + 1, r, jj);
      const num = startN + k;
      const realN = num === 14 ? 1 : num;
      if (num > 14 || num < 1) return false;
      const r2 = k > aPos ? removeOne(r, a.c, realN) : null;
      if (r2 && rec(k + 1, r2, jj)) return true;
      if (jj > 0 && rec(k + 1, r, jj - 1)) return true;
      return false;
    };
    return rec(0, rest, j);
  };
  for (let L = 3; L <= 13; L++)
    for (let pre = 0; pre <= Math.min(j, L - 1); pre++) {
      const start = a.n - pre;
      if (start < 1 || start + L - 1 > 14) continue;
      if (tryRun(start, L, pre)) return true;
    }
  if (a.n === 1)
    for (let L = 3; L <= 13; L++) {
      const start = 14 - L + 1;
      if (start >= 2 && tryRun(start, L, L - 1)) return true;
    }
  return false;
}

/** Taş. ok verilirse gerçek okey işaretlenir */
export const tas = (t, ok, { ek = '', sinif = '', nereden = '', u = t } = {}) => {
  const x = t[0] === 'F' ? null : parse(t),
    e = ek.includes('data-a') ? 'button' : 'span';
  return `<${e} class="tas r${x ? x.c : 'F'} ${x && ok && isOkey(t, ok) ? 'okey' : ''} ${sinif}" data-k="${u}" data-u="${u}" ${nereden ? `data-nereden="${nereden}"` : ''} ${ek}><b>${x ? x.n : '✿'}</b><i>${x ? SEKIL[x.c] : ''}</i></${e}>`;
};

/** Eli perlere ayırır: en çok taşı seriye ya da aynı sayıya sokan dizilişi arar */
export function perler(ids, ok, cift) {
  const joker = ids.filter(t => t[0] !== 'F' && isOkey(t, ok)),
    kalan = ids.filter(t => !joker.includes(t)),
    by = {};
  const key = t => {
    const x = valueOf(t, ok);
    return x.c + x.n;
  };
  kalan.forEach(t => (by[key(t)] ||= []).push(t));
  const al = ks => ks.map(k => by[k].shift());
  const son = [];
  if (cift) for (const k in by) while (by[k].length >= 2) son.push(al([k, k]));
  else {
    const var_ = (c, n) => by[c + (n === 14 ? 1 : n)]?.length,
      aday = [];
    for (const c of COLS)
      for (let a = 1; a <= 12; a++)
        for (let n = a; n <= 14 && var_(c, n); n++)
          if (n - a >= 2) aday.push(range(n - a + 1).map(i => c + (a + i === 14 ? 1 : a + i)));
    for (let n = 1; n <= 13; n++) {
      const cs = COLS.filter(c => var_(c, n));
      if (cs.length === 4)
        aday.push(
          cs.map(c => c + n),
          ...cs.map(x => cs.filter(c => c !== x).map(c => c + n)),
        );
      else if (cs.length === 3) aday.push(cs.map(c => c + n));
    }
    let en = 0,
      sec = [],
      adim = 0;
    const adet = Object.fromEntries(Object.entries(by).map(([k, x]) => [k, x.length]));
    const ara = (i, n, yol) => {
      if (n > en) {
        en = n;
        sec = yol;
      }
      for (; i < aday.length && adim++ < 30000; i++) {
        const g = aday[i];
        if (g.some(k => !adet[k])) continue;
        g.forEach(k => adet[k]--);
        ara(i, n + g.length, [...yol, g]);
        g.forEach(k => adet[k]++);
      }
    };
    ara(0, 0, []);
    sec.forEach(g => son.push(al(g)));
  }
  const tek = kalan
    .filter(t => by[key(t)].includes(t))
    .sort((a, b) => {
      const x = valueOf(a, ok),
        y = valueOf(b, ok);
      return COLS.indexOf(x.c) - COLS.indexOf(y.c) || x.n - y.n;
    });
  return { grup: son, tek, joker };
}
const KAT = 10; // ıstakada kat başına yuva
/** Perleri aralıklı, tek taşları ardışık yerleştirir */
function diz(ids, ok, cift) {
  const { grup, tek, joker } = perler(ids, ok, cift),
    y = Array(KAT * 2).fill(null),
    uc = [0, KAT];
  const bitisik = (g, ara) => {
    for (const r of [0, 1]) {
      const bas = uc[r] + (ara && uc[r] % KAT ? 1 : 0);
      if (bas + g.length > (r + 1) * KAT) continue;
      g.forEach((t, i) => (y[bas + i] = t));
      uc[r] = bas + g.length;
      return true;
    }
  };
  const artan = [];
  grup.sort((a, b) => b.length - a.length).forEach(g => bitisik(g, true) || bitisik(g) || artan.push(...g));
  const son = [...tek, ...joker, ...artan];
  if (!bitisik(son, true) && !bitisik(son)) son.forEach(t => (y[y.indexOf(null)] = t));
  return y;
}
/** Taşı yuvaya koyar; yuva doluysa aynı kattaki en yakın boşluğa doğru kaydırır */
function yuvaya(y, t, hedef) {
  const bas = y.indexOf(t);
  y[bas] = null;
  if (y[hedef]) {
    const kat = Math.floor(hedef / KAT) * KAT;
    let bos = -1;
    for (let i = kat; i < kat + KAT; i++)
      if (!y[i] && (bos < 0 || Math.abs(i - hedef) < Math.abs(bos - hedef))) bos = i;
    if (bos < 0) y[bas] = y[hedef];
    else for (let i = bos, s = bos > hedef ? -1 : 1; i !== hedef; i += s) y[i] = y[i + s];
  }
  y[hedef] = t;
}
// elimin dizilişi yalnız bu telefonda durur
const D = { cift: false, sec: null, y: null, el: '' };
let biten = ['', null];
/** Atınca elin bittiği taş (varsa); okeyle bitmek iki kat olduğu için önce o denenir */
function bitirenTas(r, ok) {
  const k = r.join() + ok.c + ok.n;
  if (biten[0] !== k)
    biten = [
      k,
      r
        .slice()
        .sort((a, b) => isOkey(b, ok) - isOkey(a, ok))
        .find(c =>
          canFinish(
            r.filter(x => x !== c),
            ok,
          ),
        ),
    ];
  return biten[1];
}

export const okey = tables({
  id: 'okey',
  name: 'Okey',
  icon: '🀄',
  cat: 'kart',
  min: 2,
  size: 4,
  minT: 2,
  badge: 'Okey Ustası',
  desc: '106 taşlı klasik okey. Seri ya da çift dizip bitir. Gösterge ve okey otomatik.',
  options: [
    { k: 'hands', l: 'El sayısı', v: [1, 3, 5], d: 3 },
    { k: 'esli', l: 'Eşli (4 kişide, karşılıklı oturan eşler)', v: ['Kapalı', 'Açık'], d: 'Kapalı' },
  ],
  initT(ps, o) {
    const t = {
      ps,
      esli: o.esli === 'Açık' && ps.length === 4,
      hand: 0,
      hands_n: o.hands || 3,
      score: Object.fromEntries(ps.map(p => [p, 0])),
      dealer: -1,
    };
    this.dealO(t);
    return t;
  },
  dealO(t) {
    t.hand++;
    t.dealer = (t.dealer + 1) % t.ps.length;
    let d = allTiles();
    let ind;
    do {
      ind = pick(d);
    } while (ind[0] === 'F');
    d = d.filter(x => x !== ind);
    t.ind = ind;
    t.ok = okeyOf(ind);
    t.racks = {};
    t.disc = Object.fromEntries(t.ps.map(p => [p, []]));
    const first = (t.dealer + 1) % t.ps.length;
    t.ps.forEach((p, i) => (t.racks[p] = d.splice(0, i === first ? 15 : 14)));
    t.d = d;
    t.ti = first;
    t.drew = true;
    t.msg = '';
    t.phase = 'play';
    t.bitis = null;
    t.err = {};
    t.shown = {};
    t.turns = {};
  },
  prev(t, p) {
    const i = t.ps.indexOf(p);
    return t.ps[(i - 1 + t.ps.length) % t.ps.length];
  },
  actT(t, p, a, ctx) {
    if (t.phase !== 'play') {
      if (a.x === 'nexthand' && (p === t.winner || p === ctx.S.host || t.ps.includes(p)) && t.phase === 'over') {
        if (t.hand >= t.hands_n) {
          t.done = { ...t.score };
          return;
        }
        this.dealO(t);
      }
      return;
    }
    if (
      a.x === 'gosterge' &&
      !t.shown[p] &&
      (t.turns[p] || 0) === 0 &&
      t.racks[p]?.some(x => x[0] !== 'F' && x.slice(0, -1) === t.ind.slice(0, -1))
    ) {
      t.shown[p] = 1;
      t.score[p] += 1;
      t.msg = `${ctx.name(p)} göstergeyi gösterdi: +1`;
      ctx.fx('sound', 'ding');
      return;
    }
    if (t.ps[t.ti] !== p) return;
    const r = t.racks[p];
    if (a.x === 'draw' && !t.drew) {
      if (a.from === 'side') {
        const pd = t.disc[this.prev(t, p)];
        if (!pd.length) return;
        r.push(pd.pop());
      } else {
        if (!t.d.length) {
          t.phase = 'over';
          t.winner = null;
          t.msg = 'Taşlar bitti, el berabere';
          return;
        }
        r.push(t.d.pop());
      }
      t.drew = true;
      ctx.fx('sound', 'tile');
      return;
    }
    if ((a.x === 'disc' || a.x === 'finish') && t.drew && r.includes(a.c)) {
      const rest = r.slice();
      rest.splice(rest.indexOf(a.c), 1);
      if (a.x === 'finish') {
        const res = canFinish(rest, t.ok);
        if (!res) {
          t.err[p] = 'Bu taşlarla bitemezsin. Seri veya çift tam değil.';
          return;
        }
        const okeyThrow = isOkey(a.c, t.ok) && a.c[0] !== 'F';
        const pts = (res === 'cift' ? 4 : 2) * (okeyThrow ? 2 : 1);
        t.score[p] += pts;
        if (t.esli) t.score[t.ps[(t.ps.indexOf(p) + 2) % 4]] += pts;
        t.racks[p] = rest;
        t.bitis = rest;
        t.disc[p].push(a.c);
        t.phase = 'over';
        t.winner = p;
        t.res = res;
        t.msg = `${ctx.name(p)} ${res === 'cift' ? 'çiftten ' : ''}${okeyThrow ? 'okey atarak ' : ''}bitti! +${pts}`;
        ctx.fx('confetti');
        ctx.fx('sound', 'tada');
        return;
      }
      t.racks[p] = rest;
      t.disc[p].push(a.c);
      t.drew = false;
      t.turns[p] = (t.turns[p] || 0) + 1;
      delete t.err[p];
      t.ti = (t.ti + 1) % t.ps.length;
      ctx.fx('sound', 'tile');
      if (!t.d.length) {
        t.phase = 'over';
        t.winner = null;
        t.msg = 'Taşlar bitti, el berabere';
      }
    }
  },
  altT: t => `El ${t.hand}/${t.hands_n}`,
  scoreT(t) {
    return { ...t.score };
  },
  viewT(t, v, ti = 0) {
    const me = v.me,
      my = t.racks[me],
      ok = t.ok,
      n = t.ps.length;
    let h = `<div class="orta">${bilgiSatiri([t.esli && my && `Eşin ${esc(v.name(t.ps[(t.ps.indexOf(me) + 2) % 4]))}`])}`;
    if (t.phase === 'over') {
      const son = t.bitis && perler(t.bitis, ok, t.res === 'cift');
      return `${h}${olay(t.msg)}${son ? `<div class="acik-el">${[...son.grup, [...son.tek, ...son.joker]].map(g => (g.length ? `<span>${g.map(x => tas(x, ok, { u: 'b' + x })).join('')}</span>` : '')).join('')}</div>` : ''}${board(v, t.score)}</div><div class="alt">${hostBtn(v, t.hand >= t.hands_n ? 'Sonuçlar' : 'Sonraki el', { t: 'g', x: 'nexthand' }, 'big', !!my || v.isHost, ti)}</div>`;
    }
    const sira = t.ps[t.ti] === me,
      cek = sira && !t.drew,
      k = my ? t.ps.indexOf(me) : 0;
    // köşeler masadaki gibi: solumdaki oyuncunun attığını ben alırım, benimkini sağımdaki
    const KOSE = { 2: ['sa', 'sol'], 3: ['sa', 'us', 'sol'], 4: ['sa', 'us', 'uk', 'sol'] }[n];
    const kose = (p, yer) => {
      const x = t.disc[p],
        son = x.at(-1),
        alinir = cek && yer === 'sol' && son,
        benim = my && p === me;
      const e = alinir ? 'button' : 'div';
      return `<${e} class="atik ${yer} ${alinir ? 'al' : ''} ${benim ? 'benim' : ''} ${benim && sira && t.drew ? 'hedef' : ''}" data-k="${p}" ${benim ? 'data-at' : ''} ${alinir ? A({ t: 'g', x: 'draw', from: 'side' }) : ''}><span class="atik-yer ${x.length > 1 ? 'cok' : ''}">${son ? tas(son, ok, { nereden: p }) : ''}</span><small>${benim ? 'Attığın' : esc(v.name(p))}</small></${e}>`;
    };
    h += `<div class="okey-masa">${t.ps.map((_, i) => kose(t.ps[(k + i) % n], KOSE[i])).join('')}<${cek ? 'button' : 'div'} class="tdeste ${cek ? 'al' : ''}" ${cek ? A({ t: 'g', x: 'draw', from: 'mid' }) : ''}><span class="tas arka" data-yer="deste"></span><small>${cek ? 'Taş çek' : t.d.length + ' taş'}</small></${cek ? 'button' : 'div'}><div class="gosterge">${tas(t.ind, null, { u: 'g' + t.ind })}<small>Okey <b class="r${ok.c}">${ok.n}${SEKIL[ok.c]}</b></small></div></div>${olay(t.err[me] || t.msg)}</div>`;
    if (!my) return h;
    const bit = sira && t.drew ? bitirenTas(my, ok) : null;
    const goster =
      !t.shown?.[me] && !t.turns?.[me] && my.some(x => x[0] !== 'F' && x.slice(0, -1) === t.ind.slice(0, -1));
    return `${h}<div class="alt okey-alt">${bit ? `<button class="btn big" ${A({ t: 'g', x: 'finish', c: bit })}>Elini bitir</button>` : ''}<div class="okey-dugme"><div class="dizgi" role="group" aria-label="Taşları diz"><button data-diz="seri">Seri diz</button><button data-diz="cift">Çift diz</button></div><span class="spacer"></span>${goster ? `<button class="btn sm" ${A({ t: 'g', x: 'gosterge' })}>Gösterge bende</button>` : ''}${sira && t.drew ? '<button class="btn ana sm" data-taslat disabled>Taşı at</button>' : ''}</div><div hidden data-kaynak data-ok="${ok.c}${ok.n}" data-el="${t.hand}">${my.map(x => tas(x, ok, { ek: `data-t="${x}"`, nereden: 'deste' })).join('')}</div><div class="istaka" data-istaka data-persist="istaka"></div></div>`;
  },
  mount(root, v, send, S) {
    const ist = root.querySelector('[data-istaka]'),
      kay = root.querySelector('[data-kaynak]');
    if (!ist || !kay) return;
    const ok = parse(kay.dataset.ok + 'x'),
      el = S.g.startAt + '.' + kay.dataset.el;
    // ıstaka düğümü ekran yenilenince değişmez: taşlar kaynaktan alınır, duranlar yerinde kalır
    const eski = Object.fromEntries([...ist.querySelectorAll('[data-t]')].map(x => [x.dataset.t, x]));
    const dugum = Object.fromEntries([...kay.children].map(x => [x.dataset.t, eski[x.dataset.t] || x.cloneNode(true)]));
    const ids = Object.keys(dugum);
    if (D.el !== el || !D.y) {
      D.el = el;
      D.sec = null;
      D.y = diz(ids, ok, D.cift);
    } else {
      D.y = D.y.map(t => (t && dugum[t] ? t : null));
      for (const t of ids) if (!D.y.includes(t)) D.y[D.y.lastIndexOf(null)] = t;
    }
    if (D.sec && !dugum[D.sec]) D.sec = null;
    const at = root.querySelector('[data-taslat]'),
      atabilir = !!at;
    const ciz = () => {
      while (ist.children.length < KAT * 2)
        ist.appendChild(Object.assign(document.createElement('div'), { className: 'yuva' }));
      D.y.forEach((t, k) => {
        const y = ist.children[k],
          e = t && dugum[t];
        y.dataset.yuva = k;
        if (e) {
          e.classList.toggle('sec', t === D.sec);
          if (y.firstChild !== e) y.replaceChildren(e);
        } else if (y.firstChild) y.replaceChildren();
      });
      if (at) at.disabled = !D.sec;
    };
    ciz();
    const gonder = c => {
      D.sec = null;
      send({ t: 'g', x: 'disc', c });
    };
    surukle(ist, '[data-t]', {
      hedef: '[data-yuva],[data-at]',
      dokun(e) {
        D.sec = D.sec === e.dataset.t ? null : e.dataset.t;
        ciz();
      },
      birak(e, h) {
        const t = e.dataset.t;
        if (h?.dataset.yuva !== undefined)
          kaydir(Object.values(dugum), () => (yuvaya(D.y, t, +h.dataset.yuva), ciz()), e);
        else if (h && atabilir) {
          atlat(t);
          gonder(t);
        } else return false;
        return true;
      },
      bos(h) {
        // seçili taş boş yuvaya dokununca oraya geçer
        if (D.sec && h.dataset.yuva !== undefined)
          kaydir(Object.values(dugum), () => {
            yuvaya(D.y, D.sec, +h.dataset.yuva);
            D.sec = null;
            ciz();
          });
      },
    });
    root.querySelectorAll('[data-diz]').forEach(
      b =>
        (b.onclick = () => {
          D.cift = b.dataset.diz === 'cift';
          D.sec = null;
          kaydir(Object.values(dugum), () => {
            D.y = diz(ids, ok, D.cift);
            ciz();
          });
        }),
    );
    if (at) at.onclick = () => D.sec && gonder(D.sec);
    const benim = root.querySelector('[data-at].hedef');
    if (benim) benim.onclick = () => D.sec && gonder(D.sec);
  },
});
