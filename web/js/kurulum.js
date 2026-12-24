// Sunucu kurulumu: kuralları kopyalar, sonra girişin ve kuralların gerçekten çalıştığını bağlanarak denetler.
import { db } from './db.js';
import { ORTAM } from './config.js';

const el = id => document.getElementById(id);
const izinYok = e => /permission/i.test(String(e?.message || e));
const sureli = p => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('süre doldu')), 12000))]);

const getir = () =>
  fetch('kurallar.json').then(r => (r.ok ? r.text() : Promise.reject(new Error('kurallar inmedi: ' + r.status))));
let indirme = getir();
indirme.catch(() => {}); // hata, düğmeye basınca gösterilir
el('kopyala').onclick = async () => {
  const b = el('kopyala');
  let kurallar;
  try {
    kurallar = await indirme;
  } catch {
    indirme = getir();
    indirme.catch(() => {});
    b.textContent = 'İnmedi, tekrar bas';
    return;
  }
  try {
    await navigator.clipboard.writeText(kurallar);
  } catch {
    const x = Object.assign(document.createElement('textarea'), { value: kurallar });
    document.body.appendChild(x).select();
    document.execCommand('copy');
    x.remove();
  }
  b.textContent = 'Kopyalandı ✓';
  setTimeout(() => (b.textContent = 'Kuralları kopyala'), 3000);
};

const satir = (ok, yazi) => {
  const d = document.createElement('div');
  d.append(Object.assign(document.createElement('b'), { textContent: ok ? '✅' : '❌' }), yazi);
  el('sonuc').append(d);
  return ok;
};
el('denetle').onclick = async () => {
  const b = el('denetle');
  b.disabled = true;
  el('sonuc').replaceChildren();
  try {
    try {
      await sureli(db.giris());
      satir(true, 'Anonim giriş açık');
    } catch (e) {
      const kapali = /restricted-operation|operation-not-allowed|configuration-not-found/.test(String(e?.code || e));
      return satir(
        false,
        kapali ? 'Anonim giriş kapalı. 1. adımı yap.' : 'Bağlanılamadı. İnterneti denetleyip tekrar bas.',
      );
    }
    // yeni kurallarda bu adres herkese okunur, eskilerde kapalıdır
    const yeni = await sureli(db.get('ag/kural1')).then(
      () => true,
      e => !izinYok(e) && Promise.reject(e),
    );
    if (!satir(yeni, yeni ? 'Yeni kurallar yürürlükte' : 'Yeni kurallar henüz yok. 2. adımı yap.')) return;
    const kapali = await sureli(db.get(`ag/${ORTAM}/oda`)).then(() => false, izinYok);
    satir(kapali, kapali ? 'Odalar yabancılara kapalı' : 'Oda listesi açık görünüyor');
    const eski = await sureli(db.get('config/events')).then(
      () => true,
      () => false,
    );
    satir(true, eski ? 'Şu anki uygulama etkilenmedi' : 'Eski sürüm kapatılmış');
  } catch {
    satir(false, 'Denetim yarım kaldı. İnterneti denetleyip tekrar bas.');
  } finally {
    b.disabled = false;
  }
};
