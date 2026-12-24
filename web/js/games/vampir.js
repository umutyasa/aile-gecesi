import { A, chip, board, waiting, hostBtn, title } from './common.js';
import { esc, pick, shuffle } from '../util.js';
import { VK_ROLES } from '../data/words.js';

const R = VK_ROLES;
export const vampir = {
  id: 'vampir',
  name: 'Vampir Köylü',
  icon: '🧛',
  cat: 'grup',
  min: 4,
  max: 8,
  badge: 'Vampir Avcısı',
  desc: 'Gizli roller telefona gelir, anlatıcıya gerek yok. Vampirleri bul!',
  init(ctx) {
    const ps = shuffle(ctx.ids()),
      n = ps.length;
    const roles = ['vampir'];
    if (n >= 7) roles.push('vampir');
    if (n >= 5) roles.push('doktor');
    roles.push('kahin');
    while (roles.length < n) roles.push('koylu');
    const sr = shuffle(roles);
    const role = {};
    ps.forEach((p, i) => (role[p] = sr[i]));
    return {
      ps,
      role,
      alive: Object.fromEntries(ps.map(p => [p, true])),
      phase: 'roles',
      ready: {},
      day: 0,
      night: {},
      votes: {},
      log: [],
      seen: {},
    };
  },
  al(g) {
    return g.ps.filter(p => g.alive[p]);
  },
  win(g) {
    const al = this.al(g);
    const v = al.filter(p => g.role[p] === 'vampir').length;
    if (!v) return 'koy';
    if (v >= al.length - v) return 'vamp';
    return null;
  },
  needNight(g) {
    return this.al(g).filter(p => ['vampir', 'doktor', 'kahin'].includes(g.role[p]));
  },
  act(g, p, a, ctx) {
    if (a.x === 'ready' && g.phase === 'roles' && g.ps.includes(p)) {
      g.ready[p] = 1;
      if (g.ps.every(x => g.ready[x])) this._night(g, ctx);
      return;
    }
    if (a.x === 'night' && g.phase === 'night' && g.alive[p]) {
      const r = g.role[p];
      if (!['vampir', 'doktor', 'kahin'].includes(r) || !g.alive[a.p]) return;
      if (r === 'vampir' && g.role[a.p] === 'vampir') return;
      if (r === 'kahin' && (a.p === p || g.night[p])) return; // gecede tek soru, kendisi olmaz
      g.night[p] = a.p;
      if (r === 'kahin') g.seen[p] = { ...(g.seen[p] || {}), [a.p]: g.role[a.p] === 'vampir' };
      if (this.needNight(g).every(x => g.night[x])) this._dawn(g, ctx);
      return;
    }
    if (a.x === 'vote' && g.phase === 'day' && g.alive[p] && ((g.alive[a.p] && a.p !== p) || a.p === 'skip')) {
      g.votes[p] = a.p;
      if (this.al(g).every(x => g.votes[x])) {
        const c = {};
        Object.values(g.votes).forEach(x => (c[x] = (c[x] || 0) + 1));
        const mx = Math.max(...Object.values(c));
        const t = Object.keys(c).filter(k => c[k] === mx);
        if (t.length === 1 && t[0] !== 'skip') {
          g.alive[t[0]] = false;
          g.hanged = t[0];
          g.log.push(`☀️ ${ctx.name(t[0])} asıldı (${R[g.role[t[0]]].n})`);
          ctx.fx('sound', 'boom');
        } else {
          g.hanged = null;
          g.log.push('☀️ Kimse asılmadı');
        }
        g.phase = 'dusk';
        const w = this.win(g);
        if (w) this._end(g, w, ctx);
      }
      return;
    }
    if (a.x === 'tonight' && g.phase === 'dusk' && p === ctx.S.host) this._night(g, ctx);
    if (a.x === 'fin' && g.phase === 'over' && p === ctx.S.host) {
      const sc = {};
      g.ps.forEach(x => (sc[x] = (g.res === 'vamp') === (g.role[x] === 'vampir') ? 5 + (g.alive[x] ? 2 : 0) : 0));
      ctx.end(sc, {
        title: g.res === 'vamp' ? 'Vampirler kazandı' : 'Köylüler kazandı',
        album: `Vampir Köylü: ${g.res === 'vamp' ? 'vampirler' : 'köylüler'} kazandı`,
      });
    }
  },
  _night(g, ctx) {
    g.phase = 'night';
    g.night = {};
    g.day++;
    ctx.fx('sound', 'night');
  },
  _dawn(g, ctx) {
    const vs = this.al(g)
      .filter(p => g.role[p] === 'vampir')
      .map(p => g.night[p]);
    const c = {};
    vs.forEach(x => (c[x] = (c[x] || 0) + 1));
    const target = Object.keys(c).sort((a, b) => c[b] - c[a])[0];
    const docs = this.al(g)
      .filter(p => g.role[p] === 'doktor')
      .map(p => g.night[p]);
    if (target && !docs.includes(target) && g.shield?.[target] !== g.day) {
      g.alive[target] = false;
      g.killed = target;
      g.log.push(`🌙 Gece ${g.day}: ${ctx.name(target)} vampir saldırısında öldü`);
    } else {
      g.killed = null;
      g.log.push(`🌙 Gece ${g.day}: Kimse ölmedi${target ? ' (doktor kurtardı!)' : ''}`);
    }
    g.votes = {};
    const w = this.win(g);
    if (w) return this._end(g, w, ctx);
    g.phase = 'day';
    ctx.fx('sound', 'rooster');
  },
  _end(g, w, ctx) {
    g.phase = 'over';
    g.res = w;
    ctx.fx('sound', w === 'vamp' ? 'evil' : 'tada');
  },
  forceEnd(g, ctx) {
    ctx.end({});
  },
  view(g, v) {
    const me = v.me,
      r = g.role[me],
      alive = g.alive[me];
    let h = title(vampir, g.day ? `Gün ${g.day}` : '');
    const roleCard = r
      ? `<div class="flip card center" data-flip><div class="front">👆 Rolünü görmek için dokun</div><div class="back"><div class="big">${R[r].em} ${R[r].n}</div><div class="muted small">${R[r].d}</div>${
          r === 'vampir'
            ? `<div class="small">Vampirler: ${g.ps
                .filter(p => g.role[p] === 'vampir')
                .map(p => v.av(p) + ' ' + esc(v.name(p)))
                .join(', ')}</div>`
            : ''
        }${
          r === 'kahin' && g.seen[me]
            ? `<div class="small">${Object.entries(g.seen[me])
                .map(([p, isv]) => `${v.av(p)} ${esc(v.name(p))}: ${isv ? '🧛' : '✔️'}`)
                .join(' · ')}</div>`
            : ''
        }</div></div>`
      : '';
    h += `<div class="chips">${g.ps.map(p => chip(v, p, g.alive[p] ? '' : ' 💀')).join('')}</div>`;
    if (g.phase !== 'over') h += roleCard;
    if (g.log.length) h += `<div class="card small">${g.log.slice(-3).map(esc).join('<br>')}</div>`;
    if (g.phase === 'roles')
      h += g.ready[me]
        ? waiting(v, g.ps, g.ready)
        : `<button class="btn big" ${A({ t: 'g', x: 'ready' })}>Rolümü gördüm ✔️</button>`;
    else if (g.phase === 'night') {
      h += `<div class="night center">🌙 Gece oldu. Herkes gözlerini kapasın…</div>`;
      const acts = { vampir: 'Kimi avlayacaksın?', doktor: 'Kimi koruyacaksın?', kahin: 'Kimi sorgulayacaksın?' };
      if (alive && acts[r]) {
        const choices = this.al(g).filter(p =>
          r === 'vampir' ? g.role[p] !== 'vampir' : r === 'kahin' ? p !== me : true,
        );
        h += `<div class="card"><h4>${acts[r]}</h4><div class="grid2">${choices.map(p => `<button class="btn ${g.night[me] === p ? '' : 'ghost'}" ${A({ t: 'g', x: 'night', p })}>${v.av(p)} ${esc(v.name(p))}</button>`).join('')}</div>${
          r === 'vampir'
            ? `<div class="small muted">Diğer vampirin seçimi: ${
                g.ps
                  .filter(p => g.role[p] === 'vampir' && p !== me)
                  .map(p => (g.night[p] ? v.name(g.night[p]) : '…'))
                  .join(', ') || '—'
              }</div>`
            : ''
        }</div>`;
      } else
        h += `<div class="card center muted">😴 Uyuyorsun… (Ekranı kapatma, diğerleri seçim yapıyor)</div><button class="btn ghost sm" disabled>Zzz</button>`;
    } else if (g.phase === 'day') {
      h += `<div class="day center">☀️ Sabah oldu! ${g.killed ? `${chip(v, g.killed)} ölü bulundu.` : 'Bu gece kimse ölmedi.'}</div><div class="muted small center">Konuşun, tartışın ve oylayın.</div>`;
      if (alive)
        h += `<div class="grid2">${this.al(g)
          .filter(p => p !== me)
          .map(
            p =>
              `<button class="btn ${g.votes[me] === p ? 'danger' : 'ghost'}" ${A({ t: 'g', x: 'vote', p })}>🪢 ${v.av(p)} ${esc(v.name(p))}</button>`,
          )
          .join(
            '',
          )}<button class="btn ${g.votes[me] === 'skip' ? '' : 'ghost'}" ${A({ t: 'g', x: 'vote', p: 'skip' })}>🤷 Kimseyi asma</button></div>`;
      h += waiting(v, this.al(g), g.votes);
    } else if (g.phase === 'dusk') {
      h +=
        `<div class="card center">${g.hanged ? `${chip(v, g.hanged)} asıldı. Rolü: <b>${R[g.role[g.hanged]].em} ${R[g.role[g.hanged]].n}</b>` : 'Kimse asılmadı.'}</div>` +
        hostBtn(v, '🌙 Geceye geç', { t: 'g', x: 'tonight' }, 'big');
    } else {
      h +=
        `<div class="card center pop big">${g.res === 'vamp' ? '🧛 Vampirler kazandı!' : '🧑‍🌾 Köylüler kazandı!'}</div><div class="card small">${g.ps.map(p => `${v.av(p)} ${esc(v.name(p))}: ${R[g.role[p]].em} ${R[g.role[p]].n}`).join('<br>')}</div>` +
        hostBtn(v, 'Sonuçlar', { t: 'g', x: 'fin' }, 'big');
    }
    return h;
  },
};
