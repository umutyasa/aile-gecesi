// Gerçekçi zar: atış fizikle hesaplanır (yerçekimi, sekme, sürtünme, kenara çarpma), sonra oynatılır.
// Sonucu sunucu belirler: atış bittiğinde üstte kalan yüze gelen sayı yazılır, öteki yüzler gerçek zardaki gibi
// (karşılıklı yüzlerin toplamı 7) ona göre dizilir. Kamera atış biterken yukarı kalkar, sonuç üst yüzde net okunur.
// WebGL yoksa aynı yerde hazır zar resmi durur.
import { azHareket } from './hareket.js';
import { ZAR_SURE } from './games/zar.js';

/* ───────── fizik: kenarı 2 birim küp, köşeleri yuvarlak ───────── */
const YR = 0.27, // köşe yuvarlaklığı
  UC = 1 - YR,
  G = 240, // zar ağır çekimde değil, küçük ve sert bir cisim gibi düşer
  DT = 1 / 360,
  EYLEM = 1.5, // 1 / eylemsizlik momenti (kütle 1)
  SEKME = 0.62, // çarpma hızının geri dönen payı; çok yavaş değmede sıfırdır
  TUTMA = 0.24, // çuhanın sürtünmesi
  ARALIK = 2.7; // iki zarın merkezi bundan yakın duramaz
const carp = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nokta = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Dördey → 3x3 (sütunlar: zarın kendi eksenleri) */
function matris([w, x, y, z], M = Array(9)) {
  M[0] = 1 - 2 * (y * y + z * z);
  M[1] = 2 * (x * y + w * z);
  M[2] = 2 * (x * z - w * y);
  M[3] = 2 * (x * y - w * z);
  M[4] = 1 - 2 * (x * x + z * z);
  M[5] = 2 * (y * z + w * x);
  M[6] = 2 * (x * z + w * y);
  M[7] = 2 * (y * z - w * x);
  M[8] = 1 - 2 * (x * x + y * y);
  return M;
}
/** Tohumdan sayı üretir: aynı atış her telefonda aynı görünür */
const uretec = t => () => {
  t = (t + 0x6d2b79f5) | 0;
  let r = Math.imul(t ^ (t >>> 15), 1 | t);
  r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
  return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
};
/** Kenara çarpma: [rx, ry, rz] değen nokta (merkeze göre), (nx, ny) içeri bakan yön */
function kenaraCarp({ v, w }, rx, ry, rz, nx, ny) {
  const vn = (v[0] + w[1] * rz - w[2] * ry) * nx + (v[1] + w[2] * rx - w[0] * rz) * ny;
  if (vn >= 0) return 0;
  const cx = -rz * ny,
    cy = rz * nx,
    cz = rx * ny - ry * nx,
    j = (-1.7 * vn) / (1 + EYLEM * (cx * cx + cy * cy + cz * cz));
  v[0] += nx * j;
  v[1] += ny * j;
  w[0] += EYLEM * cx * j;
  w[1] += EYLEM * cy * j;
  w[2] += EYLEM * cz * j;
  return j;
}
/* Yere aynı anda değen köşeler birlikte çözülür: zar kenarının üstünde döner, düşer, sallanır ve kendiliğinden durur.
   Her köşe için: merkeze göre yeri, varması gereken dikey hız, o ana dek verilen dikey ve yatay itme */
const [TX, TY, TZ, TH, TN, TA, TB] = Array.from({ length: 7 }, () => new Float64Array(8)),
  M = new Float64Array(9);
function yereBas({ v, w }, n) {
  for (let tur = 0; tur < 6; tur++)
    for (let k = 0; k < n; k++) {
      const x = TX[k],
        y = TY[k],
        z = TZ[k],
        yatay = x * x + y * y,
        dik = Math.max(0, TN[k] + (TH[k] - (v[2] + w[0] * y - w[1] * x)) / (1 + EYLEM * yatay)),
        f = dik - TN[k];
      TN[k] = dik;
      v[2] += f;
      w[0] += EYLEM * f * y;
      w[1] -= EYLEM * f * x;
      const c = 1 / (1 + EYLEM * (yatay + z * z));
      let a = TA[k] - (v[0] + w[1] * z - w[2] * y) * c,
        b = TB[k] - (v[1] + w[2] * x - w[0] * z) * c;
      const u = Math.sqrt(a * a + b * b);
      if (u > TUTMA * dik) {
        a *= (TUTMA * dik) / u;
        b *= (TUTMA * dik) / u;
      }
      const da = a - TA[k],
        db = b - TB[k];
      TA[k] = a;
      TB[k] = b;
      v[0] += da;
      v[1] += db;
      w[0] -= EYLEM * z * db;
      w[1] += EYLEM * z * da;
      w[2] += EYLEM * (x * db - y * da);
    }
  let top = 0;
  for (let k = 0; k < n; k++) top += TN[k];
  return top;
}
/** Bir atış: alan yarı ölçüleri [en, boy], yon: zarların geldiği taraf */
function benzet(tohum, adet, [en, boy], yon) {
  const r = uretec(tohum),
    a = (o, s) => o + (r() - 0.5) * 2 * s;
  const Z = Array.from({ length: adet }, (_, i) => {
    const q = [a(0, 1), a(0, 1), a(0, 1), a(0, 1)],
      b = Math.hypot(...q) || 1,
      kay = (i - (adet - 1) / 2) * 2.6,
      alt = yon === 'alt';
    return {
      p: alt
        ? [kay + a(0, 0.5), -boy - 3.4, 4.2 + i * 0.8]
        : [en + 2.5 + i * 0.8, a(-0.2, 0.4) + kay * 0.55, 4.2 + i * 1.3],
      v: alt
        ? [a(0, 5) - kay * 1.8, 22 + boy * 1.6 + a(0, 3), a(-4, 2)]
        : [-22 - en * 1.6 + a(0, 2.5) - i * 2.2, a(1, 11), a(-4, 2)],
      w: alt ? [a(-28, 12), a(0, 12), a(0, 12)] : [a(0, 12), a(-28, 12), a(0, 12)], // gidiş yönünde yuvarlanır
      q: q.map(x => x / b),
      kare: [],
    };
  });
  const vurus = []; // [an, sertlik]: art arda gelen değmeler tek ses olur
  const vur = g => {
    const o = vurus.at(-1);
    if (o && t - o[0] < 0.055) o[1] = Math.max(o[1], g);
    else vurus.push([t, g]);
  };
  let t = 0,
    duran = 0;
  for (let s = 0; t < 2.1 && duran < 7; s++) {
    t = s * DT;
    let sakin = true;
    for (const d of Z) {
      const { p, v, w, q } = d;
      v[2] -= G * DT;
      let sert = 0,
        n = 0;
      const kenarda = Math.abs(p[0]) + 1.6 > en || Math.abs(p[1]) + 1.6 > boy;
      if (p[2] < 1.65 || kenarda) {
        matris(q, M);
        let batan = 0;
        for (let k = 0; k < 8; k++) {
          const x = k & 1 ? UC : -UC,
            y = k & 2 ? UC : -UC,
            z = k & 4 ? UC : -UC,
            cx = M[0] * x + M[3] * y + M[6] * z,
            cy = M[1] * x + M[4] * y + M[7] * z,
            cz = M[2] * x + M[5] * y + M[8] * z,
            ara = p[2] + cz - YR,
            iner = v[2] + w[0] * cy - w[1] * cx;
          if (ara + iner * DT < 0) {
            TX[n] = cx;
            TY[n] = cy;
            TZ[n] = cz - YR;
            TH[n] = iner < -2 ? -SEKME * iner : ara > 0 ? -ara / DT : 0;
            TN[n] = TA[n] = TB[n] = 0;
            n++;
            batan = Math.max(batan, -ara);
          }
          if (!kenarda) continue;
          // dışarıdan gelen zar kenara takılmaz: yalnız dışa doğru giderken çarpar
          const sx = p[0] > 0 ? 1 : -1,
            sy = p[1] > 0 ? 1 : -1;
          if (sx * (p[0] + cx) + YR > en && sx * v[0] > 0)
            sert = Math.max(sert, kenaraCarp(d, cx + sx * YR, cy, cz, -sx, 0));
          if (sy * (p[1] + cy) + YR > boy && sy * v[1] > 0)
            sert = Math.max(sert, kenaraCarp(d, cx, cy + sy * YR, cz, 0, -sy));
        }
        if (n) {
          sert = Math.max(sert, yereBas(d, n));
          p[2] += batan * 0.3;
          for (let i = 0; i < 3; i++) w[i] *= 1 - 0.3 * DT; // çuha dönmeyi hafifçe yavaşlatır
        }
      }
      const [qw, qx, qy, qz] = q,
        a1 = w[0] * DT * 0.5,
        b1 = w[1] * DT * 0.5,
        c1 = w[2] * DT * 0.5;
      q[0] = qw - a1 * qx - b1 * qy - c1 * qz;
      q[1] = qx + a1 * qw + b1 * qz - c1 * qy;
      q[2] = qy + b1 * qw + c1 * qx - a1 * qz;
      q[3] = qz + c1 * qw + a1 * qy - b1 * qx;
      const b = 1 / Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]);
      for (let i = 0; i < 4; i++) q[i] *= b;
      for (let i = 0; i < 3; i++) p[i] += v[i] * DT;
      if (sert > 2.5) vur(Math.min(1, sert / 22));
      if (n < 3 || nokta(v, v) > 0.12 || nokta(w, w) > 0.16) sakin = false;
    }
    // zarlar birbirinin içinden geçmez
    for (let i = 0; i < adet; i++)
      for (let j = 0; j < i; j++) {
        const A = Z[i],
          B = Z[j],
          x = A.p[0] - B.p[0],
          y = A.p[1] - B.p[1],
          z = A.p[2] - B.p[2],
          u = Math.sqrt(x * x + y * y + z * z);
        if (u > ARALIK || !u) continue;
        const n = [x / u, y / u, z / u],
          it = Math.max(0, (nokta(B.v, n) - nokta(A.v, n)) * 0.75);
        for (let k = 0; k < 3; k++) {
          A.v[k] += n[k] * it;
          B.v[k] -= n[k] * it;
          if (k < 2) {
            A.p[k] += n[k] * (ARALIK - u) * 0.12;
            B.p[k] -= n[k] * (ARALIK - u) * 0.12;
          }
        }
        if (it > 3) vur(Math.min(1, it / 16));
      }
    if (s % 3 === 0) for (const d of Z) d.kare.push([...d.p, ...d.q]);
    duran = sakin ? duran + 1 : 0;
  }
  return { Z, vurus, sure: t };
}
/** Duran zarın en üstteki kendi ekseni (0-2) ve yönü */
export function ustEksen(q) {
  const m = matris(q);
  let en = 0;
  for (let i = 1; i < 3; i++) if (Math.abs(m[i * 3 + 2]) > Math.abs(m[en * 3 + 2])) en = i;
  return [en, Math.sign(m[en * 3 + 2]), Math.abs(m[en * 3 + 2])];
}
/** Zarın son kez başka yüze devrildiği an, bütünüyle alana girdiği an, eğik dururken neredeyse dönmediği en uzun süre (sn) */
export function anlar({ kare }, [en, boy]) {
  let son = 0,
    gir = 0,
    art = 0,
    asili = 0;
  for (let k = 4; k < kare.length; k++) {
    const [x, y, , w, i, j, l] = kare[k],
      a = kare[k - 4],
      duz = ustEksen([w, i, j, l])[2];
    if (duz < 0.94) son = k;
    if (Math.abs(x) > en - 0.6 || Math.abs(y) > boy) gir = k;
    // 14 dereceden eğik ve saniyede 5 radyandan yavaş
    art = duz < 0.97 && Math.abs(w * a[3] + i * a[4] + j * a[5] + l * a[6]) > 0.9965 ? art + 1 : 0;
    asili = Math.max(asili, art);
  }
  return [son / 120, gir / 120, asili / 120];
}
/** Birkaç atış denenir; ortada duran, birbirine binmeyen, hemen durmayan ve kenarının üstünde takılmayan seçilir */
export function atis(tohum, adet, alan, yon) {
  let iyi = null;
  for (let i = 0; i < 8 + adet * 4; i++) {
    const s = benzet(tohum + i * 7919, adet, alan, yon);
    let ceza = Math.abs(s.sure - 1.1) * 4;
    s.Z.forEach((d, k) => {
      const [son, gir, asili] = anlar(d, alan);
      ceza +=
        (1 - ustEksen(d.q)[2]) * 200 +
        Math.max(0, d.p[2] - 1.03) * 20 +
        Math.max(0, Math.hypot(d.p[0] / alan[0], d.p[1] / alan[1]) - 0.4) * 5 +
        Math.max(0, 0.7 - son) * 6 +
        Math.max(0, gir - 0.4) * 3 +
        Math.max(0, asili - 0.05) * 15;
      for (let j = 0; j < k; j++)
        ceza += Math.max(0, 2.75 - Math.hypot(d.p[0] - s.Z[j].p[0], d.p[1] - s.Z[j].p[1])) * 9;
    });
    if (!iyi || ceza < iyi.ceza) iyi = Object.assign(s, { ceza });
    if (ceza < 0.6 + adet * 0.5) break;
  }
  // fizik zarı zaten düz bırakır; hesap artığı (derecenin yüzde biri) burada sıfırlanır
  for (const d of iyi.Z) {
    const m = matris(d.q),
      [e, yn] = ustEksen(d.q),
      u = [m[e * 3], m[e * 3 + 1], m[e * 3 + 2]].map(x => x * yn),
      ek = carp(u, [0, 0, 1]),
      w = 1 + u[2],
      b = Math.hypot(w, ...ek),
      [aw, ax, ay, az] = [w, ...ek].map(x => x / b),
      [bw, bx, by, bz] = d.q;
    d.son = [
      ...[d.p[0], d.p[1], 1],
      aw * bw - ax * bx - ay * by - az * bz,
      aw * bx + ax * bw + ay * bz - az * by,
      aw * by - ax * bz + ay * bw + az * bx,
      aw * bz + ax * by - ay * bx + az * bw,
    ];
  }
  return iyi;
}
/** Zarın altı yüzü [+x, -x, +y, -y, +z, -z]: n üstteki eksende, karşılıklılar toplamı 7 */
export function yuzler(n, [e, yn], r) {
  const Y = Array(6).fill(0),
    koy = (v, d) => (Y[d.findIndex(Boolean) * 2 + (d.find(Boolean) > 0 ? 0 : 1)] = v);
  const ust = [0, 0, 0];
  ust[e] = yn;
  const yanlar = [0, 1, 2].filter(i => i !== e).flatMap(i => [1, -1].map(s => [0, 1, 2].map(k => (k === i ? s : 0)))),
    a = yanlar[Math.floor(r() * 4)],
    b = carp(ust, a);
  const ters = d => d.map(x => -x);
  if (n === 'b' || n === 0 || n > 7) {
    // hız zarı: 1, 2, 3, otobüs ve iki boş yüz
    const hepsi = [1, 2, 3, 7, 0, 0],
      kendi = n === 'b' ? 7 : n > 7 ? n - 10 : 0;
    hepsi.splice(hepsi.indexOf(kendi), 1);
    koy(kendi, ust);
    [ters(ust), a, b, ters(a), ters(b)].forEach((d, i) => koy(hepsi[i], d));
    return Y;
  }
  const t = Math.min(n, 7 - n),
    s1 = (t % 3) + 1,
    s2 = (s1 % 3) + 1,
    // 1-2-3 saat yönünün tersine dizilir: üst yüz büyükse yön döner
    c = n === t ? b : ters(b);
  koy(n, ust);
  koy(7 - n, ters(ust));
  koy(s1, a);
  koy(7 - s1, ters(a));
  koy(s2, c);
  koy(7 - s2, ters(c));
  return Y;
}

/** Üst yüzdeki şeklin (otobüs) yukarısı, ekranın yukarısına en yakın çeyrek */
function dikYon(q) {
  const m = matris(q),
    [e] = ustEksen(q),
    y = i => m[((e + i) % 3) * 3 + 1];
  return [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ].reduce((a, b) => (b[0] * y(1) + b[1] * y(2) > a[0] * y(1) + a[1] * y(2) ? b : a));
}

/* ───────── çizim ───────── */
const KENAR = (() => {
  // yuvarlak köşeli küp: her yüz 11x11 ızgara, kenarlarda sık
  const t = [0, 0.18, 0.4, 0.65, 0.88, 1].map(x => -1 + x * YR * 1.0),
    L = [...t, ...t.map(x => -x).reverse()],
    V = [],
    I = [];
  for (let e = 0; e < 3; e++)
    for (const yn of [1, -1]) {
      const bas = V.length / 6;
      for (const a of L)
        for (const b of L) {
          const p = [0, 0, 0];
          p[e] = yn;
          p[(e + 1) % 3] = a;
          p[(e + 2) % 3] = b;
          const ic = p.map(x => Math.max(-1 + YR, Math.min(1 - YR, x))),
            f = p.map((x, i) => x - ic[i]),
            u = Math.hypot(...f) || 1;
          V.push(...ic.map((x, i) => x + (f[i] / u) * YR), ...f.map(x => x / u));
        }
      const n = L.length;
      for (let i = 0; i < n - 1; i++)
        for (let j = 0; j < n - 1; j++) {
          const k = bas + i * n + j;
          I.push(...(yn > 0 ? [k, k + n, k + 1, k + 1, k + n, k + n + 1] : [k, k + 1, k + n, k + 1, k + n + 1, k + n]));
        }
    }
  return { V: new Float32Array(V), I: new Uint16Array(I) };
})();
const ORTAK = `precision highp float;
uniform mat3 M; uniform vec3 P; uniform vec4 K; uniform vec4 E;
vec4 izdusum(vec3 w){ vec3 r=w-vec3(0.,0.,1.); float y=r.y*K.y+r.z*K.x, d=-r.y*K.x+r.z*K.y; float p=1.-d/E.z; return vec4((r.x*E.x+K.z*p),(y*E.y+K.w*p),-d*.03,p); }`;
const KV = `${ORTAK}
attribute vec3 a; attribute vec3 b; varying vec3 o,on,wn,wp;
void main(){ o=a; on=b; wn=M*b; wp=M*a+P; gl_Position=izdusum(wp); }`;
const KF = `precision highp float;
varying vec3 o,on,wn,wp; uniform mat3 M; uniform vec4 K; uniform vec4 E; uniform float F[6]; uniform vec3 R; uniform vec3 B; uniform vec3 Z; uniform vec2 D; uniform vec2 Q;
vec3 yakin(vec3 k, vec2 p, vec2 c){ float d=length(p-c); return d<k.x?vec3(d,c):k; }
vec3 nk(vec2 p, float f){ vec3 k=vec3(9.,0.,0.); float s=.47;
  if(f<.5) return k;
  if(mod(f,2.)>.5) k=yakin(k,p,vec2(0.));
  if(f>1.5){ k=yakin(k,p,vec2(-s,s)); k=yakin(k,p,vec2(s,-s)); }
  if(f>3.5){ k=yakin(k,p,vec2(s,s)); k=yakin(k,p,vec2(-s,-s)); }
  if(f>5.5){ k=yakin(k,p,vec2(-s,0.)); k=yakin(k,p,vec2(s,0.)); }
  return k; }
float kut(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return min(max(q.x,q.y),0.)+length(max(q,0.))-r; }
float oto(vec2 p){ float d=kut(p-vec2(0.,.06),vec2(.58,.36),.12); d=min(d,length(p-vec2(-.3,-.34))-.13); d=min(d,length(p-vec2(.3,-.34))-.13);
  for(int i=0;i<3;i++) d=max(d,-kut(p-vec2(-.33+float(i)*.33,.16),vec2(.12,.12),.03)); return d; }
void main(){
  vec3 q=abs(o); vec3 n=normalize(on); float f; vec2 p; vec3 tx,ty;
  if(q.x>q.y&&q.x>q.z){ f=o.x>0.?F[0]:F[1]; p=o.yz; tx=vec3(0.,1.,0.); ty=vec3(0.,0.,1.); }
  else if(q.y>q.z){ f=o.y>0.?F[2]:F[3]; p=o.zx; tx=vec3(0.,0.,1.); ty=vec3(1.,0.,0.); }
  else { f=o.z>0.?F[4]:F[5]; p=o.xy; tx=vec3(1.,0.,0.); ty=vec3(0.,1.,0.); }
  float aa=E.w, boya; vec3 nc=B;
  if(f>6.5){ boya=smoothstep(aa,-aa,oto(vec2(dot(p,vec2(D.y,-D.x)),dot(p,D)))); }
  else { vec3 k=nk(p,f); float r=f<1.5?.235:.172; boya=smoothstep(r+aa,r-aa,k.x);
    if(f<1.5&&B.x<.5) nc=vec3(.62,.012,.03);
    float ic=smoothstep(r*1.12,r*.9,k.x); vec2 e=(k.yz-p)/r; n=normalize(n+(tx*e.x+ty*e.y)*ic*.85); }
  vec3 N=normalize(M*n), V=vec3(0.,-K.x,K.y);
  vec3 L=normalize(vec3(-.34,.30,.89)), S=normalize(vec3(.55,-.72,.42));
  float yer=clamp(wp.z*.5+N.z*.35+.25,0.,1.), ao=mix(.42,1.,yer);
  float g=max(dot(N,L),0.), dg=max(dot(N,S),0.);
  vec3 alb=mix(R,nc,boya);
  vec3 cev=mix(Z*.55+.05,vec3(.60,.63,.70),clamp(N.z*.5+.5,0.,1.));
  vec3 c=alb*(cev*ao*.60+vec3(1.,.95,.86)*g*.84+vec3(.82,.90,1.)*dg*.30);
  vec3 Y=reflect(-V,N); float l=dot(Y,L); vec3 u=normalize(cross(L,vec3(0.,1.,0.))), w=cross(u,L);
  vec2 s=vec2(dot(Y,u),dot(Y,w))/max(l,.05); float kutu=l>0.?smoothstep(.36,.27,abs(s.x))*smoothstep(.36,.27,abs(s.y)):0.;
  float fr=.045+.955*pow(1.-max(dot(N,V),0.),5.);
  c+=vec3(1.,.98,.93)*kutu*(.10+fr*1.4)*mix(1.,1.8,boya)+cev*fr*.55*ao;
  c=c/(1.+max(max(c.r,c.g),c.b)*.10);
  float gor=smoothstep(0.,Q.y,Q.x-gl_FragCoord.x);
  gl_FragColor=vec4(pow(c,vec3(.4545))*gor,gor);
}`;
const GV = `${ORTAK}
attribute vec3 a; varying vec2 y; void main(){ vec3 w=vec3(P.xy+a.xy*(3.4+P.z*.5)+vec2(.35,-.3)*P.z*.6,0.); y=w.xy; gl_Position=izdusum(w); }`;
const GF = `precision highp float;
varying vec2 y; uniform mat3 M; uniform vec3 P; uniform vec2 Q;
float sd(vec3 p){ vec3 q=abs(p)-.73; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-.27; }
void main(){
  vec3 r=vec3(y,0.)-P, L=normalize(vec3(-.34,.30,.89));
  vec3 ro=r*M, rd=L*M; float t=.06, g=1.;
  for(int i=0;i<16;i++){ float h=sd(ro+rd*t); g=min(g,3.4*h/t); t+=clamp(h,.05,.6); if(g<.02||t>7.) break; }
  g=clamp(g,0.,1.); g=g*g*(3.-2.*g);
  float temas=exp(-max(sd(ro),0.)*2.6);
  float k=1.-(1.-.44*(1.-g))*(1.-.50*temas);
  gl_FragColor=vec4(0.,.01,.0,k*smoothstep(0.,Q.y,Q.x-gl_FragCoord.x));
}`;
const dogrusal = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);

const gl = v => document.documentElement.classList.toggle('zar-gl', v);
class Sahne {
  constructor() {
    this.c = document.createElement('canvas');
    const g = (this.g = this.c.getContext('webgl', { alpha: true, antialias: true, powerPreference: 'low-power' }));
    if (!g) throw new Error('webgl yok');
    this.kur();
    // ekran kartı belleği geri alınınca (uygulama arkaya atılınca olur) yerine hazır resim görünür
    this.c.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      this.kayip = true;
      gl(false);
    });
    this.c.addEventListener('webglcontextrestored', () => {
      this.kayip = false;
      this.kur();
      this.ciz();
      gl(true);
    });
  }
  kur() {
    const g = this.g;
    const prog = (v, f) => {
      const p = g.createProgram();
      for (const [t, k] of [
        [g.VERTEX_SHADER, v],
        [g.FRAGMENT_SHADER, f],
      ]) {
        const s = g.createShader(t);
        g.shaderSource(s, k);
        g.compileShader(s);
        if (!g.getShaderParameter(s, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(s));
        g.attachShader(p, s);
      }
      g.linkProgram(p);
      const u = {};
      for (const a of ['M', 'P', 'K', 'E', 'F', 'R', 'B', 'Z', 'D', 'Q']) u[a] = g.getUniformLocation(p, a);
      return { p, u, a: g.getAttribLocation(p, 'a'), b: g.getAttribLocation(p, 'b') };
    };
    this.kup = prog(KV, KF);
    this.gol = prog(GV, GF);
    const tampon = (t, v) => {
      const b = g.createBuffer();
      g.bindBuffer(t, b);
      g.bufferData(t, v, g.STATIC_DRAW);
      return b;
    };
    this.v = tampon(g.ARRAY_BUFFER, KENAR.V);
    this.i = tampon(g.ELEMENT_ARRAY_BUFFER, KENAR.I);
    this.d = tampon(g.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]));
  }
  /** Yerleşim: kap kutusu ile tuval kutusu arasındaki ilişki (CSS pikseli) */
  olc(kap) {
    const i = kap.querySelector('i'),
      S = Math.max(18, (i?.offsetWidth || 60) * 0.66), // zarın kenarı
      b = this.c.getBoundingClientRect(),
      k = kap.getBoundingClientRect(),
      o = Math.min(devicePixelRatio || 1, 2),
      w = Math.round(b.width * o),
      h = Math.round(b.height * o);
    if (!w || !h) return false;
    if (this.c.width !== w || this.c.height !== h) Object.assign(this.c, { width: w, height: h });
    this.birim = S / 2;
    this.b = b;
    this.kay = [
      ((k.left + k.width / 2 - b.left) / b.width) * 2 - 1,
      1 - ((k.top + k.height / 2 - b.top) / b.height) * 2,
    ];
    this.alan = [Math.max(1.6, k.width / 2 / this.birim - 0.15), Math.max(1.5, k.height / 2 / this.birim / 0.9 - 0.1)];
    this.zemin = dogrusal(kap.dataset.zemin || '#17683f');
    return true;
  }
  /** t: 0-1 kamera kalkışı; P: her zar için [x, y, z, w, x, y, z] */
  ciz(P = this.P, kam = this.kam) {
    Object.assign(this, { P, kam });
    const g = this.g;
    if (!P || this.kayip || g.isContextLost()) return;
    const a = ((50 + 17 * kam) * Math.PI) / 180,
      K = [Math.cos(a), Math.sin(a), ...this.kay],
      u = this.birim * (1 + 0.04 * Math.sin(Math.PI * Math.min(1, kam))),
      E = [(2 * u) / this.b.width, (2 * u) / this.b.height, 30, 0.9 / (u * Math.min(devicePixelRatio || 1, 2))];
    g.viewport(0, 0, this.c.width, this.c.height);
    g.clearColor(0, 0, 0, 0);
    g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    const ortak = (p, z) => {
      g.uniformMatrix3fv(p.u.M, false, matris(z.slice(3)));
      g.uniform3f(p.u.P, z[0], z[1], z[2]);
      g.uniform4f(p.u.K, ...K);
      g.uniform4f(p.u.E, ...E);
      // tuvalin sağ kenarında zar kesilmez, yavaşça belirir
      g.uniform2f(p.u.Q, this.c.width, 1.6 * this.birim * Math.min(devicePixelRatio || 1, 2));
    };
    g.useProgram(this.gol.p);
    g.disable(g.DEPTH_TEST);
    g.enable(g.BLEND);
    g.blendFuncSeparate(g.ZERO, g.ONE_MINUS_SRC_ALPHA, g.ONE, g.ONE_MINUS_SRC_ALPHA);
    g.bindBuffer(g.ARRAY_BUFFER, this.d);
    g.enableVertexAttribArray(this.gol.a);
    g.vertexAttribPointer(this.gol.a, 3, g.FLOAT, false, 0, 0);
    for (const z of P) {
      ortak(this.gol, z);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    }
    g.useProgram(this.kup.p);
    g.disable(g.BLEND);
    g.enable(g.DEPTH_TEST);
    g.enable(g.CULL_FACE);
    g.bindBuffer(g.ARRAY_BUFFER, this.v);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, this.i);
    for (const [k, o] of [
      [this.kup.a, 0],
      [this.kup.b, 12],
    ]) {
      g.enableVertexAttribArray(k);
      g.vertexAttribPointer(k, 3, g.FLOAT, false, 24, o);
    }
    P.forEach((z, i) => {
      ortak(this.kup, z);
      g.uniform1fv(this.kup.u.F, this.Y[i]);
      const hiz = this.hiz[i];
      g.uniform3f(this.kup.u.R, ...(hiz ? [0.72, 0.02, 0.05] : [0.84, 0.79, 0.68]));
      g.uniform3f(this.kup.u.B, ...(hiz ? [0.95, 0.93, 0.88] : [0.012, 0.016, 0.03]));
      g.uniform3f(this.kup.u.Z, ...this.zemin);
      g.uniform2f(this.kup.u.D, ...this.dik[i]);
      g.drawElements(g.TRIANGLES, KENAR.I.length, g.UNSIGNED_SHORT, 0);
    });
    g.disable(g.CULL_FACE);
  }
  /** Zarları gösterir; yeni atışsa yuvarlar, değilse son hâlini çizer */
  goster(kap, L, k, gecen, ses) {
    if (!this.olc(kap)) return;
    const olcu = [this.b.width, this.b.height, this.birim, ...this.kay].map(x => Math.round(x * 50)).join();
    const im = k + '|' + L.join();
    if (im === this.im && olcu === this.olcu) return;
    const yeni = im !== this.im;
    if (!yeni && this.dongu) return; // yuvarlanırken ölçü değişirse bitince düzelir
    Object.assign(this, { im, olcu });
    const tohum = (Math.floor(k / 7) ^ (L.length * 977)) | 0,
      A = atis(tohum, L.length, this.alan, kap.dataset.yon || 'sag'),
      r = uretec(tohum ^ 0x5bd1);
    this.hiz = L.map(n => n === 'b' || n === 0 || n > 7);
    this.Y = L.map((n, i) => yuzler(n, ustEksen(A.Z[i].son.slice(3)), r));
    const son = A.Z.map(d => d.son);
    this.dik = son.map(z => dikYon(z.slice(3)));
    cancelAnimationFrame(this.dongu);
    this.dongu = 0;
    if (!yeni || !k || gecen > ZAR_SURE - 150 || azHareket() || document.hidden) return this.ciz(son, 1);
    const bas = performance.now() - Math.max(0, gecen),
      // zaman neredeyse gerçek hızında akar: zarlar kameradan biraz önce durur
      hizi = Math.max(1, Math.min(1.15, A.sure / ((ZAR_SURE - 200) / 1000)));
    const V = A.vurus;
    let vi = 0,
      cizim = 0;
    const adim = t => {
      cizim++;
      const g = Math.max(0, t - bas), // ilk karenin saati, atışın başından bir an önce olabilir
        s = (g / 1000) * hizi,
        f = Math.min(s * 120, A.Z[0].kare.length - 1.001),
        n = Math.floor(f),
        o = f - n;
      while (vi < V.length && V[vi][0] <= s) ses?.(V[vi++][1]);
      const otur = Math.max(0, Math.min(1, (s - A.sure + 0.05) / 0.05)), // yalnız hesap artığı için: son sallanma fiziğindir
        kam = Math.max(0, Math.min(1, (g - ZAR_SURE * 0.45) / (ZAR_SURE * 0.55)));
      const P = A.Z.map(d => {
        const a = d.kare[n],
          b = d.kare[n + 1] || a,
          isaret = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] < 0 ? -1 : 1;
        const ara = a.map((x, i) => x + ((i > 2 ? isaret : 1) * b[i] - x) * o);
        const is2 = ara[3] * d.son[3] + ara[4] * d.son[4] + ara[5] * d.son[5] + ara[6] * d.son[6] < 0 ? -1 : 1;
        const z = ara.map((x, i) => x + ((i > 2 ? is2 : 1) * d.son[i] - x) * otur * otur * (3 - 2 * otur));
        const u = Math.hypot(z[3], z[4], z[5], z[6]);
        for (let i = 3; i < 7; i++) z[i] /= u;
        return z;
      });
      this.ciz(P, kam * kam * (3 - 2 * kam));
      if (g < ZAR_SURE) this.dongu = requestAnimationFrame(adim);
      else {
        this.dongu = 0;
        this.ciz(son, 1);
        // çok yavaş cihazda sonraki atışlar hazır resimle gösterilir
        if (cizim < 9 && gecen < 100) setTimeout(birak, 1200);
      }
    };
    this.dongu = requestAnimationFrame(adim);
  }
}

const SAHNELER = new Map(),
  SESLENEN = new Map();
let yok = false;
/** WebGL'den vazgeçer: alanlarda hazır zar resimleri kalır */
function birak() {
  yok = true;
  gl(false);
  for (const s of SAHNELER.values()) s.c.remove();
  SAHNELER.clear();
}
/** Ekrandaki zar alanlarını bulur, tuvalini yerleştirir ve yeni atışı oynatır. cal(ad, sertlik): ses */
export function zarlariCiz(root, simdi, cal) {
  const kaplar = [...root.querySelectorAll('[data-zar]')];
  for (const [ad, s] of SAHNELER)
    if (!kaplar.some(k => k.dataset.ad === ad)) {
      cancelAnimationFrame(s.dongu);
      s.c.remove();
      s.im = '';
      s.dongu = 0;
    }
  for (const kap of kaplar) {
    const { ad, at, zar } = kap.dataset,
      k = +at || 0,
      gecen = simdi - k;
    let s = SAHNELER.get(ad);
    if (!s && !yok)
      try {
        SAHNELER.set(ad, (s = new Sahne()));
        gl(true);
      } catch {
        yok = true;
      }
    if (yok) {
      // hazır resimle atış: tek ses
      if (SESLENEN.get(ad) !== k && gecen < 1000) cal('dice');
      SESLENEN.set(ad, k);
      continue;
    }
    const y = kap.querySelector('[data-persist]');
    if (s.c.parentElement !== y) y.appendChild(s.c);
    s.goster(
      kap,
      zar.split(',').map(x => (x === 'b' ? 'b' : +x)),
      k,
      gecen,
      v => cal('zarvur', v),
    );
  }
}
// ekran dönünce tuvalin ölçüsü değişir
let bekleyen = 0;
globalThis.addEventListener?.('resize', () => {
  clearTimeout(bekleyen);
  bekleyen = setTimeout(() => SAHNELER.size && document.dispatchEvent(new CustomEvent('yeniden-ciz')), 200);
});
