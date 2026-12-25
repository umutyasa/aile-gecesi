# Oyun simgeleri: lobi karosu, başlık ve "Nasıl oynanır" için her oyuna özel küçük sahne
import sys, random
from ortak import *
ORN = int(os.environ.get('ORN', '72')); BOY = int(os.environ.get('BOY', '256')); YF = YAZI
KG = '#fffdf6'
def bas(k=.92, ortam=.4): temiz(); studyo(k, ortam=ortam)
def cek(ad, olcek=2.3, yuk=.62, egim=24, x=0):
    e = rad(egim); golge(); kamera((x, -8*math.cos(e), yuk+8*math.sin(e)), (x, 0, yuk), olcek=olcek, boy=(BOY, BOY)); ciz('s-'+ad, ORN)
def top(l, yer=(0,0,0), don=(0,0,0), olcek=1):
    e = grup(*l); e.location = yer; e.rotation_euler = [rad(a) for a in don]; e.scale = (olcek,)*3; return e
def yeni():
    """Şu ana kadarki nesneleri kaydeder; dönen işlev o andan beri eklenenleri verir"""
    once = set(bpy.context.scene.objects); return lambda: [o for o in bpy.context.scene.objects if o not in once and o.parent is None]
def yuv(w, h, r, n=7):
    L = []
    for cx, cy, a in ((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for k in range(n+1): t = rad(a+90*k/n); L.append((cx+r*math.cos(t), cy+r*math.sin(t)))
    return L
KALP = [(.0305*(16*math.sin(t)**3), .0305*(13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t))) for t in [k*2*PI/72 for k in range(72)] if .3 < t < 2*PI-.3 and abs(t-PI) > .1]
KARO = [(0,.52),(.36,0),(0,-.52),(-.36,0)]
def yildiz(R=.5, r=.22): return [((R if k % 2 == 0 else r)*math.sin(k*PI/5), (R if k % 2 == 0 else r)*math.cos(k*PI/5)) for k in range(10)]
def tur(s, m, b=1.0, kalin=.03, yer=(0,0,0), don=(0,0,0), pah=.01):
    """Kart türü: maça, kupa, karo, sinek"""
    f = yeni()
    if s == 'k': levha([(x*b, y*b) for x, y in KALP], kalin, m, pah=pah)
    elif s == 'r': levha([(x*b, y*b) for x, y in KARO], kalin, m, pah=pah)
    elif s == 'm': levha([(x*b, -y*b+.05*b) for x, y in KALP], kalin, m, pah=pah); levha([(-.05*b,-.1*b),(.05*b,-.1*b),(.17*b,-.56*b),(-.17*b,-.56*b)], kalin, m, pah=pah)
    else:
        for x, y in ((0,.24),(-.25,-.1),(.25,-.1)): silindir(.235*b, kalin+2*pah, (x*b, y*b, 0), m, pah=pah)
        levha([(-.05*b,.1*b),(.05*b,.1*b),(.17*b,-.52*b),(-.17*b,-.52*b)], kalin, m, pah=pah)
    return top(f(), yer, don)
def kart(yz='', s=None, r='#1a1f2b', yer=(0,0,0), don=(0,0,0), zemin=KG, b=1.0, orta=None):
    f = yeni(); levha(yuv(1.0,1.42,.11), .012, mal(zemin, .4, kat=.3), pah=.008); m = mal(r, .4)
    if yz: yazi(yz, .4, .002, m, (-.31,.47,.018), font=YF, pah=.001); yazi(yz, .4, .002, m, (.31,-.47,.018), don=(0,0,180), font=YF, pah=.001)
    if s: tur(s, m, .22, .002, (-.31,.19,.018), pah=.001); tur(s, m, .62, .002, (0.06,-.04,.018), pah=.001)
    if orta: orta(m)
    return top(f(), yer, don, b)
def okeytas(n, r, yer, don=(0,0,0)):
    f = yeni(); kutu((1,1.36,.32), (0,0,0), mal('#f8eed6', .2, kat=.8, alt=.15), pah=.085, kesim=6); m = mal(r, .35); yazi(str(n), .74, .004, m, (0,.2,.165), font=YF, pah=.002); silindir(.105, .012, (0,-.42,.165), m, pah=0); return top(f(), yer, don)
def harf(h, yer, don=(0,0,0), b=.8, r='#5a3214'):
    f = yeni(); kutu((1,1,.3), (0,0,0), ahsap('#f2d3a0', '#d6a566', olcek=.9, yon=(.8,4,1)), pah=.08, kesim=5); yazi(h, .84, .006, mal(r, .5), (0,-.02,.155), font=YF, pah=.003); return top(f(), yer, don, b)
def kalem(yer, don, r='#ffb300', b=1.0):
    f = yeni(); silindir(.075, 1.2, (0,0,.2), plastik(r), pah=.0, n=6); silindir(.078, .12, (0,0,.86), metal('#c9d1dc'), pah=.01); silindir(.075, .13, (0,0,.98), plastik('#ff6f91'), pah=.03); silindir(.006, .26, (0,0,-.53), mal('#f0cf98', .6), pah=0, r2=.074, n=24); silindir(.002, .08, (0,0,-.625), mal('#20242e', .4), pah=0, r2=.024, n=16); return top(f(), yer, don, b)
def buyutec(yer, don, b=1.0):
    f = yeni(); halka(.42, .065, (0,0,0), metal('#e0a93a', .2)); kure(.4, (0,0,0), mal('#dff1ff', .02, gecir=.92, ior=1.2, kat=1), olcek=(1,1,.1)); silindir(.075, .7, (0,-.83,0), plastik('#7a2c1a'), pah=.03, don=(90,0,0)); silindir(.085, .1, (0,-.5,0), metal('#e0a93a', .2), pah=.015, don=(90,0,0)); return top(f(), yer, don, b)
def defter(yer, don, kapak='#e02038', b=1.0, cizgili=True, ic=None):
    f = yeni(); kutu((1.16,1.5,.08), (0,0,0), plastik(kapak), pah=.03); kutu((1.08,1.42,.08), (0,-.01,.07), mal('#fffdf4', .6), pah=.015)
    if cizgili:
        for k in range(6): kutu((.86,.016,.004), (.02,.36-k*.19,.113), mal('#8fb8ea', .6), pah=0)
    for k in range(8): halka(.06, .014, (-.42+k*.12,.72,.06), metal('#c9d1dc', .2), don=(0,90,0))
    if ic: ic()
    return top(f(), yer, don, b)
def zar3(n, yer, don=(0,0,-22), b=.8, r='#fbf6ea'):
    from taslar import PIP
    f = yeni(); kutu((1,1,1), (0,0,.5), mal(r, .16, kat=1, alt=.12), pah=.16, kesim=7); s = mal('#141a26', .2, kat=.8); kz = mal('#d5122e', .2, kat=.8); on = {1:2,2:6,3:2,4:2,5:1,6:2}[n]; sag = {1:3,2:3,3:6,4:1,5:3,6:4}[n]
    for a, c in PIP[n]: kure(.105, (a*.255,c*.255,.995), kz if n == 1 else s, olcek=(1,1,.12), n=24)
    for a, c in PIP[on]: kure(.105, (a*.255,-.495,.5+c*.255), kz if on == 1 else s, olcek=(1,.12,1), n=24)
    for a, c in PIP[sag]: kure(.105, (.495,a*.255,.5+c*.255), kz if sag == 1 else s, olcek=(.12,1,1), n=24)
    return top(f(), yer, don, b)
def piy(r, yer, b=.9, bas_=None):
    from piyonlar import GOVDE
    f = yeni(); m = plastik(r); torna(GOVDE, m); kure(.3, (0,0,1.13), m); return top(f(), yer, (0,0,0), b)
def pulcuk(r, yer, don=(0,0,0), b=1.0, tac=False):
    f = yeni(); m = plastik(r, .28); z = 0; torna([(0,z),(.46,z),(.5,z+.03),(.5,z+.16),(.47,z+.19),(.41,z+.19),(.385,z+.14),(.33,z+.14),(.305,z+.18),(.235,z+.18),(.21,z+.135),(0,z+.135)], m)
    if tac: tacyap((0,0,.13), .42)
    return top(f(), yer, don, b)
def tacyap(yer, b=1.0, r='#f0b429', don=(0,0,0)):
    f = yeni(); a = metal(r, .18); torna([(0,0),(.4,0),(.43,.05),(.43,.16),(.4,.2),(.37,.2),(.37,.08),(0,.08)], a)
    for k in range(6): t = k*PI/3+PI/6; silindir(.17, .42, (.385*math.cos(t),.385*math.sin(t),.36), a, pah=.0, r2=.008, n=4, don=(0,0,math.degrees(t)+45)); kure(.06, (.395*math.cos(t),.395*math.sin(t),.59), a)
    for k in range(6): t = k*PI/3; kure(.055, (.43*math.cos(t),.43*math.sin(t),.1), mal(['#d81f3c','#1c7fe6'][k % 2], .05, kat=1))
    return top(f(), yer, don, b)
def konusma(r, yer=(0,0,0), don=(0,0,0), b=1.0):
    f = yeni(); L = yuv(1.7,1.2,.36, 9); m = plastik(r); levha(L, .26, m, pah=.08); levha([(-.35,-.5),(.12,-.5),(-.5,-.98)], .2, m, pah=.05); return top(f(), yer, don, b)
DIK = 78  # levhayı kameraya doğru ayağa kaldırır

def ish(): bas(); defter((-.12,.15,.72), (DIK-14,0,8), '#1c7fe6', .88); harf('A', (.58,-.42,.4), (DIK-8,0,-10), .74, '#c4162e'); kalem((-.82,-.35,.72), (8,-14,0), b=.86); cek('ish', 2.35, .72)
def xox():
    bas(); f = yeni(); t = kutu((3.4,3.4,.36), (0,0,0), ahsap('#9a6236', '#63391a', olcek=.6, yon=(5,.7,1)), pah=.13, kesim=5)
    for x in (-1,0,1):
        for y in (-1,0,1): kutu((.94,.94,.05), (x*1.05,y*1.05,.18), mal('#f5dfb8', .45, kat=.4), pah=.05)
    X = plastik('#1c7fe6', .2); O = plastik('#ff8a1f', .2)
    for x, y in ((-1,1),(0,0),(1,-1),(-1,-1)):
        for a in (45,-45): kutu((.86,.2,.2), (x*1.05,y*1.05,.32+(.003 if a > 0 else 0)), X, pah=.07, don=(0,0,a))
    for x, y in ((1,1),(-1,0),(0,-1)): halka(.27, .1, (x*1.05,y*1.05,.32), O)
    top(f(), (0,0,.78), (48,0,-14), .52); cek('xox', 2.3, .76)
def casus():
    bas(); k = mal('#4a4f63', .8, alt=.05); f = yeni(); torna(egri([(0,.02),(.62,.02),(.86,.05),(.9,.1),(.84,.1),(.5,.09)], 8)+egri([(.5,.09),(.48,.34),(.44,.52),(.3,.58),(.12,.52),(0,.5)], 8), k); torna([(.503,.1),(.512,.1),(.5,.24),(.49,.24)], mal('#c4162e', .6)); top(f(), (-.12,.1,.62), (16,-12,10), 1.05)
    buyutec((.42,-.55,.62), (62,0,-32), .92); cek('casus', 2.3, .68)
def cizim():
    bas(); f = yeni(); P = [(.78*math.cos(t)*(1+.12*math.cos(2*t+.6)), .6*math.sin(t)*(1+.1*math.sin(3*t))) for t in [k*2*PI/64 for k in range(64)]]; D = [(.38+.13*math.cos(-t), -.28+.1*math.sin(-t)) for t in [k*2*PI/28 for k in range(28)]]
    levha(P, .07, ahsap('#e6b777', '#c08947', olcek=.7, yon=(1,5,1)), pah=.03, delik=(D,))
    for (x, y), r in zip([(-.5,.08),(-.3,.34),(.04,.42),(.38,.3),(-.42,-.24),(.58,.02)], ['#e02038','#ffb300','#1fae5c','#1c7fe6','#8a3ff0','#fffdf6']): kure(.13, (x,y,.07), plastik(r), olcek=(1,.9,.4))
    top(f(), (-.05,.1,.68), (58,0,-10), 1.12)
    f = yeni(); silindir(.05, 1.0, (0,0,.3), plastik('#c4162e'), pah=.01, r2=.035); silindir(.062, .22, (0,0,-.28), metal('#d9dee6'), pah=.01); torna(egri([(0,-.72),(.03,-.66),(.075,-.5),(.06,-.38),(0,-.36)], 8), mal('#1c7fe6', .5)); top(f(), (.5,-.5,.86), (10,24,0), 1.0); cek('ciz', 2.3, .7)
def fici(n, yer, don=(0,0,0), b=.9):
    f = yeni(); m = ahsap('#dba463', '#a86a31', olcek=1.4, yon=(3,3,.7)); torna(egri([(0,0),(.36,0),(.4,.04),(.45,.3),(.4,.58),(.37,.62)], 8)+[(.34,.62),(.33,.6),(0,.6)], m); torna([(0,.6),(.325,.6),(.325,.612),(0,.612)], mal('#fbf3df', .5)); yazi(str(n), .4, .003, mal('#c4162e', .4), (0,-.01,.616), font=YF, pah=.002)
    for z in (.13,.47): halka(.432, .016, (0,0,z), mal('#7a4a20', .5))
    return top(f(), yer, don, b)
def tombala(): bas(); fici(90, (-.38,.1,.5), (52,0,14), 1.2); fici(7, (.5,-.2,.42), (56,0,-16), 1.0); fici(22, (.2,.55,.95), (48,0,-4), .86); cek('tombala', 2.3, .66)
def blof():
    bas(); f = yeni(); m = plastik('#ffc93a', .25); o = kure(.72, (0,0,0), m, olcek=(.92,.5,1.12), n=96); k = kutu((3,2,3), (0,1.06,0), None, pah=0); cikar(o, k); s = o.modifiers.new('k', 'SOLIDIFY')
    ky = mal('#3a1457', .4)
    for x in (-1,1): kure(.17, (.27*x,-.3,.2), ky, olcek=(1,.35,.72), don=(0,-14*x,0)); cizgi([(.12*x,-.36,.47),(.28*x,-.33,.55),(.44*x,-.24,.48)], .035, mal('#b45f06', .4))
    cizgi([(-.36,-.27,-.2),(-.2,-.35,-.4),(0,-.38,-.46),(.2,-.35,-.4),(.36,-.27,-.2)], .075, ky); kure(.1, (0,-.42,.0), m, olcek=(.8,.9,1.2)); top(f(), (-.1,0,.84), (0,0,-16), .98)
    f = yeni(); m2 = plastik('#8a3ff0', .25); o = kure(.6, (0,0,0), m2, olcek=(.92,.5,1.12), n=96); k = kutu((3,2,3), (0,1.04,0), None, pah=0); cikar(o, k)
    for x in (-1,1): kure(.14, (.23*x,-.25,.14), ky, olcek=(1,.35,.72), don=(0,16*x,0))
    cizgi([(-.26,-.24,-.38),(-.12,-.3,-.25),(0,-.31,-.22),(.12,-.3,-.25),(.26,-.24,-.38)], .06, ky); top(f(), (.56,.42,.98), (0,0,16), 1.0); cek('blof', 2.4, .82, 14)
def kim():
    bas(); piy('#1c7fe6', (-.62,.3,0), .92); piy('#1fae5c', (.64,.3,0), .92); piy('#e02038', (0,-.25,0), 1.08); tacyap((0,-.25,1.5), .5, don=(6,-8,0)); cek('kim', 2.45, .9)
def bilgi():
    bas(.8); g = mal('#fff1b0', .05, gecir=.35, ior=1.15, kat=1, isima='#ffcf3a', isima_guc=1.1); f = yeni(); torna(egri([(.2,.0),(.22,.12),(.34,.34),(.52,.62),(.5,.9),(.3,1.12),(0,1.18)], 10), g); 
    for z in (-.02,-.1,-.18): halka(.2, .045, (0,0,z), metal('#c9d1dc', .25))
    torna([(0,-.34),(.1,-.32),(.17,-.24),(.17,-.02),(0,-.02)], metal('#8d96a6', .3)); cizgi([(-.1,0,.1),(-.14,0,.5),(-.05,0,.6),(0,0,.5),(.05,0,.6),(.14,0,.5),(.1,0,.1)], .014, mal('#fff', isima='#fff4c0', isima_guc=9)); top(f(), (0,0,.42), (0,10,0), 1.08)
    for a in (-62,-31,0,31,62): t = rad(a+90+4); kutu((.07,.05,.22), (1.02*math.cos(t)*.98+.05, .1, .98+1.0*math.sin(t)*.86), mal('#ffd24a', .3, isima='#ffc21a', isima_guc=.7), pah=.024, don=(0,-(a+4),0))
    cek('bilgi', 2.45, .92, 14)
def yuzcuk(r, yer, b=1.0, don=(0,0,0), burun=False):
    f = yeni(); kure(.62, (0,0,0), plastik(r, .25), n=96); k = mal('#3a2208', .25, kat=1)
    for x in (-1,1): kure(.1, (.22*x,-.55,.16), k, olcek=(.8,.5,1.35)); kure(.03, (.2*x,-.605,.23), mal('#fff', .1))
    if burun: silindir(.115, .62, (0,-.86,-.02), plastik('#f2a33a', .3), pah=.04, r2=.075, don=(84,0,0)); cizgi([(-.2,-.52,-.3),(0,-.555,-.28),(.18,-.5,-.36)], .035, k)
    else:
        o = kure(.33, (0,-.42,-.12), k, olcek=(1,.62,.8)); c = kutu((1,1,.6), (0,-.42,.18), None, pah=0); cikar(o, c); kure(.2, (0,-.5,-.3), mal('#ff5d73', .4), olcek=(1,.5,.45))
    return top(f(), yer, don, b)
def emoji(): bas(); yuzcuk('#ffc21a', (-.18,0,.76), 1.1, (0,-8,-10)); f = yeni(); levha([(x*.62,y*.62) for x, y in KALP], .16, plastik('#f0284f'), pah=.08); top(f(), (.68,-.35,.5), (DIK,0,-14), 1.0); f = yeni(); levha(yildiz(.36,.17), .1, plastik('#1c7fe6'), pah=.05); top(f(), (.66,.2,1.3), (DIK,14,0), .9); cek('emoji', 2.35, .78, 16)
def sayi():
    bas()
    for n, r, y, d in ((1,'#e02038',(-.6,0,.62),10),(2,'#1fae5c',(.02,-.3,.6),-4),(3,'#1c7fe6',(.64,.05,.64),-12)): yazi(str(n), 1.35, .16, plastik(r), y, (DIK+4,0,d), YF, .05)
    cek('sayi', 2.35, .66, 20)
def simsek(yer, don, b=1.0): f = yeni(); levha([(.1,.72),(-.38,-.08),(-.04,-.08),(-.14,-.72),(.4,.14),(.05,.14),(.3,.72)], .18, plastik('#ffc21a'), pah=.05); return top(f(), yer, don, b)
def refleks():
    bas(); f = yeni(); torna([(0,0),(.86,0),(.9,.04),(.88,.16),(.8,.2),(.72,.19),(.7,.1),(0,.1)], metal('#c4ccd8', .28)); torna(egri([(0,.02),(.67,.02),(.68,.3),(.6,.42),(.36,.5),(0,.53)], 8), mal('#e01f35', .14, kat=1, alt=.1)); top(f(), (0,0,.05), (0,0,0), 1.0); simsek((.12,-.1,1.12), (DIK,8,-6), .92); cek('refleks', 2.35, .72, 26)
def patates():
    bas(); f = yeni(); kure(.66, (0,0,.66), mal('#20263a', .16, kat=1), n=96); silindir(.19, .17, (.26,0,1.28), metal('#aab2c4', .25), pah=.03, don=(0,20,0)); halka(.19, .028, (.29,0,1.355), metal('#aab2c4', .25), don=(0,20,0)); cizgi([(.29,0,1.32),(.4,0,1.58),(.6,-.02,1.66),(.78,0,1.52)], .042, mal('#d9b779', .8)); kure(.07, (.79,0,1.5), mal('#fff', isima='#ffb020', isima_guc=9))
    for k in range(9): t = k*2*PI/9; cizgi([(.79+.11*math.cos(t),0,1.5+.11*math.sin(t)),(.79+.2*math.cos(t+.1),0,1.5+.2*math.sin(t+.1))], .012, mal('#fff', isima='#ff8a1f', isima_guc=6), yumusak=False)
    top(f(), (-.12,0,0), (0,0,0), 1.0); cek('patates', 2.35, .84, 16)
def zincir():
    bas()
    for k, r in enumerate(('#e02038','#ffb300','#1c7fe6')):
        f = yeni(); m = plastik(r, .2); L = [(.42*math.cos(t)+(.0), .28*math.sin(t), 0) for t in [q*2*PI/24 for q in range(24)]]; cizgi([(x*1.0+(.16 if x > 0 else -.16), y, z) for x, y, z in L], .1, m, kapali=True); top(f(), (-.62+k*.62, 0, .4+k*.4), (90 if k % 2 == 0 else 25, -34, 0), .92)
    cek('zincir', 2.55, .8, 14)
def avi(): bas(); harf('K', (-.6,.3,.55), (DIK-10,0,12), .78); harf('E', (.3,.42,.6), (DIK-10,0,-6), .78); harf('L', (-.18,.1,1.22), (DIK-10,0,4), .7); buyutec((.34,-.5,.66), (74,0,-34), 1.02); cek('avi', 2.45, .82, 18)
def tabu():
    bas(); konusma('#fffdf6', (-.05,.1,.95), (DIK,0,8), .98); f = yeni(); r = plastik('#e02038', .2); halka(.44, .095, (0,0,0), r); kutu((.88,.17,.17), (0,0,0), r, pah=.05, don=(0,0,-45)); top(f(), (.02,-.28,.98), (DIK,0,8), .95); cek('tabu', 2.35, .8, 14)
def sinema():
    bas(); f = yeni(); k = mal('#242a38', .4, kat=.5); b = mal('#fffdf6', .4); kutu((1.6,.16,1.0), (0,0,.5), k, pah=.04); kutu((1.6,.17,.2), (0,0,1.1), k, pah=.03)
    for q in range(4): levha([(-.7+q*.4,-.1),(-.5+q*.4,-.1),(-.4+q*.4,.1),(-.6+q*.4,.1)], .176, b, (0,0,1.1), pah=.0, don=(90,0,0))
    g = yeni(); kutu((1.6,.17,.2), (.8,0,0), k, pah=.03)
    for q in range(4): levha([(.1+q*.4,.1),(.3+q*.4,.1),(.4+q*.4,-.1),(.2+q*.4,-.1)], .176, b, (0,0,0), pah=.0, don=(90,0,0))
    top(g(), (-.8,0,1.3), (0,-18,0)); levha([(-.2,-.24),(.28,0),(-.2,.24)], .06, plastik('#e02038'), (0,-.1,.48), pah=.03, don=(90,0,0)); top(f(), (0,0,.02), (0,0,-16), .98); cek('sinema', 2.4, .84, 16)
def vampir():
    bas(.75, .3); kure(.62, (.3,.7,1.12), mal('#fff3c4', .6, isima='#ffe9a0', isima_guc=.9), n=64); t = mal('#4b2a78', .5, kat=.3); c = mal('#e02038', .3, kat=.6); p = mal('#ffd24a', .3, isima='#ffc21a', isima_guc=3)
    f = yeni()
    for x, h, r in ((-.55,.95,.2),(.52,.78,.19),(0,1.2,.25)): silindir(r, h, (x,0,h/2), t, pah=.015, n=40); silindir(r*1.32, r*2.1, (x,0,h+r*1.0), c, pah=.0, r2=.005, n=40)
    kutu((1.1,.3,.62), (0,.02,.31), t, pah=.02); torna([(0,0),(.95,0),(.9,.07),(.6,.12),(0,.13)], mal('#2e6b46', .7))
    for x, z in ((-.55,.68),(.52,.52),(0,.92),(-.26,.42),(.26,.42)): kutu((.09,.06,.15), (x,-.2 if abs(x) < .3 and z < .5 else (-.235 if x == 0 else -.19),z), p, pah=.02)
    kutu((.2,.06,.26), (0,-.2,.24), mal('#2a1440', .5), pah=.03); top(f(), (-.05,-.1,0), (0,0,8), 1.0); cek('vampir', 2.45, .86, 14)
def dort():
    bas(); f = yeni(); t = kutu((3.4,3.4,.5), (0,0,0), mal('#1d5fe0', .2, kat=1), pah=.16, kesim=5); bm = bmesh.new()
    for x in (-1,0,1):
        for y in (-1,0,1): bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=.42, radius2=.42, depth=2, matrix=Matrix.Translation((x*1.04,y*1.04,0)))
    me = bpy.data.meshes.new('k'); bm.to_mesh(me); k = bpy.data.objects.new('k', me); bpy.context.collection.objects.link(k); cikar(t, k); a = plastik('#e3203a', .25); b = plastik('#ffc21a', .25)
    for x, y, m in ((-1,-1,a),(0,-1,b),(1,-1,a),(-1,0,b),(0,0,a),(1,0,b),(1,1,a)): silindir(.47, .2, (x*1.04,y*1.04,0), m, pah=.05); halka(.3, .03, (x*1.04,y*1.04,.1), m)
    kutu((3.2,3.2,.05), (0,0,-.2), mal('#123a94', .5), pah=0); top(f(), (0,0,.84), (DIK-6,0,-16), .5); cek('dort', 2.3, .84, 14)
def tkm():
    bas(); f = yeni(); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=.5, location=(0,0,0)); o = bpy.context.object; tx = bpy.data.textures.new('t', 'CLOUDS'); tx.noise_scale = .55; d = o.modifiers.new('d', 'DISPLACE'); d.texture = tx; d.strength = .3; o.scale = (1.1,.9,.8); o.data.materials.append(mal('#8f98a8', .75)); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; top(f(), (-.55,-.2,.42), (0,0,20), 1.0)
    f = yeni(); bpy.ops.mesh.primitive_grid_add(x_subdivisions=30, y_subdivisions=30, size=1); o = bpy.context.object; o.scale = (.92,1.2,1); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    for v in o.data.vertices: v.co.z = .13*math.sin(v.co.x*3.2+.6)+.28*max(0, v.co.y-.2)**1.6*1.5
    s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .02; o.data.materials.append(mal('#fffdf6', .6)); [setattr(p, 'use_smooth', True) for p in o.data.polygons]
    for k in range(4): 
        z = lambda x: .13*math.sin(x*3.2+.6)+.012
        cizgi([(x, .2-k*.18, z(x)) for x in (-.32,-.16,0,.16,.32)], .008, mal('#8fb8ea', .6))
    top(f(), (.1,.55,.95), (64,0,-6), 1.0)
    f = yeni(); m = metal('#d3dae4', .16); kp = plastik('#e02038', .22)
    for s_ in (-1,1): g = yeni(); levha([(-.06,0),(.06,0),(.045,.78),(0,.9),(-.03,.78)], .03, m, pah=.008); cizgi([(-.02,.02,0),(-.03,-.2,0)], .05, kp); L = [(.17*math.cos(t), -.42+.24*math.sin(t), 0) for t in [q*2*PI/20 for q in range(20)]]; cizgi(L, .05, kp, kapali=True); top(g(), (0,0,.022*s_), (0,0,17*s_), 1.0)
    silindir(.05, .1, (0,.02,0), metal('#8d96a6'), pah=.01); top(f(), (.56,-.42,.62), (66,0,-20), .86); cek('tkm', 2.35, .72, 20)
def hafiza():
    bas(); f = yeni(); kart('', None, '#fff', (0,0,0), (0,0,0), '#7a35e0'); levha(yuv(.82,1.24,.08), .004, mal('#b583ff', .4), (0,0,.02), pah=.002); yazi('?', .8, .006, mal('#fffdf6', .4), (0,0,.03), font=YF, pah=.003); top(f(), (.5,.4,.86), (DIK-4,8,-14), 1.0)
    f = yeni(); kart('', None, '#fff', (0,0,0), (0,0,0), KG); levha(yildiz(.36,.17), .05, plastik('#ffb300'), (0,0,.05), pah=.03); top(f(), (-.38,-.15,.8), (DIK-6,-9,12), 1.06); cek('hafiza', 2.35, .84, 16)
def gemi(yer, don, b=1.0):
    f = yeni(); g = mal('#8794a8', .4, kat=.3); a = mal('#aeb9c9', .4, kat=.3); k = mal('#3c4658', .4); P = [(-1.0,0),(-.74,.2),(-.2,.26),(.62,.24),(.86,.14),(.86,-.14),(.62,-.24),(-.2,-.26),(-.74,-.2)]
    levha(P, .16, mal('#b3202e', .5), (0,0,.06), pah=.03); levha([(x*1.02,y*1.04) for x, y in P], .16, g, (0,0,.2), pah=.03); levha([(x*.96,y*.9) for x, y in P], .03, a, (0,0,.31), pah=.01); kutu((.5,.28,.2), (.1,0,.42), a, pah=.03); kutu((.3,.2,.18), (.06,0,.6), g, pah=.03); kutu((.31,.21,.05), (.05,0,.62), mal('#20344c', .1, kat=1), pah=.01); silindir(.035, .5, (.1,0,.9), k, pah=0, r2=.012); kutu((.02,.3,.02), (.1,0,.98), k, pah=0); silindir(.08, .2, (.3,0,.6), k, pah=.02)
    for x, d in ((-.42,180),(-.66,180),(.52,0)): h = yeni(); silindir(.12, .1, (0,0,0), g, pah=.03); [cizgi([(0,y,.02),(.32,y,.06)], .02, k, yumusak=False) for y in (-.04,.04)]; top(h(), (x,0,.38 if x != -.42 else .46), (0,0,d)); 
    silindir(.1, .1, (-.42,0,.37), a, pah=.01)
    return top(f(), yer, don, b)
def amiral():
    bas(); torna(egri([(0,0),(1.02,0),(1.08,.05),(1.0,.1),(.7,.09),(.4,.11),(0,.1)], 8), mal('#1678c8', .12, kat=1, alt=.1)); gemi((0,0,.1), (0,0,-26), 1.0)
    for k in range(3): t = rad(200+k*40); cizgi([(.62*math.cos(t),.6*math.sin(t)-.25,.12),(.8*math.cos(t),.72*math.sin(t)-.25,.12)], .03, mal('#eaf7ff', .4))
    cek('amiral', 2.4, .52, 28)
def dama(): bas(); [pulcuk(r, (x,y,z), (0,0,0), 1.18, t) for r, x, y, z, t in (('#f1e2bf',-.36,.1,0,False),('#3a1c14',-.34,.1,.23,False),('#f1e2bf',-.37,.1,.46,True))]; pulcuk('#3a1c14', (.62,-.25,.0), b=1.1); pulcuk('#e02038', (.72,.3,.56), (74,0,-20), 1.05); cek('dama', 2.35, .56, 30)
def kizma(): bas(); piy('#e02038', (-.62,.1,0), 1.0); piy('#1c7fe6', (.0,.6,0), 1.0); piy('#ffb300', (.68,.3,0), .98); zar3(5, (.12,-.52,0), (0,0,-24), .72); cek('kizma', 2.35, .72, 26)
def emlak():
    bas(); f = yeni(); m = plastik('#1f9d55', .3); w = mal('#fff7e2', .3, isima='#ffe6a0', isima_guc=.8); kutu((.76,.7,.5), (0,0,.25), mal('#fff4dc', .5), pah=.02); levha([(-.5,0),(.5,0),(0,.42)], .84, m, (0,0,.5), pah=.03, don=(90,0,0)); kutu((.12,.12,.3), (.2,.1,.86), m, pah=.02); kutu((.17,.04,.28), (0,-.35,.15), mal('#8a4a1c', .5), pah=.006); [kutu((.13,.04,.13), (x,-.35,.32), w, pah=.006) for x in (-.24,.24)]; top(f(), (-.52,-.2,0), (0,0,-14), 1.05)
    f = yeni(); m = plastik('#e02038', .3); kutu((.8,.62,1.35), (0,0,.675), m, pah=.03); kutu((.88,.7,.08), (0,0,1.38), mal('#fff4dc', .5), pah=.02); kutu((.4,.34,.16), (0,0,1.48), m, pah=.03); [kutu((.14,.04,.16), (x,-.31,z), w, pah=.006) for x in (-.25,0,.25) for z in (.34,.62,.9,1.17)]; kutu((.24,.05,.2), (0,-.31,.1), mal('#8a4a1c', .5), pah=.01); top(f(), (.42,.35,0), (0,0,-14), 1.0)
    f = yeni(); a = metal('#f0b429', .2); torna([(0,0),(.47,0),(.5,.03),(.5,.1),(.47,.13),(.41,.13),(.395,.1),(0,.1)], a); yazi('₺', .5, .02, a, (0,0,.11), font='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'); top(f(), (.5,-.62,.32), (72,0,-14), .66); cek('emlak', 2.4, .74, 22)
def pisti(): bas(); [kart(a, s, r, (x,y,z), (DIK-2, d, 4), b=.98) for a, s, r, x, y, z, d in (('A','k','#d5122e',-.5,.36,.78,-26),('10','m','#1a1f2b',-.16,.2,.86,-8),('7','r','#d5122e',.2,.04,.86,10),('J','s','#1a1f2b',.52,-.12,.76,28))]; cek('pisti', 2.62, .82, 12)
def batak(): bas(); f = yeni(); tur('m', mal('#222838', .14, kat=1, kat_puruz=.03), 1.28, .26, pah=.1); top(f(), (-.02,0,.82), (DIK+4,0,-14), 1.0); tacyap((.02,.0,1.52), .46, don=(4,-10,0)); cek('batak', 2.35, .92, 12)
def okey(): bas(); okeytas(7, '#d5122e', (-.62,.2,.72), (DIK-8,-12,8)); okeytas(8, '#1a1f2b', (.02,.08,.78), (DIK-8,2,2)); okeytas(9, '#1c66c9', (.66,-.04,.7), (DIK-8,14,-6)); cek('okey', 2.62, .76, 14)
def sonkart():
    bas(); f = lambda r, y: (lambda m: (kure(.36, (0,0,.02), mal('#fffdf6', .4), olcek=(.86,1.22,.05), don=(0,0,-24)), yazi(y, .56, .003, mal(r, .4), (0,0,.045), font=YF, pah=.002)))
    for r, y, x, yy, z, d in (('#17783f','4',-.54,.36,.78,-28),('#1c66c9','9',-.18,.2,.88,-9),('#f0b323','2',.2,.04,.88,10),('#cf2525','+4',.56,-.12,.78,29)): kart('', None, '#fff', (x,yy,z), (DIK-2,d,4), r, .98, f(r, y))
    cek('sonkart', 2.72, .84, 12)
def papaz(): bas(); kart('K', 'm', '#1a1f2b', (-.3,.3,.8), (DIK-2,-12,6), b=1.0); kart('K', 'k', '#d5122e', (.3,.1,.8), (DIK-2,10,-2), b=1.0); tacyap((.02,-.1,1.42), .72, don=(8,-6,0)); cek('papaz', 2.5, .95, 14)
def yalanci(): bas(); yuzcuk('#ffc21a', (.12,.15,.76), 1.12, (0,0,-38), True); cek('yalanci', 2.35, .76, 14, x=-.12)
def otuzbir(): bas(); a = metal('#f2b32c', .18); yazi('31', 1.42, .17, a, (0,0,.74), (DIK+4,0,-8), YF, .05); [pulcuk(r, (x,y,z), b=.6) for r, x, y, z in (('#e02038',.74,-.5,0),('#1c7fe6',.74,-.5,.115),('#1fae5c',.74,-.5,.23),('#1d2430',-.72,-.52,0),('#e02038',-.72,-.52,.115))]; cek('otuzbir', 2.4, .72, 20)
def yazboz():
    bas()
    def ic():
        m = mal('#1d2430', .5)
        for gx, gy, n in ((-.34,.3,5),(.12,.3,3),(-.34,-.1,4),(.12,-.1,5)):
            for q in range(min(n, 4)): kutu((.022,.2,.006), (gx+q*.075,gy,.116), m, pah=0, don=(0,0,-6))
            if n == 5: kutu((.36,.022,.006), (gx+.11,gy,.118), mal('#d5122e', .5), pah=0, don=(0,0,22))
    defter((-.05,.15,.8), (DIK-12,0,8), '#1f9d55', 1.0, False, ic); kalem((.72,-.4,.72), (10,16,0), '#e02038', .92); cek('yazboz', 2.4, .82, 16)
def adam():
    from kardan import kardan_adam
    bas(); kardan_adam(0); cek('adam', 2.95, 1.06, 12)
def kupa():
    bas(); a = metal('#f5b52e', .16); torna(egri([(0,.62),(.12,.64),(.3,.76),(.46,1.05),(.5,1.42),(.54,1.46),(.49,1.48),(.44,1.42),(.38,1.06),(.2,.84),(0,.8)], 8), a); torna(egri([(0,.24),(.34,.24),(.34,.28),(.2,.34),(.08,.44),(.07,.54),(.13,.6),(.05,.66),(0,.66)], 8), a); kutu((.86,.86,.24), (0,0,.12), mal('#4a2a18', .3, kat=.8), pah=.05); kutu((.5,.02,.12), (0,-.435,.12), a, pah=.01)
    for s in (-1,1): cizgi([(.46*s,0,1.32),(.74*s,0,1.36),(.8*s,0,1.08),(.56*s,0,.88),(.32*s,0,.84)], .05, a)
    levha(yildiz(.2,.09), .04, a, (0,-.47,1.18), pah=.02, don=(84,0,0)); cek('kupa', 2.2, .78, 14)
def karisik():
    """Karışık/önerilen: zar, kart ve piyon"""
    bas(); kart('A', 'k', '#d5122e', (-.42,.42,.8), (DIK-2,-14,8), b=.96); piy('#1c7fe6', (.5,.2,0), 1.1); zar3(6, (-.12,-.45,0), (0,0,-24), .76); cek('karisik', 2.35, .74, 22)
ISLER = {k: globals()[v] for k, v in dict(ish='ish', xox='xox', casus='casus', ciz='cizim', tombala='tombala', blof='blof', kim='kim', bilgi='bilgi', emoji='emoji', sayi='sayi', refleks='refleks', patates='patates', adam='adam', zincir='zincir', avi='avi', tabu='tabu', sinema='sinema', vampir='vampir', dort='dort', tkm='tkm', hafiza='hafiza', amiral='amiral', dama='dama', kizma='kizma', emlak='emlak', pisti='pisti', batak='batak', okey='okey', sonkart='sonkart', papaz='papaz', yalanci='yalanci', otuzbir='otuzbir', yazboz='yazboz', kupa='kupa', karisik='karisik').items()}
if __name__ == '__main__':
    for a in (sys.argv[1:] or ISLER):
        try: ISLER[a]()
        except Exception as h: import traceback; traceback.print_exc(); print('HATA', a, h, flush=True)
