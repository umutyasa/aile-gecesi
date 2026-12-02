// Sentezlenmiş ses efektleri ve ekran efektleri (dosya gerektirmez)
let ac = null,
  on = localStorage.getItem('ses') !== '0';
export const setSound = v => {
  on = v;
  localStorage.setItem('ses', v ? '1' : '0');
};
export const soundOn = () => on;
const ctx = () => (ac ||= new (window.AudioContext || window.webkitAudioContext)());
function tone(f, d = 0.15, type = 'sine', vol = 0.2, when = 0, slide = 0) {
  const c = ctx(),
    o = c.createOscillator(),
    g = c.createGain(),
    t = c.currentTime + when;
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + d + 0.05);
}
function noise(d = 0.3, vol = 0.25, when = 0, hp = 800) {
  const c = ctx(),
    b = c.createBuffer(1, c.sampleRate * d, c.sampleRate),
    x = b.getChannelData(0);
  for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length);
  const s = c.createBufferSource(),
    f = c.createBiquadFilter(),
    g = c.createGain();
  f.type = 'highpass';
  f.frequency.value = hp;
  s.buffer = b;
  g.gain.value = vol;
  s.connect(f).connect(g).connect(c.destination);
  s.start(c.currentTime + when);
}
const S = {
  ding: () => {
    tone(880, 0.2);
    tone(1320, 0.25, 'sine', 0.15, 0.08);
  },
  buzz: () => tone(140, 0.35, 'square', 0.15),
  tada: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.18, i * 0.09)),
  fanfare: () => [392, 523, 659, 784, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'square', 0.1, i * 0.12)),
  win: () => [660, 880, 990].forEach((f, i) => tone(f, 0.2, 'triangle', 0.18, i * 0.1)),
  boo: () => tone(300, 0.7, 'sawtooth', 0.12, 0, -180),
  boing: () => tone(200, 0.4, 'sine', 0.25, 0, 400),
  drum: () => {
    for (let i = 0; i < 10; i++) noise(0.06, 0.2, i * 0.06, 200);
    tone(80, 0.3, 'sine', 0.4, 0.62);
  },
  join: () => {
    tone(600, 0.1);
    tone(900, 0.12, 'sine', 0.15, 0.08);
  },
  start: () => [440, 554, 659].forEach((f, i) => tone(f, 0.18, 'triangle', 0.15, i * 0.08)),
  spin: () => {
    for (let i = 0; i < 24; i++) tone(500 + (i % 2) * 200, 0.04, 'square', 0.06, i * (0.05 + i * 0.006));
  },
  pop: () => tone(700, 0.08, 'sine', 0.3, 0, 500),
  magic: () => [1200, 1500, 1800, 2200, 2600].forEach((f, i) => tone(f, 0.25, 'sine', 0.08, i * 0.05)),
  boom: () => {
    noise(0.8, 0.5, 0, 60);
    tone(70, 0.6, 'sine', 0.5, 0, -40);
  },
  coin: () => {
    tone(988, 0.08, 'square', 0.1);
    tone(1319, 0.2, 'square', 0.1, 0.08);
  },
  dice: () => {
    for (let i = 0; i < 6; i++) noise(0.04, 0.2, i * 0.05, 1500);
  },
  evil: () => [220, 207, 196, 185].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.1, i * 0.15)),
  siren: () => {
    for (let i = 0; i < 4; i++) tone(i % 2 ? 600 : 800, 0.25, 'sine', 0.15, i * 0.25);
  },
  gavel: () => {
    noise(0.05, 0.4, 0, 300);
    noise(0.05, 0.4, 0.15, 300);
  },
  tick: () => tone(1500, 0.03, 'square', 0.08),
  card: () => noise(0.08, 0.15, 0, 2000),
  tile: () => tone(300, 0.05, 'square', 0.12),
  whoosh: () => noise(0.25, 0.2, 0, 3000),
  build: () => {
    tone(400, 0.06, 'square', 0.1);
    tone(500, 0.06, 'square', 0.1, 0.08);
  },
  jackpot: () => {
    for (let i = 0; i < 12; i++) tone(800 + i * 60, 0.08, 'square', 0.08, i * 0.06);
  },
  alarm: () => {
    for (let i = 0; i < 3; i++) {
      tone(880, 0.15, 'square', 0.1, i * 0.3);
      tone(660, 0.15, 'square', 0.1, i * 0.3 + 0.15);
    }
  },
  ghost: () => tone(500, 1, 'sine', 0.12, 0, -300),
  night: () => [330, 294, 262].forEach((f, i) => tone(f, 0.5, 'sine', 0.12, i * 0.3)),
  rooster: () => tone(700, 0.6, 'sawtooth', 0.1, 0, 500),
  alkis: () => {
    for (let i = 0; i < 30; i++) noise(0.03, 0.15, Math.random() * 1.2, 1200);
  },
  korna: () => {
    tone(400, 0.4, 'square', 0.12);
    tone(500, 0.4, 'square', 0.1);
  },
  gulme: () => {
    for (let i = 0; i < 6; i++) tone(500 - i * 20, 0.1, 'sawtooth', 0.1, i * 0.13, 150);
  },
  davul: () => {
    tone(90, 0.2, 'sine', 0.5);
    tone(90, 0.2, 'sine', 0.5, 0.25);
    noise(0.1, 0.3, 0.5, 2000);
  },
  osuruk: () => tone(110, 0.5, 'sawtooth', 0.2, 0, -50),
};
S.turn = () => {
  tone(660, 0.12, 'triangle', 0.2);
  tone(990, 0.18, 'triangle', 0.18, 0.1);
};

/* arka plan müziği: sakin, döngüsel bir akor dizisi (sentez) */
let mOn = localStorage.getItem('muzik') === '1',
  mTimer = null,
  mStep = 0;
const PROG = [
  [261.6, 329.6, 392],
  [220, 261.6, 329.6],
  [174.6, 220, 261.6],
  [196, 246.9, 293.7],
];
const MEL = [523.3, 587.3, 659.3, 784, 659.3, 587.3, 523.3, 440];
function mtick() {
  if (!on) return;
  const ch = PROG[Math.floor(mStep / 8) % 4];
  if (mStep % 8 === 0) ch.forEach(f => tone(f / 2, 2.6, 'sine', 0.035));
  if (mStep % 2 === 0) tone(ch[(mStep / 2) % 3], 0.35, 'triangle', 0.03);
  if (mStep % 4 === 1 && Math.random() < 0.6) tone(MEL[Math.floor(Math.random() * MEL.length)], 0.4, 'sine', 0.025);
  mStep++;
}
export const musicOn = () => mOn;
export function music(v) {
  mOn = v;
  localStorage.setItem('muzik', v ? '1' : '0');
  clearInterval(mTimer);
  mTimer = null;
  if (v) {
    try {
      ctx().resume?.();
    } catch {}
    mTimer = setInterval(mtick, 330);
  }
}
export function haptic(p) {
  if (localStorage.getItem('vib') !== 'false') navigator.vibrate?.(p);
}

export const SOUNDS = {
  alkis: '👏 Alkış',
  korna: '📯 Korna',
  gulme: '😂 Gülme',
  davul: '🥁 Ba-dum-tss',
  boo: '👎 Yuhh',
  tada: '🎉 Tada',
  boing: '🤪 Boing',
  osuruk: '💨 Pırt',
};
export function play(name) {
  if (!on) return;
  try {
    (S[name] || S.ding)();
  } catch {}
  if (navigator.vibrate && ['boom', 'buzz', 'siren'].includes(name)) navigator.vibrate(120);
}

// ekran efektleri
const layer = () => document.getElementById('fx');
// Aynı efekt üst üste gelirse taşmasın: süreli efektler tekrar başlatılır, parçacıklar sınırlanır.
const busy = {};
export function effect(kind, data) {
  const L = layer();
  if (!L) return;
  const now = Date.now();
  if (['hack', 'flip', 'disco', 'lightning'].includes(kind) && busy[kind] > now) return;
  if (['confetti', 'rain', 'snow'].includes(kind) && L.childElementCount > 160) return;
  busy[kind] = now + ({ hack: 5200, flip: 4200, disco: 4200, lightning: 1000 }[kind] || 0);
  if (kind === 'confetti' || kind === 'rain') {
    const em = kind === 'rain' ? data || '💰' : null;
    for (let i = 0; i < 60; i++) {
      const p = document.createElement('i');
      p.className = em ? 'fx-emoji' : 'fx-conf';
      if (em) p.textContent = em;
      else p.style.background = `hsl(${Math.random() * 360},90%,60%)`;
      p.style.left = Math.random() * 100 + 'vw';
      p.style.animationDelay = Math.random() * 0.8 + 's';
      p.style.animationDuration = 2 + Math.random() * 2 + 's';
      L.appendChild(p);
      setTimeout(() => p.remove(), 5000);
    }
  } else if (kind === 'shake') {
    document.body.classList.add('shake');
    setTimeout(() => document.body.classList.remove('shake'), 800);
    navigator.vibrate?.([80, 40, 80]);
  } else if (kind === 'lightning') {
    const d = document.createElement('div');
    d.className = 'fx-flash';
    L.appendChild(d);
    play('boom');
    setTimeout(() => d.remove(), 900);
  } else if (kind === 'snow') {
    for (let i = 0; i < 50; i++) {
      const p = document.createElement('i');
      p.className = 'fx-emoji snow';
      p.textContent = '❄️';
      p.style.left = Math.random() * 100 + 'vw';
      p.style.animationDelay = Math.random() * 3 + 's';
      p.style.animationDuration = 4 + Math.random() * 3 + 's';
      L.appendChild(p);
      setTimeout(() => p.remove(), 9000);
    }
  } else if (kind === 'hack') {
    const d = document.createElement('div');
    d.className = 'fx-hack';
    d.innerHTML =
      '<pre>' +
      Array.from({ length: 30 }, () => Math.random().toString(2).slice(2)).join('\n') +
      '</pre><b>⚠️ TELEFONUN HACKLENDİ ⚠️</b><small>Tüm fotoğrafların yükleniyor… %87</small>';
    L.appendChild(d);
    play('alarm');
    setTimeout(() => {
      d.querySelector('b').textContent = '😜 ŞAKAAA!';
      d.querySelector('small').textContent = 'Geliştirici seni selamlıyor';
      play('gulme');
    }, 3000);
    setTimeout(() => d.remove(), 5000);
  } else if (kind === 'react') {
    const p = document.createElement('div');
    p.className = 'fx-react';
    p.innerHTML = `${data.e}<small>${data.av || ''}</small>`;
    p.style.left = 10 + Math.random() * 75 + 'vw';
    L.appendChild(p);
    setTimeout(() => p.remove(), 3000);
  } else if (kind === 'disco') {
    document.body.classList.add('disco');
    play('davul');
    setTimeout(() => document.body.classList.remove('disco'), 4000);
  } else if (kind === 'flip') {
    document.body.classList.add('upside');
    setTimeout(() => document.body.classList.remove('upside'), 4000);
  }
}
export const EFFECTS = {
  confetti: '🎊 Konfeti',
  shake: '📳 Sarsıntı',
  lightning: '⚡ Şimşek',
  snow: '❄️ Kar',
  rain: '💰 Para yağmuru',
  hack: '😈 Hack şakası',
  disco: '🪩 Disko',
  flip: '🙃 Ters ekran',
};
