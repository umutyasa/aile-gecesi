import { A, chip, board } from './common.js';
import { tables } from './tables.js';
import { shuffle, esc, pick } from '../util.js';

const COLS = ['S', 'M', 'K', 'Y']; // siyah, mavi, kırmızı, sarı
const CN = { S: '#222', M: '#1e6fd9', K: '#d62828', Y: '#e0a100' };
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

const tileHtml = (t, ok, attrs = '', cls = '') => {
  if (!t) return '<span class="tile empty"></span>';
  const isO = t[0] !== 'F' && isOkey(t, ok);
  const x = t[0] === 'F' ? null : parse(t);
  return `<button class="tile ${cls} ${isO ? 'okey' : ''}" data-k="${t}" ${attrs} style="--tc:${x ? CN[x.c] : '#2a9d8f'}">${x ? `<b>${x.n}</b><i>●</i>` : '<b>★</b><i>sahte</i>'}</button>`;
};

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
      t.msg = `👁️ ${ctx.name(p)} göstergeyi gösterdi: +1`;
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
        t.disc[p].push(a.c);
        t.phase = 'over';
        t.winner = p;
        t.res = res;
        t.msg = `🎉 ${ctx.name(p)} ${res === 'cift' ? 'ÇİFTTEN' : ''} bitti${okeyThrow ? ', OKEY ATARAK' : ''}! +${pts}`;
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
  scoreT(t) {
    return { ...t.score };
  },
  viewT(t, v) {
    const me = v.me,
      cur = t.ps[t.ti],
      my = t.racks[me],
      ok = t.ok;
    let h = `<div class="center small">El ${t.hand}/${t.hands_n} · Gösterge ${tileHtml(t.ind, { c: 'X', n: 0 }, 'disabled', 'mini')} · Okey: <b style="color:${CN[ok.c]}">${ok.n}</b> · Ortada ${t.d.length}</div>`;
    if (t.msg) h += `<div class="center"><b>${esc(t.msg)}</b></div>`;
    h += `<div class="opps">${t.ps
      .filter(q => q !== me)
      .map(
        q =>
          `<div class="${q === cur ? 'cur' : ''}">${chip(v, q)}${t.esli && t.ps[(t.ps.indexOf(me) + 2) % 4] === q ? ' 🤝' : ''}<small>${t.racks[q].length} taş · ${t.score[q]}p</small><div>${tileHtml(t.disc[q].at(-1), ok, 'disabled', 'mini')}</div></div>`,
      )
      .join('')}</div>`;
    if (my) {
      const myTurn = cur === me && t.phase === 'play';
      const pd = t.disc[this.prev(t, me)];
      if (myTurn && !t.drew)
        h += `<div class="row center"><button class="btn" ${A({ t: 'g', x: 'draw', from: 'mid' })}>⬇️ Ortadan çek</button>${pd.length ? `<button class="btn ghost" ${A({ t: 'g', x: 'draw', from: 'side' })}>⬅️ Yandan al ${tileHtml(pd.at(-1), ok, 'disabled', 'mini')}</button>` : ''}</div>`;
      if (myTurn && t.drew) h += `<div class="center small ok">Atacağın taşı seç → "At" ya da "Bitir"</div>`;
      if (t.err[me]) h += `<div class="warn center small">${esc(t.err[me])}</div>`;
      h += `<div class="rack" data-rack data-turn="${myTurn && t.drew ? 1 : 0}">${my.map(x => tileHtml(x, ok, `data-t="${x}"`)).join('')}</div>`;
      h += `<div class="row center"><button class="btn sm ghost" data-sort="seri">Seri diz</button><button class="btn sm ghost" data-sort="cift">Çift diz</button>${!t.shown?.[me] && !t.turns?.[me] && my.some(x => x[0] !== 'F' && x.slice(0, -1) === t.ind.slice(0, -1)) ? `<button class="btn sm" ${A({ t: 'g', x: 'gosterge' })}>👁️ Gösterge</button>` : ''}${myTurn && t.drew ? `<button class="btn" data-do="disc" disabled>⬆️ At</button><button class="btn danger" data-do="finish" disabled>🏁 Bitir</button>` : ''}</div>`;
      h += `<div class="small center">Senin attıkların: ${t.disc[me]
        .slice(-5)
        .map(x => tileHtml(x, ok, 'disabled', 'mini'))
        .join('')}</div>`;
    }
    if (t.phase === 'over')
      h +=
        board(v, t.score, 'Puanlar') +
        (t.ps.includes(me) || v.isHost
          ? `<button class="btn big" ${A({ t: 'g', x: 'nexthand' })}>${t.hand >= t.hands_n ? 'Bitir' : 'Sonraki el ▶'}</button>`
          : '');
    return h;
  },
  mount(root, v, send) {
    const rack = root.querySelector('[data-rack]');
    if (!rack) return;
    const key = 'okeySort';
    const st = (window.__okey ||= { sort: 'seri', sel: null });
    const tiles = [...rack.querySelectorAll('[data-t]')];
    const sorter =
      st.sort === 'cift'
        ? (a, b) => a.dataset.t.slice(1, -1) - b.dataset.t.slice(1, -1) || a.dataset.t.localeCompare(b.dataset.t)
        : (a, b) =>
            a.dataset.t[0].localeCompare(b.dataset.t[0]) ||
            parseInt(a.dataset.t.slice(1)) - parseInt(b.dataset.t.slice(1));
    tiles.sort(sorter).forEach(x => rack.appendChild(x));
    root.querySelectorAll('[data-sort]').forEach(
      b =>
        (b.onclick = () => {
          st.sort = b.dataset.sort;
          tiles
            .sort(
              st.sort === 'cift'
                ? (a, b) =>
                    parseInt(a.dataset.t.slice(1)) - parseInt(b.dataset.t.slice(1)) ||
                    a.dataset.t[0].localeCompare(b.dataset.t[0])
                : sorter,
            )
            .forEach(x => rack.appendChild(x));
        }),
    );
    const btns = root.querySelectorAll('[data-do]');
    const upd = () => {
      tiles.forEach(x => x.classList.toggle('sel', x.dataset.t === st.sel));
      btns.forEach(b => (b.disabled = !st.sel || !tiles.some(x => x.dataset.t === st.sel)));
    };
    tiles.forEach(
      x =>
        (x.onclick = () => {
          st.sel = st.sel === x.dataset.t ? null : x.dataset.t;
          upd();
        }),
    );
    btns.forEach(
      b =>
        (b.onclick = () => {
          if (st.sel) {
            send({ t: 'g', x: b.dataset.do, c: st.sel });
            st.sel = null;
          }
        }),
    );
    upd();
  },
});
