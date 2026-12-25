import { A, akan, board, hostBtn, title } from './common.js';
import { soru, yaz, kisiSec, satirlar, bekle, yuzler, kutular } from './parca.js';
import { taze } from './taze.js';
import { esc, sayi as bicim, pick, shuffle, norm } from '../util.js';
import { CASUS_YER, KIM, EMOJI } from '../data/words.js';
import { BILGI, BILGI_KAT, BLOF, SAYI } from '../data/questions.js';
const KATS = {
  Karışık: null,
  Genel: 'genel',
  Tarih: 'tarih',
  Coğrafya: 'cografya',
  Spor: 'spor',
  Bilim: 'bilim',
  Eğlence: 'eglence',
};
const ZOR = { Hepsi: 0, Kolay: 1, Orta: 2, Zor: 3 };

const zero = ps => Object.fromEntries(ps.map(p => [p, 0]));
const isHost = (p, ctx) => p === ctx.S.host;
const top = (ctx, sc) => ctx.name(Object.entries(sc).sort((a, b) => b[1] - a[1])[0]?.[0]);
const roundsOpt = (d, v = [3, 5, 8, 10]) => ({ k: 'rounds', l: 'Tur', v, d });
const ad = (v, p) => (p === v.me ? 'Sen' : esc(v.name(p)));
const sirali = (g, f) => g.ps.slice().sort((a, b) => f(a) - f(b));

/* ───────── CASUS ───────── */
export const casus = {
  id: 'casus',
  name: 'Casus',
  cat: 'grup',
  min: 3,
  max: 8,
  badge: 'Casus Avcısı',
  desc: 'Herkes aynı yeri biliyor, biri hariç. Sorularla casusu bul!',
  options: [roundsOpt(3, [1, 3, 5]), { k: 'time', l: 'Süre (dk)', v: [4, 6, 8], d: 6 }],
  init(ctx, o) {
    const g = { ps: ctx.ids(), rounds: o.rounds || 3, time: o.time || 6, round: 0, score: zero(ctx.ids()) };
    this._new(g);
    return g;
  },
  _new(g) {
    g.round++;
    g.loc = taze('casus', CASUS_YER, 1)[0];
    g.spy = pick(g.ps);
    g.first = pick(g.ps);
    g.phase = 'play';
    g.end = Date.now() + g.time * 60000;
    g.votes = {};
    g.hazir = {};
    g.res = null;
    g.asker = g.first;
    g.log = [];
    g.opts = shuffle([g.loc, ...shuffle(CASUS_YER.filter(x => x !== g.loc)).slice(0, 15)]);
  },
  act(g, p, a, ctx) {
    // sorgu sırası: soran kişi soruyu kime sorduğunu seçer, sıra ona geçer (geri sormak yasak)
    if (
      a.x === 'ask' &&
      g.phase === 'play' &&
      (p === g.asker || isHost(p, ctx)) &&
      g.ps.includes(a.p) &&
      a.p !== g.asker
    ) {
      const last = g.log[g.log.length - 1];
      if (last && last[0] === a.p && last[1] === g.asker) return;
      g.log = [...g.log, [g.asker, a.p]].slice(-6);
      g.asker = a.p;
      ctx.fx('sound', 'tick');
      return;
    }
    // oylamaya çoğunluk isteyince geçilir; tek kişi oyunu kesemez
    if (a.x === 'vote-start' && g.phase === 'play' && g.ps.includes(p)) {
      g.hazir[p] ? delete g.hazir[p] : (g.hazir[p] = 1);
      if (Object.keys(g.hazir).length * 2 > g.ps.length) {
        g.phase = 'vote';
        ctx.fx('sound', 'gavel');
      } else ctx.fx('sound', 'tick');
      return;
    }
    if (a.x === 'vote' && g.phase === 'vote' && g.ps.includes(p) && g.ps.includes(a.p) && a.p !== p) {
      g.votes[p] = a.p;
      if (g.ps.every(q => g.votes[q])) {
        const cnt = {};
        Object.values(g.votes).forEach(x => (cnt[x] = (cnt[x] || 0) + 1));
        const mx = Math.max(...Object.values(cnt));
        const tops = Object.keys(cnt).filter(k => cnt[k] === mx);
        g.accused = tops.length === 1 ? tops[0] : null;
        if (g.accused === g.spy) g.phase = 'spyguess';
        else
          this._fin(
            g,
            'spy',
            g.accused ? `${ctx.name(g.accused)} suçlandı ama casus değildi!` : 'Oylar bölündü, casus kaçtı!',
            ctx,
          );
      }
      return;
    }
    if (a.x === 'guess' && p === g.spy && g.opts.includes(a.loc) && (g.phase === 'play' || g.phase === 'spyguess')) {
      const ok = a.loc === g.loc;
      this._fin(
        g,
        ok ? 'spy' : 'town',
        ok ? `Casus yeri bildi: ${g.loc}!` : `Casus yanlış tahmin etti (${a.loc}).`,
        ctx,
      );
      return;
    }
    if (a.x === 'next' && g.phase === 'done' && isHost(p, ctx)) {
      if (g.round >= g.rounds) return ctx.end(g.score, { album: `Casus: ${top(ctx, g.score)} en iyi ajandı` });
      this._new(g);
    }
  },
  _fin(g, who, msg, ctx) {
    g.phase = 'done';
    g.res = { who, msg };
    if (who === 'spy') g.score[g.spy] += 4;
    else
      g.ps.forEach(q => {
        if (q !== g.spy) g.score[q] += 2;
      });
    ctx.fx('sound', who === 'spy' ? 'evil' : 'win');
  },
  tick(g, ctx) {
    if (g.phase === 'play' && Date.now() > g.end) g.phase = 'vote';
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  /** Casus oyundan çıkarsa tur biter: kalanlar kazanır */
  ayrildi(g, p, ctx) {
    if (p === g.spy && ['play', 'vote', 'spyguess'].includes(g.phase))
      this._fin(g, 'town', 'Casus masadan kalktı', ctx);
    else if (p === g.asker) g.asker = pick(g.ps.filter(q => q !== p));
  },
  view(g, v) {
    const me = v.me,
      spy = me === g.spy,
      inG = g.ps.includes(me);
    const bas = title(casus, `Tur ${g.round}/${g.rounds}`);
    if (g.phase === 'done')
      return `${bas}<div class="orta"><div class="cs-reveal ${g.res.who}"><div class="cs-rv-head">${g.res.who === 'spy' ? 'Casus kazandı' : 'Masa kazandı'}</div><div class="cs-rv-body"><div><small>Casus</small><span>${v.av(g.spy)}</span><b>${ad(v, g.spy)}</b></div><div><small>Yer</small><span>${locIco(g.loc)}</span><b>${esc(g.loc)}</b></div></div><p>${esc(g.res.msg)}</p></div>${board(v, g.score)}</div><div class="alt">${hostBtn(v, g.round >= g.rounds ? 'Sonuçlar' : 'Sonraki tur', { t: 'g', x: 'next' }, 'big')}</div>`;
    const dosya = !inG
      ? ''
      : `<div class="flip cs-file ${spy ? 'spy' : ''}" data-flip><div class="front"><span class="cs-stamp">GİZLİ</span><b>Dosyan hazır</b><small>Kimse görmeden dokun, bir daha dokununca kapanır</small></div><div class="back">${
          spy
            ? `<span class="cs-ico">🕵️</span><b class="cs-loc">Casus sensin</b><small>Yeri bilmiyorsun. Belli etme, soruları dinle, yeri tahmin et.</small>`
            : `<span class="cs-ico">${locIco(g.loc)}</span><b class="cs-loc">${esc(g.loc)}</b><small>Casusa yeri belli etmeden sorular sor.</small>`
        }</div></div>`;
    const yerler = (l, is) =>
      `<div class="cs-grid">${l.map(x => (is ? `<button class="cs-tile" ${A(is(x))}><span>${locIco(x)}</span>${esc(x)}</button>` : `<div class="cs-tile" data-flip><span>${locIco(x)}</span>${esc(x)}</div>`)).join('')}</div>`;
    if (g.phase === 'spyguess')
      return `${bas}<div class="orta">${dosya}<p class="olay">${spy ? 'Yakalandın! Son şansın: neredeyiz?' : `Casus yakalandı: ${ad(v, g.spy)}. Son şansı, yeri tahmin ediyor.`}</p>${spy ? yerler(g.opts, x => ({ t: 'g', x: 'guess', loc: x })) : ''}</div>`;
    if (g.phase === 'vote')
      return `${bas}<div class="orta">${dosya}<p class="soru">Casus kim?</p></div>${
        inG
          ? `<div class="alt">${kisiSec(
              v,
              g.ps.filter(p => p !== me),
              p => ({ t: 'g', x: 'vote', p }),
              g.votes[me],
            )}${g.votes[me] ? bekle('Oyun alındı, istersen değiştir') : ''}</div>`
          : ''
      }`;
    const last = g.log.at(-1),
      soran = me === g.asker,
      n = Object.keys(g.hazir).length,
      gerek = Math.floor(g.ps.length / 2) + 1;
    return `${bas}<div class="orta">${dosya}<div class="card cs-ring"><h4>${soran ? 'Soruyu sen soruyorsun' : `${v.av(g.asker)} ${esc(v.name(g.asker))} soruyor`}</h4><p class="ipucu">${soran ? 'Sorunu sesli sor, sonra kime sorduğuna dokun. Soru sırası ona geçer.' : 'Cevap veren, sıradaki soruyu sorar. Sana sorana geri soramazsın.'}</p>${
      soran
        ? kisiSec(
            v,
            g.ps.filter(p => p !== me),
            p => (last && last[0] === p && last[1] === me ? null : { t: 'g', x: 'ask', p }),
          )
        : ''
    }${g.log.length ? `<div class="cs-log">${g.log.map(([x, y]) => `<span data-k="${x}${y}">${v.av(x)}<i></i>${v.av(y)}</span>`).join('')}</div>` : ''}</div>${
      spy
        ? `<details class="card cs-guess"><summary>Yeri biliyorum, tahmin et</summary>${yerler(g.opts, x => ({ t: 'g', x: 'guess', loc: x }))}</details>`
        : ''
    }${!inG ? '' : `<details class="card cs-note"><summary>Not defteri <small>elediğin yere dokun</small></summary>${yerler(CASUS_YER)}</details>`}</div>${
      inG
        ? `<div class="alt"><button class="btn ${g.hazir[me] ? 'ana' : ''} genis" ${A({ t: 'g', x: 'vote-start' })}>${g.hazir[me] ? 'Oylama istedin' : 'Oylamaya geçelim'}${n ? ` (${n}/${gerek})` : ''}</button></div>`
        : ''
    }`;
  },
};

const LOC_ICO = {
  Hastane: '🏥',
  Okul: '🏫',
  Uçak: '✈️',
  Plaj: '🏖️',
  Sinema: '🎬',
  Restoran: '🍽️',
  Kuaför: '💇',
  'Polis Merkezi': '🚓',
  Market: '🛒',
  'Düğün Salonu': '💒',
  Hamam: '🧖',
  'Futbol Stadyumu': '🏟️',
  'Uzay İstasyonu': '🛰️',
  Denizaltı: '🌊',
  'Korsan Gemisi': '🏴‍☠️',
  'Hayvanat Bahçesi': '🦁',
  Kütüphane: '📚',
  Banka: '🏦',
  'Otobüs Terminali': '🚌',
  'Kamp Alanı': '🏕️',
  'Kayak Merkezi': '⛷️',
  Tren: '🚆',
  Sirk: '🎪',
  Müze: '🏛️',
  'Cami Avlusu': '🕌',
  'Pazar Yeri': '🧺',
  Berber: '💈',
  Eczane: '💊',
  'Çay Bahçesi': '🫖',
  Lunapark: '🎡',
  İtfaiye: '🚒',
  Otel: '🏨',
  'Spor Salonu': '🏋️',
  Kasap: '🥩',
  Fırın: '🥖',
  'Köy Kahvesi': '☕',
  Hapishane: '⛓️',
  'Mısır Piramidi': '🔺',
  'Askeri Kışla': '🪖',
  Tiyatro: '🎭',
};
const locIco = l => LOC_ICO[l] || '📍';

/* ───────── KİM YAPAR? ───────── */
export const kim = {
  id: 'kim',
  name: 'Kim Yapar?',
  cat: 'parti',
  min: 3,
  max: 8,
  badge: 'Aileyi En İyi Tanıyan',
  desc: 'Komik sorular, herkes birini seçer. Çoğunlukla aynı düşünen puan alır.',
  options: [roundsOpt(8, [5, 8, 12])],
  init(ctx, o) {
    const qs = taze('kim', KIM, o.rounds || 8);
    return { ps: ctx.ids(), qs, i: 0, phase: 'vote', votes: {}, score: zero(ctx.ids()), titles: [] };
  },
  act(g, p, a, ctx) {
    if (a.x === 'vote' && g.phase === 'vote' && g.ps.includes(p) && g.ps.includes(a.p)) {
      g.votes[p] = a.p;
      if (g.ps.every(q => g.votes[q])) {
        const cnt = {};
        Object.values(g.votes).forEach(x => (cnt[x] = (cnt[x] || 0) + 1));
        const mx = Math.max(...Object.values(cnt));
        g.win = Object.keys(cnt).filter(k => cnt[k] === mx);
        g.cnt = cnt;
        g.ps.forEach(q => {
          if (g.win.includes(g.votes[q])) g.score[q] += 1;
        });
        g.titles.push([g.qs[g.i], g.win]);
        g.phase = 'reveal';
        ctx.fx('sound', 'drum');
      }
      return;
    }
    if (a.x === 'next' && g.phase === 'reveal' && isHost(p, ctx)) {
      if (++g.i >= g.qs.length)
        return ctx.end(g.score, {
          album: g.titles
            .slice(0, 3)
            .map(([q, w]) => `${q} → ${w.map(ctx.name).join(', ')}`)
            .join(' | '),
        });
      g.phase = 'vote';
      g.votes = {};
    }
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    const bas = title(kim, `Soru ${g.i + 1}/${g.qs.length}`),
      kart = soru(esc(g.qs[g.i]), { k: 'q' + g.i }),
      me = v.me;
    if (g.phase === 'vote')
      return `${bas}<div class="orta">${kart}<p class="olay">${g.votes[me] ? 'Seçtin, istersen değiştir' : g.ps.includes(me) ? 'Sence kim?' : ''}</p></div>${g.ps.includes(me) ? `<div class="alt">${kisiSec(v, g.ps, p => ({ t: 'g', x: 'vote', p }), g.votes[me])}</div>` : ''}`;
    const r = Object.entries(g.cnt).sort((a, b) => b[1] - a[1]);
    return `${bas}<div class="orta">${kart}<div class="oylar">${r
      .map(
        ([p, c], i) =>
          `<div class="oy-s ${g.win.includes(p) ? 'kazanan' : ''}" data-k="r${p}" style="--c:${v.col(p)};--w:${(c / g.ps.length) * 100}%;--i:${i}"><span class="tav jeton">${v.av(p)}</span><b>${ad(v, p)}</b><span class="oy-kim">${yuzler(
            v,
            g.ps.filter(q => g.votes[q] === p),
          )}</span></div>`,
      )
      .join(
        '',
      )}</div><p class="olay ${g.win.includes(g.votes[me]) ? 'iyi' : ''}">${g.ps.includes(me) ? (g.win.includes(g.votes[me]) ? 'Çoğunluk gibi düşündün, 1 puan' : 'Bu sefer çoğunluktan ayrıldın') : ''}</p></div><div class="alt">${hostBtn(v, 'Sonraki soru', { t: 'g', x: 'next' }, 'big')}</div>`;
  },
};

/* ───────── BLÖF ───────── */
export const blof = {
  id: 'blof',
  name: 'Blöf',
  cat: 'parti',
  min: 3,
  max: 8,
  badge: 'Blöf Ustası',
  desc: 'Sahte cevap uydur, herkesi kandır. Gerçeği bul!',
  options: [roundsOpt(5, [3, 5, 8])],
  init(ctx, o) {
    const qs = taze('blof', BLOF, o.rounds || 5);
    const g = { ps: ctx.ids(), qs, i: 0, score: zero(ctx.ids()) };
    this._r(g);
    return g;
  },
  _r(g) {
    g.phase = 'write';
    g.fake = {};
    g.pick = {};
    g.end = Date.now() + 90000;
    g.err = {};
  },
  act(g, p, a, ctx) {
    const [, truth] = g.qs[g.i];
    if (a.x === 'fake' && g.phase === 'write' && g.ps.includes(p)) {
      const t = String(a.f?.v || '')
        .trim()
        .slice(0, 40);
      if (!t) return;
      if (norm(t) === norm(truth)) {
        g.err[p] = 'Gerçek cevabı buldun! Şimdi bir yalan yaz.';
        return;
      }
      g.fake[p] = t;
      delete g.err[p];
      if (g.ps.every(x => g.fake[x])) this._pick(g);
      return;
    }
    if (a.x === 'pick' && g.phase === 'pick' && g.ps.includes(p)) {
      const o = Number.isInteger(a.i) && g.opts[a.i];
      if (!o || o.by.includes(p)) return;
      g.pick[p] = a.i;
      if (g.ps.every(x => g.pick[x] !== undefined)) {
        g.ps.forEach(x => {
          const o = g.opts[g.pick[x]];
          if (o.truth) g.score[x] += 2;
          else o.by.forEach(b => (g.score[b] += 1));
        });
        g.phase = 'reveal';
        ctx.fx('sound', 'drum');
      }
      return;
    }
    if (a.x === 'next' && g.phase === 'reveal' && isHost(p, ctx)) {
      if (++g.i >= g.qs.length) return ctx.end(g.score, { album: `Blöf: ${top(ctx, g.score)} en iyi yalancı` });
      this._r(g);
    }
  },
  _pick(g) {
    const [, truth] = g.qs[g.i];
    const m = {};
    Object.entries(g.fake).forEach(([p, t]) => {
      const k = norm(t);
      (m[k] ||= { t, by: [] }).by.push(p);
    });
    g.opts = shuffle([...Object.values(m), { t: truth, by: [], truth: true }]);
    g.phase = 'pick';
  },
  tick(g) {
    if (g.phase === 'write' && Date.now() > g.end) {
      g.ps.forEach(p => {
        if (!g.fake[p]) g.fake[p] = '…';
      });
      this._pick(g);
    }
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    const [q] = g.qs[g.i],
      me = v.me,
      icinde = g.ps.includes(me),
      L = 'ABCDEFGHI';
    const bas = title(blof, `Soru ${g.i + 1}/${g.qs.length}`),
      kart = soru(esc(q).replace('___', '<u>?</u>'), { k: 'q' + g.i });
    if (g.phase === 'write')
      return `${bas}<div class="orta">${kart}<p class="olay">${g.err[me] ? esc(g.err[me]) : icinde && !g.fake[me] ? 'Gerçek sanılacak bir yalan uydur' : ''}</p>${g.fake[me] && icinde ? `<div class="benim-soz"><small>Senin yalanın</small><b>${esc(g.fake[me])}</b></div>${bekle('Diğerleri yazıyor')}` : ''}</div>${icinde && !g.fake[me] ? `<div class="alt">${yaz({ t: 'g', x: 'fake' }, 'Yalanını yaz', 'Gönder', 'maxlength="40" data-keep="blof"')}</div>` : ''}`;
    if (g.phase === 'pick')
      return `${bas}<div class="orta">${kart}<p class="olay">${g.pick[me] !== undefined ? 'Seçtin, istersen değiştir' : icinde ? 'Hangisi gerçek?' : ''}</p></div><div class="alt"><div class="blof-l ${g.opts.length > 6 ? 'cok' : ''}">${g.opts
        .map((o, i) => {
          const benim = o.by.includes(me);
          return `<button class="blof-s ${g.pick[me] === i ? 'on' : ''}" data-k="o${i}" ${benim || !icinde ? 'disabled' : A({ t: 'g', x: 'pick', i })}><i>${L[i]}</i><b>${esc(o.t)}</b>${benim ? '<small>senin yalanın</small>' : ''}</button>`;
        })
        .join('')}</div></div>`;
    const sira = g.opts.map((o, i) => [o, i]).sort((a, b) => (a[0].truth ? 1 : 0) - (b[0].truth ? 1 : 0));
    return `${bas}<div class="orta">${kart}<div class="blof-l">${sira
      .map(([o, i], k) => {
        const inan = g.ps.filter(p => g.pick[p] === i);
        return `<div class="blof-s ${o.truth ? 'gercek' : inan.length ? 'kandi' : 'bosa'}" data-k="r${i}" style="--i:${k}"><i>${o.truth ? '✓' : L[i]}</i><span><b>${esc(o.t)}</b><small>${
          o.truth
            ? inan.length
              ? 'Gerçek cevap, bilen 2 puan'
              : 'Gerçek cevap, kimse bilemedi'
            : `${o.by.map(p => ad(v, p)).join(', ')} ${o.by.includes(me) && o.by.length === 1 ? 'uydurdun' : 'uydurdu'}${inan.length ? `, ${inan.length} kişi inandı` : ''}`
        }</small></span><em>${yuzler(v, inan)}</em></div>`;
      })
      .join('')}</div></div><div class="alt">${hostBtn(v, 'Sonraki soru', { t: 'g', x: 'next' }, 'big')}</div>`;
  },
};

/* ───────── BİLGİ YARIŞMASI ───────── */
const BILGI_ARA = 5000;
export const bilgi = {
  id: 'bilgi',
  name: 'Bilgi Yarışması',
  cat: 'grup',
  min: 1,
  max: 8,
  badge: 'Ansiklopedi',
  desc: 'Soru herkese aynı anda gelir. Hızlı ve doğru olan kazanır.',
  options: [
    { k: 'kat', l: 'Kategori', v: Object.keys(KATS), d: 'Karışık' },
    { k: 'zor', l: 'Zorluk', v: Object.keys(ZOR), d: 'Hepsi' },
    roundsOpt(10, [5, 10, 15, 20]),
    { k: 'time', l: 'Süre (sn)', v: [10, 15, 20], d: 15 },
  ],
  init(ctx, o) {
    const all = [
      ...BILGI.map(q => [...q, 1, 'genel']),
      ...Object.entries(BILGI_KAT).flatMap(([k, list]) => list.map(q => [...q, k])),
    ];
    const k = KATS[o.kat || 'Karışık'],
      z = ZOR[o.zor || 'Hepsi'];
    let pool = all.filter(q => (!k || q[6] === k) && (!z || q[5] === z));
    if (pool.length < 3) pool = all.filter(q => !k || q[6] === k);
    if (pool.length < 3) pool = all;
    const qs = taze(
      'bilgi',
      pool.map(q => q.slice(0, 5)),
      o.rounds || 10,
    ).map(q => ({ q: q[0], a: q[1], o: shuffle(q.slice(1)) }));
    const g = { ps: ctx.ids(), qs, i: -1, time: o.time || 15, score: zero(ctx.ids()) };
    this._n(g);
    return g;
  },
  _n(g) {
    g.i++;
    g.phase = 'ask';
    g.ans = {};
    g.at = Date.now();
    g.end = g.at + g.time * 1000;
  },
  act(g, p, a, ctx) {
    if (a.x === 'ans' && g.phase === 'ask' && g.ps.includes(p) && g.ans[p] === undefined) {
      const q = g.qs[g.i];
      if (!q.o[a.i] || !Number.isInteger(a.i)) return;
      const ok = q.o[a.i] === q.a;
      const left = Math.max(0, g.end - Date.now());
      g.ans[p] = {
        i: a.i,
        ok,
        t: g.time * 1000 - left,
        pts: ok ? 500 + Math.round((500 * left) / (g.time * 1000)) : 0,
      };
      if (g.ps.every(x => g.ans[x])) this._rev(g, ctx);
      return;
    }
    if (a.x === 'next' && g.phase === 'rev' && isHost(p, ctx)) this._adv(g, ctx);
  },
  _rev(g, ctx) {
    g.phase = 'rev';
    g.revAt = Date.now();
    g.streak ||= {};
    // seri bonusu: üst üste 3+ doğru cevapta +100, +200, en fazla +300
    g.ps.forEach(p => {
      const r = g.ans[p];
      if (r?.ok) {
        g.streak[p] = (g.streak[p] || 0) + 1;
        if (g.streak[p] >= 3) r.bonus = 100 * Math.min(g.streak[p] - 2, 3);
        g.score[p] += r.pts + (r.bonus || 0);
      } else g.streak[p] = 0;
    });
    const ok = g.ps.filter(p => g.ans[p]?.ok).sort((a, b) => g.ans[a].t - g.ans[b].t);
    g.fast = ok[0] || null;
    ctx.fx('sound', ok.length ? 'ding' : 'buzz');
  },
  _adv(g, ctx) {
    if (g.i + 1 >= g.qs.length) return ctx.end(g.score, { album: `Bilgi Yarışması: ${top(ctx, g.score)} şampiyon` });
    this._n(g);
  },
  tick(g, ctx) {
    if (g.phase === 'ask' && Date.now() > g.end) this._rev(g, ctx);
    else if (g.phase === 'rev' && Date.now() - g.revAt > BILGI_ARA) this._adv(g, ctx);
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    const q = g.qs[g.i],
      me = v.me,
      my = g.ans[me],
      icinde = g.ps.includes(me),
      rev = g.phase === 'rev';
    const SH = ['▲', '◆', '●', '■'];
    const secenek = q.o
      .map((o, i) => {
        const cls = rev
          ? o === q.a
            ? 'dogru'
            : my?.i === i
              ? 'yanlis'
              : 'soluk'
          : my?.i === i
            ? 'on'
            : my
              ? 'soluk'
              : '';
        const e = !rev && icinde && !my ? 'button' : 'div';
        return `<${e} class="sik s${i} ${cls}" data-k="o${g.i}-${i}" ${e === 'button' ? A({ t: 'g', x: 'ans', i }) : ''}><i>${SH[i]}</i><b>${esc(o)}</b>${
          rev
            ? `<span>${yuzler(
                v,
                g.ps.filter(p => g.ans[p]?.i === i),
              )}</span>`
            : ''
        }</${e}>`;
      })
      .join('');
    const durum = !rev
      ? my
        ? 'Cevabın alındı'
        : ''
      : !icinde
        ? ''
        : !my
          ? 'Süre doldu'
          : my.ok
            ? `Doğru! +${my.pts + (my.bonus || 0)}`
            : 'Yanlış';
    const alt2 = rev
      ? [
          my?.bonus ? `${g.streak[me]} doğru üst üste, +${my.bonus}` : '',
          g.fast ? `En hızlı: ${v.av(g.fast)} ${ad(v, g.fast)}` : 'Kimse bilemedi',
        ]
          .filter(Boolean)
          .join('<br>')
      : '';
    return `${title(bilgi, `Soru ${g.i + 1}/${g.qs.length}`)}<div class="orta">${soru(esc(q.q), { k: 'q' + g.i })}<p class="olay ${rev && my ? (my.ok ? 'iyi' : 'kotu') : ''}">${durum}</p>${alt2 ? `<p class="alt-olay">${alt2}</p>` : ''}</div><div class="alt"><div class="secenek">${secenek}</div>${rev ? akan(v, g.i + 1 < g.qs.length ? 'Sonraki soru' : 'Sonuçlar', { t: 'g', x: 'next' }, g.revAt, BILGI_ARA, v.isHost) : ''}</div>`;
  },
};

/* ───────── SAYI TAHMİNİ ───────── */
export const sayi = {
  id: 'sayi',
  name: 'Sayı Tahmini',
  cat: 'grup',
  min: 2,
  max: 8,
  badge: 'Tahmin Ustası',
  desc: 'Cevabı bilmesen de olur: en yakın tahmini yapan kazanır.',
  options: [roundsOpt(6, [4, 6, 10])],
  init(ctx, o) {
    return {
      ps: ctx.ids(),
      qs: taze('sayi', SAYI, o.rounds || 6),
      i: 0,
      phase: 'ask',
      ans: {},
      score: zero(ctx.ids()),
    };
  },
  act(g, p, a, ctx) {
    if (a.x === 'ans' && g.phase === 'ask' && g.ps.includes(p)) {
      const n = parseFloat(String(a.f?.v || '').replace(',', '.'));
      if (!Number.isFinite(n) || Math.abs(n) > 1e12) return;
      g.ans[p] = n;
      if (g.ps.every(x => g.ans[x] !== undefined)) {
        const t = g.qs[g.i][1];
        const r = g.ps.map(x => [x, Math.abs(g.ans[x] - t)]).sort((a, b) => a[1] - b[1]);
        g.gain = {};
        r.forEach(([x, d], i) => {
          let s = [3, 2, 1][i] || 0;
          if (i > 0 && d === r[i - 1][1]) s = g.gain[r[i - 1][0]];
          if (d === 0) s += 2;
          g.gain[x] = s;
          g.score[x] += s;
        });
        g.phase = 'rev';
        ctx.fx('sound', 'drum');
      }
      return;
    }
    if (a.x === 'next' && g.phase === 'rev' && isHost(p, ctx)) {
      if (++g.i >= g.qs.length) return ctx.end(g.score, { album: `Sayı Tahmini: ${top(ctx, g.score)} kazandı` });
      g.phase = 'ask';
      g.ans = {};
    }
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    const [q, t, u] = g.qs[g.i],
      me = v.me,
      benim = g.ans[me];
    const bas = title(sayi, `Soru ${g.i + 1}/${g.qs.length}`),
      yil = /yıl/i.test(q) || u === 'yılı',
      yazi = n => (yil ? String(n) : bicim(n)),
      kart = soru(esc(q), { k: 'q' + g.i });
    if (g.phase === 'ask')
      return `${bas}<div class="orta">${kart}${
        benim !== undefined
          ? `<div class="benim-soz"><small>Tahminin</small><b>${yazi(benim)} ${esc(u)}</b></div>${bekle('Diğerleri düşünüyor')}`
          : '<p class="olay">En yakın tahmin kazanır</p>'
      }</div>${g.ps.includes(me) && benim === undefined ? `<div class="alt">${yaz({ t: 'g', x: 'ans' }, u ? `Tahminin (${esc(u)})` : 'Tahminin', 'Gönder', 'type="number" inputmode="decimal" step="any" data-keep="sayi"')}</div>` : ''}`;
    return `${bas}<div class="orta">${kart}<div class="cevap" data-k="c${g.i}"><small>Cevap</small><b>${yazi(t)} ${esc(u)}</b></div>${satirlar(
      v,
      sirali(g, p => Math.abs(g.ans[p] - t)).map(p => [p, yazi(g.ans[p]), g.gain[p]]),
    )}</div><div class="alt">${hostBtn(v, 'Sonraki soru', { t: 'g', x: 'next' }, 'big')}</div>`;
  },
};

/* ───────── EMOJİ BİLMECE ───────── */
const simple = s =>
  norm(s)
    .replace(/[^A-ZÇĞİÖŞÜ0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
export const close = (g, t) => {
  const a = simple(g),
    b = simple(t);
  if (!a) return false;
  return (
    a === b ||
    lev(a, b) <= Math.max(1, Math.floor(b.length / 6)) ||
    (a.length > 4 && b.replace(/ /g, '') === a.replace(/ /g, ''))
  );
};

export const emoji = {
  id: 'emoji',
  name: 'Emoji Bilmece',
  cat: 'grup',
  min: 1,
  max: 8,
  badge: 'Emoji Dedektifi',
  desc: 'Emojilere bak, filmi ya da atasözünü ilk sen bul.',
  options: [roundsOpt(8, [5, 8, 12])],
  init(ctx, o) {
    const g = { ps: ctx.ids(), qs: taze('emoji', EMOJI, o.rounds || 8), i: -1, score: zero(ctx.ids()) };
    this._n(g);
    return g;
  },
  _n(g) {
    g.i++;
    g.phase = 'ask';
    g.ok = {};
    g.tries = {};
    g.end = Date.now() + 45000;
    g.hint = 0;
  },
  act(g, p, a, ctx) {
    if (a.x === 'ans' && g.phase === 'ask' && g.ps.includes(p) && !g.ok[p]) {
      const t = String(a.f?.v || '');
      g.tries[p] = [...(g.tries[p] || []), t.slice(0, 40)].slice(-5);
      if (close(t, g.qs[g.i][1])) {
        const n = Object.keys(g.ok).length;
        g.ok[p] = n === 0 ? 3 : n === 1 ? 2 : 1;
        g.score[p] += g.ok[p];
        ctx.fx('sound', 'ding');
        if (g.ps.every(x => g.ok[x])) this._rev(g);
      }
      return;
    }
    if (a.x === 'next' && g.phase === 'rev' && isHost(p, ctx)) {
      if (g.i + 1 >= g.qs.length) return ctx.end(g.score, { album: `Emoji Bilmece: ${top(ctx, g.score)} kazandı` });
      this._n(g);
    }
  },
  _rev(g) {
    g.phase = 'rev';
  },
  tick(g) {
    if (g.phase === 'ask') {
      const left = g.end - Date.now();
      g.hint = left < 15000 ? 2 : left < 30000 ? 1 : 0;
      if (left <= 0) this._rev(g);
    }
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    const [e, ans, cat] = g.qs[g.i],
      me = v.me,
      son = (g.tries[me] || []).at(-1);
    const kart = `<div class="emoji-kart" data-k="e${g.i}"><small>${esc(cat)}</small><p>${e}</p></div>`;
    const bilen = Object.keys(g.ok);
    if (g.phase === 'ask') {
      const ipucu = g.hint
        ? ans
            .split(' ')
            .map(w => w[0] + (g.hint > 1 ? '·'.repeat(w.length - 1) : ''))
            .join(' ')
        : '';
      return `${title(emoji, `Bilmece ${g.i + 1}/${g.qs.length}`)}<div class="orta">${kart}${ipucu ? kutular(ipucu, 'ipuc') : ''}<p class="olay ${g.ok[me] ? 'iyi' : ''}" data-k="d${(g.tries[me] || []).length}">${g.ok[me] ? `Bildin! +${g.ok[me]}` : son ? `<span class="olmadi">${esc(son)} değil</span>` : ''}</p>${bilen.length ? `<p class="alt-olay">Bilen: ${yuzler(v, bilen)}</p>` : ''}</div>${g.ps.includes(me) && !g.ok[me] ? `<div class="alt">${yaz({ t: 'g', x: 'ans' }, 'Cevabını yaz', 'Dene', 'data-clear')}</div>` : ''}`;
    }
    return `${title(emoji, `Bilmece ${g.i + 1}/${g.qs.length}`)}<div class="orta">${kart}<div class="cevap" data-k="c${g.i}"><small>Cevap</small><b>${esc(ans)}</b></div><p class="alt-olay">${bilen.length ? bilen.map(p => `${v.av(p)} ${ad(v, p)} +${g.ok[p]}`).join('<br>') : 'Kimse bilemedi'}</p></div><div class="alt">${hostBtn(v, 'Sonraki bilmece', { t: 'g', x: 'next' }, 'big')}</div>`;
  },
};

/* ───────── REFLEKS ───────── */
export const refleks = {
  id: 'refleks',
  name: 'Refleks',
  cat: 'grup',
  min: 2,
  max: 8,
  badge: 'Şimşek',
  desc: 'Ekran yeşil olunca ilk sen bas. Erken basan yanar!',
  options: [roundsOpt(6, [3, 6, 10])],
  init(ctx, o) {
    const g = { ps: ctx.ids(), rounds: o.rounds || 6, round: 0, score: zero(ctx.ids()) };
    this._n(g);
    return g;
  },
  _n(g) {
    g.round++;
    g.phase = 'wait';
    g.goAt = Date.now() + 2500 + Math.random() * 4000;
    g.ms = {};
    // bazı turlarda yeşilden önce kısa bir şaşırtma rengi yanar
    g.trap = Math.random() < 0.35 ? g.goAt - 1100 : 0;
    g.trapShown = false;
  },
  act(g, p, a, ctx) {
    if (a.x === 'tap' && g.ps.includes(p) && g.ms[p] === undefined && (g.phase === 'wait' || g.phase === 'go')) {
      // Süreyi telefon ölçer; insan 100 ms altına inemez, telefonun söylediği de geçen süreyle tutarlı olmalı
      const ms = Math.round(+a.ms) || 5000,
        gecen = Date.now() - g.goStart;
      g.ms[p] = g.phase === 'wait' || a.early || ms < 100 ? -1 : Math.min(5000, Math.max(ms, gecen - 1500));
      if (g.ps.every(x => g.ms[x] !== undefined)) this._rev(g, ctx);
      return;
    }
    if (a.x === 'next' && g.phase === 'rev' && isHost(p, ctx)) {
      if (g.round >= g.rounds) return ctx.end(g.score, { album: `Refleks: ${top(ctx, g.score)} en hızlısı` });
      this._n(g);
    }
  },
  _rev(g, ctx) {
    g.phase = 'rev';
    const ok = g.ps.filter(p => g.ms[p] > 0).sort((a, b) => g.ms[a] - g.ms[b]);
    g.gain = {};
    ok.forEach((p, i) => {
      g.gain[p] = [3, 2, 1][i] || 0;
      g.score[p] += g.gain[p];
    });
    g.ps
      .filter(p => g.ms[p] === -1)
      .forEach(p => {
        g.gain[p] = -1;
        g.score[p] -= 1;
      });
  },
  tick(g, ctx) {
    const now = Date.now();
    if (g.phase === 'wait' && g.trap) g.trapShown = now > g.trap && now < g.trap + 700;
    if (g.phase === 'wait' && now > g.goAt) {
      g.phase = 'go';
      g.trapShown = false;
      g.goStart = now;
    } else if (g.phase === 'go' && now - g.goStart > 4000) {
      g.ps.forEach(p => {
        if (g.ms[p] === undefined) g.ms[p] = 9999;
      });
      this._rev(g, ctx);
    }
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    const me = v.me,
      mine = g.ms[me],
      bas = title(refleks, `Tur ${g.round}/${g.rounds}`);
    if (g.phase !== 'rev') {
      const hal =
        mine === -1 ? 'yandi' : mine !== undefined ? 'bitti' : g.phase === 'go' ? 'git' : g.trapShown ? 'tuzak' : 'dur';
      const yazi = {
        yandi: ['Erken bastın!', 'Bu turda 1 puan gitti'],
        bitti: [`${mine} ms`, 'Diğerleri bekleniyor'],
        git: ['BAS!', ''],
        tuzak: ['Az kaldı', ''],
        dur: ['Bekle', 'Yeşil olunca bas'],
      }[hal];
      return `${bas}<div class="orta"><button class="refleks ${hal}" data-reflex="${g.round}" ${g.ps.includes(me) && mine === undefined ? '' : 'disabled'}>${['kirmizi', 'sari', 'yesil', 'mavi', 'gri'].map(r => `<i class="uc u-dg-${r}"></i>`).join('')}<b>${yazi[0]}</b><small>${yazi[1]}</small></button></div>`;
    }
    return `${bas}<div class="orta">${satirlar(
      v,
      sirali(g, p => (g.ms[p] < 0 ? 1e9 : g.ms[p])).map(p => [
        p,
        g.ms[p] === -1 ? 'erken bastı' : g.ms[p] >= 9999 ? 'basmadı' : `${g.ms[p]} ms`,
        g.gain[p] || 0,
      ]),
    )}</div><div class="alt">${hostBtn(v, g.round >= g.rounds ? 'Sonuçlar' : 'Sonraki tur', { t: 'g', x: 'next' }, 'big')}</div>`;
  },
  mount(root, v, send, S) {
    const b = root.querySelector('[data-reflex]');
    if (!b || b.disabled) return;
    // yeşilin bu telefonda göründüğü an; oyun ve tur başına ayrı tutulur
    const k = S.g.startAt + '.' + b.dataset.reflex;
    if (YESIL.k !== k) Object.assign(YESIL, { k, t: 0 });
    if (b.classList.contains('git') && !YESIL.t) YESIL.t = performance.now();
    b.onpointerdown = e => {
      e.preventDefault();
      send({ t: 'g', x: 'tap', ms: YESIL.t ? Math.round(performance.now() - YESIL.t) : 0, early: !YESIL.t });
      b.disabled = true;
    };
  },
};
const YESIL = { k: '', t: 0 };

/* ───────── SICAK PATATES ───────── */
const SP_CATS = [
  'Meyve say',
  'Hayvan say',
  'Şehir say',
  'Renk say',
  'Futbolcu say',
  'Yemek say',
  'Ülke say',
  'Meslek say',
  'Marka say',
  'Film say',
  'Eşya say',
  'Spor dalı say',
  'Sebze say',
  'Çizgi film karakteri say',
  'Şarkıcı say',
];
export const patates = {
  id: 'patates',
  name: 'Sıcak Patates',
  cat: 'parti',
  min: 3,
  max: 8,
  badge: 'Bomba İmha Uzmanı',
  desc: 'Bomba sendeyken bir kelime söyle ve hemen pasla. Patlarsa yandın!',
  options: [roundsOpt(5, [3, 5, 8])],
  init(ctx, o) {
    const g = { ps: ctx.ids(), rounds: o.rounds || 5, round: 0, score: zero(ctx.ids()) };
    this._n(g);
    return g;
  },
  _n(g) {
    g.round++;
    g.phase = 'play';
    g.cat = taze('patates', SP_CATS, 1)[0];
    g.holder = pick(g.ps);
    g.at = Date.now();
    g.boom = g.at + 15000 + Math.random() * 25000;
    g.passes = 0;
    g.onceki = null;
  },
  act(g, p, a, ctx) {
    if (a.x === 'pass' && g.phase === 'play' && p === g.holder) {
      const others = g.ps.filter(x => x !== p);
      g.onceki = p;
      g.holder = a.to && others.includes(a.to) ? a.to : pick(others);
      g.passes++;
      ctx.fx('sound', 'whoosh');
      return;
    }
    if (a.x === 'next' && g.phase === 'boom' && isHost(p, ctx)) {
      if (g.round >= g.rounds) return ctx.end(g.score, { album: `Sıcak Patates: ${top(ctx, g.score)} hiç yanmadı` });
      this._n(g);
    }
  },
  tick(g, ctx) {
    if (g.phase === 'play' && Date.now() > g.boom) {
      g.phase = 'boom';
      g.loser = g.holder;
      g.ps.forEach(p => {
        if (p !== g.loser) g.score[p] += 1;
      });
      ctx.fx('shake');
      ctx.fx('sound', 'boom');
    }
  },
  forceEnd(g, ctx) {
    ctx.end(g.score);
  },
  view(g, v) {
    const me = v.me,
      bas = title(patates, `Tur ${g.round}/${g.rounds}`),
      ne = g.cat.replace(' say', ''),
      bende = g.holder === me;
    if (g.phase === 'boom')
      return `${bas}<div class="orta"><div class="patladi"><i>💥</i><span class="jeton" style="--c:${v.col(g.loser)}">${v.av(g.loser)}</span></div><p class="olay mac-son">${ad(v, g.loser)} ${g.loser === me ? 'yandın' : 'yandı'}!</p><p class="alt-olay">Diğer herkese 1 puan</p></div><div class="alt">${hostBtn(v, g.round >= g.rounds ? 'Sonuçlar' : 'Sonraki tur', { t: 'g', x: 'next' }, 'big')}</div>`;
    // bomba zaman geçtikçe hızlı atar; ne zaman patlayacağı kimseye gitmez
    const hiz = Math.max(0.28, 1 - (v.now - g.at) / 45000).toFixed(2);
    return `${bas}<div class="orta"><p class="soru">${esc(ne)} say!</p><div class="bomba-kap" style="--hiz:${hiz}s;--isi:${((1 - hiz) * 1.3).toFixed(2)}"><div class="bomba ${bende ? 'bende' : ''}" data-k="b${g.passes}" data-u="b${g.round}.${g.passes}" ${g.onceki ? `data-nereden="${g.onceki}"` : ''}><i class="uc u-bomba"></i><i class="uc u-bomba-sicak"></i><i class="kivilcim"></i><span class="jeton" style="--c:${v.col(g.holder)}">${v.av(g.holder)}</span></div></div><p class="olay ${bende ? 'kotu' : ''}">${bende ? `Bomba sende! Bir ${esc(ne.toLocaleLowerCase('tr-TR'))} söyle, pasla` : `Bomba ${esc(v.name(g.holder))} oyuncusunda`}</p></div>${
      bende
        ? `<div class="alt">${kisiSec(
            v,
            g.ps.filter(p => p !== me),
            p => ({ t: 'g', x: 'pass', to: p }),
          )}<button class="btn big danger" ${A({ t: 'g', x: 'pass' })}>Pasla gitsin</button></div>`
        : ''
    }`;
  },
};
