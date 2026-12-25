import { board, title } from './common.js';
import { shuffle, range } from '../util.js';

// 4 kişilik masa oyunları için: 5-8 kişide oyuncular 2 masaya bölünür, masalar aynı anda oynar.
export function tables(def) {
  const size = def.size || 4;
  const M = {
    ...def,
    min: def.min || 2,
    max: 8,
    init(ctx, opts) {
      const ps = shuffle(ctx.ids());
      const minT = def.minT || 2;
      let n = Math.ceil(ps.length / size),
        per = Math.ceil(ps.length / n);
      let groups = range(n).map(i => ps.slice(i * per, (i + 1) * per));
      if (groups.some(gp => gp.length < minT)) {
        n = Math.max(1, Math.floor(ps.length / size));
        groups = range(n).map(i => ps.slice(i * size, (i + 1) * size));
      }
      const sub = groups.map(gp => ({ ...def.initT(gp, opts || {}, ctx), ps: gp, done: null }));
      return { ps: groups.flat(), tabs: sub, opts, spec: ps.filter(p => !groups.flat().includes(p)) };
    },
    waiting(g) {
      return def.waitingT ? g.tabs.flatMap(t => (t.done ? [] : def.waitingT(t))) : [];
    },
    auto(g, p) {
      const t = g.tabs.find(t => t.ps.includes(p));
      return t && !t.done && def.autoT ? def.autoT(t, p) : null;
    },
    tab(g, p) {
      return g.tabs.findIndex(t => t.ps.includes(p));
    },
    act(g, p, a, ctx) {
      const t = g.tabs[this.tab(g, p)];
      if (!t || t.done) return;
      def.actT(t, p, a, ctx);
      this._chk(g, ctx);
    },
    tick(g, ctx) {
      g.tabs.forEach(t => {
        if (!t.done && def.tickT) def.tickT(t, ctx);
      });
      this._chk(g, ctx);
    },
    _chk(g, ctx) {
      if (!g.tabs.every(t => t.done)) return;
      const sc = {};
      g.tabs.forEach(t => Object.assign(sc, t.done));
      const champs = g.tabs.map(t => Object.entries(t.done).sort((a, b) => b[1] - a[1])[0][0]);
      ctx.end(sc, {
        title: `Kazanan${champs.length > 1 ? 'lar' : ''}: ${champs.map(ctx.name).join(', ')}`,
        album: `${def.name}: ${champs.map(ctx.name).join(' ve ')} masasını kazandı`,
      });
    },
    forceEnd(g, ctx) {
      g.tabs.forEach(t => {
        if (!t.done) t.done = def.scoreT ? def.scoreT(t) : Object.fromEntries(t.ps.map(p => [p, 0]));
      });
      this._chk(g, ctx);
    },
    view(g, v) {
      const ti = this.tab(g, v.me);
      const benim = g.tabs[ti < 0 && g.tabs.length === 1 ? 0 : ti];
      const masa = g.tabs.length > 1 && (ti < 0 ? `${g.tabs.length} masa` : `${ti + 1}. masa`);
      const bas = title(M, [masa, benim && def.altT?.(benim)].filter(Boolean).join(', '));
      if (ti >= 0) {
        const t = g.tabs[ti];
        // kendi masası biten, öteki masa bitene kadar sonucunu görür
        return t.done && g.tabs.some(x => !x.done)
          ? `${bas}<div class="orta"><p class="olay">Masanız bitti, diğer masa sürüyor</p>${board(v, t.done)}</div>`
          : bas + def.viewT(t, v, ti);
      }
      if (g.tabs.length === 1) return bas + def.viewT(g.tabs[0], v, 0);
      return `${bas}<div class="masalar">${g.tabs.map((t, i) => `<section><h4>${i + 1}. masa${t.done ? ', bitti' : def.altT ? `, ${def.altT(t)}` : ''}</h4>${def.viewT(t, v, i)}</section>`).join('')}</div>`;
    },
  };
  return M;
}
