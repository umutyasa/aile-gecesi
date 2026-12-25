// Hareket sistemi: ekran yenilenince yer değiştiren parça zıplamaz, eski yerinden yeni yerine gider.
//   data-u="kimlik"      taşınan parça (kart, taş, piyon). Aynı kimlik iki ekranda da varsa kayar ya da uçar.
//   data-nereden="yer"   ilk kez görünen parça buradan gelir. yer: data-yer değeri (oyuncu kimliği, "deste"…)
//   data-topla="yer"     bu işaret yenilenince (data-k değişince) masadan kalkan parçalar oraya toplanır
//   data-say="12"        sayı eski değerinden yenisine sayarak gider (data-once: ilk görünüşteki başlangıç)
import { sayi } from './util.js';

const AZ = 'azhareket';
const sistem = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
export const azHareket = () => {
  const v = localStorage.getItem(AZ);
  return v === null ? !!sistem?.matches : v === '1';
};
export function azHareketAyar(v) {
  localStorage.setItem(AZ, v ? '1' : '0');
  document.documentElement.classList.toggle('az', v);
}
if (sistem) document.documentElement.classList.toggle('az', azHareket()); // oyun kuralları tarayıcısız da çalışır

const EGRI = 'cubic-bezier(.22,.8,.25,1)';
let katman = null;
const kat = () =>
  (katman ||= document.body.appendChild(
    Object.assign(document.createElement('div'), { id: 'ucus', ariaHidden: 'true' }),
  ));
const kutu = e => {
  const r = e.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};
const yer = (root, ad) => {
  const e = ad && root.querySelector(`[data-yer="${CSS.escape(ad)}"]`);
  if (!e) return null;
  const k = kutu(e);
  return k.w ? k : null;
};

/** Parçanın içinde durduğu iki kabın sınıfı ve değişkenleri: kopya, en üst katmanda da aynı görünsün */
const saranlar = e =>
  [e.parentElement?.parentElement, e.parentElement]
    .filter(Boolean)
    .map(x => [x.className, x.getAttribute('style') || '']);
/** Elle bırakıldığı için bir kez uçurulmayacak parçalar */
export const atla = new Set();
/** Çizimden önce: taşınabilir parçaların yeri */
export function olc(root) {
  if (azHareket() || document.hidden) return null;
  const m = new Map();
  for (const e of root.querySelectorAll('[data-u]')) {
    const k = kutu(e);
    if (k.w) m.set(e.dataset.u, { k, ata: e.parentElement, e, kopya: null, saran: null });
  }
  m.topla = root.querySelector('[data-topla]')?.dataset.k;
  // kalkacak parçalar silineceği için görüntüleri şimdiden saklanır
  for (const x of m.values())
    if (x.e.dataset.masa !== undefined) {
      x.kopya = x.e.cloneNode(true);
      x.saran = saranlar(x.e);
    }
  return m;
}

/** Çizimden sonra: yer değiştirenleri eski yerinden getir */
export function oynat(root, m) {
  sayilar(root);
  if (!m) return;
  const gorulen = new Set();
  let sira = 0;
  for (const e of root.querySelectorAll('[data-u]')) {
    const u = e.dataset.u,
      eski = m.get(u);
    gorulen.add(u);
    if (!eski && (!e.dataset.nereden || e._geldi)) continue;
    const y = kutu(e);
    if (!y.w) continue;
    e._geldi = true;
    if (atla.delete(u)) continue;
    if (eski) {
      const dx = eski.k.x - y.x,
        dy = eski.k.y - y.y;
      if (Math.abs(dx) + Math.abs(dy) < 4) continue;
      if (eski.ata === e.parentElement) kay(e, dx, dy);
      else uc(e, eski.k, y);
    } else {
      const n = yer(root, e.dataset.nereden);
      if (n)
        uc(
          e,
          { x: n.x + n.w / 2 - y.w / 2, y: n.y + n.h / 2 - y.h / 2, w: y.w, h: y.h },
          y,
          Math.min(sira++, 14) * 45,
          true,
        );
    }
  }
  const t = root.querySelector('[data-topla]');
  if (t && t.dataset.k !== m.topla) {
    const h = yer(root, t.dataset.topla);
    if (h) for (const [u, x] of m) if (x.kopya && !gorulen.has(u)) topla(x, h);
  }
}
const sure = (dx, dy) => 220 + Math.min(260, Math.hypot(dx, dy) * 0.45);
function kay(e, dx, dy) {
  e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'translate(0,0)' }], {
    duration: sure(dx, dy),
    easing: EGRI,
    composite: 'add',
  });
}
/** Kap sınırına takılmasın diye parça, en üstteki katmanda uçar; gerçeği o sırada görünmez durur */
function uc(e, a, b, bekle = 0, belir = false) {
  const c = kopyaKoy(e.cloneNode(true), e, b, saranlar(e));
  e.classList.add('ucuyor');
  const an = c.animate(
    [
      {
        transform: `translate(${a.x - b.x}px,${a.y - b.y}px) scale(${Math.max(0.3, a.w / b.w)})`,
        opacity: belir ? 0.2 : 1,
      },
      {
        transform: `translate(${(a.x - b.x) * 0.35}px,${(a.y - b.y) * 0.35 - 14}px) scale(1.06)`,
        opacity: 1,
        offset: 0.55,
      },
      { transform: 'none', opacity: 1 },
    ],
    { duration: sure(a.x - b.x, a.y - b.y) + 60, delay: bekle, easing: EGRI, fill: 'backwards' },
  );
  const bit = () => {
    c._dis.remove();
    e.classList.remove('ucuyor');
  };
  an.onfinish = an.oncancel = bit;
  setTimeout(bit, 1800);
}
function kopyaKoy(c, kaynak, b, saran) {
  const st = kaynak.isConnected ? getComputedStyle(kaynak) : null;
  c.removeAttribute('data-u');
  c.removeAttribute('data-a');
  c.classList.remove('ucuyor', 'gidiyor');
  Object.assign(c.style, {
    position: 'fixed',
    left: b.x + 'px',
    top: b.y + 'px',
    width: b.w + 'px',
    height: b.h + 'px',
    margin: 0,
    transform: 'none',
    zIndex: 1,
  });
  if (st) c.style.fontSize = st.fontSize;
  let ic = kat();
  for (const [sinif, stil] of saran || []) {
    const k = document.createElement('div');
    k.className = sinif;
    k.style.cssText = stil + ';display:contents';
    ic.appendChild(k);
    c._dis ||= k;
    ic = k;
  }
  c._dis ||= c;
  ic.appendChild(c);
  return c;
}
function topla(x, h) {
  const c = kopyaKoy(x.kopya, x.e, x.k, x.saran);
  const an = c.animate(
    [
      { transform: 'none', opacity: 1 },
      {
        transform: `translate(${h.x + h.w / 2 - x.k.x - x.k.w / 2}px,${h.y + h.h / 2 - x.k.y - x.k.h / 2}px) scale(.35)`,
        opacity: 0.3,
      },
    ],
    { duration: 380, easing: 'cubic-bezier(.5,0,.75,.6)' },
  );
  an.onfinish = an.oncancel = () => c._dis.remove();
  setTimeout(() => c._dis.remove(), 900);
}

/* ───────── sayaç ───────── */
const deger = new WeakMap();
function sayilar(root) {
  for (const e of root.querySelectorAll('[data-say]')) {
    const yeni = +e.dataset.say,
      d = deger.get(e),
      once = d ? d.v : e.dataset.once === undefined ? yeni : +e.dataset.once;
    if (d?.v === yeni) {
      if (d.simdi !== undefined) e.textContent = d.simdi;
      continue;
    }
    const x = { v: yeni };
    deger.set(e, x);
    if (once === yeni || azHareket() || !Number.isFinite(once)) continue;
    const bas = performance.now() + (d ? 0 : 500),
      T = 650;
    x.simdi = e.textContent = sayi(once);
    const adim = t => {
      if (deger.get(e) !== x || !e.isConnected) return;
      const f = Math.max(0, Math.min(1, (t - bas) / T));
      x.simdi = sayi(Math.round(once + (yeni - once) * (1 - (1 - f) ** 3)));
      e.textContent = x.simdi;
      if (f < 1) requestAnimationFrame(adim);
      else delete x.simdi;
    };
    requestAnimationFrame(adim);
  }
}

/* ───────── dokunma tepkisi ───────── */
let bekleyen = null;
/** Dokunulan parça cevap gelene kadar kalkık durur: hamlenin alındığı anında görünür */
export function gonderildi(e) {
  bekleyen?.classList.remove('gidiyor');
  bekleyen = e;
  e.classList.add('gidiyor');
  setTimeout(() => {
    e.classList.remove('gidiyor');
    if (bekleyen === e) bekleyen = null;
  }, 1500);
}
export function cevapGeldi() {
  bekleyen?.classList.remove('gidiyor');
  bekleyen = null;
}

/* ───────── yürüyüş ve uçan para ───────── */
/** Parçayı noktalar boyunca zıplatarak götürür. Noktalar son yerine göre [x, y]; ilki başlangıç, sonuncusu 0,0 */
export function adimla(e, nokta, { ms = 140, bekle = 0, zipla = 14, adim } = {}) {
  const n = nokta.length - 1;
  if (n < 1) return 0;
  // büyütülmüş piyonda (scale) kayma da büyür: noktalar ona göre küçültülür
  const o = parseFloat(getComputedStyle(e).scale) || 1;
  nokta = nokta.map(([x, y]) => [x / o, y / o]);
  const kf = [];
  nokta.forEach(([x, y], i) => {
    if (i) {
      const [a, b] = nokta[i - 1];
      kf.push({
        offset: (i - 0.5) / n,
        transform: `translate(${(a + x) / 2}px,${(b + y) / 2 - zipla}px) scale(1.12)`,
      });
    }
    kf.push({ offset: i / n, transform: `translate(${x}px,${y}px)` });
  });
  e.style.zIndex = 9;
  e.animate(kf, { duration: ms * n, delay: bekle, fill: 'backwards' }).onfinish = () => (e.style.zIndex = '');
  for (let i = 1; i <= n; i++)
    setTimeout(() => document.dispatchEvent(new CustomEvent('ses', { detail: adim || 'adim' })), bekle + ms * i - 20);
  return bekle + ms * n;
}
/** a yerinden b yerine paralar uçar; alanın üstünde +, verenin üstünde − yazar */
export function paraUcur(root, a, b, m, gec = 0) {
  const A = yer(root, a),
    B = yer(root, b);
  if (!A || !B) return;
  const orta = k => [k.x + k.w / 2, k.y + Math.min(k.h / 2, 24)],
    [ax, ay] = orta(A),
    [bx, by] = orta(B);
  const koy = (cls, x, y, yazi = '') => {
    const e = Object.assign(document.createElement('i'), { className: cls, textContent: yazi });
    Object.assign(e.style, { left: x + 'px', top: y + 'px' });
    kat().appendChild(e);
    return e;
  };
  for (let i = 0; i < Math.min(6, 2 + Math.floor(m / 60)); i++) {
    const e = koy('para', ax, ay),
      sx = (Math.random() - 0.5) * 34,
      sy = (Math.random() - 0.5) * 26;
    e.animate(
      [
        { transform: `translate(${sx}px,${sy}px) scale(.4)`, opacity: 0 },
        { transform: `translate(${sx * 1.4}px,${sy * 1.4 - 12}px) scale(1.1)`, opacity: 1, offset: 0.22 },
        { transform: `translate(${bx - ax}px,${by - ay}px) scale(.75)`, opacity: 1, offset: 0.94 },
        { transform: `translate(${bx - ax}px,${by - ay}px) scale(.3)`, opacity: 0 },
      ],
      { duration: 700, delay: gec + i * 55, easing: 'cubic-bezier(.45,.05,.4,1)', fill: 'both' },
    ).onfinish = () => e.remove();
  }
  const yazi = (k, x, y, t, d) => {
    const e = koy('para-yazi ' + k, x, y, t);
    e.animate(
      [
        { transform: 'translate(-50%,0) scale(.6)', opacity: 0 },
        { transform: 'translate(-50%,14px) scale(1.1)', opacity: 1, offset: 0.18 },
        { transform: 'translate(-50%,16px)', opacity: 1, offset: 0.75 },
        { transform: 'translate(-50%,30px)', opacity: 0 },
      ],
      { duration: 1500, delay: gec + d, fill: 'both' },
    ).onfinish = () => e.remove();
  };
  if (a !== 'kasa' && a !== 'banka') yazi('eksi', ax, ay, '−' + m, 0);
  if (b !== 'kasa' && b !== 'banka') yazi('arti', bx, by, '+' + m, 620);
}
