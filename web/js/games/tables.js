import { A, chip, title } from './common.js';
import { esc, shuffle, range } from '../util.js';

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
      const ti = a.tab ?? this.tab(g, p);
      const t = g.tabs[ti];
      if (!t || t.done) return;
      if (!t.ps.includes(p)) return;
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
      const head = title(M, g.tabs.length > 1 ? `${g.tabs.length} masa` : '');
      if (ti >= 0) {
        const t = g.tabs[ti];
        return (
          head +
          (g.tabs.length > 1
            ? `<div class="center small">Masa ${ti + 1} · ${t.ps.map(p => v.av(p)).join(' ')}</div>`
            : '') +
          (t.done ? `<div class="card center">✅ Masan bitti. Diğer masa bekleniyor…</div>` : '') +
          def.viewT(t, v, ti)
        );
      }
      return (
        head +
        g.tabs
          .map((t, i) => `<div class="card"><b>Masa ${i + 1}</b> ${t.done ? '✅' : ''}${def.viewT(t, v, i)}</div>`)
          .join('')
      );
    },
  };
  return M;
}
