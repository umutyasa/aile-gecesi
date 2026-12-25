# Üç boyutlu parçalar

Oyunlardaki piyon, taş, tahta, simge ve sahneler burada tarif edilir, Blender'ın Python modülüyle (`bpy`) çizilir ve
`web/img/uc/` altına WebP olarak konur. Oyun çalışırken Blender gerekmez.

```
pip install bpy fonttools brotli pillow numpy
python3 piyonlar.py            # kz0-7 (Kızma Birader piyonları), em0-7 (Emlak Kralı taşları)
python3 taslar.py ev otel      # yalnız istenen parçalar; adsız çalışınca hepsi
python3 tahtalar.py            # XOX, Dama, Dört Taş, Kızma tahtaları, ıstaka
BOY=320 python3 simgeler.py    # her oyunun simgesi (s-<oyun>)
python3 kardan.py              # Adam Asmaca'daki kardan adamın sekiz hâli
python3 sahneler.py            # gemiler, deniz, çark, köy, desteler, ana sayfa, uygulama simgesi
python3 resim.py cikti         # PNG'leri küçültür, web/img/uc ve web/css/uc.css dosyalarını yazar
python3 ikon.py                # uygulama simgeleri (web ve Android)
```

- Örnek sayısı `ORN`, büyüklük `K` ortam değişkeniyle değişir: hızlı deneme için `ORN=12 K=0.4`.
- Renk sırası `web/js/util.js` içindeki `COLORS` ile aynıdır: kz3 ve em3, dördüncü rengin taşlarıdır.
- Zar ayrıca burada değil, oyunda anında çizilir (`web/js/zar3b.js`); `zar1-6` yalnız WebGL olmayan cihaz içindir.
- Emoji resimleri: `araclar/emoji.py` (Microsoft Fluent Emoji, MIT; izin metni `web/img/e/LICENSE.txt`).
