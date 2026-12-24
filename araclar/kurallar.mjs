// Veritabanı kurallarını üretir: `npm run kurallar` → database.rules.json
// Tek yerden yönetilir, test/kurallar.mjs her satırını dener. Firebase'e bu dosyanın çıktısı yapıştırılır.
import fs from 'node:fs';
import path from 'node:path';

const kok = "root.child('ag/' + $ortam)";
const oda = `${kok}.child('oda/' + $kod)`;
const girisli = 'auth != null';
// Geliştirici: PIN özetini doğru girmiş cihaz. PIN değişince eski cihazların yetkisi kendiliğinden düşer.
const devOf = k =>
  `(auth != null && ${k}.child('ayar/pin').exists() && ${k}.child('gelistirici/' + auth.uid).val() === ${k}.child('ayar/pin').val())`;
const dev = devOf(kok);
const evSahibi = `(auth != null && ${oda}.child('meta/ev/u').val() === auth.uid)`;
const uye = `(auth != null && ${oda}.child('uye/' + auth.uid).exists())`;
const oyuncu = `(auth != null && ${oda}.child('uye/' + auth.uid + '/r').val() === 'o')`;
const kendisi = 'auth != null && auth.uid === $uid';
const saat = n => n * 36e5;
const bayat = `(${oda}.child('meta/son').val() < now - ${saat(18)})`;
const metin = (n, en = 0) =>
  `newData.isString() && newData.val().length <= ${n}${en ? ` && newData.val().length >= ${en}` : ''}`;
const simdi = 'newData.val() === now';
const baska = { $baska: { '.validate': false } };

const bagli = kim => ({
  '.read': `${uye} || ${evSahibi} || ${dev}`,
  $uid: {
    '.write': `(${kendisi} && (${kim} || !newData.exists())) || (${evSahibi} && !newData.exists())`,
    '.validate': simdi,
  },
});

const odaKurali = {
  '.validate': '$kod.matches(/^[0-9]{4,6}$/)',
  // odanın tamamı yalnız silinebilir: ev sahibi, geliştirici ya da 18 saattir boş duran odayı yeni kuran
  '.write': `!newData.exists() && (${evSahibi} || ${dev} || (${girisli} && ${bayat}))`,
  meta: {
    '.read': girisli,
    '.write': `${girisli} && !data.exists() && newData.child('ev/u').val() === auth.uid && newData.child('ev/n').val() === 1`,
    '.validate': "newData.hasChildren(['kur', 'son', 'ev', 'ver'])",
    kur: { '.validate': 'newData.isNumber() && (newData.val() === now || newData.val() === data.val())' },
    son: { '.write': `${evSahibi} && newData.exists()`, '.validate': simdi },
    ver: {
      '.write': `${evSahibi} && newData.exists()`,
      '.validate': 'newData.isString() && newData.val().matches(/^[0-9.]{1,12}$/)',
    },
    kilit: { '.write': evSahibi, '.validate': 'newData.isBoolean()' },
    // Oda sahipliği her el değiştirmede n bir artar. Eski sahip geri gelirse yazamaz, oyuncuya döner.
    ev: {
      '.write':
        `${girisli} && data.exists() && newData.exists() && newData.child('n').val() === data.child('n').val() + 1 && (` +
        // 1) sahibi kendisi devreder
        `(data.child('u').val() === auth.uid && ${oda}.child('uye/' + newData.child('u').val() + '/r').val() === 'o')` +
        // 2) sahibi kopmuş ya da 40 sn'dir ses vermiyorsa odadaki bir oyuncu devralır; odada kimse yoksa yeni gelen
        ` || (newData.child('u').val() === auth.uid && (!${oda}.child('var/' + data.child('u').val()).exists() || ${oda}.child('meta/son').val() < now - 40000)` +
        ` && (${oyuncu} || !${oda}.child('var').exists())))`,
      '.validate': "newData.hasChildren(['u', 'n'])",
      u: { '.validate': metin(128, 1) },
      n: { '.validate': 'newData.isNumber()' },
      ...baska,
    },
    ...baska,
  },
  // "Odaların" listesindeki kısa bilgi
  ozet: { '.read': `${uye} || ${dev}`, '.write': evSahibi, '.validate': metin(400) },
  // Odaya kabul edilenler. r: o = oyuncu, e = ortak ekran
  uye: {
    '.read': `${evSahibi} || ${dev}`,
    $uid: {
      '.read': kendisi,
      '.write': `${evSahibi} || (${kendisi} && !newData.exists())`,
      '.validate': "newData.hasChildren(['r', 't'])",
      r: { '.validate': 'newData.isString() && newData.val().matches(/^[oe]$/)' },
      t: { '.validate': 'newData.isNumber()' },
      ...baska,
    },
  },
  yasak: { '.read': evSahibi, $uid: { '.write': evSahibi, '.validate': simdi } },
  // Katılma isteği: kişi başı tek yuva
  istek: {
    '.read': evSahibi,
    $uid: {
      '.write':
        `(${kendisi} && (!newData.exists() || (${oda}.child('meta').exists() && ${oda}.child('meta/kilit').val() !== true` +
        ` && (!${oda}.child('yasak/' + auth.uid).exists() || ${oda}.child('yasak/' + auth.uid).val() < now - 120000))))` +
        ` || (${evSahibi} && !newData.exists())`,
      '.validate': "newData.hasChildren(['a', 't'])",
      a: { '.validate': metin(240) },
      t: { '.validate': simdi },
      ...baska,
    },
  },
  // Bağlı oyuncular ve ortak ekranlar (bağlantı kopunca sunucu siler). Ayrı durur: yalnız televizyonun açık
  // kaldığı oda boş sayılır, yeni gelen yönetimi alabilir.
  var: bagli(oyuncu),
  ekranlar: bagli(uye),
  // Hamleler: herkes yalnız kendi adına yazar, yalnız ev sahibi okur
  gelen: {
    '.read': evSahibi,
    $m: {
      '.write': `(${uye} && !data.exists() && newData.exists()) || (${evSahibi} && !newData.exists())`,
      '.validate': "newData.hasChildren(['u', 'a', 't'])",
      u: { '.validate': 'newData.val() === auth.uid' },
      a: { '.validate': metin(4000) },
      t: { '.validate': simdi },
      ...baska,
    },
  },
  // Oyunun tamamı (gizli bilgilerle): yalnız ev sahibi ve geliştirici
  tam: { '.read': `${evSahibi} || ${dev}`, '.write': evSahibi, '.validate': metin(400000) },
  // Her cihaza kendi göreceği kadarı
  gor: { $uid: { '.read': `${kendisi} && ${uye}`, '.write': evSahibi, '.validate': metin(400000) } },
  ortak: {
    '.read': `${uye} || ${dev}`,
    '.write': `${evSahibi} && !newData.exists()`,
    $x: { '.write': evSahibi, '.validate': metin(200000) },
  },
  fx: { '.read': `${uye} || ${dev}`, '.write': evSahibi, '.validate': metin(20000) },
  tepki: {
    '.read': `${uye} || ${dev}`,
    $uid: {
      '.write': `${kendisi} && (${uye} || !newData.exists())`,
      '.validate': "newData.hasChildren(['e', 't'])",
      e: { '.validate': metin(12, 1) },
      s: { '.validate': metin(16) },
      o: { '.validate': metin(16) },
      t: { '.validate': simdi },
      ...baska,
    },
  },
  chat: {
    '.read': `${uye} || ${dev}`,
    '.write': `${evSahibi} && !newData.exists()`,
    $m: {
      '.write': `(${uye} && !data.exists() && newData.exists()) || (${evSahibi} && !newData.exists())`,
      '.validate': "newData.hasChildren(['u', 'm', 't'])",
      u: { '.validate': 'newData.val() === auth.uid' },
      m: { '.validate': metin(120, 1) },
      t: { '.validate': simdi },
      ...baska,
    },
  },
  // Çiz Bil: fırça darbeleri doğrudan çizenden gider
  cizer: { '.read': `${uye} || ${dev}`, '.write': evSahibi, '.validate': metin(128) },
  cizgi: {
    '.read': `${uye} || ${dev}`,
    '.write': `!newData.exists() && (${evSahibi} || (${girisli} && ${oda}.child('cizer').val() === auth.uid))`,
    $m: {
      '.write': `${girisli} && ${oda}.child('cizer').val() === auth.uid`,
      '.validate': "newData.hasChildren(['i', 'c', 'w', 'p'])",
      i: { '.validate': metin(12, 1) },
      c: { '.validate': 'newData.isString() && newData.val().matches(/^#[0-9a-f]{6}$/)' },
      w: { '.validate': 'newData.isNumber() && newData.val() >= 1 && newData.val() <= 40' },
      p: { '.validate': metin(2400) },
      ...baska,
    },
  },
  // Sesli sohbet: yalnız odadaki oyuncular, dinleyen herkes listede görünür
  ses: {
    '.read': `${oyuncu} || ${dev}`,
    $uid: {
      '.write': `(${kendisi} && (${oyuncu} || !newData.exists())) || (${evSahibi} && !newData.exists())`,
      '.validate': "newData.hasChildren(['m', 't'])",
      m: { '.validate': 'newData.val() === 0 || newData.val() === 1' },
      t: { '.validate': 'newData.isNumber()' },
      ...baska,
    },
  },
  rtc: {
    $uid: {
      '.read': `${kendisi} && ${oyuncu}`,
      '.write': `${kendisi} && !newData.exists()`,
      $m: {
        '.write': `(${oyuncu} && ${oda}.child('ses/' + auth.uid).exists() && ${oda}.child('ses/' + $uid).exists() && !data.exists() && newData.exists()) || (${kendisi} && !newData.exists())`,
        '.validate': "newData.hasChildren(['f', 'd'])",
        f: { '.validate': 'newData.val() === auth.uid' },
        d: { '.validate': metin(12000) },
        ...baska,
      },
    },
  },
  // Geliştirici komutları: yalnız PIN'i doğrulanmış cihaz yazar
  dev: {
    '.read': evSahibi,
    $m: {
      '.write': `(${dev} && !data.exists() && newData.exists()) || (${evSahibi} && !newData.exists())`,
      '.validate': "newData.hasChildren(['u', 'a'])",
      u: { '.validate': 'newData.val() === auth.uid' },
      a: { '.validate': metin(4000) },
      ...baska,
    },
  },
  yukselt: {
    '.read': evSahibi,
    '.write': uye,
    '.validate': 'newData.isString() && newData.val().matches(/^[0-9.]{1,12}$/)',
  },
  // Oyuncu başına serbest küçük yuva (ör. oylama)
  ek: { '.read': `${uye} || ${dev}`, $uid: { '.write': `${kendisi} && ${uye}`, '.validate': metin(500) } },
  ...baska,
};

const yeni = {
  $ortam: {
    '.validate': "$ortam === 'canli' || $ortam === 'deneme'",
    oda: { '.read': dev, $kod: odaKurali },
    ayar: {
      // PIN özeti hiç kimse tarafından okunamaz; bir kez belirlenir, sonra yalnız geliştirici değiştirir
      pin: { '.write': `newData.exists() && ((${girisli} && !data.exists()) || ${dev})`, '.validate': metin(128, 64) },
      pinVar: {
        '.read': girisli,
        '.write': `${girisli} && newData.val() === true`,
        '.validate': "newData.parent().child('pin').exists()",
      },
      acik: { '.read': girisli, '.write': dev },
      eskiKapali: { '.read': true, '.write': dev, '.validate': 'newData.isBoolean()' },
      ...baska,
    },
    // PIN denemesi: cihaz başına 3 saniyede bir
    deneme: {
      $uid: {
        '.write': `${kendisi} && newData.exists() && (!data.exists() || data.child('t').val() < now - 3000)`,
        '.validate': "newData.hasChildren(['h', 't'])",
        h: { '.validate': metin(128, 64) },
        t: { '.validate': simdi },
        ...baska,
      },
    },
    gelistirici: {
      $uid: {
        '.read': `${kendisi} && data.val() === ${kok}.child('ayar/pin').val()`,
        '.write': `${kendisi} && (!newData.exists() || (newData.val() === ${kok}.child('ayar/pin').val() && ${kok}.child('deneme/' + auth.uid + '/h').val() === ${kok}.child('ayar/pin').val()))`,
        '.validate': metin(128, 64),
      },
    },
    gecmis: {
      '.read': dev,
      '.write': `${dev} && !newData.exists()`,
      $m: {
        '.write': `(${girisli} && !data.exists() && newData.exists() && ${kok}.child('oda/' + newData.child('oda').val() + '/meta/ev/u').val() === auth.uid) || (${dev} && !newData.exists())`,
        '.validate': "newData.hasChildren(['oda', 'oyun', 'ps', 't'])",
        oda: { '.validate': metin(6, 4) },
        oyun: { '.validate': metin(20, 1) },
        ps: { '.validate': metin(200) },
        kz: { '.validate': metin(150) },
        t: { '.validate': simdi },
        ...baska,
      },
    },
    ...baska,
  },
};

// Eski sürümün (v1.11) alanları: yeni sürüm yayına girip eskisi kapatılana kadar bugünkü hâliyle çalışır.
const devCanli = devOf("root.child('ag/canli')");
const eskiAcik = "root.child('ag/canli/ayar/eskiKapali').val() !== true";
const silebilir = `${devCanli} && !newData.exists()`;
const eski = {
  rooms: {
    '.read': `${eskiAcik} || ${devCanli}`,
    '.write': silebilir,
    $code: {
      '.write': `${eskiAcik} && $code.matches(/^[0-9]{4}$/)`,
      inbox: { $m: { '.validate': "newData.hasChildren(['pid', 'a'])" } },
      chat: { $m: { '.validate': "newData.child('text').isString() && newData.child('text').val().length <= 120" } },
    },
  },
  aile: { '.read': devCanli, '.write': silebilir, $fam: { '.read': eskiAcik, '.write': eskiAcik } },
  config: {
    '.read': `${eskiAcik} || ${devCanli}`,
    '.write': silebilir,
    devpin: { '.write': `${eskiAcik} && !data.exists()` },
    events: { '.write': eskiAcik },
    scheduled: { '.write': eskiAcik },
    codes: { '.write': eskiAcik },
  },
  logs: {
    '.read': `${eskiAcik} || ${devCanli}`,
    '.write': silebilir,
    $id: { '.write': `${eskiAcik} && !data.exists()` },
  },
};

// kural1: kurulum sayfası bu kuralların yapıştırıldığını buradan anlar (içinde veri yoktur)
export const kurallar = {
  rules: { '.read': false, '.write': false, ag: { kural1: { '.read': true }, ...yeni }, ...eski },
};

if (import.meta.filename === process.argv[1]) {
  const metin = JSON.stringify(kurallar, null, 2) + '\n';
  // ikincisi kurulum sayfasındaki "Kuralları kopyala" düğmesi için
  for (const f of ['../database.rules.json', '../web/kurallar.json'])
    fs.writeFileSync(path.resolve(import.meta.dirname, f), metin);
  console.log('kurallar yazıldı:', metin.length, 'karakter');
}
