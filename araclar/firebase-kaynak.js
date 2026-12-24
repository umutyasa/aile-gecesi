// Firebase'in yalnız gereken parçaları. `npm run lib` ile web/lib/firebase.js dosyasına paketlenir.
import { initializeApp } from 'firebase/app';
import {
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  inMemoryPersistence,
  signInAnonymously,
} from 'firebase/auth';
import {
  getDatabase,
  connectDatabaseEmulator,
  ref,
  get,
  set,
  update,
  push,
  remove,
  onValue,
  onChildAdded,
  onDisconnect,
  serverTimestamp,
  forceWebSockets,
} from 'firebase/database';

/**
 * Veritabanına bağlanır ve sade bir arayüz döndürür.
 * oturum: kimlik yalnız bu sekmede yaşar (ortak ekran için).
 * sunucu/kimlik: yalnız testlerde, yerel kural sunucusuna bağlanmak için.
 */
export function baglan(ayar, { oturum = false, sunucu = null, kimlik = null } = {}) {
  forceWebSockets(); // yedek yöntem sayfaya dışarıdan betik ekler; içerik güvenlik kuralı buna izin vermez
  const app = initializeApp(ayar, oturum ? 'ekran' : undefined);
  let auth = null;
  if (!sunucu)
    auth = initializeAuth(app, {
      persistence: oturum
        ? [browserSessionPersistence, inMemoryPersistence]
        : [indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence],
    });
  const d = getDatabase(app);
  if (sunucu) {
    const [h, p] = sunucu.split(':');
    connectDatabaseEmulator(d, h, +p, { mockUserToken: { user_id: kimlik, sub: kimlik } });
  }
  const r = p => ref(d, p);
  let fark = 0;
  onValue(r('.info/serverTimeOffset'), s => (fark = s.val() || 0));
  return {
    local: false,
    TS: serverTimestamp(),
    async giris() {
      if (sunucu) return kimlik;
      await auth.authStateReady();
      return (auth.currentUser || (await signInAnonymously(auth)).user).uid;
    },
    fark: () => fark,
    get: async p => (await get(r(p))).val(),
    set: (p, v) => set(r(p), v),
    update: (p, o) => update(r(p), o),
    push: async (p, v) => {
      const x = push(r(p));
      await set(x, v);
      return x.key;
    },
    remove: p => remove(r(p)),
    on: (p, cb, hata) =>
      onValue(
        r(p),
        s => cb(s.val()),
        e => hata?.(e),
      ),
    onAdded: (p, cb, hata) =>
      onChildAdded(
        r(p),
        s => cb(s.key, s.val()),
        e => hata?.(e),
      ),
    onDisconnect: p => onDisconnect(r(p)).remove(),
    connected: cb => onValue(r('.info/connected'), s => cb(!!s.val())),
  };
}
