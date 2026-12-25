// Hareket sistemi: ekran yenilenince yer değiştiren parça zıplamaz, eski yerinden yeni yerine gider.
//   data-u="kimlik"      taşınan parça (kart, taş, piyon). Aynı kimlik iki ekranda da varsa kayar ya da uçar.
//   data-nereden="yer"   ilk kez görünen parça buradan gelir. yer: data-yer değeri (oyuncu kimliği, "deste"…)
//   data-topla="yer"     bu işaret yenilenince (data-k değişince) masadan kalkan parçalar oraya toplanır
//   data-say="12"        sayı eski değerinden yenisine sayarak gider (data-once: ilk görünüşteki başlangıç)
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

/** Elle bırakıldığı için bir kez uçurulmayacak parçalar */
export const atla = new Set();
/** Çizimden önce: taşınabilir parçaların yeri */
export function olc(root) {
  if (azHareket() || document.hidden) return null;
  const m = new Map();
  for (const e of root.querySelectorAll('[data-u]')) {
    const k = kutu(e);
    if (k.w) m.set(e.dataset.u, { k, ata: e.parentElement, e, kopya: null });
  }
  m.topla = root.querySelector('[data-topla]')?.dataset.k;
  // kalkacak parçalar silineceği için görüntüleri şimdiden saklanır
  for (const x of m.values()) if (x.e.dataset.masa !== undefined) x.kopya = x.e.cloneNode(true);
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
  const c = kopyaKoy(e.cloneNode(true), e, b);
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
    c.remove();
    e.classList.remove('ucuyor');
  };
  an.onfinish = an.oncancel = bit;
  setTimeout(bit, 1800);
}
function kopyaKoy(c, kaynak, b) {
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
  kat().appendChild(c);
  return c;
}
function topla(x, h) {
  const c = kopyaKoy(x.kopya, x.e, x.k);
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
  an.onfinish = an.oncancel = () => c.remove();
  setTimeout(() => c.remove(), 900);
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
    x.simdi = e.textContent = once;
    const adim = t => {
      if (deger.get(e) !== x || !e.isConnected) return;
      const f = Math.max(0, Math.min(1, (t - bas) / T));
      x.simdi = Math.round(once + (yeni - once) * (1 - (1 - f) ** 3));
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
