# Aile Gecesi

Çok oyunculu parti, masa ve kart oyunları. Herkes kendi telefonundan aynı odaya katılır (8 kişiye kadar).

- **Web (iPhone ve tarayıcı):** https://umutyasa.github.io/aile-gecesi/
- **Android:** [Releases](https://github.com/umutyasa/aile-gecesi/releases/latest) sayfasındaki APK

## Yapı

```
web/                 Uygulamanın tamamı (HTML/CSS/JS). Geliştirirken olduğu gibi açılır, yayında tek dosyaya iner
  sw.js              Çevrimdışı çalışma ve hızlı açılış
  js/app.js          Ekranlar ve kullanıcı işlemleri
  js/oda.js          Oda: kurma, katılma, ev sahipliği, yayın, kopma ve devir
  js/engine.js       Oda durumu: lobi, oyun gecesi (çark), puan, sürpriz olaylar
  js/db.js           Firebase Realtime Database (ya da ?yerel ile sekmeler arası test modu)
  js/temiz.js        Dışarıdan gelen ad, hamle ve oda durumunun temizlenmesi
  js/errlog.js       Cihazda duran hata kaydı ve "Sorun bildir"
  js/voice.js        Sesli sohbet (WebRTC)
  js/zar3b.js        Zar: fizikle hesaplanan atış, WebGL çizim; sonuç hep üst yüzde
  js/emoji.js        Yazıdaki emojileri üç boyutlu resimleriyle değiştirir (img/e)
  js/games/          Her oyun ayrı modül: init / act / tick / view (+ mount)
  js/games/gizle.js  Kim neyi görüyor: her oyunun kişiye özel görünümü
  js/data/           Kelime, soru ve kart bankaları
  img/uc/            Üç boyutlu piyon, taş, tahta ve simgeler (araclar/uc-boyut'ta çizilir)
  lib/firebase.js    Firebase'in gereken parçaları (npm run lib ile üretilir)
  kurulum.html       Sunucu ayarlarını kurma ve denetleme sayfası
app/                 Android kabuğu (WebView). Önce yayındaki sürümü, internet yoksa gömülü kopyayı açar
araclar/             Yayın paketleyici, kural, kitaplık ve üç boyutlu parça üreticileri, imza anahtarı betiği
test/                Kural, oyun, çok telefonlu tarayıcı testleri, kalite karnesi
```

## Nasıl çalışır

Odayı kuran telefon **ev sahibidir**: oyunun tamamını o yürütür. Diğerleri hamlesini yalnız kendi adına gönderir,
ev sahibi uygular ve her telefona yalnız o kişinin görmesi gerekeni yazar (`gor/{kimlik}`). Ev sahibi koparsa
sıradaki oyuncu yönetimi devralır; eski sahip dönünce oyuncu olur. Kimin neye erişebildiğini veritabanı kuralları
denetler (`araclar/kurallar.mjs` → `database.rules.json`).

## Yayın

Her gönderimde testler çalışır; geçmeyen sürüm yayınlanmaz.

| Dal | Adres |
| --- | --- |
| `main` | canlı: `/aile-gecesi/` |
| `onizleme` | deneme: `/aile-gecesi/onizleme/` (odaları canlıdan ayrıdır) |

Yayında `araclar/paketle.mjs` kodu ve stilleri birleştirip adlarına içerik özeti ekler; telefon yalnız değişen dosyayı indirir.

Geri dönmek için "Yayınla" iş akışını elle çalıştırıp eski sürümün dalını yaz (ör. `yedek-v1.11.1`).

## Geliştirme

```
npm install
npm test                 # kod ve stil denetimi, kurallar, oyunlar
npm run test:tarayici    # çok telefonlu denemeler (Chrome gerekir)
npm run kurallar         # veritabanı kurallarını üret
npm run lib              # Firebase paketini üret
npm run paketle          # yayın paketini site/ klasörüne hazırla
```
Yerel deneme: `web/` klasörünü bir statik sunucuyla açıp adrese `?yerel&tab=1` ekle (sekmeler arası test modu).
