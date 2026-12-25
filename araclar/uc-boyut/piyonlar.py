# Kızma Birader piyonları (kz0..kz7) ve Emlak Kralı taşları (em0..em7): her renk ayrı bir biçim
import sys
from ortak import *
BOY = int(os.environ.get('BOY', '192')); ORN = int(os.environ.get('ORN', '72'))
GOVDE = egri([(0,0),(.46,0),(.5,.04),(.5,.12),(.44,.17),(.3,.24),(.2,.42),(.165,.64),(.2,.76),(.27,.8),(.27,.86),(.15,.9),(0,.91)], 8)
def cek(ad, yuk=.66, olcek=1.86, boy=BOY):
    golge(); kamera((0, -5.2, 4.7), (0, 0, yuk), olcek=olcek, boy=(boy, boy)); ciz(ad, ORN)

def piyon(i):
    temiz(); studyo(); m = plastik(RENKLER[i]); torna(GOVDE, m)
    if i == 0: kure(.3, (0,0,1.13), m)
    elif i == 1:   # taç
        torna([(0,.9),(.2,.9),(.27,1.0),(.31,1.22),(.27,1.22),(.23,1.06),(0,1.05)], m)
        for k in range(6):
            a = k*PI/3; silindir(.075, .24, (.27*math.cos(a), .27*math.sin(a), 1.3), m, pah=.01, r2=.005, n=24); kure(.055, (.27*math.cos(a), .27*math.sin(a), 1.43), metal())
        kure(.17, (0,0,1.12), metal())
    elif i == 2:   # soğan kubbe
        torna(egri([(0,.9),(.2,.92),(.31,1.06),(.27,1.24),(.12,1.4),(.045,1.54),(.02,1.64),(0,1.66)], 8), m); kure(.05, (0,0,1.68), metal())
    elif i == 3:   # elmas
        n = 8; torna([(0,.86),(.06,.9),(.34,1.16),(.34,1.2),(.2,1.36),(0,1.36)], mal(RENKLER[3], .08, kat=1, kat_puruz=.02), n=n)
        for f in bpy.context.view_layer.objects.active.data.polygons: f.use_smooth = False
    elif i == 4:   # yıldız
        P = [((.36 if k % 2 == 0 else .165)*math.sin(k*PI/5), (.36 if k % 2 == 0 else .165)*math.cos(k*PI/5)) for k in range(10)]
        levha(P, .12, m, (0, 0, 1.22), pah=.05, don=(74, 0, 0))
    elif i == 5:   # kalp
        # kalbin üst girintisi ve alt ucu kütleştirilir, yoksa pah oralarda diken yapar
        P = [(.021*(16*math.sin(t)**3), .021*(13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t))) for t in [k*2*PI/72 for k in range(72)] if .42 < t < 2*PI-.42 and abs(t-PI) > .12]
        levha(P, .13, m, (0, 0, 1.24), pah=.07, don=(74, 0, 0))
    elif i == 6:   # mantar
        torna(egri([(0,.9),(.17,.92),(.36,1.0),(.38,1.08),(.3,1.24),(.14,1.35),(0,1.38)], 8), m)
        for a, r, z in [(0.2,.27,1.24),(2.3,.27,1.24),(4.3,.26,1.25),(1.2,.12,1.345),(3.4,.34,1.12),(5.4,.33,1.14)]: kure(.055, (r*math.cos(a-1.2), r*math.sin(a-1.2), z), mal('#ffffff', .4))
    elif i == 7:   # kale
        torna([(0,.88),(.2,.9),(.29,1.02),(.31,1.06),(.31,1.24),(0,1.24)], m)
        for k in range(6):
            a = k*PI/3+.3; kutu((.13,.15,.16), (.245*math.cos(a), .245*math.sin(a), 1.3), m, pah=.02, don=(0,0,math.degrees(a)))
    cek(f'kz{i}')

def kaide(r, R=.6, h=.13):
    m = plastik(r); silindir(R, h, (0,0,h/2), m, pah=.05, n=96); halka(R*.86, .018, (0,0,h), metal()); return h

def tas(i):
    temiz(); studyo(); r = '#ffb300' if i == 1 else RENKLER[i]; m = plastik(r); f = mal(FILDISI, .35, kat=.4); k = mal(KOYU, .3, kat=.5); cam = mal('#20344c', .05, kat=1); alt = metal(); z = kaide(r)
    if i == 0:     # nostaljik tramvay
        y = z+.12; kutu((.98,.5,.36), (0,0,y+.22), m, pah=.07); kutu((1.0,.52,.05), (0,0,y+.24), f, pah=.015); kutu((.94,.46,.26), (0,0,y+.52), f, pah=.05)
        for x in (-.33,-.11,.11,.33): kutu((.17,.5,.17), (x,0,y+.52), cam, pah=.02)
        for s in (-1,1): kutu((.02,.3,.15), (.475*s,0,y+.52), cam, pah=.008)
        kutu((1.04,.54,.07), (0,0,y+.69), m, pah=.03); kutu((.5,.26,.07), (0,0,y+.75), f, pah=.03)
        for x in (-.28,.28):
            for s in (-1,1): silindir(.1, .08, (x,.2*s,z+.1), k, pah=.015, don=(90,0,0), n=40)
        kure(.055, (-.5,0,y+.2), mal('#fff2b0', .2, isima='#ffe08a', isima_guc=2)); cizgi([(.1,0,y+.78),(.02,0,y+1.0),(-.22,0,y+1.05)], .014, k); don = -28
    elif i == 1:   # taksi
        y = z+.1; kutu((1.06,.52,.24), (0,0,y+.17), m, pah=.09); kutu((.56,.46,.26), (.04,0,y+.38), m, pah=.1); kutu((.44,.475,.15), (.04,0,y+.385), cam, pah=.03); kutu((.575,.38,.15), (.04,0,y+.385), cam, pah=.03)
        for x in (-.33,.34):
            for s in (-1,1): silindir(.13, .1, (x,.23*s,z+.13), k, pah=.03, don=(90,0,0), n=48); silindir(.06, .11, (x,.235*s,z+.13), metal('#c9ced6'), pah=.01, don=(90,0,0), n=32)
        kutu((.2,.12,.09), (.04,0,y+.55), mal('#ffffff', .3, isima='#fff3c8', isima_guc=.7), pah=.02)
        for j in range(8):
            for q in range(2):
                if (j+q) % 2 == 0: kutu((.075,.53,.035), (-.29+j*.082,0,y+.17+q*.036), k, pah=.002)
        for s in (-1,1): kure(.05, (-.52,.17*s,y+.19), mal('#fff6cf', .15, isima='#fff0b0', isima_guc=1.5)); don = -30
    elif i == 2:   # çaydanlık
        torna(egri([(0,z),(.3,z),(.42,z+.1),(.46,z+.26),(.38,z+.44),(.24,z+.52),(0,z+.53)], 8), m); torna(egri([(0,z+.5),(.25,z+.51),(.22,z+.58),(.08,z+.64),(0,z+.65)], 8), m); kure(.065, (0,0,z+.7), alt); halka(.245, .018, (0,0,z+.52), alt)
        cizgi([(-.36,0,z+.2),(-.56,0,z+.24),(-.62,0,z+.42),(-.76,0,z+.54)], .06, m); cizgi([(.36,0,z+.42),(.62,0,z+.5),(.72,0,z+.28),(.56,0,z+.12),(.4,0,z+.14)], .045, k)
        for q in range(8): kure(.03, (.455*math.cos(q*PI/4+.4),.455*math.sin(q*PI/4+.4),z+.26), f)
        don = -20
    elif i == 3:   # vapur
        P = [(-.62,0),(-.42,.2),(-.1,.25),(.4,.25),(.56,.17),(.56,-.17),(.4,-.25),(-.1,-.25),(-.42,-.2)]
        levha(P, .2, m, (0,0,z+.17), pah=.045); levha([(a*.93,b*.9) for a,b in P], .05, f, (0,0,z+.32), pah=.012)
        kutu((.74,.36,.17), (.08,0,z+.43), f, pah=.03); kutu((.76,.38,.03), (.08,0,z+.53), m, pah=.01); kutu((.46,.28,.15), (.05,0,z+.62), f, pah=.03); kutu((.5,.32,.03), (.05,0,z+.71), m, pah=.01)
        for x in (-.2,-.06,.08,.22,.36): silindir(.035, .38, (x,0,z+.43), cam, pah=.004, don=(90,0,0), n=24)
        silindir(.085, .3, (.16,0,z+.86), mal('#f7c52b', .3, kat=.5), pah=.02, r2=.075); silindir(.086, .07, (.16,0,z+.98), k, pah=.01); cizgi([(-.34,0,z+.5),(-.36,0,z+.95)], .012, alt); don = -26
    elif i == 4:   # sıcak hava balonu
        torna(egri([(0,z+.44),(.1,z+.45),(.2,z+.56),(.4,z+.84),(.44,z+1.04),(.34,z+1.28),(.16,z+1.4),(0,z+1.42)], 8), m, n=96); b = bpy.context.view_layer.objects.active
        b.data.materials.append(f); n = 96
        for p in b.data.polygons:
            a = (math.atan2(p.center.y, p.center.x)+PI)/(2*PI)*8
            if int(a) % 2: p.material_index = 1
        kutu((.2,.2,.17), (0,0,z+.1), ahsap('#a8672e', '#6e3f17'), pah=.035)
        for a in range(4):
            x, y = .09*(1 if a in (0,1) else -1), .09*(1 if a in (0,3) else -1); cizgi([(x,y,z+.18),(x*1.15,y*1.15,z+.48)], .008, k, yumusak=False)
        don = 0
    elif i == 5:   # kedi
        torna(egri([(0,z),(.3,z),(.33,z+.1),(.3,z+.3),(.2,z+.5),(.12,z+.6),(0,z+.62)], 8), m); kure(.25, (0,-.03,z+.76), m, olcek=(1.1,.95,.95))
        for s in (-1,1):
            o = silindir(.1, .2, (.155*s,-.02,z+1.0), m, pah=.012, r2=.01, n=4, don=(0,14*s,45)); silindir(.055, .12, (.155*s,-.06,z+.985), f, pah=.004, r2=.005, n=4, don=(0,14*s,45))
            kure(.045, (.1*s,-.245,z+.79), k, olcek=(.8,.5,1.15)); kure(.014, (.088*s,-.27,z+.81), mal('#ffffff', .1)); kure(.09, (.13*s,-.25,z+.07), m, olcek=(.9,1.3,.8))
            for q in (-1,0,1): cizgi([(.08*s,-.265,z+.7+q*.012),(.27*s,-.25,z+.7+q*.045)], .006, f, yumusak=False)
        kure(.03, (0,-.275,z+.725), mal('#7a1f4e', .3)); cizgi([(.2,.12,z+.08),(.42,.1,z+.12),(.46,-.02,z+.34),(.38,-.08,z+.5)], .05, m); halka(.17, .026, (0,-.01,z+.56), alt); kure(.045, (0,-.19,z+.545), alt); don = -14
    elif i == 6:   # uçak
        h = z+.5; silindir(.05, .36, (0,0,z+.18), alt, pah=.01, r2=.03)
        kure(.5, (0,0,h), m, olcek=(1.12,.36,.36)); kutu((.3,1.22,.05), (-.1,0,h-.02), m, pah=.024); kutu((.17,.5,.04), (.47,0,h+.05), m, pah=.02); kutu((.18,.04,.24), (.48,0,h+.17), m, pah=.02)
        kure(.14, (-.16,0,h+.15), cam, olcek=(1.4,.8,.8))
        for s in (-1,1): kutu((.31,.13,.056), (-.1,.44*s,h-.02), f, pah=.01)
        kure(.06, (-.58,0,h), alt); kutu((.02,.5,.06), (-.6,0,h), k, pah=.01, don=(35,0,0)); kutu((.02,.5,.06), (-.6,0,h), k, pah=.01, don=(125,0,0)); don = -32
    elif i == 7:   # kule
        t = mal('#e9d7b4', .6); torna([(0,z),(.29,z),(.27,z+.08),(.245,z+.1),(.225,z+.78),(.28,z+.82),(.28,z+.88),(.23,z+.9),(.22,z+1.04),(0,z+1.05)], t); torna([(0,z+1.0),(.29,z+1.03),(.27,z+1.07),(.02,z+1.5),(0,z+1.5)], m); kure(.035, (0,0,z+1.53), alt); halka(.28, .02, (0,0,z+.86), m)
        for sat, zz in enumerate((.26,.46,.66)):
            for q in range(6): a = q*PI/3+sat*.5; kutu((.03,.07,.1), (.236*math.cos(a),.236*math.sin(a),z+zz), cam, pah=.01, don=(0,0,math.degrees(a)))
        for q in range(8): a = q*PI/4; kutu((.03,.08,.08), (.225*math.cos(a),.225*math.sin(a),z+.97), cam, pah=.01, don=(0,0,math.degrees(a)))
        don = 0
    g = [o for o in bpy.context.scene.objects if o.type in ('MESH','CURVE','FONT')]
    e = grup(*g); e.rotation_euler[2] = rad(don); cek(f'em{i}', yuk=.62, olcek=1.98)

if __name__ == "__main__":
  for a in (sys.argv[1:] or [f'kz{i}' for i in range(8)]+[f'em{i}' for i in range(8)]):
    (piyon if a.startswith('kz') else tas)(int(a[2:]))
