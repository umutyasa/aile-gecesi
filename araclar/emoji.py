"""Üç boyutlu emoji resimleri: kaynak koddaki bütün emojiler ve sohbette sık yazılanlar.
Kaynak: Microsoft Fluent Emoji 3D (MIT), npm paketi @lobehub/fluent-emoji-3d
  npm pack @lobehub/fluent-emoji-3d && tar xf lobehub-*.tgz
  python3 araclar/emoji.py package/assets
Çıktı: web/img/e/<kod>.webp ve web/js/emoji-liste.js"""
import glob, os, re, sys
from PIL import Image
import numpy as np

KAYNAK = sys.argv[1]
KOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web')
SOHBET = '😀😃😄😁😆😅😂🤣😊😇🙂🙃😉😌😍🥰😘😗😙😚😋😛😝😜🤪🤨🧐🤓😎🥸🤩🥳😏😒😞😔😟😕🙁☹️😣😖😫😩🥺😢😭😤😠😡🤬🤯😳🥵🥶😱😨😰😥😓🤗🤔🤭🤫🤥😶😐😑😬🙄😯😦😧😮😲🥱😴🤤😪😵🤐🥴🤢🤮🤧😷🤒🤕🤑🤠😈👿👹👺🤡💩👻💀☠️👽👾🤖😺😸😹😻😼😽🙀😿😾👋🤚🖐️✋🖖👌🤌🤏✌️🤞🤟🤘🤙👈👉👆👇☝️👍👎✊👊🤛🤜👏🙌👐🤲🤝🙏💪❤️🧡💛💚💙💜🖤🤍🤎💔💕💞💓💗💖💘💝💯💢💥💫💦💨🎉🎊🔥⭐🌟✨⚡☕🍀🎁🏆🥇🥈🥉🎂🍕🍿🎵🎶🌹🌞🌙'
PIC = '[\U0001F000-\U0001FAFF\u2190-\u21FF\u2300-\u23FF\u25A0-\u27BF\u2934\u2935\u2B00-\u2BFF]'
RE = re.compile(f'(?:[\U0001F1E6-\U0001F1FF]{{2}}|{PIC}(?:[\U0001F3FB-\U0001F3FF]|\uFE0F)?(?:\u200D{PIC}\uFE0F?)*)')
kod = lambda e: '-'.join(f'{ord(c):04x}' for c in e if c != '\uFE0F')
var = {os.path.basename(f)[:-5].replace('-fe0f', ''): f for f in glob.glob(os.path.join(KAYNAK, '*.webp'))}
kendi = os.path.join(KOK, 'js', 'emoji-liste.js')
metin = ''.join(open(f, encoding='utf8').read() for f in glob.glob(os.path.join(KOK, 'js', '**', '*.js'), recursive=True) if os.path.abspath(f) != os.path.abspath(kendi))
avatar = re.search(r'AVATARS = \[(.*?)\]', metin, re.S).group(1)
buyuk = {kod(e) for e in RE.findall(avatar)}
# Kaynakta siyaha yakın siluetler; koyu zeminde kaybolmasın diye aynı ışıkla maviye boyanır.
SILUET = {'1f5e3', '1f3b5', '1f3b6'}
iri = {kod(e) for e in '✊✋✌💥'}  # oyunda büyük görünenler
bulunan = {}
for e in RE.findall(metin+SOHBET):
    # yazı biçimindeki işaretler (♠, ▶) resme çevrilmez: emoji sayılmaları için FE0F ya da kendi emoji biçimi gerekir
    if '\uFE0F' in e or ord(e[0]) >= 0x1F000 or kod(e) in {kod(x) for x in '⌚⌛⏩⏪⏫⏬⏰⏳☔☕♈♉♊♋♌♍♎♏♐♑♒♓♿⚓⚡⚪⚫⚽⚾⛄⛅⛎⛔⛪⛲⛳⛵⛺⛽✅✊✋✨❌❎❓❔❕❗➕➖➗➰➿⬛⬜⭐⭕'}:
        if kod(e) in var: bulunan.setdefault(e, kod(e))
        else: print('yok:', e, kod(e))
hedef = os.path.join(KOK, 'img', 'e'); os.makedirs(hedef, exist_ok=True)
for f in glob.glob(os.path.join(hedef, '*.webp')): os.remove(f)
boy = 0

def boya(im):
    a = np.asarray(im).astype(float).copy()
    l = a[..., :3] @ np.array([.299, .587, .114])
    dip, tepe = np.percentile(l[a[..., 3] > 40], [2, 98])
    t = np.clip((l - dip) / (tepe - dip), 0, 1)[..., None]
    a[..., :3] = (1 - t) * np.array([44, 96, 170]) + t * np.array([176, 214, 252])
    return Image.fromarray(a.astype('uint8'), 'RGBA')


for k in sorted(set(bulunan.values())):
    n = 256 if k in iri else 192 if k in buyuk else 128
    yol = os.path.join(hedef, k+'.webp')
    im = Image.open(var[k]).convert('RGBA')
    (boya(im) if k in SILUET else im).resize((n, n), Image.LANCZOS).save(yol, quality=80, alpha_quality=85, method=6)
    boy += os.path.getsize(yol)
with open(kendi, 'w', encoding='utf8') as f:
    f.write('// araclar/emoji.py yazar: üç boyutlu resmi olan emojiler\nexport const LISTE =\n  \''+' '.join(sorted(bulunan))+"';\n")
print(len(bulunan), 'emoji', len(set(bulunan.values())), 'resim', boy//1024, 'KB')
