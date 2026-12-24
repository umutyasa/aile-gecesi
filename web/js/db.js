// Veri katmanı: gerçek ortamda Firebase, ?yerel ile tek cihazdaki sekmeler arasında test modu.
import { FIREBASE_CONFIG, SEKME, EKRAN, SINAMA } from './config.js';
import { baglan } from '../lib/firebase.js';

const split = p => p.split('/').filter(Boolean);
const SAAT = { '.sv': 'timestamp' };
const clone = v => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
const saatli = v =>
  v && typeof v === 'object'
    ? v['.sv']
      ? Date.now()
      : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, saatli(x)]))
    : v;

// Yerel test modu: sekmeler arası BroadcastChannel ile işlem yayını. Kural denetimi yoktur.
function makeLocal() {
  const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('agdb3') : null;
  let tree = JSON.parse(localStorage.getItem('agdb3') || '{}');
  let synced = false,
    saveT = null,
    pc = 0;
  const subs = new Set(),
    dis = [];
  // diğer sekmelerdeki son hâl gelmeden oda aranmaz
  let hazirla;
  const hazir = new Promise(r => (hazirla = r));
  setTimeout(() => hazirla(), 250);
  const getAt = p => split(p).reduce((n, k) => (n && typeof n === 'object' ? n[k] : undefined), tree);
  const setAt = (p, v) => {
    const ks = split(p),
      yol = [];
    let n = tree;
    for (const k of ks.slice(0, -1)) {
      if (!n[k] || typeof n[k] !== 'object') {
        if (v === null || v === undefined) return;
        n[k] = {};
      }
      yol.push([n, k]);
      n = n[k];
    }
    if (v === null || v === undefined) {
      delete n[ks.at(-1)];
      // Firebase gibi: boşalan dallar da silinir
      for (const [ust, k] of yol.reverse()) if (!Object.keys(ust[k]).length) delete ust[k];
    } else n[ks.at(-1)] = clone(v);
  };
  const notify = () => {
    clearTimeout(saveT);
    saveT = setTimeout(() => localStorage.setItem('agdb3', JSON.stringify(tree)), 300);
    [...subs].forEach(f => f());
  };
  const op = ops => {
    ops = ops.map(([p, v]) => [p, saatli(v)]);
    ops.forEach(([p, v]) => setAt(p, v));
    bc?.postMessage({ ops });
    notify();
  };
  if (bc) {
    bc.onmessage = ({ data }) => {
      if (data.ops) {
        data.ops.forEach(([p, v]) => setAt(p, v));
        notify();
      } else if (data.ask) bc.postMessage({ snap: tree });
      else if (data.snap && !synced) {
        synced = true;
        tree = data.snap;
        notify();
        hazirla();
      }
    };
    bc.postMessage({ ask: 1 });
  }
  addEventListener('pagehide', () => dis.length && op(dis.map(p => [p, null])));
  const kimlik = () => {
    const depo = EKRAN ? sessionStorage : localStorage,
      k = 'kimlik' + (EKRAN ? 'E' : SEKME);
    let u = depo.getItem(k);
    if (!u) depo.setItem(k, (u = crypto.randomUUID().replaceAll('-', '').slice(0, 28)));
    return u;
  };
  return {
    local: true,
    TS: SAAT,
    giris: async () => (await hazir, kimlik()),
    fark: () => 0,
    get: async p => clone(getAt(p)),
    set: async (p, v) => op([[p, v]]),
    update: async (p, o) => op(Object.entries(o).map(([k, v]) => [p + '/' + k, v])),
    push: async (p, v) => {
      const k = Date.now().toString(36) + (pc++).toString(36).padStart(3, '0') + Math.random().toString(36).slice(2, 5);
      op([[p + '/' + k, v]]);
      return k;
    },
    remove: async p => op([[p, null]]),
    on(p, cb) {
      let last;
      const f = () => {
        const s = JSON.stringify(getAt(p) ?? null);
        if (s !== last) {
          last = s;
          cb(JSON.parse(s));
        }
      };
      subs.add(f);
      queueMicrotask(() => subs.has(f) && f());
      return () => subs.delete(f);
    },
    onAdded(p, cb) {
      const seen = new Set();
      const f = () => {
        const o = getAt(p) || {};
        for (const k of Object.keys(o).sort())
          if (!seen.has(k)) {
            seen.add(k);
            cb(k, clone(o[k]));
          }
      };
      subs.add(f);
      queueMicrotask(() => subs.has(f) && f());
      return () => subs.delete(f);
    },
    onDisconnect: async p => void dis.push(p),
    connected: cb => cb(true),
  };
}

export const db = FIREBASE_CONFIG ? baglan(FIREBASE_CONFIG, { oturum: !!EKRAN, ...SINAMA }) : makeLocal();
