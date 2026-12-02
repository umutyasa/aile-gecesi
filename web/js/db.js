import { FIREBASE_CONFIG } from './config.js';

const split = p => p.split('/').filter(Boolean);
const clone = v => (v === undefined ? null : JSON.parse(JSON.stringify(v)));

// Yerel test modu: sekmeler arası BroadcastChannel ile işlem yayını (Firebase yokken).
function makeLocal() {
  const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('agdb2') : null;
  let tree = JSON.parse(localStorage.getItem('agdb2') || '{}');
  const subs = new Set();
  const getAt = p => split(p).reduce((n, k) => (n && typeof n === 'object' ? n[k] : undefined), tree);
  const setAt = (p, v) => {
    const ks = split(p);
    if (!ks.length) {
      tree = v ?? {};
      return;
    }
    let n = tree;
    for (const k of ks.slice(0, -1)) {
      if (!n[k] || typeof n[k] !== 'object') n[k] = {};
      n = n[k];
    }
    if (v === null || v === undefined) delete n[ks.at(-1)];
    else n[ks.at(-1)] = clone(v);
  };
  let saveT = null;
  const persist = () => {
    clearTimeout(saveT);
    saveT = setTimeout(() => localStorage.setItem('agdb2', JSON.stringify(tree)), 300);
  };
  const notify = () => {
    persist();
    subs.forEach(f => f());
  };
  const op = ops => {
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
      }
    };
    bc.postMessage({ ask: 1 });
  }
  let synced = false;
  const dis = [];
  addEventListener('pagehide', () => {
    if (dis.length) op(dis);
  });
  let pc = 0;
  return {
    local: true,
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
      f();
      return () => subs.delete(f);
    },
    onAdded(p, cb) {
      const seen = new Set();
      const f = () => {
        const o = getAt(p) || {};
        Object.keys(o)
          .sort()
          .forEach(k => {
            if (!seen.has(k)) {
              seen.add(k);
              cb(k, clone(o[k]));
            }
          });
      };
      subs.add(f);
      f();
      return () => subs.delete(f);
    },
    onDisconnect(p, v = null) {
      dis.push([p, v]);
    },
    connected: cb => cb(true),
  };
}

function makeFirebase() {
  const app = firebase.initializeApp(FIREBASE_CONFIG);
  const d = app.database();
  const r = p => d.ref(p);
  return {
    local: false,
    get: async p => (await r(p).get()).val(),
    set: (p, v) => r(p).set(v),
    update: (p, o) => r(p).update(o),
    push: async (p, v) => {
      const x = r(p).push();
      await x.set(v);
      return x.key;
    },
    remove: p => r(p).remove(),
    on(p, cb) {
      const f = s => cb(s.val());
      r(p).on('value', f);
      return () => r(p).off('value', f);
    },
    onAdded(p, cb) {
      const f = s => cb(s.key, s.val());
      r(p).on('child_added', f);
      return () => r(p).off('child_added', f);
    },
    onDisconnect(p, v = null) {
      v === null ? r(p).onDisconnect().remove() : r(p).onDisconnect().set(v);
    },
    connected(cb) {
      r('.info/connected').on('value', s => cb(!!s.val()));
    },
  };
}

export const db = FIREBASE_CONFIG && typeof firebase !== 'undefined' ? makeFirebase() : makeLocal();
