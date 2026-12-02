# Aile Gecesi

Aile için çok oyunculu oyun uygulaması. Herkes kendi telefonundan aynı odaya katılır (8 kişiye kadar).

- **Web (iPhone ve tarayıcı):** https://umutyasa.github.io/aile-gecesi/
- **Android:** [Releases](https://github.com/umutyasa/aile-gecesi/releases/latest) sayfasındaki APK

## Yapı

```
web/                 Uygulamanın tamamı (HTML/CSS/JS, derleme adımı yok)
  js/app.js          Arayüz, oda yönetimi, ev sahibi döngüsü
  js/engine.js       Oda durumu: lobi, oyun gecesi (çark), puan, sürpriz olaylar
  js/db.js           Firebase Realtime Database (ya da ?yerel ile sekmeler arası test modu)
  js/dev.js          Gizli geliştirici paneli (logoya 7 kez dokun)
  js/sfx.js          Sentezlenmiş sesler ve ekran efektleri
  js/games/          Her oyun ayrı modül: init / act / tick / view (+ mount)
  js/data/           Kelime, soru ve kart bankaları
app/                 Android kabuğu (WebView). Önce Pages'teki güncel sürümü, internet yoksa gömülü kopyayı açar
test/                Motor testleri (node) ve tarayıcı testi (playwright)
database.rules.json  Firebase güvenlik kuralları
```

## Nasıl çalışır

Odayı kuran telefon **ev sahibidir**: oyun kurallarını o çalıştırır, durumu `rooms/{kod}/state` yoluna yazar.
Diğer telefonlar hamlelerini `rooms/{kod}/inbox` yoluna gönderir. Ev sahibi ayrılırsa sıradaki oyuncu yönetimi otomatik devralır.

## Yayın

`main` dalına her gönderimde web sürümü GitHub Pages'e yayınlanır (oyunlar anında güncellenir).
Commit mesajında `[apk]` varsa yeni APK derlenir; uygulama içindeki güncelleme kartı onu gösterir.

## Geliştirme

```
npm install
npm test            # motor ve bot testleri
npm run format      # kod biçimlendirme
```
Yerel deneme: `web/` klasörünü bir statik sunucuyla açıp adrese `?yerel&tab=1` ekle (sekmeler arası test modu).
