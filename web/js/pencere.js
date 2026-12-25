// Uygulamanın kendi onay ve yazı pencereleri (tarayıcının gri penceresi yerine).
import { esc } from './util.js';
import { play } from './sfx.js';

let acik = null;
export const pencereAcik = () => !!acik;
/** Geri tuşu: açık pencere varsa yalnız onu kapatır */
export function pencereKapat() {
  if (!acik) return false;
  acik(null);
  return true;
}

function ac({ baslik, metin = '', govde = '', evet = 'Tamam', hayir = 'Vazgeç', tehlikeli = false, simge = '' }, oku) {
  acik?.(null);
  return new Promise(coz => {
    const once = document.activeElement;
    const d = document.createElement('div');
    d.className = 'pencere';
    d.innerHTML = `<form class="pencere-kutu" role="alertdialog" aria-modal="true" aria-labelledby="pn-b">
      ${simge ? `<div class="pencere-simge">${simge}</div>` : ''}<h3 id="pn-b">${esc(baslik)}</h3>${metin ? `<p>${esc(metin)}</p>` : ''}${govde}
      <div class="pencere-dugme">${hayir ? `<button type="button" class="btn ghost" data-hayir>${esc(hayir)}</button>` : ''}<button class="btn ${tehlikeli ? 'danger' : 'ana'}">${esc(evet)}</button></div></form>`;
    const bitir = v => {
      if (acik !== bitir) return;
      acik = null;
      d.classList.add('kapaniyor');
      setTimeout(() => d.remove(), 160);
      once?.focus?.({ preventScroll: true });
      coz(v);
    };
    acik = bitir;
    d.addEventListener('click', e => {
      if (e.target === d || e.target.closest('[data-hayir]')) {
        play('tap');
        bitir(null);
      }
    });
    d.addEventListener('keydown', e => e.key === 'Escape' && bitir(null));
    d.firstElementChild.addEventListener('submit', e => {
      e.preventDefault();
      const v = oku ? oku(d) : true;
      if (v === undefined) return;
      play('tap');
      bitir(v);
    });
    document.body.appendChild(d);
    (d.querySelector('input') || d.querySelector('.btn:not(.ghost)')).focus({ preventScroll: true });
  });
}
/** Evet/hayır sorusu */
export const sor = o => ac(o).then(Boolean);
/** 4 haneli oda kodu ister */
export const kodSor = o =>
  ac(
    {
      evet: 'Aç',
      ...o,
      govde:
        '<input class="kod-gir" name="kod" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="4 haneli oda kodu" placeholder="0000">',
    },
    d => {
      const i = d.querySelector('input');
      if (/^\d{4}$/.test(i.value.trim())) return i.value.trim();
      i.classList.remove('salla');
      void i.offsetWidth;
      i.classList.add('salla');
      i.focus();
    },
  );
