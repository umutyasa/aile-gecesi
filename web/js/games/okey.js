import { A, chip, board, hostBtn } from './common.js';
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
  viewT(t, v, ti = 0) {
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
      h += `<div hidden data-racksrc data-ok="${ok.c}${ok.n}" data-hand="${t.hand}">${my.map(x => tileHtml(x, ok, `data-t="${x}"`)).join('')}</div><div class="rack istaka" data-rack data-persist="istaka"></div>`;
      h += `<div class="row center"><button class="btn sm ghost" data-sort="seri">Seri diz</button><button class="btn sm ghost" data-sort="cift">Çift diz</button>${!t.shown?.[me] && !t.turns?.[me] && my.some(x => x[0] !== 'F' && x.slice(0, -1) === t.ind.slice(0, -1)) ? `<button class="btn sm" ${A({ t: 'g', x: 'gosterge' })}>👁️ Gösterge</button>` : ''}${myTurn && t.drew ? `<button class="btn" data-do="disc" disabled>⬆️ At</button><button class="btn danger" data-do="finish" disabled>🏁 Bitir</button>` : ''}</div>`;
      h += `<div class="small center">Senin attıkların: ${t.disc[me]
        .slice(-5)
        .map(x => tileHtml(x, ok, 'disabled', 'mini'))
        .join('')}</div>`;
    }
    if (t.phase === 'over')
      h +=
        board(v, t.score, 'Puanlar') +
        hostBtn(
          v,
          t.hand >= t.hands_n ? 'Bitir' : 'Sonraki el',
          { t: 'g', x: 'nexthand' },
          'big',
          t.ps.includes(me) || v.isHost,
          ti,
        );
    return h;
  },
  mount(root, v, send) {
    const rack = root.querySelector('[data-rack]'),
      src = root.querySelector('[data-racksrc]');
    if (!rack || !src) return;
    const N = 26; // iki katlı ıstaka, kat başına 13 yuva
    const st = (window.__okey ||= { sort: 'seri', sel: null, slots: null, hand: null });
    const ok = parse(src.dataset.ok + 'x');
    // ıstaka düğümü eşitleyiciden muaf: taşları kaynaktan alıp mevcut düğümleri yeniden kullan
    const have = Object.fromEntries([...rack.querySelectorAll('[data-t]')].map(x => [x.dataset.t, x]));
    const tiles = [...src.querySelectorAll('[data-t]')].map(x => have[x.dataset.t] || x.cloneNode(true));
    const byId = Object.fromEntries(tiles.map(x => [x.dataset.t, x]));
    const ids = tiles.map(x => x.dataset.t);
    const arrange = mode => {
      const wild = ids.filter(t => t[0] !== 'F' && isOkey(t, ok));
      const val = t => (t[0] === 'F' ? { c: ok.c, n: ok.n } : parse(t));
      const rest = ids.filter(t => !wild.includes(t));
      const groups = [];
      if (mode === 'cift') {
        rest.sort((a, b) => val(a).n - val(b).n || COLS.indexOf(val(a).c) - COLS.indexOf(val(b).c));
        rest.forEach(t => {
          const g = groups.at(-1);
          const x = val(t);
          if (g && val(g.at(-1)).n === x.n && val(g.at(-1)).c === x.c) g.push(t);
          else groups.push([t]);
        });
      } else {
        rest.sort((a, b) => COLS.indexOf(val(a).c) - COLS.indexOf(val(b).c) || val(a).n - val(b).n);
        rest.forEach(t => {
          const g = groups.at(-1);
          const x = val(t),
            y = g && val(g.at(-1));
          if (g && y.c === x.c && x.n - y.n === 1) g.push(t);
          else groups.push([t]);
        });
      }
      if (wild.length) groups.push(wild);
      // grupları aralıklı yerleştir; sığmayan grup alt kata geçer
      const out = Array(N).fill(null);
      let k = 0;
      for (const g of groups) {
        const row = Math.floor(k / 13),
          room = (row + 1) * 13 - k;
        if (g.length > room && row === 0 && g.length <= 13) k = 13;
        for (const t of g) {
          while (k < N && out[k]) k++;
          if (k >= N) k = out.indexOf(null);
          out[k++] = t;
        }
        if (k < N && k % 13) k++;
      }
      ids.forEach(t => {
        if (!out.includes(t)) out[out.indexOf(null)] = t;
      });
      return out;
    };
    tiles.forEach(x => x.classList.remove('new'));
    const fresh =
      !st.slots || st.hand !== src.dataset.hand || ids.filter(t => st.slots.includes(t)).length < ids.length - 2;
    if (fresh) {
      st.slots = arrange(st.sort);
      st.hand = src.dataset.hand;
    } else {
      st.slots = st.slots.map(t => (t && ids.includes(t) ? t : null));
      ids.forEach(t => {
        if (!st.slots.includes(t)) {
          const k = st.slots.lastIndexOf(null);
          st.slots[k] = t;
          byId[t]?.classList.add('new');
        }
      });
    }
    const btns = root.querySelectorAll('[data-do]');
    const paint = () => {
      while (rack.children.length < N) {
        const d = document.createElement('div');
        d.dataset.slot = rack.children.length;
        rack.appendChild(d);
      }
      st.slots.forEach((t, k) => {
        const d = rack.children[k],
          el = t && byId[t];
        d.className = 'slot' + (st.sel && !t ? ' drop' : '');
        if (el) {
          el.classList.toggle('sel', t === st.sel);
          if (d.firstChild !== el) d.replaceChildren(el);
        } else if (d.firstChild) d.replaceChildren();
      });
      btns.forEach(b => (b.disabled = !st.sel || !ids.includes(st.sel)));
    };
    rack.onclick = e => {
      const tile = e.target.closest('[data-t]');
      if (tile) {
        st.sel = st.sel === tile.dataset.t ? null : tile.dataset.t;
        return paint();
      }
      const slot = e.target.closest('[data-slot]');
      if (slot && st.sel) {
        // seçili taşı boş yuvaya taşı
        const from = st.slots.indexOf(st.sel);
        st.slots[from] = null;
        st.slots[+slot.dataset.slot] = st.sel;
        st.sel = null;
        paint();
      }
    };
    root.querySelectorAll('[data-sort]').forEach(
      b =>
        (b.onclick = () => {
          st.sort = b.dataset.sort;
          st.slots = arrange(st.sort);
          paint();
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
    paint();
  },
});
