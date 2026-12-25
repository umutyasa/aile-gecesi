"""Blender çıktılarını oyunun kullandığı boyda WebP yapar: python3 resim.py <png klasörü>
Çıktı: web/img/uc/<ad>.webp ve hepsinin sınıfları, web/css/uc.css (<i class="uc u-kz0"></i>).
Boylar, telefonda göründüğü ölçünün en çok üç katıdır."""
import os, sys
import numpy as np
from PIL import Image

K = sys.argv[1]
H = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'web', 'img', 'uc')
os.makedirs(H, exist_ok=True)
for f in os.listdir(H): os.remove(os.path.join(H, f))
ZEMIN = ('tahta', 'istaka', 'deniz', 'cark-ok', 'ok-tas', 'tb-pul', 'harf-tas')  # yalnız css'te zemin olarak geçenler
BOY = {
    # ad ya da ön ek: (genişlik, kalite, saydam boşluk kırpılsın mı)
    'kz': (112, 86, 0), 'em': (128, 86, 0), 'dm-': (132, 86, 0), 'dt-': (150, 84, 0), 'xo-': (264, 86, 0),
    'tb-tas': (300, 84, 0), 'tb-pul': (96, 82, 0), 'tb-torba': (220, 84, 0), 'ok-tas': (150, 84, 1), 'ok-arka': (150, 84, 1), 'ok-deste': (180, 84, 0),
    'harf-tas': (160, 82, 0), 'zar': (168, 86, 0), 'ev': (96, 86, 0), 'otel': (96, 86, 0), 'para': (120, 84, 0), 'bomba': (440, 80, 0), 'dg-': (600, 78, 0), 'md-': (132, 86, 0),
    's-': (288, 76, 0), 'kardan': (460, 80, 0), 'tahta-xox': (720, 80, 0), 'tahta-dama': (880, 78, 0), 'tahta-dort': (900, 80, 0), 'tahta-kizma': (960, 80, 0), 'istaka': (900, 78, 0),
    'gm': (0, 84, 0), 'deste-': (200, 82, 0), 'deniz': (512, 74, 0), 'cark-cerceve': (720, 82, 0), 'cark-gobek': (200, 84, 0), 'cark-ok': (150, 84, 0), 'koy-': (840, 80, 0), 'ana-sahne': (900, 74, 0),
}
def golge_soldur(i, pay=.12):
    """Resmin kenarında kesilen gölge, sınıra varmadan yumuşakça biter"""
    a = np.asarray(i).astype(np.float32); h, w = a.shape[:2]
    kenar = lambda n: np.clip(np.minimum(np.arange(n)+.5, n-.5-np.arange(n))/(n*pay), 0, 1)
    f = np.minimum.outer(kenar(h), kenar(w)); f = f*f*(3-2*f)
    golge = (a[..., :3].max(-1) < 40) & (a[..., 3] < 215)
    a[..., 3] = np.where(golge, a[..., 3]*f, a[..., 3]); return Image.fromarray(a.astype(np.uint8))
top = 0
for f in sorted(os.listdir(K)):
    ad = f[:-4]
    e = max((b for b in BOY if ad.startswith(b)), key=len, default=None)
    if not f.endswith('.png') or e is None: continue
    gen, kalite, kirp = BOY[e]
    i = Image.open(os.path.join(K, f)).convert('RGBA')
    if not kirp and not ad.startswith(('tahta', 'istaka', 'deniz', 'cark-cer')): i = golge_soldur(i)
    if kirp: i = i.crop(i.getchannel('A').point(lambda a: 255 if a > 90 else 0).getbbox())
    if gen and i.width > gen: i = i.resize((gen, round(i.height*gen/i.width)), Image.LANCZOS)
    if i.getchannel('A').getextrema()[0] == 255: i = i.convert('RGB')
    y = os.path.join(H, ad+'.webp')
    i.save(y, quality=kalite, alpha_quality=80, method=6)
    top += os.path.getsize(y)
    print(f'{ad:16}{i.width}x{i.height}  {os.path.getsize(y)/1024:.1f} KB')
print('toplam', top//1024, 'KB')
adlar = sorted(f[:-5] for f in os.listdir(H) if f.endswith('.webp') and not f.startswith(ZEMIN))
with open(os.path.join(H, '..', '..', 'css', 'uc.css'), 'w', encoding='utf8') as c:
    c.write('''/* araclar/uc-boyut/resim.py yazar: Blender'da çizilmiş üç boyutlu parçalar */
.uc {
  display: block;
  background: center / contain no-repeat;
  pointer-events: none;
}
'''+''.join(f'.u-{a} {{\n  background-image: url(../img/uc/{a}.webp);\n}}\n' for a in adlar))
