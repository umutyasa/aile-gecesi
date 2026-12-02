const L = s =>
  s
    .split('|')
    .map(x => x.trim())
    .filter(Boolean);

export const ISH_CATS = L(
  'İsim|Şehir|Hayvan|Bitki|Eşya|Ülke|Meslek|Yemek|Ünlü|Marka|Renk|Film/Dizi|Spor|Meyve/Sebze|Vücut Organı|Çizgi Film',
);
export const ISH_DEFAULT = ['İsim', 'Şehir', 'Hayvan', 'Bitki', 'Eşya', 'Ülke'];

export const CASUS_YER = L(
  'Hastane|Okul|Uçak|Plaj|Sinema|Restoran|Kuaför|Polis Merkezi|Market|Düğün Salonu|Hamam|Futbol Stadyumu|Uzay İstasyonu|Denizaltı|Korsan Gemisi|Hayvanat Bahçesi|Kütüphane|Banka|Otobüs Terminali|Kamp Alanı|Kayak Merkezi|Tren|Sirk|Müze|Cami Avlusu|Pazar Yeri|Berber|Eczane|Çay Bahçesi|Lunapark|İtfaiye|Otel|Spor Salonu|Kasap|Fırın|Köy Kahvesi|Hapishane|Mısır Piramidi|Askeri Kışla|Tiyatro',
);

export const CIZ = L(
  'ev|araba|kedi|köpek|güneş|ağaç|çiçek|balık|uçak|gemi|tren|bisiklet|şemsiye|gözlük|saat|telefon|bilgisayar|televizyon|kitap|kalem|makas|anahtar|kapı|pencere|merdiven|köprü|dağ|deniz|bulut|yağmur|kar tanesi|kardan adam|şimşek|gökkuşağı|ay|yıldız|roket|uzaylı|robot|hayalet|kale|taç|kılıç|kalkan|top|futbol|basketbol|kupa|madalya|pasta|dondurma|pizza|hamburger|simit|çay bardağı|kahve|elma|muz|karpuz|çilek|üzüm|havuç|mısır|yumurta|tavuk|inek|koyun|at|deve|fil|zürafa|aslan|maymun|penguen|yılan|kaplumbağa|kelebek|arı|örümcek|salyangoz|ahtapot|köpekbalığı|balina|yunus|kuş|baykuş|tavus kuşu|ayakkabı|şapka|eldiven|atkı|çorap|gömlek|elbise|yüzük|kolye|diş fırçası|tarak|ayna|yatak|sandalye|masa|lamba|buzdolabı|çamaşır makinesi|süpürge|kova|çekiç|testere|tornavida|ampul|pil|mıknatıs|pusula|harita|hazine sandığı|korsan|kovboy|doktor|polis|itfaiyeci|aşçı|öğretmen|futbolcu|palyaço|cadı|vampir|melek|kalp|gülen yüz|ağlayan yüz|gitar|davul|piyano|mikrofon|kulaklık|fotoğraf makinesi|balon|uçurtma|salıncak|kaydırak|çadır|kamp ateşi|volkan|ada|çöl|kaktüs|mantar|yaprak|orman|şelale|nehir|göl|kumdan kale|deniz kabuğu|çapa|deniz feneri|traktör|kamyon|otobüs|helikopter|ambulans|motosiklet|trafik lambası|benzin istasyonu|cami|kule|piramit|heykel|semaver|nazar boncuğu|lokum|baklava|döner|çiğ köfte|tavla|okey taşı|dürbün|teleskop|mikroskop|dinozor|ejderha|deniz kızı|sihirli değnek|kristal küre',
);

export const TABU = [
  ['Futbol', 'top', 'gol', 'maç', 'kale'],
  ['Doktor', 'hastane', 'hasta', 'ilaç', 'muayene'],
  ['Çay', 'demlik', 'bardak', 'şeker', 'içmek'],
  ['Deniz', 'su', 'mavi', 'tuzlu', 'plaj'],
  ['Telefon', 'aramak', 'mobil', 'ekran', 'mesaj'],
  ['Okul', 'öğretmen', 'öğrenci', 'ders', 'sınıf'],
  ['Bayram', 'şeker', 'tatil', 'el öpmek', 'harçlık'],
  ['Düğün', 'gelin', 'damat', 'evlilik', 'salon'],
  ['Simit', 'susam', 'halka', 'çay', 'fırın'],
  ['Kış', 'kar', 'soğuk', 'mevsim', 'mont'],
  ['Uçak', 'havaalanı', 'pilot', 'uçmak', 'bilet'],
  ['Pizza', 'İtalya', 'hamur', 'peynir', 'dilim'],
  ['Televizyon', 'kumanda', 'kanal', 'dizi', 'izlemek'],
  ['Kedi', 'miyav', 'fare', 'tüy', 'hayvan'],
  ['Polis', 'suçlu', 'karakol', 'düdük', 'hırsız'],
  ['Saat', 'zaman', 'akrep', 'yelkovan', 'dakika'],
  ['Baklava', 'şerbet', 'tatlı', 'fıstık', 'Gaziantep'],
  ['Doğum günü', 'pasta', 'mum', 'hediye', 'yaş'],
  ['Bisiklet', 'pedal', 'tekerlek', 'sürmek', 'zincir'],
  ['Güneş', 'sıcak', 'yaz', 'ışık', 'gökyüzü'],
  ['Ayna', 'yansıma', 'bakmak', 'cam', 'görüntü'],
  ['Dondurma', 'soğuk', 'külah', 'yaz', 'tatlı'],
  ['Berber', 'saç', 'traş', 'makas', 'kesmek'],
  ['Kitap', 'okumak', 'sayfa', 'yazar', 'kütüphane'],
  ['Hırsız', 'çalmak', 'polis', 'gece', 'kaçmak'],
  ['Market', 'alışveriş', 'kasa', 'sepet', 'reyon'],
  ['Kahve', 'Türk', 'fincan', 'fal', 'köpük'],
  ['Yağmur', 'şemsiye', 'bulut', 'ıslak', 'damla'],
  ['Tatil', 'deniz', 'otel', 'izin', 'bavul'],
  ['Asker', 'askerlik', 'üniforma', 'silah', 'vatan'],
  ['Gelin', 'düğün', 'beyaz', 'damat', 'kaynana'],
  ['Kaynana', 'gelin', 'anne', 'eş', 'damat'],
  ['Otobüs', 'durak', 'şoför', 'bilet', 'yolcu'],
  ['Ramazan', 'oruç', 'iftar', 'sahur', 'ay'],
  ['Sinema', 'film', 'perde', 'patlamış mısır', 'bilet'],
  ['Fırın', 'ekmek', 'sıcak', 'pişirmek', 'hamur'],
  ['Yılbaşı', 'Noel', 'çam ağacı', 'piyango', 'gece yarısı'],
  ['Mangal', 'et', 'kömür', 'piknik', 'ızgara'],
  ['Diş', 'fırça', 'ağız', 'dişçi', 'beyaz'],
  ['Gözlük', 'göz', 'cam', 'görmek', 'numara'],
  ['Kar', 'beyaz', 'kış', 'soğuk', 'kardan adam'],
  ['Hastane', 'doktor', 'hemşire', 'ameliyat', 'acil'],
  ['Tavla', 'zar', 'pul', 'oyun', 'kahvehane'],
  ['Uyku', 'yatak', 'gece', 'rüya', 'yorgun'],
  ['Para', 'banka', 'cüzdan', 'lira', 'zengin'],
  ['Araba', 'tekerlek', 'sürmek', 'motor', 'benzin'],
  ['Köpek', 'havlamak', 'kemik', 'sadık', 'kulübe'],
  ['Anneanne', 'nine', 'yaşlı', 'torun', 'anne'],
  ['Piknik', 'çimen', 'sepet', 'mangal', 'örtü'],
  ['Gökkuşağı', 'renk', 'yağmur', 'yedi', 'güneş'],
  ['Arı', 'bal', 'sokmak', 'kovan', 'vızz'],
  ['Muz', 'sarı', 'meyve', 'maymun', 'kabuk'],
  ['Kale', 'kaleci', 'gol', 'kral', 'sur'],
  ['Hamam', 'kese', 'köpük', 'sıcak', 'natır'],
  ['Lokum', 'şeker', 'Türk', 'kahve', 'tatlı'],
  ['Ninni', 'bebek', 'uyumak', 'şarkı', 'anne'],
  ['Pazar', 'sebze', 'meyve', 'tezgah', 'hafta'],
  ['Bakkal', 'dükkan', 'mahalle', 'veresiye', 'market'],
  ['Kurban', 'bayram', 'koç', 'et', 'kesmek'],
  ['Mektup', 'zarf', 'posta', 'yazmak', 'pul'],
  ['Robot', 'makine', 'yapay', 'metal', 'insan'],
  ['Ejderha', 'ateş', 'kanat', 'masal', 'kertenkele'],
  ['Hazine', 'altın', 'sandık', 'korsan', 'harita'],
  ['Penguen', 'kutup', 'kuş', 'buz', 'siyah beyaz'],
  ['Saç', 'kafa', 'tarak', 'berber', 'kel'],
  ['Nazar', 'boncuk', 'göz', 'mavi', 'kem'],
  ['Kına gecesi', 'gelin', 'düğün', 'kırmızı', 'el'],
  ['Çorba', 'kaşık', 'mercimek', 'sıcak', 'kase'],
  ['Pilot', 'uçak', 'kokpit', 'uçmak', 'kaptan'],
  ['Plaj', 'kum', 'deniz', 'havlu', 'şezlong'],
  ['Fil', 'hortum', 'büyük', 'Afrika', 'gri'],
  ['Zürafa', 'boyun', 'uzun', 'Afrika', 'benek'],
  ['Kahvaltı', 'sabah', 'peynir', 'zeytin', 'çay'],
  ['Bulaşık', 'yıkamak', 'tabak', 'makine', 'deterjan'],
  ['Ütü', 'kırışık', 'sıcak', 'gömlek', 'buhar'],
  ['Şemsiye', 'yağmur', 'açmak', 'ıslanmak', 'sap'],
];

export const FILMLER = L(
  'Hababam Sınıfı|Eşkıya|Yahşi Batı|Vizontele|G.O.R.A.|Arog|Babam ve Oğlum|Recep İvedik|Düğün Dernek|Kuzey Güney|Aşk-ı Memnu|Kurtlar Vadisi|Ezel|Diriliş Ertuğrul|Muhteşem Yüzyıl|Avrupa Yakası|Leyla ile Mecnun|Kardeşim Benim|Ayla|Mucize|Kelebeğin Rüyası|Organize İşler|Selvi Boylum Al Yazmalım|Tosun Paşa|Süt Kardeşler|Şaban Oğlu Şaban|Neşeli Günler|Gülen Gözler|Kibar Feyzo|Hokkabaz|Titanik|Aslan Kral|Harry Potter|Örümcek Adam|Batman|Süpermen|Buz Devri|Karayip Korsanları|Yüzüklerin Efendisi|Avatar|Jurassic Park|Terminatör|Matrix|Rocky|Karlar Ülkesi|Shrek|Oyuncak Hikayesi|Kayıp Balık Nemo|Kral Şakir|Keloğlan|Pinokyo|Kırmızı Başlıklı Kız|Pamuk Prenses|Alaaddin|Ali Baba ve Kırk Haramiler|Nasreddin Hoca|Temel Reis|Tom ve Jerry|Şirinler|Pepee|Rafadan Tayfa|Evden Kaçış|Hızlı ve Öfkeli|Yıldız Savaşları|Çakallarla Dans|Ali Kundilli|Eyvah Eyvah|Kocan Kadar Konuş|Bizim Aile|Hayat Bilgisi|Çocuklar Duymasın|Seksenler|Arka Sokaklar|Kuruluş Osman|Yalı Çapkını|Kızılcık Şerbeti|Gibi|Bir Zamanlar Çukurova|Kara Sevda|Sıfır Bir|Ölümlü Dünya',
);

export const KIM = L(
  'Sofrada en çok kim yer?|Kim en geç uyanır?|Telefonu en çok kim kurcalar?|Kim en çok söylenir?|Kim kumandayı bırakmaz?|Zombi istilasında ilk kim yakalanır?|Kim en iyi yemeği yapar?|Kim ilk ağlar duygusal filmde?|Kim yolda kaybolur?|Kim en çok para harcar?|Kim gizlice tatlı yer?|Kim en çok güler?|Kim şaka yapmaya en meraklı?|Kim en geç hazırlanır?|Kim en iyi dans eder?|Kim milyoner olursa her şeyi harcar?|Kim en çok uyur?|Kim hayalet görse en çok korkar?|Kim en iyi sır tutar?|Kim en kötü sır tutar?|Kim televizyon karşısında uyuyakalır?|Kim en çok çay içer?|Kim en dağınık?|Kim en titiz?|Kim yarışma programına çıksa kazanır?|Kim bir adada tek başına en uzun yaşar?|Kim en çok bağırır maç izlerken?|Kim en iyi hikaye anlatır?|Kim en çok "Bir dakika" der?|Kim alışverişe çıkınca saatlerce döner?|Kim en uzun telefonda konuşur?|Kim bulaşıktan en çok kaçar?|Kim en iyi araba kullanır?|Kim ünlü olurdu?|Kim en çok selfie çeker?|Kim kayınvalidesiyle en iyi anlaşır?|Kim en çok yalan söyler oyunlarda?|Kim en hırslı oyuncu?|Kim kaybedince en çok bozulur?|Kim en çok acıkır?|Kim süper kahraman olsa en işe yaramaz gücü alır?|Kim en çok eşya kaybeder?|Kim en romantik?|Kim en çok dedikodu yapar?|Kim en iyi taklit yapar?|Kim en erken yatar?|Kim en çok sinirlenir trafikte?|Kim en iyi hediye alır?|Kim en çok "Ben demiştim" der?|Kim gece mutfağa iner?',
);

export const DOGRULUK = L(
  'En son ne zaman ağladın?|Ailede en çok kimi taklit edebilirsin?|Hiç birine söylemediğin bir korkun ne?|Çocukken yaptığın en büyük yaramazlık neydi?|Bir gün görünmez olsan ne yapardın?|En utandığın anı ne?|En sevdiğin aile üyesi kim, neden? (kaçmak yok)|Hayatındaki en iyi gün hangisiydi?|Hiç bir yemeği beğenmiş gibi yaptın mı?|Telefonunda en son kime mesaj attın?|Sana en çok güldüren anı hangisi?|Bir süper gücün olsa ne olurdu?|Hiç bir hediyeyi beğenmeyip beğenmiş gibi yaptın mı?|En sevdiğin çizgi film hangisiydi?|Seni en çok ne sinirlendirir?|Bir günlüğüne kim olmak isterdin?|En son ne zaman yalan söyledin?|Okulda en sevdiğin ders neydi?|Ailemizde en komik kim?|Hiç gizlice birinin yemeğinden yedin mi?',
);
export const CESARET = L(
  '30 saniye boyunca tavuk gibi yürü|Bir şarkının nakaratını yüksek sesle söyle|Sağındaki kişiye 3 iltifat et|10 şınav çek|1 dakika boyunca gülmeden dur, herkes seni güldürmeye çalışacak|Bir hayvan taklidi yap, herkes tahmin etsin|En sevdiğin dansı göster|Sesini değiştirerek bir haber spikeri ol|Bir limon dilimi ye|Gözlerin kapalı 10 saniye tek ayak üstünde dur|Bir dakika boyunca sadece şarkı söyleyerek konuş|Ailenden birinin yürüyüşünü taklit et|Bir tekerleme söyle, hata yaparsan baştan|Komik bir yüz yap, fotoğrafı çekilecek|Herkese birer sarılma ver|5 saniyede 5 meyve say|Bir reklam filmi canlandır|Bir sonraki tura kadar robot gibi konuş|Kendi kendine bir masal anlat 30 saniye|Herkesin önünde bir fıkra anlat',
);

export const EMOJI = [
  ['👨‍🏫🏫😂', 'Hababam Sınıfı', 'Film'],
  ['🚢🧊💔', 'Titanik', 'Film'],
  ['🦁👑', 'Aslan Kral', 'Film'],
  ['🕷️🧑', 'Örümcek Adam', 'Film'],
  ['❄️👸', 'Karlar Ülkesi', 'Film'],
  ['🦖🏝️', 'Jurassic Park', 'Film'],
  ['🐠🔍', 'Kayıp Balık Nemo', 'Film'],
  ['🧙‍♂️👓⚡', 'Harry Potter', 'Film'],
  ['💍🌋', 'Yüzüklerin Efendisi', 'Film'],
  ['🏴‍☠️🌊🚢', 'Karayip Korsanları', 'Film'],
  ['🧔🍳👨‍👦', 'Babam ve Oğlum', 'Film'],
  ['🤠🌵🇹🇷', 'Yahşi Batı', 'Film'],
  ['👽🛸🇹🇷', 'G.O.R.A.', 'Film'],
  ['📺📡🏘️', 'Vizontele', 'Film'],
  ['🐒👨', 'Kral Şakir', 'Çizgi Film'],
  ['💪🥫⚓', 'Temel Reis', 'Çizgi Film'],
  ['🐱🐭', 'Tom ve Jerry', 'Çizgi Film'],
  ['🔵👖🍄', 'Şirinler', 'Çizgi Film'],
  ['💧🪨🕳️', 'Damlaya damlaya göl olur', 'Atasözü'],
  ['🌳🍎👇', 'Armut dibine düşer', 'Atasözü'],
  ['🐄🥛', 'Süt dökmüş kedi gibi', 'Deyim'],
  ['🔨🔥🧲', 'Demir tavında dövülür', 'Atasözü'],
  ['🗣️🥇🤐🥈', 'Söz gümüşse sükut altındır', 'Atasözü'],
  ['👀❌❤️❌', 'Gözden ırak olan gönülden de ırak olur', 'Atasözü'],
  ['🐟🧠🔝', 'Balık baştan kokar', 'Atasözü'],
  ['🌙🌅🚶', 'Sabah ola hayrola', 'Deyim'],
  ['🐫⛪', 'Deveye hendek atlatmak', 'Deyim'],
  ['🍯👆', 'Bal tutan parmağını yalar', 'Atasözü'],
  ['🐺🐑', 'Kuzu postuna bürünmüş kurt', 'Deyim'],
  ['🤝🏠🪵', 'Birlikten kuvvet doğar', 'Atasözü'],
  ['🚶‍♂️💧🐢', 'Yavaş yavaş giden yol alır', 'Atasözü'],
  ['🧄🧅', 'Sarımsak ile soğan', 'Deyim'],
  ['🌧️☂️🏃', 'Yağmurdan kaçarken doluya tutulmak', 'Deyim'],
  ['⚽🇹🇷🏆', 'Milli Takım', 'Genel'],
  ['🎂🕯️🎉', 'Doğum günü', 'Genel'],
  ['🌙⭐🇹🇷', 'Türk bayrağı', 'Genel'],
  ['🍞🧀🫒☕', 'Kahvaltı', 'Genel'],
  ['🥙🔥', 'Döner', 'Yemek'],
  ['🍵🥯', 'Çay simit', 'Yemek'],
  ['🧿👁️', 'Nazar boncuğu', 'Genel'],
];

export const VK_ROLES = {
  vampir: { n: 'Vampir', em: '🧛', d: 'Geceleri bir köylüyü avla. Gündüz kendini sakla.' },
  koylu: { n: 'Köylü', em: '🧑‍🌾', d: 'Gündüz tartışarak vampirleri bul ve as.' },
  doktor: { n: 'Doktor', em: '🩺', d: 'Her gece birini koru. Vampir onu seçerse kurtulur.' },
  kahin: { n: 'Kahin', em: '🔮', d: 'Her gece birinin vampir olup olmadığını öğren.' },
};

// harf sıklığı (Kelime Avı tablosu)
export const TR_FREQ =
  'AAAAAAAAAAAAEEEEEEEEEİİİİİİİİNNNNNNNRRRRRRLLLLLLIIIIIKKKKKDDDDMMMMYYYYUUUTTTSSSBBBOOOÜÜŞŞZZGGÇÇHHCCPPVÖFĞ';
