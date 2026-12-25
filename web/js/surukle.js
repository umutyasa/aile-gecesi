// Parmakla sürükleme (okey taşı) ve yerinde kayma. Sürüklenen parçanın kopyası parmağı izler.
import { azHareket, atla } from './hareket.js';

let iz = null; // sürerken ekran yenilenebilir; durum burada kalır
let is = null;
/**
 * kap içindeki `sec` parçaları sürüklenir. is: { hedef, dokun(e), birak(e, hedef) → kabul edildi mi, bos(hedef) }
 * Aynı kap için yeniden çağrılınca yalnız işler tazelenir.
 */
export function surukle(kap, sec, isler) {
  is = isler;
  if (kap._sur) return;
  kap._sur = true;
  const bul = (x, y) => document.elementFromPoint(x, y)?.closest(is.hedef);
  const isaretle = h => {
    if (iz.h === h) return;
    iz.h?.classList.remove('uzerinde');
    h?.classList.add('uzerinde');
    iz.h = h;
  };
  const bitir = () => {
    iz.e.style.opacity = '';
    iz.h?.classList.remove('uzerinde');
    iz = null;
  };
  kap.addEventListener('pointerdown', e => {
    const t = e.target.closest(sec);
    if (!t) {
      const h = e.target.closest(is.hedef);
      if (h) is.bos?.(h);
      return;
    }
    if (iz) return;
    e.preventDefault();
    iz = { e: t, id: e.pointerId, x: e.clientX, y: e.clientY, k: null, h: null };
    kap.setPointerCapture(e.pointerId);
  });
  kap.addEventListener('pointermove', e => {
    if (!iz || e.pointerId !== iz.id) return;
    const dx = e.clientX - iz.x,
      dy = e.clientY - iz.y;
    if (!iz.k) {
      if (Math.hypot(dx, dy) < 7) return;
      const r = iz.e.getBoundingClientRect();
      const k = (iz.k = iz.e.cloneNode(true));
      k.classList.add('surunen');
      Object.assign(k.style, {
        position: 'fixed',
        left: r.left + 'px',
        top: r.top + 'px',
        width: r.width + 'px',
        height: r.height + 'px',
        margin: 0,
        zIndex: 70,
        pointerEvents: 'none',
      });
      document.body.appendChild(k);
      iz.e.style.opacity = '.25';
    }
    iz.k.style.transform = `translate(${dx}px,${dy - 18}px) scale(1.16)`;
    isaretle(bul(e.clientX, e.clientY - 12));
  });
  const son = iptal => e => {
    if (!iz || e.pointerId !== iz.id) return;
    const { e: t, k, h } = iz;
    if (!k) {
      bitir();
      if (!iptal) is.dokun(t);
      return;
    }
    const kabul = !iptal && is.birak(t, h);
    const a = k.getBoundingClientRect(),
      b = (kabul && h ? h.querySelector('.atik-yer') || h : t).getBoundingClientRect();
    bitir();
    if (azHareket()) return k.remove();
    t.style.opacity = '0';
    k.style.transform = 'none';
    k.animate(
      [
        {
          transform: `translate(${a.left - parseFloat(k.style.left)}px,${a.top - parseFloat(k.style.top)}px) scale(1.16)`,
        },
        {
          transform: `translate(${b.left + b.width / 2 - parseFloat(k.style.left) - parseFloat(k.style.width) / 2}px,${b.top + b.height / 2 - parseFloat(k.style.top) - parseFloat(k.style.height) / 2}px)`,
        },
      ],
      { duration: 130, easing: 'ease-out', fill: 'forwards' },
    ).onfinish = () => {
      t.style.opacity = '';
      k.remove();
    };
  };
  kap.addEventListener('pointerup', son(false));
  kap.addEventListener('pointercancel', son(true));
}

/** Elemanlar yer değiştirirken kayar: önce ölç, değiştir, eski yerinden getir */
export function kaydir(el, degis, haric) {
  if (azHareket()) return degis();
  const once = new Map(el.map(e => [e, e.getBoundingClientRect()]));
  degis();
  for (const [e, a] of once) {
    if (e === haric || !a.width) continue;
    const b = e.getBoundingClientRect(),
      dx = a.left - b.left,
      dy = a.top - b.top;
    if (Math.abs(dx) + Math.abs(dy) > 2)
      e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], {
        duration: 170,
        easing: 'ease-out',
      });
  }
}
/** Parmakla bırakılan parça yerine zaten vardı: bir sonraki çizimde yeniden uçmasın */
export const atlat = u => atla.add(u);
