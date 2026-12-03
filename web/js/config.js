// Firebase web ayarı. Bu anahtarlar herkese açık olacak şekilde tasarlanmıştır; güvenliği veritabanı kuralları sağlar.
export const FIREBASE_CONFIG = new URLSearchParams(location.search).has('yerel')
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
export const APP_VERSION = '1.10.1';
