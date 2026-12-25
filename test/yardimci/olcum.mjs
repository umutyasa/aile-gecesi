// Sayfanın içinde çalışan ölçümler: taşma, dokunma alanı, yazı boyu, karşıtlık.
export const olc = p =>
  p.evaluate(() => {
    // süren geçişler ölçümü yanıltmasın: sonlu animasyonlar bitmiş sayılır
    for (const x of document.getAnimations())
      try {
        if (x.effect.getComputedTiming().endTime !== Infinity) x.finish();
      } catch {}
    const gorunur = e => {
      const r = e.getBoundingClientRect(),
        s = getComputedStyle(e);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && +s.opacity > 0.05;
    };
    const ad = e =>
      (
        e.tagName.toLowerCase() +
        '.' +
        [...e.classList].slice(0, 2).join('.') +
        ' "' +
        e.textContent.trim().slice(0, 18) +
        '"'
      ).replace(/\s+/g, ' ');
    const kok = document.querySelector('#app');
    const kayar = e => {
      for (let x = e.parentElement; x && x !== document.body; x = x.parentElement)
        if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(x).overflowX)) return true;
      return false;
    };
    const hepsi = [...kok.querySelectorAll('*')].filter(gorunur);
    /* 1. yatay taşma */
    const tasan = hepsi.filter(e => {
      const r = e.getBoundingClientRect();
      return (r.right > innerWidth + 1.5 || r.left < -1.5) && !kayar(e) && !e.closest('svg, .zar');
    });
    /* 2. dikey: oyun alanı kaydırma istiyor mu */
    const dikey = Math.max(0, Math.round(document.documentElement.scrollHeight - innerHeight));
    /* 3. dokunma alanı: tahta ve eldeki taşlar sık dizilir, onlar için sınır daha küçüktür */
    const SIK = '.dama,.bs,.em-tahta,.istaka,.el,.yelpaze,.c4,.harfler,.lgrid,.hazir,.xox,.mem,.okey-masa';
    const dokun = [...kok.querySelectorAll('button:not([disabled]),input,select,[data-a],summary')]
      .filter(gorunur)
      .flatMap(e => {
        const r = e.getBoundingClientRect(),
          en = Math.min(r.width, r.height);
        return en < (e.closest(SIK) ? 26 : 40) ? [`${ad(e)} ${Math.round(r.width)}x${Math.round(r.height)}`] : [];
      });
    /* 4. yazı boyu ve 5. karşıtlık */
    const renk = s => {
      const m = s.match(/rgba?\(([^)]+)\)/) || s.match(/color\(srgb ([^)]+)\)/);
      if (!m) return null;
      const n = m[1].split(/[ ,/]+/).map(Number);
      return s.startsWith('color') ? [n[0] * 255, n[1] * 255, n[2] * 255, n[3] ?? 1] : [n[0], n[1], n[2], n[3] ?? 1];
    };
    const ustune = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3]));
    const isik = c => {
      const [r, g, b] = c.map(x => ((x /= 255) <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const oran = (a, b) => {
      const [x, y] = [isik(a), isik(b)].sort((m, n) => n - m);
      return (x + 0.05) / (y + 0.05);
    };
    const sahne = (() => {
      const d = document.createElement('i');
      document.body.appendChild(d);
      const al = v => ((d.style.color = `var(${v})`), renk(getComputedStyle(d).color));
      const r = [al('--z1'), al('--z2'), al('--z3')];
      d.remove();
      return r;
    })();
    /** Öğenin arkasındaki olası renkler: en yakın dolu zemine kadar üst üste bindirilir */
    const zemin = e => {
      const kat = [];
      let son = sahne.map(c => c.slice(0, 3));
      for (let x = e; x && x !== document.body; x = x.parentElement) {
        const s = getComputedStyle(x),
          g =
            s.backgroundImage === 'none'
              ? []
              : [...s.backgroundImage.matchAll(/(rgba?\([^)]+\)|color\(srgb [^)]+\))/g)]
                  .map(m => renk(m[0]))
                  .filter(Boolean),
          b = renk(s.backgroundColor);
        const dolu = g.filter(c => c[3] > 0.92);
        if (dolu.length) {
          son = dolu.map(c => c.slice(0, 3));
          break;
        }
        // resimli zemin: css'te verilen yedek renk resmin rengidir; verilmemişse ahşap sayılır
        if (/url\(/.test(s.backgroundImage) && !/cuha/.test(s.backgroundImage) && !(b && b[3] > 0.92)) {
          son = [[110, 66, 34]];
          break;
        }
        if (b && b[3] > 0.92) {
          son = [b.slice(0, 3)];
          break;
        }
        if (b && b[3] > 0.02) kat.push(b);
      }
      return son.map(c => kat.reverse().reduce((alt, k) => ustune(k, alt), c));
    };
    const kucuk = new Map(),
      soluk = new Map();
    const w = document.createTreeWalker(kok, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) {
      const t = n.textContent.trim(),
        e = n.parentElement;
      if (
        !t ||
        !gorunur(e) ||
        e.closest('svg,[hidden],option') ||
        /^[\p{Extended_Pictographic}\p{Emoji_Component}\s·–✕✓×+-]+$/u.test(t)
      )
        continue;
      const s = getComputedStyle(e),
        px = parseFloat(s.fontSize);
      if (px < (e.closest('.em-tahta') ? 10 : 11.9)) kucuk.set(ad(e), px.toFixed(1));
      if (e.closest('[disabled],.soluk,.gitti')) continue;
      const c = renk(s.color);
      if (!c) continue;
      let op = 1;
      for (let x = e; x && x !== kok; x = x.parentElement) op *= +getComputedStyle(x).opacity;
      const buyuk = px >= 24 || (px >= 18.5 && +s.fontWeight >= 700);
      const en = Math.min(...zemin(e).map(z => oran(ustune([c[0], c[1], c[2], c[3] * op], z), z)));
      if (en < (buyuk ? 3 : 4.4)) soluk.set(ad(e), en.toFixed(2));
    }
    return {
      yatay: tasan.slice(0, 4).map(ad),
      yatayN: tasan.length,
      dikey,
      dokun: [...new Set(dokun)].slice(0, 8),
      kucuk: [...kucuk].slice(0, 8).map(x => x.join(' ')),
      soluk: [...soluk].slice(0, 10).map(x => x.join(' ')),
    };
  });
