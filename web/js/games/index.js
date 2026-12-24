import { ish } from './ish.js';
import { casus, kim, blof, bilgi, sayi, emoji, refleks, patates } from './party.js';
import { ciz } from './draw.js';
import { adam, zincir, avi, tabu, sinema } from './word.js';
import { tombala } from './tombala.js';
import { vampir } from './vampir.js';
import { xox, dort, tkm, hafiza, amiral, dama } from './duels.js';
import { emlak } from './emlak.js';
import { kizma } from './kizma.js';
import { pisti, batak } from './cards.js';
import { okey } from './okey.js';
import { sonkart, papaz, yalanci, otuzbir } from './cards2.js';
import { attachAuto } from './auto.js';
import { attachTools } from './devtools.js';
import { A, F, board, title } from './common.js';
import { esc, clamp } from '../util.js';

const yazboz = {
  id: 'yazboz',
  name: 'Yazboz',
  icon: '📋',
  cat: 'arac',
  min: 1,
  max: 8,
  tool: true,
  desc: 'Gerçek masa oyunlarında (tavla, kart, okey) skor tut. Herkes aynı tabloyu görür.',
  init(ctx) {
    return { cols: ctx.ids(), rows: [] };
  },
  act(g, p, a, ctx) {
    if (!g.cols.includes(p) && p !== ctx.S.host) return;
    if (a.x === 'add' && g.rows.length < 200) {
      const r = g.cols.map(c => clamp(parseInt(a.f?.[c]) || 0, -99999, 99999));
      if (r.some(Boolean)) g.rows.push(r);
    }
    if (a.x === 'del' && Number.isInteger(a.i) && g.rows[a.i]) g.rows.splice(a.i, 1);
    if (a.x === 'fin' && p === ctx.S.host) {
      const sc = {};
      g.cols.forEach((c, i) => (sc[c] = g.rows.reduce((s, r) => s + r[i], 0)));
      ctx.end(sc, { title: 'Yazboz' });
    }
  },
  view(g, v) {
    const tot = g.cols.map((c, i) => g.rows.reduce((s, r) => s + r[i], 0));
    return (
      title(yazboz) +
      `<table class="yz"><tr><th>#</th>${g.cols.map(c => `<th>${v.av(c)}<br><small>${esc(v.name(c))}</small></th>`).join('')}<th></th></tr>${g.rows.map((r, i) => `<tr><td>${i + 1}</td>${r.map(x => `<td>${x}</td>`).join('')}<td><button class="btn sm ghost" ${A({ t: 'g', x: 'del', i })}>✕</button></td></tr>`).join('')}<tr class="tot"><td>Σ</td>${tot.map(x => `<td>${x}</td>`).join('')}<td></td></tr></table>
      <form class="yzf" ${F({ t: 'g', x: 'add' })}>${g.cols.map(c => `<input name="${c}" type="number" inputmode="numeric" placeholder="${esc(v.name(c))}" data-clear>`).join('')}<button class="btn">+ Satır ekle</button></form>${v.isHost ? `<button class="btn ghost" ${A({ t: 'g', x: 'fin' })}>Bitir ve puanları lige yaz</button>` : ''}`
    );
  },
};

const LIST = [
  ish,
  xox,
  casus,
  ciz,
  tombala,
  blof,
  kim,
  bilgi,
  emoji,
  sayi,
  refleks,
  patates,
  adam,
  zincir,
  avi,
  tabu,
  sinema,
  vampir,
  dort,
  tkm,
  hafiza,
  amiral,
  dama,
  kizma,
  emlak,
  pisti,
  batak,
  okey,
  sonkart,
  papaz,
  yalanci,
  otuzbir,
  yazboz,
];
export const GAMES = Object.fromEntries(LIST.map(g => [g.id, g]));
attachAuto(GAMES);
attachTools(GAMES);
export const CATS = [
  ['grup', '👨‍👩‍👧‍👦 Herkes birlikte'],
  ['parti', '🎉 Parti'],
  ['takim', '🤝 Takımlı'],
  ['duel', '⚔️ İkili (turnuva)'],
  ['masa', '🎲 Masa oyunları'],
  ['kart', '🃏 Kart ve taş'],
  ['arac', '🧰 Araçlar'],
];
