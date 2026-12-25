# Oyun tahtaları: XOX tepsisi, dama tahtası, Dört Taş çerçevesi, Kızma Birader tahtası, okey ıstakası
import sys
from ortak import *
ORN = int(os.environ.get('ORN', '64')); K = float(os.environ.get('K', '1'))
def isikla(b=1.0):
    """Tepeden bakılan düz tahta: sol üstten geniş ışık"""
    dunya(.5); isik((-5*b,5*b,8*b), guc=900*b*b, boy=5*b, r='#fff3df'); isik((5*b,-4*b,7*b), guc=240*b*b, boy=6*b, r='#e6eeff')
def tepeden(ad, w, h, px):
    s = max(w, h); kamera((0,0,20), (0,0,0), olcek=s, boy=(round(px*K*w/s), round(px*K*h/s))); ciz(ad, ORN)
def kuyu(o, L, r, d, pah=.03, n=64):
    """Tahtaya yuvarlak yuvalar oyar"""
    bm = bmesh.new()
    for x, y in L: bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r, depth=d*2, matrix=Matrix.Translation((x, y, 0)))
    me = bpy.data.meshes.new('k'); bm.to_mesh(me); bm.free(); k = bpy.data.objects.new('k', me); bpy.context.collection.objects.link(k); return k
def pahla(o, w=.03, s=4, a=30):
    b = o.modifiers.new('p2', 'BEVEL'); b.width = w; b.segments = s; b.limit_method = 'ANGLE'; b.angle_limit = rad(a)
    return o

def xox():
    temiz(); isikla(.6); c = ahsap('#8a5630', '#5a3318', olcek=.7, yon=(5,.7,1)); t = kutu((3.5,3.5,.4), (0,0,0), c, pah=.12, kesim=6)
    for x in (-1,0,1):
        for y in (-1,0,1):
            k = kutu((.98,.98,.3), (x*1.06,y*1.06,.2), None, pah=.12, kesim=6); cikar(t, k); kutu((.96,.96,.04), (x*1.06,y*1.06,.075), ahsap('#f3d9ac', '#dcb57c', olcek=.6, yon=(5,.8,1)), pah=0)
    pahla(t, .03); tepeden('tahta-xox', 3.56, 3.56, 720)
def dama():
    temiz(); isikla(1.3); kutu((8.9,8.9,.5), (0,0,-.05), ahsap('#6b3d1f', '#43230f', olcek=.35, yon=(6,.8,1)), pah=.14, kesim=6)
    a = ahsap('#f0d3a2', '#d9b177', olcek=.45, yon=(1,7,1)); b = ahsap('#9c6236', '#6f3f1e', olcek=.45, yon=(1,7,1))
    for x in range(8):
        for y in range(8):
            o = kutu((.985,.985,.12), (x-3.5,y-3.5,.2), a if (x+y) % 2 else b, pah=.022, kesim=2)
    for s in (-1,1): kutu((8.1,.03,.05), (0,4.06*s,.2), metal('#c99a45', .3), pah=.0); kutu((.03,8.1,.05), (4.06*s,0,.2), metal('#c99a45', .3), pah=.0)
    tepeden('tahta-dama', 8.96, 8.96, 880)
def dort():
    """Ön çerçeve: delikler saydam, taşlar arkasından düşer"""
    temiz(); isikla(1.1); m = mal('#1d5fe0', .2, kat=1, kat_puruz=.05, alt=.06); t = kutu((7.44,6.44,.5), (0,0,0), m, pah=.14, kesim=6)
    k = kuyu(t, [(x-3,y-2.5) for x in range(7) for y in range(6)], .425, 1); cikar(t, k); pahla(t, .045, 4)
    tepeden('tahta-dort', 7.5, 6.5, 900)
def kizma():
    temiz(); isikla(1.6); G = 11
    kutu((11.9,11.9,.7), (0,0,-.1), ahsap('#7a4722', '#4b2710', olcek=.28, yon=(6,.8,1)), pah=.2, kesim=6)
    t = kutu((11.2,11.2,.3), (0,0,.2), mal('#f3e6c8', .34, kat=.5, kat_puruz=.12), pah=.08)
    yol = []
    for i in range(5): yol += [(4,i),(6,i),(4,10-i),(6,10-i),(i,4),(i,6),(10-i,4),(10-i,6)]
    yol += [(5,0),(5,10),(0,5),(10,5)]; yol = sorted(set(yol)); ev = [(5,i) for i in range(1,5)]+[(5,10-i) for i in range(1,5)]+[(i,5) for i in range(1,5)]+[(10-i,5) for i in range(1,5)]
    Y = lambda L: [(x-5, 5-y) for x, y in L]
    k = kuyu(t, Y(yol)+Y(ev), .43, .5); k.location.z = .72; cikar(t, k)
    # köşe yuvaları
    for sx in (-1,1):
        for sy in (-1,1):
            e = kutu((3.5,3.5,.3), (sx*3.75,sy*3.75,.42), None, pah=.5, kesim=8); cikar(t, e)
            for a in (-.82,.82):
                for b in (-.82,.82): torna([(0,.0),(.6,.0),(.63,.05),(.6,.1),(.52,.1),(.49,.06),(0,.06)], mal('#fffaf0', .3, kat=.6), yer=(sx*3.75+a, sy*3.75+b, .27), n=72)
    pahla(t, .035, 3)
    for x, y in Y(yol): torna([(0,0),(.4,0),(.4,.02),(.0,.02)], mal('#ffffff', .3, kat=.6), yer=(x,y,.25), n=48)
    for x, y in Y(ev): torna([(0,0),(.4,0),(.4,.02),(.0,.02)], mal('#ffffff', .3, kat=.6), yer=(x,y,.25), n=48)
    al = metal('#e2ab3c', .25); torna([(0,.33),(.46,.33),(.5,.37),(.48,.42),(.4,.42),(.38,.39),(0,.39)], al, n=96)
    P = [((.3 if q % 2 == 0 else .13)*math.sin(q*PI/5), (.3 if q % 2 == 0 else .13)*math.cos(q*PI/5)) for q in range(10)]; levha(P, .06, mal('#c41f35', .2, kat=1), (0,0,.42), pah=.03)
    tepeden('tahta-kizma', 11.96, 11.96, 1000)
def istaka():
    """Okey ıstakası: iki katlı ahşap, 10 taş eninde"""
    temiz(); dunya(.45); isik((-6,2,9), guc=1100, boy=5, r='#fff3df'); isik((6,-6,6), guc=300, boy=6, r='#e6eeff')
    a = ahsap('#a8672f', '#6d3d17', olcek=.3, yon=(.7,6,6)); b = ahsap('#8a4f22', '#57300f', olcek=.3, yon=(.7,6,6))
    kutu((11.6,3.7,.5), (0,0,0), b, pah=.14, kesim=6)
    for y in (.93,-.93): k = kutu((11.2,1.62,.3), (0,y,.22), a, pah=.07); kutu((11.2,.16,.44), (0,y-.83,.36), a, pah=.06)
    kutu((11.6,.2,.5), (0,1.82,.3), a, pah=.07)
    tepeden('istaka', 11.7, 3.86, 1000)
ISLER = {'xox': xox, 'dama': dama, 'dort': dort, 'kizma': kizma, 'istaka': istaka}
for a in (sys.argv[1:] or ISLER): ISLER[a]()
