// Firebase Realtime Database'in testler için küçük bir eşi: gerçek SDK buna bağlanır, her okuma ve
// yazma database.rules.json'daki kurallardan geçer. Bağlantı koparma ve saat farkı da denenebilir.
import net from 'node:net';
import { WebSocketServer } from 'ws';
import { createRequire } from 'node:module';
import { kurallar } from '../../araclar/kurallar.mjs';
const targaryen = createRequire(import.meta.url)('targaryen');

const bol = p => String(p).split('/').filter(Boolean);
const oku = (o, ks) => ks.reduce((n, k) => (n && typeof n === 'object' ? n[k] : undefined), o);
const yaz = (o, ks, v) => {
  if (!ks.length) return v ?? null;
  const [k, ...r] = ks;
  const y = o && typeof o === 'object' ? { ...o } : {};
  const a = yaz(y[k], r, v);
  if (a === null || a === undefined || (typeof a === 'object' && !Object.keys(a).length)) delete y[k];
  else y[k] = a;
  return Object.keys(y).length ? y : null;
};
const saatli = (v, t) =>
  v && typeof v === 'object'
    ? v['.sv'] === 'timestamp'
      ? t
      : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, saatli(x, t)]))
    : v;

/** baslangic: veritabanının ilk hâli. saatFarki: sunucu saatinin kayması (ms). hiz: zamanın hızı (sayfalardakiyle aynı olmalı, bkz. hizli) */
export async function rtdb({ baslangic = null, saatFarki = 0, hiz = 1, bas = Date.now(), kural = kurallar } = {}) {
  let veri = baslangic;
  const baglar = new Set();
  const kayit = { yazma: 0, red: [], bayt: 0, inen: 0 };
  const simdi = () => Math.round(bas + (Date.now() - bas) * hiz) + saatFarki;
  const db = (auth, t) => targaryen.database(kural, veri ?? {}, t).as(auth);
  const wss = new WebSocketServer({ port: 0 });
  await new Promise(r => wss.on('listening', r));
  // Her telefona ayrı hat: kesilince gerçek kopma gibi hem soket düşer hem yeni bağlantı kurulamaz
  const hatlar = new Map();

  /** ops: [[yol, değer]] tek seferde. auth 'yonetici' kural denetiminden geçmez. */
  const uygula = (auth, taban, ops) => {
    const t = simdi();
    ops = ops.map(([p, v]) => [bol(taban + '/' + p), saatli(v, t)]);
    if (auth !== 'yonetici') {
      const d = db(auth, t);
      const r =
        ops.length === 1 && taban === ''
          ? d.write('/' + ops[0][0].join('/'), ops[0][1] ?? null, null, t)
          : d.update('/', Object.fromEntries(ops.map(([k, v]) => [k.join('/'), v ?? null])), t);
      if (!r.allowed) return false;
    }
    const once = veri;
    for (const [k, v] of ops) veri = yaz(veri, k, v);
    kayit.yazma++;
    for (const b of baglar) {
      for (const [yol, ks] of b.dinle) {
        for (const [k] of ops) {
          const icinde = ks.every((x, i) => k[i] === x),
            ustte = k.every((x, i) => ks[i] === x);
          if (icinde) b.yolla({ t: 'd', d: { a: 'd', b: { p: k.join('/'), d: oku(veri, k) ?? null } } });
          else if (ustte && oku(once, ks) !== oku(veri, ks))
            b.yolla({ t: 'd', d: { a: 'd', b: { p: yol, d: oku(veri, ks) ?? null } } });
        }
        // yetkisi düşen dinleyici kapatılır (gerçek sunucu gibi)
        if (
          ops.some(
            ([k]) => k.some(x => ['uye', 'ev', 'gelistirici', 'pin', 'eskiKapali'].includes(x)) || k.length < 5,
          ) &&
          !db(b.auth, t).read('/' + yol).allowed
        ) {
          b.dinle.delete(yol);
          b.yolla({ t: 'd', d: { a: 'c', b: { p: yol, q: '' } } });
        }
      }
    }
    return true;
  };

  wss.on('connection', ws => {
    const b = { ws, auth: null, dinle: new Map(), kopunca: [], parca: null };
    b.yolla = m => {
      if (ws.readyState !== 1) return;
      const s = JSON.stringify(m);
      kayit.inen += s.length;
      ws.send(s);
    };
    baglar.add(b);
    b.yolla({
      t: 'c',
      d: {
        t: 'h',
        d: { ts: simdi(), v: '5', h: 'localhost:' + wss.address().port, s: Math.random().toString(36).slice(2) },
      },
    });
    const cevap = (r, s, d) => b.yolla({ t: 'd', d: { r, b: { s, d: d ?? {} } } });
    ws.on('message', x => {
      x = String(x);
      kayit.bayt += x.length;
      if (b.parca) {
        b.parca.s += x;
        if (--b.parca.n) return;
        x = b.parca.s;
        b.parca = null;
      } else if (x.length <= 6 && /^\d+$/.test(x)) {
        if (+x > 0) b.parca = { n: +x, s: '' };
        return;
      }
      const m = JSON.parse(x);
      if (m.t !== 'd') return;
      const { r, a, b: q } = m.d;
      if (a === 'auth' || a === 'gauth') {
        const govde = JSON.parse(Buffer.from(q.cred.split('.')[1], 'base64url').toString());
        const uid = govde.sub || govde.user_id;
        b.auth = { uid };
        return cevap(r, 'ok', { auth: b.auth });
      }
      if (a === 'unauth') return ((b.auth = null), cevap(r, 'ok'));
      const yol = bol(q?.p).join('/');
      if (a === 'q' || a === 'g') {
        if (!db(b.auth, simdi()).read('/' + yol).allowed) {
          kayit.red.push(`${b.auth?.uid} oku ${yol}`);
          return cevap(r, 'permission_denied', 'Permission denied');
        }
        const d = oku(veri, bol(yol)) ?? null;
        if (a === 'g') return cevap(r, 'ok', d);
        b.dinle.set(yol, bol(yol));
        b.yolla({ t: 'd', d: { a: 'd', b: { p: yol, d } } });
        return cevap(r, 'ok');
      }
      if (a === 'n') return (b.dinle.delete(yol), cevap(r, 'ok'));
      if (a === 'p' || a === 'm') {
        const ok = a === 'p' ? uygula(b.auth, '', [[yol, q.d]]) : uygula(b.auth, yol, Object.entries(q.d));
        if (!ok)
          kayit.red.push(
            `${b.auth?.uid} ${a === 'p' ? 'yaz' : 'güncelle'} ${yol} ${a === 'm' ? Object.keys(q.d) : JSON.stringify(q.d)?.slice(0, 90)}`,
          );
        return ok ? cevap(r, 'ok') : cevap(r, 'permission_denied', 'Permission denied');
      }
      if (a === 'o' || a === 'om') return (b.kopunca.push([yol, q.d]), cevap(r, 'ok'));
      if (a === 'oc') return ((b.kopunca = b.kopunca.filter(([p]) => p !== yol)), cevap(r, 'ok'));
      cevap(r, 'ok'); // istatistik vb.
    });
    ws.on('close', () => {
      baglar.delete(b);
      for (const [p, v] of b.kopunca) uygula(b.auth, '', [[p, v]]) || kayit.red.push(`${b.auth?.uid} kopunca ${p}`);
    });
    ws.on('error', () => {});
  });
  return {
    adres: 'localhost:' + wss.address().port,
    kayit,
    oku: p => oku(veri, bol(p)),
    yaz: (p, v) => uygula('yonetici', '', [[p, v]]),
    /** Bir telefonun kendi hattı (adres). Aynı adla aynı hat döner. */
    async hat(ad) {
      if (!hatlar.has(ad)) {
        const h = { soketler: new Set(), kapali: 0 };
        h.srv = net.createServer(c => {
          if (h.kapali > Date.now()) return c.destroy();
          const u = net.connect(wss.address().port, '127.0.0.1');
          for (const x of [c, u]) {
            h.soketler.add(x);
            x.on('error', () => {});
            x.on('close', () => (h.soketler.delete(x), c.destroy(), u.destroy()));
          }
          c.pipe(u).pipe(c);
        });
        await new Promise(r => h.srv.listen(0, r));
        hatlar.set(ad, h);
      }
      return 'localhost:' + hatlar.get(ad).srv.address().port;
    },
    /** Hattı keser; ms boyunca geri bağlanamaz */
    kopar(ad, ms = 0) {
      const h = hatlar.get(ad);
      h.kapali = Date.now() + ms;
      h.soketler.forEach(x => x.destroy());
    },
    baglilar: () => [...baglar].map(b => b.auth?.uid),
    kapat() {
      hatlar.forEach(h => (h.soketler.forEach(x => x.destroy()), h.srv.close()));
      baglar.forEach(b => b.ws.terminate());
      return new Promise(r => wss.close(r));
    },
  };
}
