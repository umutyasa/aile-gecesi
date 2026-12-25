# Oyun taşları: dama, dört taş, XOX, tombala, okey, harf taşı, zar, ev/otel, para, düğme, bomba, madalya
import sys
from ortak import *
ORN = int(os.environ.get('ORN', '72'))
def ust(ad, boy=192, olcek=1.3, egim=68, yuk=0, orn=None, uzak=8):
    """Yukarıdan, hafif yatık bakış: üst yüz ağırlıklı, yan yüzün kalınlığı görünür"""
    e = rad(egim); golge(); kamera((0, -uzak*math.cos(e), yuk+uzak*math.sin(e)), (0, 0, yuk), olcek=olcek, boy=(boy, boy) if isinstance(boy, int) else boy); ciz(ad, orn or ORN)

def dama(ad, r, cizgi_r, sah=False):
    temiz(); studyo(); m = plastik(r, .28)
    prof = lambda z: [(0,z),(.46,z),(.5,z+.03),(.5,z+.16),(.47,z+.19),(.41,z+.19),(.385,z+.14),(.33,z+.14),(.305,z+.18),(.235,z+.18),(.21,z+.135),(.0,z+.135)]
    torna(prof(0), m)
    if sah:
        torna(prof(.2), m); a = metal(); z = .2+.135
        torna([(0,z),(.13,z),(.15,z+.05),(.17,z+.1),(.15,z+.1),(0,z+.07)], a)
        for k in range(5):
            t = k*2*PI/5+PI/2; silindir(.045, .11, (.15*math.cos(t), .15*math.sin(t), z+.14), a, pah=.004, r2=.004, n=20); kure(.028, (.155*math.cos(t), .155*math.sin(t), z+.205), a)
        kure(.06, (0,0,z+.09), mal('#d81f3c' if r != '#c22' else '#fff', .05, kat=1))
    ust(ad, 160, 1.22, 66, .16 if sah else .08)

def disk(ad, r):
    """Dört Taş: tahta dik durur, disk tam karşıdan görünür"""
    temiz(); dunya(.4); isik((-2.2,3.2,4.6), guc=300, boy=2.2, r='#fff3df'); isik((3,-3,4), guc=90, boy=3.4, r='#e6eeff')
    m = plastik(r, .25); torna([(0,0),(.46,0),(.5,.04),(.5,.1),(.46,.14),(.39,.14),(.36,.1),(.33,.1),(.3,.13),(0,.13)], m)
    P = [((.2 if k % 2 == 0 else .095)*math.sin(k*PI/5), (.2 if k % 2 == 0 else .095)*math.cos(k*PI/5)) for k in range(10)]
    levha(P, .04, m, (0,0,.14), pah=.016)
    kamera((0,0,8), (0,0,0), olcek=1.02, boy=(144,144)); ciz(ad, ORN)

def xo(ad):
    temiz(); studyo(yatay=1.2)
    if ad == 'xo-x':
        m = plastik('#1c7fe6', .2)
        for a in (45,-45): kutu((.98,.24,.2), (0,0,.1+(.004 if a > 0 else 0)), m, pah=.075, kesim=6, don=(0,0,a))
    else: halka(.335, .125, (0,0,.12), plastik('#ff8a1f', .2))
    ust(ad, 224, 1.24, 72, .08)

def fici(ad='tb-tas'):
    """Tombala taşı: ahşap fıçı, üstü numara için boş"""
    temiz(); studyo(); m = ahsap('#dba463', '#a86a31', olcek=1.4, yon=(3,3,.7)); torna(egri([(0,0),(.36,0),(.4,.04),(.45,.3),(.4,.58),(.37,.62)], 8)+[(.34,.62),(.33,.6),(0,.6)], m)
    torna([(0,.6),(.325,.6),(.325,.612),(0,.612)], mal('#fbf3df', .5))
    for z in (.13,.47): halka(.432 if z == .13 else .43, .016, (0,0,z), mal('#7a4a20', .5))
    ust(ad, 224, 1.34, 62, .32)
def pul(ad='tb-pul'):
    """Karttaki sayının üstüne konan saydam pul"""
    temiz(); studyo(); m = mal('#ff3b52', .06, gecir=.55, kat=1, alt=.0); torna([(0,0),(.44,0),(.5,.05),(.5,.09),(.45,.14),(.36,.14),(.33,.12),(0,.12)], m); ust(ad, 128, 1.16, 74, .06)
def torba(ad='tb-torba'):
    temiz(); studyo(); k = mal('#8f1430', .75, alt=.1); torna(egri([(0,0),(.42,0),(.6,.1),(.66,.36),(.56,.66),(.32,.86),(.24,.94)], 8), k); torna(egri([(.24,.94),(.3,1.0),(.42,1.12),(.4,1.14),(.26,1.04),(.2,.98),(0,.96)], 6), k)
    o = bpy.context.view_layer.objects.active
    cizgi([(.25*math.cos(a), .25*math.sin(a), .945) for a in [q*PI/12 for q in range(24)]], .028, metal('#e0a93a', .3), kapali=True)
    ip = metal('#e0a93a', .3)
    for s in (-1, 1): cizgi([(.02*s,-.27,.94),(.08*s,-.47,.79),(.13*s,-.62,.62),(.15*s,-.69,.44)], .02, ip); kure(.055, (.15*s,-.7,.42), ip); halka(.085, .02, (.1*s,-.3,.98), ip, don=(70, 25*s, 0))
    kure(.045, (0,-.3,.95), ip)
    ust(ad, 256, 1.9, 40, .5)

def okey(ad='ok-tas', arka=False):
    """Okey taşı gövdesi: önden, üstten ışıklı; sayı ayrı yazılır"""
    temiz(); dunya(.5); isik((-2,3.4,4.4), guc=250, boy=2.4, r='#fff4e0'); isik((3,-3,4), guc=80, boy=3.4, r='#e6eeff')
    m = mal('#f6ecd3' if not arka else '#efe2c2', .22, kat=.8, kat_puruz=.05, alt=.15); kutu((1,1.36,.34), (0,0,0), m, pah=.085, kesim=7)
    if arka:
        kutu((.7,1.02,.02), (0,0,.168), mal('#176a48', .3, kat=.6), pah=.0); halka(.2, .02, (0,0,.18), metal())
    kamera((0,-1.7,7.8), (0,0,0), olcek=1.4, boy=(160,220)); ciz(ad, ORN)
def okey_yigin(ad='ok-deste'):
    temiz(); studyo(); m = mal('#f6ecd3', .22, kat=.8, kat_puruz=.05, alt=.15); y = mal('#176a48', .3, kat=.6)
    for k in range(5): kutu((1,1.36,.27), (0,0,.135+k*.275), m, pah=.075, kesim=5, don=(0,0,[0,1.2,-1,.6,0][k])); 
    kutu((.7,1.02,.02), (0,0,5*.275-.002), y, pah=.0); halka(.2, .02, (0,0,5*.275+.012), metal()); ust(ad, (224,300), 2.75, 58, .55)
def harf(ad='harf-tas'):
    temiz(); dunya(.5); isik((-2,3.4,4.4), guc=250, boy=2.4, r='#fff4e0'); isik((3,-3,4), guc=80, boy=3.4, r='#e6eeff')
    kutu((1,1,.3), (0,0,0), ahsap('#f0cf98', '#cf9a58', olcek=.9, yon=(.8,4,1)), pah=.08, kesim=6); kamera((0,0,8), (0,0,0), olcek=1.0, boy=(160,160)); ciz(ad, ORN)

PIP = {1:[(0,0)],2:[(-1,-1),(1,1)],3:[(-1,-1),(0,0),(1,1)],4:[(-1,-1),(1,1),(-1,1),(1,-1)],5:[(-1,-1),(1,1),(-1,1),(1,-1),(0,0)],6:[(-1,-1),(-1,0),(-1,1),(1,-1),(1,0),(1,1)]}
def zar(n):
    """Duran zar: sayı üst yüzde, kamera tepeye yakın"""
    temiz(); studyo(); g = mal('#fbf6ea', .16, kat=1, kat_puruz=.04, alt=.12); s = mal('#141a26', .18, kat=.8); kz = mal('#d5122e', .18, kat=.8)
    o = kutu((1,1,1), (0,0,.5), g, pah=.16, kesim=8); bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='p')
    # yüzler: üst n, ön ve sağ gerçek zardaki komşular
    on = {1:2,2:6,3:2,4:2,5:1,6:2}[n]; sag = {1:3,2:3,3:6,4:1,5:3,6:4}[n]
    K = []
    def koy(L, f, r):
        for a, b in L:
            c, d = f(a*.255, b*.255); K.append(kure(.125, c, None, n=32)); kure(.108, tuple(x+y for x, y in zip(c, d)), r, olcek=tuple(.3 if abs(q) > .01 else 1 for q in d), n=32)
    koy(PIP[n], lambda a, b: ((a, b, 1.052), (0,0,-.075)), kz if n == 1 else s)
    koy(PIP[on], lambda a, b: ((a, -.552, .5+b), (0,.075,0)), kz if on == 1 else s)
    koy(PIP[sag], lambda a, b: ((.552, a, .5+b), (-.075,0,0)), kz if sag == 1 else s)
    for k in K: cikar(o, k)
    v = o.modifiers.new('v', 'REMESH'); v.mode = 'VOXEL'; v.voxel_size = .0085; v.use_smooth_shade = True; y = o.modifiers.new('y', 'SMOOTH'); y.iterations = 6; y.factor = .5
    e = grup(*[q for q in bpy.context.scene.objects if q.type == 'MESH']); e.rotation_euler[2] = rad(-24); ust(f'zar{n}', 192, 1.9, 58, .5)

def ev(ad, otel=False):
    temiz(); studyo(); r = '#d5202f' if otel else '#1f9d55'; m = plastik(r, .3); f = mal('#fff7e2', .3, isima='#ffe6a0', isima_guc=.55)
    if otel:
        kutu((.96,.62,.9), (0,0,.45), m, pah=.03); kutu((1.02,.68,.07), (0,0,.93), m, pah=.02); kutu((.5,.4,.16), (0,0,1.02), m, pah=.03)
        for z in (.26,.52,.76):
            for x in (-.33,-.11,.11,.33): kutu((.12,.04,.14), (x,-.31,z), f, pah=.006)
    else:
        kutu((.76,.7,.5), (0,0,.25), m, pah=.03); levha([(-.47,0),(.47,0),(0,.4)], .78, m, (0,0,.49), pah=.03, don=(90,0,0)); kutu((.12,.12,.3), (.2,.1,.8), m, pah=.02); kutu((.16,.04,.26), (0,-.35,.14), f, pah=.006)
        for x in (-.24,.24): kutu((.13,.04,.13), (x,-.35,.3), f, pah=.006)
    e = grup(*[q for q in bpy.context.scene.objects if q.type in ('MESH','CURVE')]); e.rotation_euler[2] = rad(-22); ust(ad, 128, 1.74 if otel else 1.6, 42, .47 if otel else .42)
def para(ad='para'):
    temiz(); studyo(); m = metal('#f0b429', .2); torna([(0,0),(.47,0),(.5,.03),(.5,.1),(.47,.13),(.41,.13),(.395,.1),(0,.1)], m)
    kutu((.075,.52,.05), (-.04,-.01,.11), m, pah=.014)
    for y in (.08,.2): kutu((.3,.06,.05), (.0,y-.02,.11), m, pah=.014, don=(0,0,24))
    cizgi([(-.04,-.25,.12),(.16,-.22,.12),(.24,-.02,.12)], .034, m); e = grup(*[q for q in bpy.context.scene.objects if q.type in ('MESH','CURVE')]); e.rotation_euler = (rad(18), rad(-14), rad(-8)); e.location = (0,0,.18); ust(ad, 128, 1.26, 66, .16)
def bomba(ad='bomba', sicak=0):
    temiz(); studyo(); g = mal('#20263a' if not sicak else '#5a1010', .16, kat=1, kat_puruz=.04, isima='#ff2408' if sicak else None, isima_guc=.16 if sicak else 0); kure(.6, (0,0,.6), g, n=96); silindir(.17, .16, (.24,0,1.17), metal('#aab2c4', .25), pah=.03, don=(0,20,0)); halka(.17, .025, (.268,0,1.235), metal('#aab2c4', .25), don=(0,20,0))
    cizgi([(.27,0,1.2),(.36,0,1.45),(.55,-.02,1.52),(.7,0,1.42)], .038, mal('#d9b779', .8)); kure(.05, (.71,0,1.4), mal('#fff', .3, isima='#ffb020', isima_guc=8)); ust(ad, 480, 2.0, 24, .78)
def dugme(ad, r, basik=False):
    """Refleks düğmesi: metal çerçeve, bombeli gövde"""
    temiz(); studyo(); h = .12 if basik else .34; torna([(0,0),(.86,0),(.9,.04),(.88,.16),(.8,.2),(.72,.19),(.7,.1),(0,.1)], metal('#c4ccd8', .28)); torna(egri([(0,.02),(.67,.02),(.68,h),(.6,h+.12),(.36,h+.2),(0,h+.23)], 8), mal(r, .14, kat=1, kat_puruz=.03, alt=.1, isima=r, isima_guc=.18)); ust(ad, 720, 2.1, 62, .2)
def madalya(ad, r, n):
    temiz(); studyo(); m = metal(r, .22); torna([(0,0),(.46,0),(.5,.03),(.5,.09),(.46,.12),(.4,.12),(.385,.09),(0,.09)], m); yazi(str(n), .56, .03, m, (0,0,.1), font=YAZI); ust(ad, 128, 1.16, 74, .06)

ISLER = {
 'dm-a': lambda: dama('dm-a', '#ecd3a0', None), 'dm-as': lambda: dama('dm-as', '#ecd3a0', None, True), 'dm-k': lambda: dama('dm-k', '#3a1c14', None), 'dm-ks': lambda: dama('dm-ks', '#3a1c14', None, True),
 'dt-1': lambda: disk('dt-1', '#e3203a'), 'dt-2': lambda: disk('dt-2', '#ffc21a'), 'xo-x': lambda: xo('xo-x'), 'xo-o': lambda: xo('xo-o'),
 'tb-tas': fici, 'tb-pul': pul, 'tb-torba': torba, 'ok-tas': okey, 'ok-arka': lambda: okey('ok-arka', True), 'ok-deste': okey_yigin, 'harf-tas': harf,
 **{f'zar{n}': (lambda n=n: zar(n)) for n in range(1, 7)}, 'ev': lambda: ev('ev'), 'otel': lambda: ev('otel', True), 'para': para, 'bomba': bomba, 'bomba-sicak': lambda: bomba('bomba-sicak', 1),
 **{f'dg-{a}': (lambda a=a, r=r: dugme(f'dg-{a}', r)) for a, r in dict(kirmizi='#e01f35', yesil='#18b356', sari='#f6b016', mavi='#1c7fe6', gri='#5a6070').items()},
 'md-1': lambda: madalya('md-1', '#f2b32c', 1), 'md-2': lambda: madalya('md-2', '#c9d1dc', 2), 'md-3': lambda: madalya('md-3', '#c9793a', 3),
}
if __name__ == '__main__':
    for a in (sys.argv[1:] or ISLER): ISLER[a]()
