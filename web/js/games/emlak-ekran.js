// Emlak Kralı ekranı: tahta, ortadaki sahne, varlık penceresi ve hareketler.
import { A, akan, timer, title } from './common.js';
import { zarlar } from './zar.js';
import { yenidenCiz, ses } from './secim.js';
import { esc, sayi, range } from '../util.js';
import { atla, adimla, paraUcur, azHareket } from '../hareket.js';
import {
  ADIM,
  BOARD,
  boya,
  KARE,
  GC,
  GRUP,
  KIRA,
  STOCKS,
  SAB,
  tl,
  alive,
  others,
  ownedBy,
  worth,
  groupOwner,
  rentOf,
  dikilir,
  dik,
  yatik,
} from './emlak-tahta.js';

// açık pencere ve hazırlanan takas yalnız bu telefonda durur
const P = { oyun: 0, sek: null, kare: null, kart: null, takas: null };
const temizTakas = to => ({ to, ver: new Set(), al: new Set(), gm: 0, tm: 0 });
let SON = null; // son çizilen oyun: dokunuşlar bunu kullanır

const em = o =>
  Object.entries(o)
    .map(([k, x]) => `data-${k}="${x}"`)
    .join(' ');
/** Piyon karenin iç kenarında durur ki şehrin adı görünsün: [satır, sütun] kayması. n kişiden k. */
const icte = ([r, c], sat, sut, k = 0, n = 1) => {
  const y = n > 1 ? (k - (n - 1) / 2) * Math.min(0.42, 1.5 / n) : 0;
  const dr = r === 1 ? 0.5 : r === sat ? -0.5 : y,
    dc = c === 1 ? 0.5 : c === sut ? -0.5 : y;
  const kose = (r === 1 || r === sat) && (c === 1 || c === sut);
  return [r + dr, c + dc + (kose ? y : 0)];
};
const evler = h => (h === 5 ? '<i class="uc u-otel"></i>' : '<i class="uc u-ev"></i>'.repeat(h || 0));
const tas = (v, p) => `<i class="uc u-em${v.no(p)}"></i>`;
const kimlik = (v, p) => `<b class="kim" style="--c:${v.col(p)}">${v.av(p)} ${p === v.me ? 'Sen' : esc(v.name(p))}</b>`;

/* ───── TAPU SENEDİ ───── */
/** kisa: tahtanın ortasındaki küçük hâli */
function senet(g, v, i, { kisa = false, alt = '' } = {}) {
  const s = BOARD[i],
    o = g.own[i],
    h = g.h[i] || 0;
  const grup = `<span class="grup">${GRUP[s.gr]
    .map(
      k =>
        `<i class="${k === i ? 'bu' : ''}" style="${g.own[k] !== undefined ? `--o:${v.col(g.own[k])}` : ''}">${g.own[k] !== undefined ? v.av(g.own[k]) : ''}</i>`,
    )
    .join('')}</span>`;
  const bas = `<div class="senet-bas" style="${boya(s.gr)}"><b>${s.n}</b>${s.coast ? '<small>Sahil</small>' : ''}</div>`;
  if (kisa)
    return `<div class="senet kisa">${bas}<div class="senet-ic"><p><span>Fiyat</span><b>${tl(s.price)}</b></p><p><span>Kira</span><b>${tl(rentOf(g, i))}</b></p>${grup}${alt}</div></div>`;
  const taban = Math.round(s.price / 10);
  const satir = KIRA.map(
    (m, k) =>
      `<p class="${o !== undefined && h === k ? 'su-an' : ''}"><span>${k === 0 ? 'Arsa' : k === 5 ? 'Otel' : `${k} ev`}</span><b>${tl(taban * m)}</b></p>`,
  ).join('');
  return `<div class="senet">${bas}<div class="senet-ic">${grup}<p><span>Fiyat</span><b>${tl(s.price)}</b></p><p><span>Bir kat bina</span><b>${tl(s.hc)}</b></p><hr>${satir}<p class="ipucu">Boş arsada grubun tamamı aynı kişideyse kira iki kat olur.</p></div></div>${alt}`;
}

/* ───── ORTADAKİ SAHNE ───── */
const OZEL = {
  basla: () => ['🏁', 'Başla', 'Her geçişte maaş alırsın'],
  ziyaret: () => ['🚔', 'Hapishane', 'Yalnız ziyaret'],
};
function sahneKart(g, v) {
  const x = g.sahne,
    ad = p => (p === v.me ? 'Sen' : esc(v.name(p)));
  const kart = (e, b, a = '', cls = '') =>
    `<div class="sahne ${cls}" data-k="s${x?.no || 0}"><span class="sahne-e">${e}</span><b>${b}</b>${a ? `<p>${a}</p>` : ''}</div>`;
  if (g.auc) {
    const s = BOARD[g.auc.i],
      sure = g.auc.end - g.auc.at;
    return `<div class="sahne ihalede" data-k="ihale"><div class="senet-bas" style="${boya(s.gr)}"><b>${s.n}</b><small>${tl(s.price)}</small></div><p>Açık artırma</p><strong data-say="${g.auc.bid}">${sayi(g.auc.bid)}</strong><span class="ihale-kim">${g.auc.by ? kimlik(v, g.auc.by) : 'İlk teklifi ver'}</span><i class="sure-cizgi" data-k="${g.auc.at}" style="--sure:${sure}ms;--gec:${Math.min(0, g.auc.at - v.now)}ms"></i></div>`;
  }
  if (g.vote) {
    const oy = i => Object.entries(g.vote.v).filter(([, x]) => x === i);
    const ben = g.pl[v.me] && !g.pl[v.me].ghost;
    return `<div class="sahne secim" data-k="secim"><b>Seçim: hangi kural gelsin?</b>${g.vote.opts
      .map(
        (o, i) =>
          `<${ben ? 'button' : 'div'} class="btn ${g.vote.v[v.me] === i ? 'ana' : ''}" ${ben ? A({ t: 'g', x: 'vote', i }) : ''}><span>${o.n}</span><em>${oy(
            i,
          )
            .map(([p]) => v.av(p))
            .join('')}</em></${ben ? 'button' : 'div'}>`,
      )
      .join('')}<p>${timer(g.vote.end)} içinde oy ver</p></div>`;
  }
  if (!x) return '';
  const s = BOARD[x.i];
  switch (x.k) {
    case 'bos':
      return `<div data-k="s${x.no}" class="sahne-senet">${senet(g, v, x.i, {
        kisa: true,
        alt:
          x.p === v.me && g.pl[v.me].m >= s.price
            ? `<p class="kalan">Alırsan ${tl(g.pl[v.me].m - s.price)} kalır</p>`
            : '',
      })}</div>`;
    case 'aldi':
      return `<div data-k="s${x.no}" class="sahne-senet">${senet(g, v, x.i, { kisa: true, alt: `<span class="damga-sahip" style="--c:${v.col(x.p)}">${v.av(x.p)} ${x.ihale ? tl(x.m) : 'ALINDI'}</span>` })}</div>`;
    case 'bina':
      return `<div data-k="s${x.no}" class="sahne-senet">${senet(g, v, x.i, { kisa: true, alt: `<p class="bina-yeni">${evler(x.h)}</p>` })}</div>`;
    case 'kira':
      return `<div class="sahne kira" data-k="s${x.no}"><p>${s.n} kirası</p><strong>${tl(x.m)}</strong><span class="kimden">${kimlik(v, x.p)}<i></i>${x.kime.map(p => kimlik(v, p)).join('')}</span></div>`;
    case 'kendi':
      return kart('🏠', s.n, x.p === v.me ? 'Kendi tapundasın' : 'Kendi tapusunda');
    case 'kirasiz':
      return kart(
        x.ne === 'haciz' ? '⛓️' : '✊',
        'Kira yok',
        x.ne === 'haciz' ? `${s.n} hacizli` : 'Sahibi kira grevinde',
      );
    case 'satilmadi':
      return kart('🔨', s.n, 'Kimse teklif vermedi');
    case 'kart':
      return `<div class="sahne cekilen ${x.kotu ? 'kotu' : ''}" data-k="s${x.no}"><small>${x.e} ${x.ad}</small><b>${esc(x.t)}</b><span>${kimlik(v, x.p)}</span></div>`;
    case 'vergi':
      return x.m ? kart('💸', tl(x.m), `${ad(x.p)} vergi ödedi`) : kart('🗳️', 'Vergi yok', 'Seçim kararı');
    case 'kasa':
      return x.m
        ? kart('🎰', tl(x.m), `${ad(x.p)} kasayı aldı!`, 'buyuk')
        : kart('🎰', 'Kasa boş', 'Vergiler ve cezalar burada birikir');
    case 'borsa': {
      const h = STOCKS.find(h => h.id === x.s);
      return kart(x.ust ? '📈' : '📉', h.n, `Yüzde 30 ${x.ust ? 'yükseldi' : 'düştü'}: ${tl(g.sp[x.s])}`);
    }
    case 'hapis':
      return kart('🚔', `${ad(x.p)} hapiste`, x.kal ? `${x.kal} tur kaldı` : 'Çift at, öde ya da rüşvet ver');
    case 'rusvet':
      return x.oldu
        ? kart('🤫', 'Rüşvet işe yaradı', `${ad(x.p)} çıktı`)
        : kart('🚨', 'Yakalandı!', `${ad(x.p)} 100 ₺ ceza ödedi`);
    case 'sabotaj':
      return kart(SAB[x.kart].e, SAB[x.kart].n, `${kimlik(v, x.to)} ${esc(x.ne)}`, 'kotu');
    case 'dunya':
      return kart(x.e, x.ad, esc(x.d), 'dunya');
    default: {
      const o = OZEL[x.k]?.(g);
      return o ? kart(...o) : '';
    }
  }
}

/* ───── VARLIK PENCERESİ ───── */
const kisiler = (g, v, secili, is, haric = v.me) =>
  `<div class="em-kisi">${others(g, haric)
    .map(
      p =>
        `<button class="${secili === p ? 'on' : ''}" ${em({ em: is, p })} style="--c:${v.col(p)}"><span class="jeton">${v.av(p)}</span><small>${esc(v.name(p))}</small></button>`,
    )
    .join('')}</div>`;
const tapuSec = (g, l, set, yon) =>
  l.length
    ? `<div class="em-sec">${l
        .map(
          i =>
            `<button class="${set.has(i) ? 'on' : ''}" style="${boya(BOARD[i].gr)}" ${em({ em: 'sec', yon, i })}>${BOARD[i].n}<small>${tl(BOARD[i].price)}</small></button>`,
        )
        .join('')}</div>`
    : '<p class="ipucu">Takas edilebilecek tapu yok</p>';
const paraSec = (n, yon) =>
  `<div class="em-para"><button class="btn ghost sm" aria-label="Azalt" ${em({ em: 'para', yon, d: -50 })}>−50</button><b>${tl(n)}</b><button class="btn ghost sm" aria-label="Artır" ${em({ em: 'para', yon, d: 50 })}>+50</button></div>`;
function pencere(g, v, benim) {
  const me = v.me,
    pl = g.pl[me];
  if (P.kare !== null) {
    const i = P.kare,
      s = BOARD[i];
    if (s.k !== 'p') {
      const YAZI = {
        start: `Her geçişte ${tl(g.law?.id === 'maas' ? 400 : 200)} maaş alırsın.`,
        kader: 'Bir kart çekersin. İyi de çıkabilir, kötü de.',
        sans: 'Bir kart çekersin. İyi de çıkabilir, kötü de.',
        tax: 'Servetinin yüzde 10 kadarı (50 ile 200 ₺ arası) piyango kasasına gider.',
        jail: 'Yanından geçen yalnız ziyaretçidir. İçerideki çift atarak, 50 ₺ ödeyerek ya da rüşvetle çıkar.',
        gojail: 'Gelen doğrudan hapse gider.',
        pot: `Vergiler ve cezalar burada birikir, gelen hepsini alır. Şu an ${tl(g.pot)}.`,
        borsa: 'Rastgele bir hisse yüzde 30 yükselir ya da düşer.',
      };
      return `<div class="kart-orta"><span class="em-buyuk">${s.e}</span><h3>${s.n}</h3><p>${YAZI[s.k]}</p></div>`;
    }
    const o = g.own[i],
      ortak = g.co[i];
    let alt = '';
    if (o !== undefined)
      alt += `<p class="senet-sahip" style="--c:${v.col(o)}">${v.av(o)} ${o === me ? 'Senin' : esc(v.name(o))}${ortak ? `, ortağı ${ortak === me ? 'sensin' : esc(v.name(ortak))}` : ''}<b>Şu anki kira ${tl(rentOf(g, i))}</b></p>`;
    if (g.frozen[i]) alt += '<p class="ipucu">Hacizli: bu tur kira getirmez.</p>';
    if (pl && !pl.ghost) {
      if (o === me && !ortak) {
        const h = g.h[i] || 0;
        if (groupOwner(g, s.gr) === me && h < 5)
          alt += `<button class="btn big" ${benim && dikilir(g, me, i) ? A({ t: 'g', x: 'build', i }) : 'disabled'}>${h === 4 ? 'Otel' : 'Ev'} dik (${tl(s.hc)})</button>${benim ? (dikilir(g, me, i) ? '' : `<p class="ipucu">${pl.m < s.hc ? 'Paran yetmiyor.' : 'Önce gruptaki diğer tapulara da ev dik.'}</p>`) : '<p class="ipucu">Sıran gelince dikebilirsin.</p>'}`;
        else if (h < 5)
          alt += `<p class="ipucu">Ev dikmek için ${GRUP[s.gr].map(k => BOARD[k].n).join(', ')} hepsi sende olmalı.</p>`;
        if (!h && benim)
          alt += `<h5>Ortak al, yarı parasını (${tl(s.price / 2)}) öde ve kirayı paylaşın</h5><div class="em-kisi">${others(
            g,
            me,
          )
            .map(
              p =>
                `<button style="--c:${v.col(p)}" ${A({ t: 'g', x: 'part', i, to: p })}><span class="jeton">${v.av(p)}</span><small>${esc(v.name(p))}</small></button>`,
            )
            .join('')}</div>`;
      } else if (ortak === me && benim)
        alt += `<button class="btn danger genis" ${pl.m >= s.price ? A({ t: 'g', x: 'betray', i }) : 'disabled'}>Ortağına ihanet et (${tl(s.price)})</button><p class="ipucu">Tapunun tamamı senin olur.</p>`;
      else if (o !== undefined && o !== me && !ortak && g.pl[o] && !g.pl[o].ghost)
        alt += `<button class="btn genis" ${em({ em: 'iste', i })}>Takas teklif et</button>`;
    }
    return senet(g, v, i, { alt });
  }
  if (!pl) return '';
  const SEK = [
    ['tapu', 'Tapular'],
    ['takas', 'Takas'],
    ['borsa', 'Borsa'],
    ['kart', 'Kartlar'],
    ['olay', 'Olaylar'],
  ];
  let h = `<div class="em-sek" role="tablist">${SEK.map(([k, ad]) => `<button role="tab" aria-selected="${P.sek === k}" class="${P.sek === k ? 'on' : ''}" ${em({ em: 'sek', s: k })}>${ad}${k === 'kart' && pl.cards.length ? `<i>${pl.cards.length}</i>` : ''}</button>`).join('')}</div>`;
  const benimki = ownedBy(g, me);
  if (P.sek === 'tapu') {
    h += `<p class="em-servet">Nakit <b>${tl(pl.m)}</b> Toplam servet <b>${tl(worth(g, me))}</b></p>`;
    h += benimki.length
      ? GRUP.map((grup, gr) => [gr, grup.filter(i => benimki.includes(i))])
          .filter(([, l]) => l.length)
          .map(
            ([gr, l]) =>
              `<div class="em-grup" style="${boya(gr)}">${l
                .map(i => {
                  const d = dikilir(g, me, i);
                  return `<div class="em-tapu"><button ${em({ em: 'kare', i })}><b>${BOARD[i].n}</b><span class="binalar">${evler(g.h[i])}</span><small>Kira ${tl(rentOf(g, i))}${g.co[i] ? ', ortaklı' : g.frozen[i] ? ', hacizli' : ''}</small></button>${benim && d ? `<button class="btn ana sm" ${A({ t: 'g', x: 'build', i })}>${(g.h[i] || 0) === 4 ? 'Otel' : 'Ev'} ${tl(BOARD[i].hc)}</button>` : ''}</div>`;
                })
                .join('')}${
                l.length < GRUP[gr].length
                  ? `<p class="ipucu">Eksik: ${GRUP[gr]
                      .filter(i => !l.includes(i))
                      .map(i => `${BOARD[i].n}${g.own[i] === undefined ? ' (boş)' : ` (${esc(v.name(g.own[i]))})`}`)
                      .join(', ')}</p>`
                  : ''
              }</div>`,
          )
          .join('')
      : '<p class="bos-durum">Henüz tapun yok. Boş bir şehre gelince satın alabilirsin.</p>';
    h += pl.ins
      ? '<p class="ipucu">Deprem sigortan var.</p>'
      : `<button class="btn genis" ${benim && pl.m >= 100 ? A({ t: 'g', x: 'ins' }) : 'disabled'}>Deprem sigortası yaptır (100 ₺)</button>`;
  } else if (P.sek === 'takas') {
    const t = P.takas;
    h += `<h5>Kiminle?</h5>${kisiler(g, v, t?.to, 'takas-kim')}`;
    if (t && g.pl[t.to] && !g.pl[t.to].ghost) {
      const serbest = p => ownedBy(g, p).filter(i => g.own[i] === p && !g.co[i]);
      for (const [s, p] of [
        [t.ver, me],
        [t.al, t.to],
      ])
        for (const i of s) if (!serbest(p).includes(i)) s.delete(i);
      const dolu = t.ver.size || t.al.size || t.gm || t.tm;
      h += `<div class="em-takas"><div><h5>Senden</h5>${tapuSec(g, serbest(me), t.ver, 'ver')}${paraSec(t.gm, 'gm')}</div><div><h5>${esc(v.name(t.to))} oyuncusundan</h5>${tapuSec(g, serbest(t.to), t.al, 'al')}${paraSec(t.tm, 'tm')}</div></div><button class="btn big" data-takas-ac ${benim && dolu && t.gm <= pl.m ? A({ t: 'g', x: 'trade', to: t.to, give: [...t.ver], get: [...t.al], f: { gm: t.gm, tm: t.tm } }) : 'disabled'}>Teklifi gönder</button>${benim ? '' : '<p class="ipucu">Teklif sıran gelince gönderilir.</p>'}`;
    }
  } else if (P.sek === 'borsa') {
    h += STOCKS.map(s => {
      const f = g.sp[s.id],
        fark = Math.round((f / (g.spo[s.id] || f) - 1) * 100),
        n = pl.st[s.id] || 0;
      return `<div class="em-hisse"><span class="em-buyuk">${s.e}</span><span><b>${s.n}</b><small>${tl(f)} <i class="${fark < 0 ? 'dus' : 'cik'}">${fark ? `${fark > 0 ? '▲' : '▼'} %${Math.abs(fark)}` : ''}</i></small></span><button class="btn ghost kare" aria-label="${s.n} sat" ${benim && n ? A({ t: 'g', x: 'stock', s: s.id, n: -1 }) : 'disabled'}>−</button><b class="adet">${n}</b><button class="btn kare" aria-label="${s.n} al" ${benim && pl.m >= f ? A({ t: 'g', x: 'stock', s: s.id, n: 1 }) : 'disabled'}>+</button></div>`;
    }).join('');
    h += `<p class="ipucu">Fiyatlar her tur değişir.${benim ? '' : ' Sıran gelince alıp satabilirsin.'}</p>`;
  } else if (P.sek === 'kart') {
    h += `<div class="em-gorev ${pl.misDone ? 'tamam' : ''}"><small>Gizli görevin</small><b>${pl.mis?.n || ''}</b><span>${pl.misDone ? 'Tamamlandı' : 'Ödülü 500 ₺'}</span></div>`;
    if (pl.free) h += `<div class="em-gorev"><b>Hapisten çıkış kartı</b><span>${pl.free} adet</span></div>`;
    h += pl.cards.length
      ? pl.cards
          .map(
            (k, i) =>
              `<div class="em-sab"><span class="em-buyuk">${SAB[k].e}</span><span><b>${SAB[k].n}</b><small>${SAB[k].d}</small></span><button class="btn ${P.kart === i ? 'ana' : ''} sm" ${benim ? em({ em: 'kart', i }) : 'disabled'}>Kullan</button></div>${
                P.kart === i && benim
                  ? `<h5>Kime?</h5><div class="em-kisi">${others(g, me)
                      .map(
                        p =>
                          `<button style="--c:${v.col(p)}" ${A({ t: 'g', x: 'sab', k, to: p })}><span class="jeton">${v.av(p)}</span><small>${esc(v.name(p))}</small></button>`,
                      )
                      .join('')}</div>`
                  : ''
              }`,
          )
          .join('')
      : '<p class="bos-durum">Sabotaj kartın yok. Şans ve Kader karelerinden çıkabilir.</p>';
  } else h += `<ol class="em-olay">${g.log.map(x => `<li>${esc(x)}</li>`).join('')}</ol>`;
  return h;
}

/* ───── EKRAN ───── */
export function gor(g, v) {
  SON = { g, v };
  if (P.oyun !== g.startAt) Object.assign(P, { oyun: g.startAt, sek: null, kare: null, kart: null, takas: null });
  const me = v.me,
    cur = g.ps[g.ti],
    pl = g.pl[me],
    sag = pl && !pl.ghost,
    benim = !!sag && me === cur && !g.vote && ['roll', 'act'].includes(g.phase);
  const bas = title(null, `Tur ${g.rnd + 1}`);
  if (g.phase === 'son')
    return `${bas}<div class="orta"><h2 class="em-son-bas">${esc(v.name(g.ozet[0].p))} emlak kralı!</h2><div class="card em-ozet"><div class="oz-s oz-b"><span></span><small>Nakit</small><small>Tapu</small><small>Hisse</small><small>Toplam</small></div>${g.ozet
      .map(
        (o, i) =>
          `<div class="oz-s ${o.p === me ? 'ben' : ''}" style="--i:${i}"><span><i class="tav jeton" style="--c:${v.col(o.p)}">${v.av(o.p)}</i>${o.p === me ? 'Sen' : esc(v.name(o.p))}</span>${['nakit', 'tapu', 'hisse'].map(k => `<small>${g.pl[o.p].ghost ? '-' : sayi(Math.round(o[k] + (k === 'tapu' ? o.bina : 0)))}</small>`).join('')}<b>${g.pl[o.p].ghost ? 'İflas' : sayi(o.top)}</b></div>`,
      )
      .join(
        '',
      )}</div></div><div class="alt">${akan(v, 'Sonuçlar', { t: 'g', x: 'bitir' }, g.actAt, 14000, g.ps.includes(me) || v.isHost)}</div>`;

  /* tahta */
  const su = g.pl[cur]?.pos;
  const kareler = BOARD.map((s, i) => {
    const o = g.own[i],
      [r, c] = dik(i),
      [r2, c2] = yatik(i);
    return `<button class="em-k ${s.k} ${o !== undefined ? 'dolu' : ''} ${g.frozen[i] ? 'donuk' : ''} ${i === su && g.phase !== 'yuru' ? 'su' : ''}" data-k="k${i}" ${em({ em: 'kare', i })} style="--r:${r};--s:${c};--r2:${r2};--s2:${c2}${s.k === 'p' ? `;--g:${GC[s.gr]}` : ''}${o !== undefined ? `;--o:${v.col(o)}` : ''}">${
      s.k === 'p'
        ? `<i class="bant">${evler(g.h[i])}</i><b>${s.kisa || s.n}</b><small>${o === undefined ? s.price : tas(v, o) + (g.co[i] ? tas(v, g.co[i]) : '')}</small>`
        : `<span>${s.e}</span><b>${s.n}</b>`
    }</button>`;
  }).join('');
  const canli = alive(g);
  const piyon = canli
    .map(p => {
      const i = g.pl[p].pos,
        l = canli.filter(q => g.pl[q].pos === i),
        k = l.indexOf(p),
        [r, c] = icte(dik(i), 11, 7, k, l.length),
        [r2, c2] = icte(yatik(i), 7, 11, k, l.length);
      return `<span class="em-p ${p === cur ? 'sira' : ''}" data-k="p${p}" data-u="emp${p}" data-p="${p}" style="--c:${v.col(p)};--r:${r};--s:${c};--r2:${r2};--s2:${c2}">${tas(v, p)}</span>`;
    })
    .join('');
  const [d1, d2, hiz] = g.dice || [6, 6, null],
    D = [d1, d2, ...(hiz === null || hiz === undefined ? [] : [hiz > 0 ? 10 + hiz : hiz])];
  const etki = [
    g.ev.kriz && `📉 Kriz ${g.ev.kriz}`,
    g.ev.turizm && `🏖️ Turizm ${g.ev.turizm}`,
    g.law && `🗳️ ${g.law.n} ${g.law.left}`,
  ].filter(Boolean);
  const orta = `<div class="em-orta"><div class="em-ust"><span class="em-kasa" data-yer="kasa">🎰 <b data-say="${g.pot}">${sayi(g.pot)}</b></span><span>${timer(g.endAt)}</span></div><div class="em-zar" data-yer="banka">${zarlar('em', D, g.rollAt || 0)}</div><div class="em-sahne">${sahneKart(g, v) || `<div class="sahne sade" data-k="bek${g.ti}${g.phase}">${tas(v, cur)}<b>${cur === me ? (g.cift ? 'Çift attın, bir daha!' : 'Zar senin') : esc(v.name(cur))}</b></div><i class="uc u-deste-sans"></i><i class="uc u-deste-kader"></i>`}</div>${etki.length ? `<div class="em-etki">${etki.map(e => `<span>${esc(e)}</span>`).join('')}</div>` : ''}</div>`;

  /* alttaki düğmeler */
  let alt = '';
  const varlik = `<button class="btn varlik ${benim ? '' : 'ghost'}" ${em({ em: 'ac' })}>Varlıklar${sag && benim && ownedBy(g, me).some(i => dikilir(g, me, i)) ? '<i></i>' : ''}</button>`;
  const teklif = g.offers.find(o => o.to === me);
  if (teklif && !P.sek && P.kare === null) {
    const liste = (l, m) =>
      [...l.map(i => `<i style="${boya(BOARD[i].gr)}">${BOARD[i].n}</i>`), m ? `<i class="tl">${tl(m)}</i>` : ''].join(
        '',
      ) || '<em>Bir şey yok</em>';
    alt =
      teklif.k === 'part'
        ? `<div class="card ihale"><h4>${esc(v.name(teklif.from))} seni ${BOARD[teklif.i].n} için ortak istiyor</h4><p class="ipucu">${tl(teklif.cost)} ödersin, kirayı paylaşırsınız.</p><div class="grid2"><button class="btn" ${A({ t: 'g', x: 'partAns', id: teklif.id, ok: 0 })}>Reddet</button><button class="btn ana" ${pl.m >= teklif.cost ? A({ t: 'g', x: 'partAns', id: teklif.id, ok: 1 }) : 'disabled'}>Ortak ol</button></div></div>`
        : `<div class="card ihale teklif"><h4>${esc(v.name(teklif.from))} takas istiyor</h4><div class="tk-iki"><div><small>Alacağın</small>${liste(teklif.give, teklif.gm)}</div><div><small>Vereceğin</small>${liste(teklif.get, teklif.tm)}</div></div><div class="grid2"><button class="btn" ${A({ t: 'g', x: 'tradeAns', id: teklif.id, ok: 0 })}>Reddet</button><button class="btn ana" ${pl.m >= teklif.tm ? A({ t: 'g', x: 'tradeAns', id: teklif.id, ok: 1 }) : 'disabled'}>Kabul et</button></div></div>`;
  } else if (g.auc && sag)
    alt =
      g.auc.by === me
        ? '<p class="kz-yazi">En yüksek teklif senin</p>'
        : `<div class="em-artir">${[10, 50, 100]
            .map(
              n =>
                `<button class="btn ${n === 10 ? 'ana' : ''}" ${g.auc.bid + n <= pl.m ? A({ t: 'g', x: 'bid', n }) : 'disabled'}><b>${tl(g.auc.bid + n)}</b><small>+${n}</small></button>`,
            )
            .join('')}</div>`;
  else if (sag && me === cur && !g.vote) {
    if (g.phase === 'roll')
      alt = pl.jail
        ? `<div class="em-artir"><button class="btn" ${A({ t: 'g', x: 'bribe' })}><b>Rüşvet</b><small>30 ₺, riskli</small></button><button class="btn" ${A({ t: 'g', x: 'jailpay' })}><b>${pl.free ? 'Kartla çık' : 'Öde, çık'}</b><small>${pl.free ? 'Ücretsiz' : '50 ₺'}</small></button><button class="btn ana" ${A({ t: 'g', x: 'roll' })}><b>Zar at</b><small>Çift gelirse çık</small></button></div>`
        : `${varlik}<button class="btn big" ${A({ t: 'g', x: 'roll' })}>${g.cift ? 'Bir daha at' : 'Zar at'}</button>`;
    else if (g.phase === 'buy') {
      const s = BOARD[pl.pos];
      alt = `<button class="btn" ${A({ t: 'g', x: 'auction' })}>Açık artır</button><button class="btn big" ${pl.m >= s.price ? A({ t: 'g', x: 'buy' }) : 'disabled'}>${pl.m >= s.price ? `Satın al ${tl(s.price)}` : 'Paran yetmiyor'}</button>`;
    } else if (g.phase === 'act')
      alt = `${varlik}${g.hold ? `<button class="btn big" ${A({ t: 'g', x: 'end' })}>Turu bitir</button>` : akan(v, 'Turu bitir', { t: 'g', x: 'end' }, g.actAt, 7000, true)}`;
  } else if (pl?.ghost)
    alt = pl.gp
      ? `<button class="btn big" ${em({ em: 'hayalet' })}>Hayalet gücünü kullan</button>`
      : '<p class="kz-yazi">Hayaletsin, gücün sonraki tur dolacak</p>';
  if (!alt && sag) alt = varlik;

  /* pencereler */
  let ust = '';
  if (P.sek === 'hayalet' && pl?.ghost && pl.gp)
    ust = `<div class="sheet-bas"><h3>Hayalet gücü</h3><button class="ib" aria-label="Kapat" ${em({ em: 'kapat' })}>✕</button></div>${others(
      g,
      me,
    )
      .map(
        t =>
          `<div class="em-hayalet">${kimlik(v, t)}${t === pl.killer ? '<small>Seni batıran: gücün iki kat</small>' : ''}<div class="grid3">${[
            ['zar', 'Zarı lanetle'],
            ['kart', 'Kötü kart'],
            ['cal', 'Para çal'],
          ]
            .map(([k, ad]) => `<button class="btn sm" ${A({ t: 'g', x: 'ghost', k, to: t })}>${ad}</button>`)
            .join('')}</div></div>`,
      )
      .join('')}`;
  else if (P.kare !== null || (P.sek && P.sek !== 'hayalet')) {
    const ic = pencere(g, v, benim);
    if (ic)
      ust = `<div class="sheet-bas"><h3>${P.kare !== null ? (BOARD[P.kare].k === 'p' ? 'Tapu senedi' : '') : 'Varlıkların'}</h3><button class="ib" aria-label="Kapat" ${em({ em: 'kapat' })}>✕</button></div>${ic}`;
  }
  return `${bas}<div class="orta em"><div class="em-tahta">${kareler}${orta}${piyon}</div></div>${alt ? `<div class="alt em-alt">${alt}</div>` : ''}${ust ? `<div class="modal em-modal" data-geri ${em({ em: 'kapat' })}><div class="sheet em-sheet ${P.kare !== null ? 'dar' : ''}" data-em="ic">${ust}</div></div>` : ''}`;
}

/* ───── DOKUNUŞ VE HAREKET ───── */
const IS = {
  kare: d => (P.kare = +d.i),
  ac(d, send) {
    P.sek = 'tapu';
    P.kare = null;
    // pencere açıkken tur kendiliğinden bitmesin
    if (SON.g.phase === 'act' && SON.g.ps[SON.g.ti] === SON.v.me && !SON.g.hold) send({ t: 'g', x: 'hold' });
  },
  hayalet: () => (P.sek = 'hayalet'),
  kapat() {
    if (P.kare !== null) P.kare = null;
    else P.sek = null;
    P.kart = null;
  },
  sek(d) {
    P.sek = d.s;
    P.kart = null;
  },
  kart: d => (P.kart = P.kart === +d.i ? null : +d.i),
  'takas-kim': d => (P.takas = temizTakas(d.p)),
  iste(d) {
    P.takas = temizTakas(SON.g.own[d.i]);
    P.takas.al.add(+d.i);
    P.kare = null;
    P.sek = 'takas';
  },
  sec(d) {
    const s = P.takas[d.yon],
      i = +d.i;
    s.has(i) ? s.delete(i) : s.add(i);
  },
  para(d) {
    const t = P.takas,
      en = SON.g.pl[d.yon === 'gm' ? SON.v.me : t.to].m;
    t[d.yon] = Math.max(0, Math.min(Math.floor(en / 50) * 50, t[d.yon] + +d.d));
  },
};
const GORULEN = { oyun: 0, yol: 0, para: 0 };
export function bagla(root, v, send, S) {
  const g = S.g;
  if (!root._em) {
    root._em = true;
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-em]');
      if (!b || !SON || !IS[b.dataset.em]) return;
      IS[b.dataset.em](b.dataset, root._emSend);
      yenidenCiz();
    });
  }
  root._emSend = send;
  // takas gönderilince pencere kapanır
  const tg = root.querySelector('[data-takas-ac][data-a]');
  if (tg)
    tg.onclick = () => {
      P.sek = null;
      P.takas = null;
    };
  root
    .querySelectorAll('.em-sab ~ .em-kisi [data-a]')
    .forEach(b => (b.onclick = () => ((P.sek = null), (P.kart = null))));
  root.querySelectorAll('.em-hayalet [data-a]').forEach(b => (b.onclick = () => (P.sek = null)));

  const son = g.para.at(-1)?.n || 0,
    yol = g.yol?.n || 0;
  // piyonların bu çizimdeki yeri: yürüyüş bir sonrakinde tam buradan başlar
  const once = GORULEN.yer;
  GORULEN.yer = Object.fromEntries(
    [...root.querySelectorAll('.em-p')].map(e => [e.dataset.p, [e.offsetLeft, e.offsetTop]]),
  );
  if (GORULEN.oyun !== g.startAt || azHareket() || document.hidden) {
    Object.assign(GORULEN, { oyun: g.startAt, yol, para: son });
    return;
  }
  if (yol > GORULEN.yol) {
    GORULEN.yol = yol;
    yurut(root, g.yol, once?.[g.yol.p]);
  }
  const yeni = g.para.filter(x => x.n > GORULEN.para);
  GORULEN.para = son;
  yeni.slice(-6).forEach((x, i) => paraUcur(root, x.a, x.b, x.m, i * 160));
  if (yeni.length) ses('coin');
}
/** Piyon zar durunca kare kare yürür. once: yürümeden önce durduğu yer */
function yurut(root, y, once) {
  const e = root.querySelector(`[data-u="emp${CSS.escape(y.p)}"]`);
  if (!e) return;
  atla.add(e.dataset.u);
  const n = (y.geri ? y.a - y.b + KARE : y.b - y.a + KARE) % KARE,
    kare = i => root.querySelector(`[data-k="k${i}"]`)?.getBoundingClientRect();
  const son = kare(y.b);
  if (!son || !n) return;
  const yatay = root.querySelector('.em-tahta').clientWidth > root.querySelector('.em-tahta').clientHeight;
  // geçtiği karelerin iç kenarı (piksel)
  const yer = i => {
    const r = kare(i),
      p = yatay ? yatik(i) : dik(i),
      [a, b] = icte(p, yatay ? 7 : 11, yatay ? 11 : 7);
    return [r.left + r.width * (0.5 + b - p[1]), r.top + r.height * (0.5 + a - p[0])];
  };
  // duracağı yer: aynı karede başkası varsa yan yana dizildikleri nokta
  const T = root.querySelector('.em-tahta').getBoundingClientRect(),
    hedef = [T.left + e.offsetLeft, T.top + e.offsetTop];
  const nokta = range(n + 1).map(k => {
    if (k === n) return [0, 0];
    if (!k && once) return [once[0] - e.offsetLeft, once[1] - e.offsetTop];
    const [a, b] = yer((y.a + (y.geri ? -k : k) + KARE) % KARE);
    return [a - hedef[0], b - hedef[1]];
  });
  adimla(e, nokta, { ms: ADIM, bekle: y.bekle, zipla: son.height * 0.35 });
}
