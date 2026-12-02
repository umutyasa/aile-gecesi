// Küçük bir DOM eşitleyici: yeni HTML'i eski DOM'a uygular, değişmeyen düğümlere dokunmaz.
// Böylece animasyonlar sadece gerçekten yeni gelen öğelerde oynar, odak/kaydırma/açık paneller korunur.
// data-k: listelerde öğe kimliği (kart, taş, mesaj). data-persist: hiç dokunulmayan düğüm (çizim tuvali).

const key = n => (n.nodeType === 1 ? n.getAttribute('data-k') : null);
const persist = n => (n.nodeType === 1 ? n.getAttribute('data-persist') : null);

function same(a, b) {
  if (a.nodeType !== b.nodeType) return false;
  if (a.nodeType !== 1) return true;
  return a.tagName === b.tagName && key(a) === key(b) && persist(a) === persist(b);
}

function syncAttrs(from, to) {
  const fa = from.attributes,
    ta = to.attributes;
  for (let i = fa.length - 1; i >= 0; i--) {
    const n = fa[i].name;
    if (n === 'open' && from.tagName === 'DETAILS') continue; // kullanıcının açtığı panel açık kalsın
    if (!to.hasAttribute(n)) from.removeAttribute(n);
  }
  for (let i = 0; i < ta.length; i++) {
    let { name, value } = ta[i];
    if (
      name === 'class' &&
      from.hasAttribute('data-flip') &&
      from.classList.contains('open') &&
      !/\bopen\b/.test(value)
    )
      value += ' open';
    if (from.getAttribute(name) !== value) from.setAttribute(name, value);
  }
  if (from.tagName === 'INPUT' || from.tagName === 'TEXTAREA' || from.tagName === 'SELECT') {
    const focused = document.activeElement === from;
    if (!focused && from.type !== 'file') {
      const v = to.getAttribute('value');
      if (from.tagName === 'SELECT') {
        const opt = to.querySelector('option[selected]');
        if (opt) from.value = opt.value;
      } else if (v !== null && from.value !== v && !from.dataset.keep) from.value = v;
      else if (
        v === null &&
        from.tagName === 'INPUT' &&
        !from.dataset.keep &&
        from.type !== 'checkbox' &&
        from.type !== 'radio' &&
        !from.closest('form')
      )
        from.value = '';
    }
    if (from.type === 'checkbox' || from.type === 'radio') from.checked = to.hasAttribute('checked');
  }
}

function morphNode(from, to) {
  if (persist(from) && persist(from) === persist(to)) return; // tuval gibi düğümler
  if (from.nodeType === 3 || from.nodeType === 8) {
    if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue;
    return;
  }
  syncAttrs(from, to);
  morphChildren(from, to);
}

export function morphChildren(parent, next) {
  const newKids = [...next.childNodes];
  const oldKids = [...parent.childNodes];
  const keyed = newKids.length > 0 && newKids.every(n => n.nodeType !== 1 || key(n)) && newKids.some(n => key(n));
  if (keyed) {
    const pool = new Map();
    oldKids.forEach(n => {
      const k = key(n);
      if (k) {
        if (!pool.has(k)) pool.set(k, []);
        pool.get(k).push(n);
      }
    });
    let ref = parent.firstChild;
    for (const nn of newKids) {
      const k = key(nn);
      let match = k && pool.get(k)?.shift();
      if (match && !same(match, nn)) match = null;
      if (match) morphNode(match, nn);
      else match = nn;
      if (match !== ref) parent.insertBefore(match, ref);
      else ref = ref.nextSibling;
    }
    while (ref) {
      const nx = ref.nextSibling;
      parent.removeChild(ref);
      ref = nx;
    }
    return;
  }
  const n = Math.max(oldKids.length, newKids.length);
  for (let i = 0; i < n; i++) {
    const o = oldKids[i],
      nn = newKids[i];
    if (!nn) {
      parent.removeChild(o);
      continue;
    }
    if (!o) {
      parent.appendChild(nn);
      continue;
    }
    if (same(o, nn)) morphNode(o, nn);
    else parent.replaceChild(nn, o);
  }
}

export function morphHTML(root, html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  morphChildren(root, tpl.content);
}
