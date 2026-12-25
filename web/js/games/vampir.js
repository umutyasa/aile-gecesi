import { A, hostBtn, title } from './common.js';
import { kisiSec, bekle } from './parca.js';
import { esc, shuffle } from '../util.js';
import { VK_ROLES } from '../data/words.js';

const R = VK_ROLES;
export const vampir = {
  id: 'vampir',
  name: 'Vampir Köylü',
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
      if (!g.alive[a.p]) return;
      if (!['vampir', 'doktor', 'kahin'].includes(r)) {
        // köylü de bir seçim yapar: gece telefona dokunmak kimseyi ele vermez
        if (a.p !== p) (g.sezi ||= {})[p] = a.p;
        return;
      }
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
          g.log.push(`${ctx.name(t[0])} köyden kovuldu (${R[g.role[t[0]]].n})`);
          ctx.fx('sound', 'boom');
        } else {
          g.hanged = null;
          g.log.push('Kimse kovulmadı');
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
    g.sezi = {};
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
      g.log.push(`${g.day}. gece ${ctx.name(target)} vampire kurban gitti`);
    } else {
      g.killed = null;
      g.log.push(`${g.day}. gece kimse ölmedi${target ? ', doktor kurtardı' : ''}`);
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
  /** Oyundan çıkan köyden ayrılmış sayılır; gece ve oylama onsuz tamamlanır */
  ayrildi(g, p, ctx) {
    if (g.phase === 'roles') g.ready[p] = 1;
    if (!g.alive[p] || g.phase === 'over') return;
    g.alive[p] = false;
    g.log.push(`${ctx.name(p)} köyü terk etti (${R[g.role[p]].n})`);
    const w = this.win(g);
    if (w) return this._end(g, w, ctx);
    if (g.phase === 'roles' && g.ps.every(x => g.ready[x])) this._night(g, ctx);
    else if (g.phase === 'night' && this.needNight(g).every(x => g.night[x])) this._dawn(g, ctx);
  },
  view(g, v) {
    const me = v.me,
      r = g.role[me],
      sag = g.alive[me],
      ad = p => (p === me ? 'Sen' : esc(v.name(p))),
      canli = this.al(g),
      bas = title(vampir, g.day ? `${g.day}. gün` : 'Roller dağıtıldı');
    const rolKart = !r
      ? ''
      : `<div class="flip rol" data-flip><div class="front"><i class="uc u-s-vampir"></i><b>Rolün</b><small>Kimse görmeden dokun, bir daha dokununca kapanır</small></div><div class="back"><span>${R[r].em}</span><b>${R[r].n}</b><small>${R[r].d}</small>${
          r === 'vampir' && g.ps.filter(p => g.role[p] === 'vampir').length > 1
            ? `<p>Vampirler: ${g.ps
                .filter(p => g.role[p] === 'vampir')
                .map(ad)
                .join(', ')}</p>`
            : ''
        }${
          r === 'kahin' && g.seen[me]
            ? `<p>${Object.entries(g.seen[me])
                .map(([p, x]) => `${ad(p)}: ${x ? 'vampir' : 'temiz'}`)
                .join('<br>')}</p>`
            : ''
        }</div></div>`;
    const olaylar = g.log.length
      ? `<ol class="vk-olay">${g.log
          .slice(-3)
          .map((x, i, a) => `<li data-k="v${g.log.length - a.length + i}">${esc(x)}</li>`)
          .join('')}</ol>`
      : '';
    const oldu = r && !sag ? '<p class="ipucu ortala">Oyundan elendin, sessizce izle.</p>' : '';
    if (g.phase === 'roles')
      return `${bas}<div class="orta">${rolKart || '<p class="olay">Herkes telefonundan rolüne bakıyor</p>'}</div>${r ? `<div class="alt">${g.ready[me] ? bekle('Diğerleri rolüne bakıyor') : `<button class="btn big" ${A({ t: 'g', x: 'ready' })}>Rolümü gördüm</button>`}</div>` : ''}`;
    if (g.phase === 'night') {
      const SOR = {
        vampir: 'Kimi avlayacaksın?',
        doktor: 'Kimi koruyacaksın?',
        kahin: 'Kimin vampir olduğunu öğreneceksin?',
      };
      const soru = SOR[r] || 'Sence vampir kim?',
        secim = SOR[r] ? g.night[me] : g.sezi?.[me],
        es = g.ps.filter(p => p !== me && g.role[p] === 'vampir' && g.alive[p]);
      const kim = canli.filter(p => (r === 'vampir' ? g.role[p] !== 'vampir' : r === 'doktor' || p !== me));
      return `${bas}<div class="orta"><div class="vk-gece"><i class="uc u-koy-gece"></i><p>Gece oldu, köy uyuyor</p></div>${rolKart}${olaylar}${oldu}</div>${
        sag
          ? `<div class="alt"><p class="soru">${soru}</p>${kisiSec(v, kim, p => (r === 'kahin' && secim ? null : { t: 'g', x: 'night', p }), secim)}${r === 'vampir' && es.length ? `<p class="ipucu ortala">${es.map(p => `${ad(p)}: ${g.night[p] ? ad(g.night[p]) : 'seçiyor'}`).join(', ')}</p>` : ''}</div>`
          : ''
      }`;
    }
    if (g.phase === 'day')
      return `${bas}<div class="orta"><div class="vk-gun"><i class="uc u-koy-gunduz"></i><p>${g.killed ? `${v.av(g.killed)} ${ad(g.killed)} ölü bulundu` : 'Bu gece kimse ölmedi'}</p></div>${rolKart}${olaylar}${oldu || '<p class="olay">Konuşun, tartışın, oy verin</p>'}</div>${
        sag
          ? `<div class="alt">${kisiSec(
              v,
              canli.filter(p => p !== me),
              p => ({ t: 'g', x: 'vote', p }),
              g.votes[me],
            )}<button class="btn ${g.votes[me] === 'skip' ? 'ana' : 'ghost'} genis" ${A({ t: 'g', x: 'vote', p: 'skip' })}>Kimse kovulmasın</button></div>`
          : ''
      }`;
    if (g.phase === 'dusk')
      return `${bas}<div class="orta"><div class="vk-karar">${g.hanged ? `<span>${v.av(g.hanged)}</span><b>${ad(g.hanged)} köyden kovuldu</b><p>Rolü: ${R[g.role[g.hanged]].em} ${R[g.role[g.hanged]].n}</p>` : '<span>⚖️</span><b>Kimse kovulmadı</b><p>Oylar bölündü</p>'}</div></div><div class="alt">${hostBtn(v, 'Geceye geç', { t: 'g', x: 'tonight' }, 'big')}</div>`;
    return `${bas}<div class="orta"><div class="vk-karar"><span>${g.res === 'vamp' ? '🧛' : '🧑‍🌾'}</span><b>${g.res === 'vamp' ? 'Vampirler kazandı' : 'Köylüler kazandı'}</b></div><div class="card tablo">${g.ps
      .map(
        p =>
          `<div class="tsat ${p === me ? 'ben' : ''}"><span></span><span class="tav jeton" style="--c:${v.col(p)}">${v.av(p)}</span><span class="tad">${ad(p)}${g.alive[p] ? '' : ' (elendi)'}</span><span>${R[g.role[p]].em} ${R[g.role[p]].n}</span></div>`,
      )
      .join('')}</div></div><div class="alt">${hostBtn(v, 'Sonuçlar', { t: 'g', x: 'fin' }, 'big')}</div>`;
  },
};
