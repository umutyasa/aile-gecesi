// Sentezlenmiş ses motoru: ana kanal (kompresör + oda yankısı), ADSR zarfı, oyun türüne göre müzik.
// Dosya indirmez; her ses kod ile üretilir.
import { resimli } from './emoji.js';
import { esc } from './util.js';
import { konfeti } from './konfeti.js';

let ac = null,
  bus = null,
  on = localStorage.getItem('ses') !== '0';
export const setSound = v => {
  on = v;
  localStorage.setItem('ses', v ? '1' : '0');
};
export const soundOn = () => on;

function ctx() {
  if (ac) return ac;
  ac = new (window.AudioContext || window.webkitAudioContext)();
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 12;
  comp.ratio.value = 4;
  comp.attack.value = 0.004;
  comp.release.value = 0.2;
  const master = ac.createGain();
  master.gain.value = 0.9;
  // kısa oda yankısı: üretilmiş darbe tepkisi
  const len = Math.floor(ac.sampleRate * 1.1),
    ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  const rev = ac.createConvolver();
  rev.buffer = ir;
  const wet = ac.createGain();
  wet.gain.value = 0.22;
  const mus = ac.createGain();
  mus.gain.value = 1;
  rev.connect(wet).connect(master);
  master.connect(comp).connect(ac.destination);
  mus.connect(master);
  bus = { master, rev, mus };
  return ac;
}
const out = (node, send = 0.25, dest) => {
  node.connect(dest || bus.master);
  if (send) {
    const s = ac.createGain();
    s.gain.value = send;
    node.connect(s).connect(bus.rev);
  }
};

/** Zarflı osilatör. o: {type, vol, when, slide, a (atak), det (çift ses), send, dest} */
function tone(f, d = 0.15, type = 'sine', vol = 0.2, when = 0, slide = 0, o = {}) {
  const c = ctx(),
    t = c.currentTime + when,
    g = c.createGain(),
    a = o.a ?? 0.005;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  const oscs = o.det ? [-o.det, o.det] : [0];
  for (const dt of oscs) {
    const s = c.createOscillator();
    s.type = type;
    s.detune.value = dt;
    s.frequency.setValueAtTime(f, t);
    if (slide) s.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    s.connect(g);
    s.start(t);
    s.stop(t + d + 0.05);
  }
  out(g, o.send ?? 0.25, o.dest);
}
let nbuf = null;
function noise(d = 0.3, vol = 0.25, when = 0, hp = 800, o = {}) {
  const c = ctx();
  nbuf ||= (() => {
    const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate),
      x = b.getChannelData(0);
    for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
    return b;
  })();
  const t = c.currentTime + when,
    s = c.createBufferSource(),
    f = c.createBiquadFilter(),
    g = c.createGain();
  f.type = o.bp ? 'bandpass' : 'highpass';
  f.frequency.value = o.bp || hp;
  if (o.q) f.Q.value = o.q;
  s.buffer = nbuf;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(f).connect(g);
  out(g, o.send ?? 0.15, o.dest);
  s.start(t, Math.random() * 1.5, d + 0.05);
}
/** çan sesi: temel + uyumsuz kısmi tonlar */
const bell = (f, d = 0.8, vol = 0.14, when = 0) => {
  tone(f, d, 'sine', vol, when, 0, { send: 0.4 });
  tone(f * 2.76, d * 0.5, 'sine', vol * 0.35, when, 0, { send: 0.4 });
  tone(f * 5.4, d * 0.25, 'sine', vol * 0.15, when, 0, { send: 0.4 });
};
/** tahta tık: taş, zar, pul */
const knock = (f = 1800, vol = 0.3, when = 0) => {
  noise(0.05, vol, when, 0, { bp: f, q: 6, send: 0.2 });
  tone(f / 4.5, 0.06, 'sine', vol * 0.6, when, -40, { send: 0.1 });
};
const chord = (fs, d, type, vol, when = 0, o = {}) => fs.forEach(f => tone(f, d, type, vol, when, 0, o));

const S = {
  ding: () => bell(1046, 0.7, 0.16),
  buzz: () => {
    tone(155, 0.32, 'square', 0.08, 0, -30, { det: 12 });
    tone(110, 0.32, 'sawtooth', 0.06, 0, -20);
  },
  tada: () => {
    [523, 659, 784].forEach((f, i) => tone(f, 0.18, 'triangle', 0.14, i * 0.08));
    chord([523, 659, 784, 1046], 0.9, 'triangle', 0.08, 0.26, { det: 6, send: 0.4 });
  },
  fanfare: () => {
    [392, 392, 523, 659, 784].forEach((f, i) => tone(f, 0.2, 'sawtooth', 0.06, i * 0.11, 0, { det: 8 }));
    chord([523, 659, 784, 1046], 1.1, 'sawtooth', 0.05, 0.6, { det: 10, a: 0.03, send: 0.45 });
    knock(300, 0.3, 0.6);
  },
  win: () => {
    [660, 880, 990, 1320].forEach((f, i) => tone(f, 0.25, 'triangle', 0.14, i * 0.09, 0, { send: 0.35 }));
    bell(1760, 0.6, 0.06, 0.36);
  },
  boo: () => tone(300, 0.75, 'sawtooth', 0.1, 0, -180, { det: 15 }),
  boing: () => tone(180, 0.45, 'sine', 0.25, 0, 420),
  drum: () => {
    for (let i = 0; i < 12; i++) noise(0.07, 0.12 + i * 0.012, i * 0.05, 0, { bp: 900, q: 1.5 });
    tone(70, 0.5, 'sine', 0.45, 0.62, -30);
    noise(0.5, 0.25, 0.62, 4000, { send: 0.5 });
  },
  join: () => {
    tone(587, 0.12, 'sine', 0.16);
    tone(880, 0.22, 'sine', 0.14, 0.08, 0, { send: 0.4 });
  },
  leave: () => {
    tone(880, 0.12, 'sine', 0.12);
    tone(587, 0.22, 'sine', 0.1, 0.08);
  },
  start: () => {
    [440, 554, 659].forEach((f, i) => tone(f, 0.16, 'triangle', 0.13, i * 0.08));
    tone(880, 0.5, 'triangle', 0.12, 0.24, 0, { send: 0.4 });
  },
  spin: () => {
    for (let i = 0; i < 26; i++) knock(2200 - (i % 2) * 500, 0.16, i * (0.045 + i * 0.006));
  },
  pop: () => tone(520, 0.09, 'sine', 0.28, 0, 700, { send: 0.1 }),
  tap: () => tone(1200, 0.025, 'sine', 0.05, 0, -300, { send: 0 }),
  magic: () => [1319, 1568, 1976, 2349, 2637, 3136].forEach((f, i) => bell(f, 0.5, 0.05, i * 0.05)),
  boom: () => {
    noise(1, 0.5, 0, 0, { bp: 120, q: 0.7, send: 0.5 });
    tone(80, 0.8, 'sine', 0.55, 0, -50);
  },
  coin: () => {
    tone(988, 0.07, 'square', 0.07, 0, 0, { send: 0.1 });
    tone(1319, 0.35, 'square', 0.07, 0.07, 0, { send: 0.35 });
  },
  /** zarın masaya her vuruşu; v: sertliği (0-1) */
  zarvur: (v = 0.5) => {
    knock(1250 + Math.random() * 900, 0.07 + 0.3 * v);
    tone(150 + Math.random() * 40, 0.05, 'sine', 0.05 + 0.16 * v, 0, -60, { send: 0.08 });
  },
  dice: () => {
    for (let i = 0; i < 7; i++) knock(1500 + Math.random() * 1200, 0.22 - i * 0.02, i * 0.045 + Math.random() * 0.02);
  },
  evil: () =>
    [220, 207.6, 196, 185].forEach((f, i) => tone(f, 0.4, 'sawtooth', 0.07, i * 0.17, 0, { det: 20, send: 0.5 })),
  siren: () => {
    for (let i = 0; i < 4; i++) tone(i % 2 ? 620 : 820, 0.25, 'triangle', 0.13, i * 0.25, i % 2 ? 200 : -200);
  },
  gavel: () => {
    knock(500, 0.5);
    knock(500, 0.45, 0.16);
  },
  tick: () => knock(3200, 0.12),
  card: () => {
    noise(0.07, 0.22, 0, 0, { bp: 2600, q: 0.8, send: 0.08 });
    noise(0.04, 0.12, 0.02, 0, { bp: 600, q: 1.2, send: 0 });
  },
  shuffle: () => {
    for (let i = 0; i < 14; i++) noise(0.04, 0.12, i * 0.035, 0, { bp: 2400 + Math.random() * 800, q: 1 });
  },
  tile: () => knock(1700, 0.32),
  // masadan toplama: art arda sürtünen kartlar
  take: () => {
    for (let i = 0; i < 4; i++) noise(0.06, 0.14, i * 0.045, 0, { bp: 2300 + i * 350, q: 0.9, send: 0.08 });
    tone(880, 0.22, 'sine', 0.07, 0.17, 0, { send: 0.3 });
  },
  // kart çevirme
  cevir: () => {
    noise(0.05, 0.16, 0, 0, { bp: 3000, q: 0.9, send: 0.05 });
    tone(620, 0.07, 'sine', 0.09, 0.03, 260, { send: 0.1 });
  },
  // kalemle çizme
  cizik: () => {
    noise(0.12, 0.1, 0, 0, { bp: 4200, q: 1.4, send: 0.04 });
    noise(0.1, 0.09, 0.12, 0, { bp: 3600, q: 1.4, send: 0.04 });
  },
  // pulun yuvaya düşmesi ve sekmesi
  dusme: () => {
    knock(1200, 0.34, 0.24);
    knock(1500, 0.14, 0.38);
    knock(1700, 0.06, 0.46);
  },
  // piyon adımı
  adim: () => knock(2100, 0.2),
  su: () => {
    noise(0.4, 0.2, 0, 0, { bp: 700, q: 0.7, send: 0.35 });
    tone(320, 0.2, 'sine', 0.1, 0.03, -170);
  },
  isabet: () => {
    noise(0.35, 0.34, 0, 0, { bp: 380, q: 0.6, send: 0.35 });
    tone(140, 0.3, 'sine', 0.35, 0, -70);
  },
  // taş kâğıt makas: üç sallama
  yumruk: () => [0, 0.27, 0.54].forEach((t, i) => tone(150 + i * 12, 0.12, 'sine', 0.4, t, -50, { send: 0.1 })),
  damga: () => {
    tone(105, 0.22, 'sine', 0.5, 0.45, -40);
    noise(0.08, 0.3, 0.45, 0, { bp: 700, q: 0.8 });
  },
  whoosh: () => noise(0.35, 0.18, 0, 0, { bp: 1800, q: 0.6, send: 0.3 }),
  build: () => {
    knock(900, 0.3);
    knock(1100, 0.3, 0.1);
    tone(784, 0.25, 'triangle', 0.08, 0.18, 0, { send: 0.3 });
  },
  jackpot: () => {
    for (let i = 0; i < 12; i++) tone(800 + i * 70, 0.08, 'square', 0.06, i * 0.055, 0, { send: 0.2 });
    chord([1046, 1319, 1568], 0.8, 'triangle', 0.08, 0.7, { send: 0.5 });
  },
  alarm: () => {
    for (let i = 0; i < 3; i++) {
      tone(880, 0.14, 'square', 0.08, i * 0.3);
      tone(660, 0.14, 'square', 0.08, i * 0.3 + 0.15);
    }
  },
  ghost: () => tone(500, 1.2, 'sine', 0.12, 0, -300, { det: 25, a: 0.2, send: 0.7 }),
  night: () => [330, 294, 262].forEach((f, i) => tone(f, 0.7, 'sine', 0.11, i * 0.32, 0, { a: 0.08, send: 0.6 })),
  rooster: () => tone(700, 0.6, 'sawtooth', 0.09, 0, 500, { det: 10 }),
  alkis: () => {
    for (let i = 0; i < 40; i++)
      noise(0.03, 0.12, Math.random() * 1.4, 0, { bp: 1500 + Math.random() * 1500, q: 1.5, send: 0.3 });
  },
  korna: () => chord([400, 503], 0.45, 'square', 0.08, 0, { det: 6 }),
  gulme: () => {
    for (let i = 0; i < 6; i++) tone(520 - i * 22, 0.11, 'sawtooth', 0.08, i * 0.13, 160);
  },
  davul: () => {
    tone(95, 0.2, 'sine', 0.5, 0, -30);
    tone(95, 0.2, 'sine', 0.5, 0.25, -30);
    noise(0.5, 0.25, 0.5, 5000, { send: 0.5 });
  },
  osuruk: () => tone(110, 0.5, 'sawtooth', 0.18, 0, -50, { det: 30 }),
  turn: () => {
    tone(660, 0.12, 'triangle', 0.16);
    tone(990, 0.3, 'triangle', 0.14, 0.1, 0, { send: 0.4 });
  },
};

/* ---- arka plan müziği: ruh haline göre değişen döngüler ---- */
const n = s => 440 * Math.pow(2, (s - 9) / 12); // 0=C4
const MOODS = {
  // lobi: sakin, majör
  calm: {
    bpm: 84,
    prog: [
      [0, 4, 7],
      [-3, 0, 4],
      [-7, -3, 0],
      [-5, -1, 2],
    ],
    scale: [0, 2, 4, 7, 9, 12],
    pad: 'sine',
    drums: 0,
  },
  // kart masası: caz, yedili akorlar, salınım
  card: {
    bpm: 96,
    prog: [
      [2, 5, 9, 12],
      [7, 11, 14, 17],
      [0, 4, 7, 11],
      [9, 12, 16, 19],
    ],
    scale: [0, 2, 3, 5, 7, 9, 10, 12],
    pad: 'triangle',
    drums: 1,
    swing: 0.18,
  },
  // parti: hızlı, bas ve zil
  party: {
    bpm: 118,
    prog: [
      [0, 4, 7],
      [7, 11, 14],
      [9, 12, 16],
      [5, 9, 12],
    ],
    scale: [0, 2, 4, 7, 9, 12, 14],
    pad: 'triangle',
    drums: 2,
  },
  // gerilim: minör, yavaş
  tense: {
    bpm: 72,
    prog: [
      [-3, 0, 4],
      [-7, -4, 0],
      [-8, -4, -1],
      [-5, -1, 2],
    ],
    scale: [-3, -1, 0, 2, 4, 5, 8],
    pad: 'sawtooth',
    drums: 0,
    low: 1,
  },
  // masa oyunu: halk ezgisi havası
  board: {
    bpm: 104,
    prog: [
      [-3, 0, 4],
      [-5, -1, 2],
      [-7, -3, 0],
      [-8, -4, -1],
    ],
    scale: [-3, -2, 1, 2, 4, 5, 8, 9],
    pad: 'triangle',
    drums: 1,
  },
};
const MOOD_OF = { kart: 'card', parti: 'party', takim: 'party', masa: 'board', duel: 'calm', grup: 'party' };
const TENSE = ['vampir', 'casus', 'yalanci', 'blof', 'patates'];
export const moodFor = (cat, id) => (TENSE.includes(id) ? 'tense' : MOOD_OF[cat] || 'calm');

let mOn = localStorage.getItem('muzik') === '1',
  mTimer = null,
  mStep = 0,
  mood = 'calm';
function mtick() {
  if (!on || document.hidden) return;
  const M = MOODS[mood],
    bar = Math.floor(mStep / 8),
    ch = M.prog[bar % M.prog.length].map(n),
    st = mStep % 8,
    d = { dest: bus.mus };
  const sw = M.swing && st % 2 ? M.swing * (60 / M.bpm / 2) : 0;
  if (st === 0)
    ch.forEach(f =>
      tone(f / 2, (60 / M.bpm) * 4.2, M.pad, M.low ? 0.016 : 0.022, 0, 0, { ...d, a: 0.25, det: 7, send: 0.5 }),
    );
  if (st % 4 === 0) tone(ch[0] / 4, 0.4, 'sine', 0.07, 0, 0, { ...d, send: 0 });
  if (M.drums === 2 && st % 2 === 1) tone(ch[(st >> 1) % ch.length] / 4, 0.18, 'sine', 0.05, sw, 0, { ...d, send: 0 });
  if (st % 2 === 0) tone(ch[(st / 2) % ch.length], 0.3, 'triangle', 0.02, 0, 0, { ...d, send: 0.3 });
  if (st % 3 === 1 && Math.random() < 0.55) {
    const f = n(M.scale[Math.floor(Math.random() * M.scale.length)] + 12);
    tone(f, 0.45, 'sine', 0.018, sw, 0, { ...d, send: 0.5 });
  }
  if (M.drums) {
    if (st % 4 === 0) tone(110, 0.14, 'sine', 0.09, 0, -60, { ...d, send: 0 });
    if (M.drums === 2 && st % 4 === 2) noise(0.1, 0.05, 0, 0, { bp: 1800, q: 0.8, ...d, send: 0.2 });
    if (st % 2 === 1) noise(0.03, 0.025, sw, 7000, { ...d, send: 0 });
  }
  mStep++;
}
function restart() {
  clearInterval(mTimer);
  mTimer = null;
  if (!mOn) return;
  try {
    ctx().resume?.();
  } catch {}
  mTimer = setInterval(mtick, (60 / MOODS[mood].bpm / 2) * 1000);
}
export const musicOn = () => mOn;
export function music(v) {
  mOn = v;
  localStorage.setItem('muzik', v ? '1' : '0');
  restart();
}
/** oyun türüne göre müziğin ruh hali */
export function setMood(m) {
  if (!MOODS[m] || m === mood) return;
  mood = m;
  mStep = 0;
  if (mOn && bus) {
    // yumuşak geçiş
    const g = bus.mus.gain,
      t = ac.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0.0001, t + 0.4);
    g.linearRampToValueAtTime(1, t + 1.2);
  }
  restart();
}

const vibOk = () => localStorage.getItem('vib') !== 'false';
export const titresim = vibOk;
export const titresimAyar = v => localStorage.setItem('vib', !!v);
/** Düğmeye basınca hissedilen çok kısa tık */
export const tik = () => vibOk() && navigator.vibrate?.(8);
export function haptic(p) {
  if (vibOk()) navigator.vibrate?.(p);
}
// sadece büyük anlarda titret; her taş/kart hamlesinde titreşim rahatsız eder
const HAPTIC = {
  boom: [60, 40, 120],
  buzz: 110,
  siren: [80, 60, 80],
  win: [20, 50, 30],
  tada: [20, 50, 30],
  fanfare: [30, 60, 30, 60, 60],
  gavel: [25, 120, 25],
};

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
const last = {};
export function play(name, v) {
  const h = HAPTIC[name];
  if (h && vibOk()) navigator.vibrate?.(h);
  if (!on) return;
  // aynı ses çok kısa arayla üst üste binmesin
  const t = performance.now();
  if (t - (last[name] || 0) < 40) return;
  last[name] = t;
  try {
    ctx().resume?.();
    (S[name] || S.ding)(v);
  } catch {}
}

// ekran efektleri
const layer = () => document.getElementById('fx');
// Aynı efekt üst üste gelirse taşmasın: süreli efektler tekrar başlatılır, parçacıklar sınırlanır.
const busy = {};
export function effect(kind, data) {
  const L = layer();
  if (!L) return;
  const now = Date.now();
  if (['hack', 'flip', 'disco', 'lightning', 'shake'].includes(kind) && busy[kind] > now) return;
  if (['rain', 'snow'].includes(kind) && L.childElementCount > 160) return;
  busy[kind] = now + ({ hack: 5200, flip: 4200, disco: 4200, lightning: 1000, shake: 900 }[kind] || 0);
  if (kind === 'confetti') konfeti(L);
  else if (kind === 'rain') {
    for (let i = 0; i < 40; i++) {
      const p = document.createElement('i');
      p.className = 'fx-emoji';
      p.innerHTML = resimli(esc(data || '💰'));
      p.style.left = Math.random() * 100 + 'vw';
      p.style.animationDelay = Math.random() * 0.8 + 's';
      p.style.animationDuration = 2 + Math.random() * 2 + 's';
      L.appendChild(p);
      setTimeout(() => p.remove(), 5000);
    }
  } else if (kind === 'shake') {
    const d = document.createElement('div');
    d.className = 'fx-sok';
    L.appendChild(d);
    haptic(60);
    setTimeout(() => d.remove(), 900);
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
      p.innerHTML = resimli('❄️');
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
      '</pre><b>TELEFONUN HACKLENDİ</b><small>Tüm fotoğrafların yükleniyor… %87</small>';
    L.appendChild(d);
    play('alarm');
    setTimeout(() => {
      d.querySelector('b').textContent = 'ŞAKAAA!';
      d.querySelector('small').textContent = 'Geliştirici seni selamlıyor';
      play('gulme');
    }, 3000);
    setTimeout(() => d.remove(), 5000);
  } else if (kind === 'react') {
    const p = document.createElement('div');
    p.className = 'fx-react';
    p.innerHTML = resimli(`${esc(data.e)}<small>${esc(data.av || '')}</small>`);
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
  shake: '🚨 Uyarı ışığı',
  lightning: '⚡ Şimşek',
  snow: '❄️ Kar',
  rain: '💰 Para yağmuru',
  hack: '😈 Hack şakası',
  disco: '🪩 Disko',
  flip: '🙃 Ters ekran',
};
