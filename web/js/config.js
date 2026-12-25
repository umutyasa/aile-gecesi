const q = new URLSearchParams(location.search);
const yerelMakine = ['localhost', '127.0.0.1'].includes(location.hostname);

export const APP_VERSION = '2.2.0';
/** Önizleme adresi kendi odalarını kullanır; canlı oyunlara karışmaz. */
export const ORTAM = location.pathname.includes('/onizleme/') || (yerelMakine && q.has('deneme')) ? 'deneme' : 'canli';

// Firebase web ayarı. Bu anahtarlar herkese açık olacak şekilde tasarlanmıştır; güvenliği veritabanı kuralları sağlar.
export const FIREBASE_CONFIG = q.has('yerel')
  ? null
  : {
      apiKey: 'AIzaSyDFAz3PzLkaSuyskWqrphIoMf73cfAKrwk',
      authDomain: 'aile-gecesi.firebaseapp.com',
      databaseURL: 'https://aile-gecesi-default-rtdb.europe-west1.firebasedatabase.app',
      projectId: 'aile-gecesi',
      storageBucket: 'aile-gecesi.firebasestorage.app',
      messagingSenderId: '897313001767',
      appId: '1:897313001767:web:7ff6fe8fe9aea71db4d902',
    };

/** Aynı tarayıcıda birden çok oyuncu denemek için (?tab=2) */
export const SEKME = q.get('tab') || '';
/** ?ekran=1234: ortak ekran (televizyon). Kimliği sekmeye özeldir, oyuncunun kimliğiyle karışmaz. */
export const EKRAN = q.get('ekran');
/** Yalnız testlerde: kuralların denendiği yerel sunucu */
export const SINAMA = yerelMakine && q.has('sunucu') ? { sunucu: q.get('sunucu'), kimlik: q.get('kimlik') } : null;
