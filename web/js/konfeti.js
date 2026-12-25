// Konfeti: iki alt köşeden fışkıran, havada taklalar atarak süzülen kâğıt parçaları. Tek tuvalde çizilir, bitince kalkar.
const RENK = ['#ff5d73', '#ffb020', '#3ddc84', '#4aa8ff', '#b06cff', '#ff7ad9', '#ffe08a', '#f7f2e4'];
const rast = (a, b) => a + Math.random() * (b - a);
let tuval = null,
  parca = [],
  son = 0;

function at(w, h, n) {
  for (let i = 0; i < n; i++) {
    const sol = i % 2 === 0,
      hiz = rast(0.75, 1.35) * Math.sqrt(h) * 54,
      aci = rast(-1.45, -0.95);
    parca.push({
      x: sol ? -10 : w + 10,
      y: h * 0.86,
      vx: Math.cos(aci) * hiz * (sol ? 1 : -1) * rast(0.5, 1.25),
      vy: Math.sin(aci) * hiz,
      en: rast(6, 11),
      boy: rast(9, 16),
      don: rast(0, 6.3),
      vdon: rast(-6, 6),
      takla: rast(0, 6.3),
      vtakla: rast(5, 13),
      sal: rast(0, 6.3),
      renk: RENK[Math.floor(Math.random() * RENK.length)],
      yuvarlak: Math.random() < 0.25,
    });
  }
}
function adim(t) {
  if (!tuval) return;
  const c = tuval.getContext('2d'),
    w = innerWidth,
    h = innerHeight,
    o = tuval.width / w,
    dt = Math.min(0.034, (t - son) / 1000 || 0.016);
  son = t;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, tuval.width, tuval.height);
  parca = parca.filter(p => p.y < h + 30);
  for (const p of parca) {
    // hava kâğıdı frenler: önce hızla yavaşlar, sonra sallanarak iner
    const fren = Math.exp(-dt * 1.9);
    p.vx *= fren;
    p.vy = p.vy * fren + 620 * dt;
    p.vy = Math.min(p.vy, 230);
    p.sal += dt * 3.2;
    p.x += (p.vx + Math.sin(p.sal) * 46) * dt;
    p.y += p.vy * dt;
    p.don += p.vdon * dt;
    p.takla += p.vtakla * dt;
    const k = Math.cos(p.takla);
    c.setTransform(
      o * Math.cos(p.don),
      o * Math.sin(p.don),
      -o * Math.sin(p.don) * k,
      o * Math.cos(p.don) * k,
      p.x * o,
      p.y * o,
    );
    c.fillStyle = p.renk;
    if (p.yuvarlak) {
      c.beginPath();
      c.arc(0, 0, p.en * 0.55, 0, 6.3);
      c.fill();
    } else c.fillRect(-p.en / 2, -p.boy / 2, p.en, p.boy);
    // arka yüz gölgede kalır
    c.fillStyle = k > 0 ? `rgba(255,255,255,${0.28 * k})` : `rgba(0,0,0,${-0.34 * k})`;
    if (p.yuvarlak) c.fill();
    else c.fillRect(-p.en / 2, -p.boy / 2, p.en, p.boy);
  }
  if (parca.length) requestAnimationFrame(adim);
  else {
    tuval.remove();
    tuval = null;
  }
}
export function konfeti(yer) {
  if (parca.length > 200) return;
  const w = innerWidth,
    h = innerHeight,
    n = w < 700 ? 64 : 110;
  at(w, h, n);
  setTimeout(() => tuval && at(w, h, Math.round(n * 0.6)), 380);
  if (tuval) return;
  const o = Math.min(devicePixelRatio || 1, 1.5);
  tuval = Object.assign(document.createElement('canvas'), { width: w * o, height: h * o, className: 'konfeti' });
  yer.appendChild(tuval);
  son = performance.now();
  requestAnimationFrame(adim);
}
