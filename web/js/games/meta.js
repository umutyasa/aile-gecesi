// Oyunların lobide görünen rengi, tahmini süresi ve "Nasıl oynanır" anlatımı.
export const META = {
  ish: {
    c: '#d62828',
    m: 10,
    r: [
      'Her turda rastgele bir harf gelir.',
      'O harfle başlayan isim, şehir, hayvan… yaz.',
      'Bitiren STOP der, herkesin cevabı kilitlenir.',
      'Kimsede olmayan cevap 10, ortak cevap 5, tek cevap veren 20 puan.',
      'Saçma cevaplar oylamayla iptal edilir.',
    ],
  },
  xox: {
    c: '#1e6fd9',
    m: 5,
    r: [
      'Sırayla kareleri işaretle.',
      'Yan yana, alt alta ya da çapraz 3 tane yapan kazanır.',
      '3+ kişide turnuva olur, tek kişide bilgisayara karşı oynarsın.',
    ],
  },
  casus: {
    c: '#3a3a3a',
    m: 8,
    r: [
      'Herkes aynı yeri görür, biri hariç: o casustur.',
      'Sırayla birbirinize yerle ilgili sorular sorun.',
      'Casusu oylayarak bulun. Casus yeri tahmin ederse yine kazanır.',
    ],
  },
  ciz: {
    c: '#e67e22',
    m: 10,
    r: [
      'Sıra sana gelince 3 kelimeden birini seç ve çiz.',
      'Diğerleri kendi telefonundan tahmin yazar.',
      'Ne kadar hızlı bilirsen o kadar çok puan. Çizen de her bilen için puan alır.',
    ],
  },
  tombala: {
    c: '#a4161a',
    m: 6,
    r: [
      'Herkes kendisine gelen 3 karttan birini seçer. Süresinde seçmeyene uygulama verir.',
      'Sayıları uygulama çeker, kartındakiler otomatik işaretlenir. Oda sahibi hızı oyunda da değiştirebilir.',
      '1. çinko 5, 2. çinko 10, tombala 20 puan.',
    ],
  },
  blof: {
    c: '#8e2fb8',
    m: 10,
    r: [
      'Az bilinen bir soru gelir.',
      'Herkes inandırıcı bir yalan cevap yazar.',
      'Tüm cevaplar karışık gösterilir, gerçeği bul: +2.',
      'Senin yalanına kanan her kişi için +1.',
    ],
  },
  kim: {
    c: '#d9822b',
    m: 8,
    r: [
      '"Kim en geç uyanır?" gibi bir soru gelir.',
      'Herkes bir aile üyesini seçer.',
      'Çoğunluğun seçtiğini seçen puan alır.',
    ],
  },
  bilgi: {
    c: '#1e6fd9',
    m: 8,
    r: [
      'Soru herkese aynı anda gelir.',
      'Doğru cevap 500 puan, hızlı olana ek puan.',
      'Kategori ve zorluk seçebilirsin.',
    ],
  },
  emoji: {
    c: '#e0a100',
    m: 6,
    r: [
      'Emojilere bak: film, atasözü ya da deyim.',
      'İlk bilen 3, ikinci 2, sonrakiler 1 puan.',
      'Süre azaldıkça ipucu açılır.',
    ],
  },
  sayi: {
    c: '#2a9d8f',
    m: 6,
    r: [
      'Cevabı sayı olan bir soru gelir.',
      'Bilmesen de tahmin et.',
      'En yakın tahmin 3, sonraki 2 ve 1 puan. Tam bilen +2.',
    ],
  },
  refleks: {
    c: '#27ae60',
    m: 4,
    r: ['Ekran kırmızıyken bekle.', 'Yeşil olunca en hızlı sen bas.', 'Erken basan 1 puan kaybeder.'],
  },
  patates: {
    c: '#ff6a00',
    m: 6,
    r: [
      'Bomba kimdeyse ekrandaki kategoriden bir şey söyler ve paslar.',
      'Bombanın ne zaman patlayacağı belli değil.',
      'Patladığında bomba kimdeyse o yanar.',
    ],
  },
  dc: {
    c: '#c2185b',
    m: 10,
    r: [
      'Sıra sana gelince Doğruluk ya da Cesaret seç.',
      'Görevi yap ya da soruyu dürüstçe cevapla.',
      'Diğerleri "Yaptı" derse puanı alırsın.',
    ],
  },
  adam: {
    c: '#5c677d',
    m: 8,
    r: [
      'Biri gizli bir kelime seçer.',
      'Diğerleri sırayla harf tahmin eder.',
      '7 yanlışta adam asılır, kelimeyi seçen kazanır.',
    ],
  },
  zincir: {
    c: '#2d6a4f',
    m: 6,
    r: [
      'Önceki kelimenin son harfiyle yeni bir kelime söyle.',
      'Süre her turda kısalır.',
      'Süre biterse ya da kelime çoğunlukla iptal edilirse can gider.',
    ],
  },
  avi: {
    c: '#bc6c25',
    m: 5,
    r: [
      'Harf tablosunda yan yana (çapraz dahil) harflerden kelime bul.',
      'Uzun kelime daha çok puan.',
      'Başkasının da bulduğu kelime sayılmaz.',
    ],
  },
  tabu: {
    c: '#6b2a8f',
    m: 12,
    r: [
      'İki takım olunur. Anlatan kartı görür.',
      'Yasaklı kelimeleri söylemeden takımına anlat.',
      'Rakip takım yasaklı kelimeyi yakalarsa TABU basar: -1.',
    ],
  },
  sinema: {
    c: '#6b2a8f',
    m: 12,
    r: [
      'İki takım olunur. Anlatan film adını görür.',
      'Konuşmadan, sadece hareketle anlat.',
      'Takımın bildikçe puan alırsın, 3 pas hakkın var.',
    ],
  },
  vampir: {
    c: '#3b0a1e',
    m: 15,
    r: [
      'Gizli roller dağıtılır: Vampir, Köylü, Doktor, Kahin.',
      'Gece vampirler avlar, doktor korur, kahin sorgular.',
      'Gündüz tartışıp birini asarsınız.',
      'Vampirler bitince köylüler, sayıca eşitlenince vampirler kazanır.',
    ],
  },
  dort: {
    c: '#1e5bd8',
    m: 6,
    r: [
      'Sırayla taş bırak.',
      'Aynı renkten 4 taşı yan yana, alt alta ya da çapraz getiren kazanır.',
      'Tek kişide bilgisayara karşı oynarsın.',
    ],
  },
  tkm: {
    c: '#6a3fc0',
    m: 3,
    r: [
      'Taş makası, makas kağıdı, kağıt taşı yener.',
      'İki galibiyete ilk ulaşan maçı alır.',
      'Tek kişide bilgisayara karşı oynarsın.',
    ],
  },
  hafiza: {
    c: '#6a3fc0',
    m: 6,
    r: ['Sırayla iki kart çevir.', 'Eşleşirse kartlar senin olur ve tekrar oynarsın.', 'En çok eşi bulan kazanır.'],
  },
  amiral: {
    c: '#1b6ca8',
    m: 10,
    r: [
      'Gemilerini yerleştir (Karıştır ile yerlerini değiştir).',
      'Sırayla rakibin denizine ateş et.',
      'İsabet ettirirsen tekrar atarsın. Filoyu ilk batıran kazanır.',
    ],
  },
  dama: {
    c: '#7a4a26',
    m: 15,
    r: [
      'Türk daması: taşlar ileri ve yana gider.',
      'Alma zorunludur, en çok taş alan hamle seçilmelidir.',
      'Son sıraya ulaşan taş dama olur ve istediği kadar ilerler.',
    ],
  },
  kizma: {
    c: '#4471b5',
    m: 20,
    r: [
      'Taşını çıkarmak için 6 atmalısın.',
      'Rakibin taşının üstüne gelirsen onu başa gönderirsin.',
      '4 taşını eve ilk sokan kazanır. 6 atınca tekrar atarsın.',
    ],
  },
  emlak: {
    c: '#2d6a4f',
    m: 30,
    r: [
      'Zar at, tapuları al, ev ve otel dik, kira topla.',
      'Alınmayan tapu canlı açık artırmaya çıkar.',
      'Sabotaj kartları, ortaklık ve ihanet, gizli görev, borsa var.',
      'Her 5 turda bir dünya olayı. İflas eden hayalet olup oyuna karışır.',
      'Süre bitince en zengin olan kazanır.',
    ],
  },
  pisti: {
    c: '#0f5132',
    m: 10,
    r: [
      'Yerdeki kartla aynı kartı ya da Vale atarsan kartları alırsın.',
      'Yerde tek kart varken eşlersen PİŞTİ: 10 puan (Vale ile 20).',
      'As, Vale 1, sinek 2 iki, karo 10 üç puan. En çok kart +3.',
    ],
  },
  batak: {
    c: '#0f5132',
    m: 20,
    r: [
      'İhale ver, en yüksek ihaleyi alan kozu seçer.',
      'Renge uymak ve mümkünse yükseltmek zorunludur.',
      'Rengin yoksa koz çakmalısın.',
      'İhaleyi çıkaramazsan "battın": ihale kadar eksi.',
    ],
  },
  okey: {
    c: '#0f5132',
    m: 20,
    r: [
      'Ortadan ya da yandan taş çek, bir taş at.',
      'Taşlarını seri (aynı renk sıralı) ya da per (aynı sayı farklı renk) diz.',
      'Okey taşı joker gibi kullanılır.',
      'Elin tamamlanınca son taşı "Bitir" ile at. Çiftten ya da okey atarak bitmek 2 kat.',
      'Göstergenin aynısı elindeyse ilk sıranda "Gösterge" butonuyla +1 puan al.',
    ],
  },
  sonkart: {
    c: '#e53935',
    m: 15,
    r: [
      'Yerdeki kartla aynı renk ya da aynı sayı/simge at.',
      '+2 ve +4 sıradakine kart çektirir, ⊘ pas geçirir, ⇄ yönü değiştirir.',
      'Renk Seç her zaman atılır. +4 ise sadece elinde o renkten kart yokken atılmalı: rakip itiraz edebilir (haklıysa sen 4, haksızsa o 6 kart çeker).',
      'Oynayacak kartın yoksa çek. Tek kart kalınca UNO! bas, unutursan yakalanırsın: +2.',
      'Elini ilk bitiren, diğerlerinin kartları kadar puan alır.',
    ],
  },
  papaz: {
    c: '#7b2cbf',
    m: 8,
    r: [
      'Destedeki bir papaz çıkarılır, kartlar dağıtılır, eşler otomatik atılır.',
      'Sırayla yanındakinin kapalı kartlarından birini çek.',
      'Eşi varsa atılır. Kartları biten kurtulur.',
      'Sonunda elinde papaz kalan kaybeder.',
    ],
  },
  yalanci: {
    c: '#9d0208',
    m: 12,
    r: [
      'Sırayla As, 2, 3… diye ilerlenir. Sıra sende hangi sayıysa onu atmalısın.',
      '1-4 kartı kapalı at. Elinde yoksa yalan söyle!',
      'İnanmayan "YALAN!" der. Yalansa atan, doğruysa itiraz eden yığını alır.',
      'Elini ilk bitiren kazanır.',
    ],
  },
  otuzbir: {
    c: '#264653',
    m: 6,
    r: [
      "İki kartla başlarsın. Kart çekerek 31'e yaklaş.",
      'Resimli kartlar 10, As 1 ya da 11 sayılır.',
      "31'i geçen yanar. Herkes durunca en yakın olan +3, tam 31 +5.",
    ],
  },
  yazboz: {
    c: '#5c677d',
    m: 0,
    r: [
      'Masada oynadığınız gerçek oyunların skorunu tutar.',
      'Herkes aynı tabloyu görür.',
      'Bitirince puanlar aile ligine yazılır.',
    ],
  },
};
