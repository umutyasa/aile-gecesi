# Sahneler: gemiler, deniz, çark, köy, desteler, ana sayfa, uygulama simgesi
import sys, random
from ortak import *
import simgeler as sm
ORN = int(os.environ.get('ORN', '72')); K = float(os.environ.get('K', '1')); YF = YAZI; YT = YAZI_TR
def ustten(ad, gen, yuk, piksel, yuks=78, z=0, hedef=(0,0)):
    e = rad(yuks); m = max(gen, yuk); kamera((hedef[0], hedef[1]-9*math.cos(e), z+9*math.sin(e)), (hedef[0],hedef[1],z), olcek=m, boy=(round(piksel*gen/m*K), round(piksel*yuk/m*K))); ciz(ad, ORN)
def gemi(L, dik):
    """Kuş bakışı savaş gemisi, L kare boyunda"""
    temiz(); studyo(.9, ortam=.5); f = sm.yeni(); g = mal('#7f8da2', .42, kat=.35); a = mal('#b4c0d0', .42, kat=.3); k = mal('#39435a', .45); ah = ahsap('#c99a62', '#a87642', olcek=1.4, yon=(.7,6,6)); u = L/2-.1; w = .3
    P = [(-u,0)]+[(-u+.62*t, w*math.sin(t*PI/2)**.8) for t in (.25,.5,.75,1)]+[(u-.16,w*.96),(u-.03,w*.7),(u,w*.3)]; P = P+[(x,-y) for x, y in reversed(P[1:])]
    levha(P, .2, g, (0,0,.1), pah=.035); levha([(x*.955,y*.8) for x, y in P], .02, ah, (0,0,.225), pah=.004)
    kutu((min(.62,L*.24),.34,.16), (.06 if L > 2 else .12,0,.31), a, pah=.03); kutu((min(.4,L*.16),.24,.14), (0 if L > 2 else .1,0,.45), g, pah=.03); kutu((.05,.22,.06), (-.21 if L > 3 else (-.17 if L == 3 else -.1),0,.45), mal('#1c3350', .08, kat=1), pah=.01)
    silindir(.075, .2, (.2 if L > 2 else .22,0,.5), k, pah=.02); silindir(.018, .5, (0 if L > 2 else .08,0,.6), k, pah=0, r2=.008)
    for x, d in {2: [(-.46,180)], 3: [(-.86,180),(.82,0)], 4: [(-1.36,180),(-.92,180),(1.22,0)]}[L]:
        h = sm.yeni(); silindir(.13, .1, (0,0,0), g, pah=.03); [cizgi([(0,y,.02),(.3,y,.05)], .024, k, yumusak=False) for y in (-.045,.045)]; sm.top(h(), (x,0,.3 if x != -.92 else .37), (0,0,d))
    if L == 4: silindir(.11, .12, (-.92,0,.27), a, pah=.01)
    if L > 2: levha([(-.09,-.1),(.09,-.1),(.09,.1),(-.09,.1)], .03, mal('#e8edf3', .5), (u-.42 if L == 3 else .74,0,.24), pah=.01)
    sm.top(f(), (0,0,0), (0,0,90 if dik else 0)); golge(); ustten(f'gm{L}{"d" if dik else "y"}', 1 if dik else L, L if dik else 1, 120*L, 80, .2)
def deniz():
    temiz(); dunya(.6); isik((-11,9,6), guc=5200, boy=3, r='#fff6e0'); isik((9,-7,7), guc=900, boy=6, r='#cfe6ff')
    bpy.ops.mesh.primitive_plane_add(size=9); o = bpy.context.object; m = mal('#1277c4', .16, kat=1); n = m.node_tree; b = n.nodes['Principled BSDF']; o.data.materials.append(m)
    tc = n.nodes.new('ShaderNodeTexCoord'); no = []
    for olc, guc in ((1.1,.55),(3.1,.35)):
        t = n.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = olc; t.inputs['Detail'].default_value = 3; t.inputs['Distortion'].default_value = 1.1; n.links.new(tc.outputs['Object'], t.inputs['Vector']); no.append((t, guc))
    bp = n.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .34; bp.inputs['Distance'].default_value = .35; ad = n.nodes.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .5; n.links.new(no[1][0].outputs['Fac'], ad.inputs[0]); n.links.new(no[0][0].outputs['Fac'], ad.inputs[2]); n.links.new(ad.outputs[0], bp.inputs['Height']); n.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    cr = n.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = renk('#0c5fa8'); cr.color_ramp.elements[1].color = renk('#2f9fe2'); cr.color_ramp.elements[0].position = .35; cr.color_ramp.elements[1].position = .72; n.links.new(no[0][0].outputs['Fac'], cr.inputs['Fac']); n.links.new(cr.outputs['Color'], b.inputs['Base Color'])
    ustten('deniz', 8, 8, 640, 89.9)
def cark():
    """Çarkın çerçevesi: ortası boş, ampullü altın halka"""
    temiz(); studyo(.95, ortam=.5); a = metal('#f0b332', .2); kz = mal('#8f1226', .22, kat=1); n = 24
    torna([(4.02,-.1),(4.02,.34),(4.1,.42),(4.2,.42),(4.27,.34),(4.27,.2),(4.93,.2),(4.93,.34),(5.0,.42),(5.12,.42),(5.2,.34),(5.2,-.1)], a, n=160); torna([(4.25,.1),(4.25,.26),(4.95,.26),(4.95,.1)], kz, n=160)
    for k in range(n):
        t = k*2*PI/n; y = (4.6*math.cos(t), 4.6*math.sin(t), .33); kure(.17, y, mal('#fff3c8', .1, isima='#ffd66b', isima_guc=2.2 if k % 2 == 0 else .55, kat=1)); silindir(.21, .05, (y[0],y[1],.28), a, pah=.015, n=32)
    ustten('cark-cerceve', 10.5, 10.5, 760, 89.9)
    temiz(); studyo(.95, ortam=.5); torna([(0,.0),(.95,0),(1,.05),(1,.2),(.92,.28),(.8,.28),(.74,.22),(0,.22)], a := metal('#f0b332', .2)); torna(egri([(0,.52),(.3,.5),(.55,.4),(.68,.24)], 8), mal('#c4162e', .16, kat=1)); levha(sm.yildiz(.3,.13), .06, a, (0,0,.54), pah=.03); golge(); ustten('cark-gobek', 2.5, 2.5, 240, 86, .2)
    temiz(); studyo(.95, ortam=.5); f = sm.yeni(); levha([(-.5,.62),(.5,.62),(.42,.1),(0,-.86),(-.42,.1)], .3, mal('#e02038', .16, kat=1), pah=.11); torna([(0,.12),(.24,.12),(.28,.17),(.24,.24),(0,.26)], metal('#f0b332', .2), yer=(0,.28,0)); sm.top(f(), (0,.05,.3)); golge(); ustten('cark-ok', 1.7, 2.1, 210, 80, .2)
def agac(x, y, b=1.0, r='#2f8f4e'):
    f = sm.yeni(); silindir(.07, .3, (0,0,.15), mal('#7a4a24', .8), pah=.01); [silindir(.36-.09*k, .42, (0,0,.42+k*.26), mal(r, .7), pah=0, r2=.01, n=20) for k in range(3)]; return sm.top(f(), (x,y,0), (0,0,x*70), b)
def evcik(x, y, don, cati, duvar='#fff1d6', b=1.0, isikli=False, kat=1):
    f = sm.yeni(); h = .5*kat; kutu((.8,.66,h), (0,0,h/2), mal(duvar, .6), pah=.02); levha([(-.52,0),(.52,0),(0,.42)], .82, mal(cati, .5, kat=.3), (0,0,h), pah=.025, don=(90,0,0)); kutu((.12,.12,.34), (.22,.12,h+.34), mal('#9a5a3c', .7), pah=.015)
    p = mal('#ffd98a', .3, isima='#ffb52e', isima_guc=5) if isikli else mal('#5aa9d8', .15, kat=1); [kutu((.15,.03,.16), (dx,-.335,.3+q*.5), p, pah=.005) for q in range(kat) for dx in (-.23,.23)]; kutu((.17,.03,.28), (0,-.335,.15), mal('#7a3f1c', .6), pah=.005); return sm.top(f(), (x,y,0), (0,0,don), b)
def koy(gece):
    temiz()
    if gece: dunya(.34, '#6f8ae0', '#28336a'); isik((-3,2.4,5.5), guc=330, boy=2, r='#a9c4ff'); isik((4,-3,3), guc=30, boy=3, r='#7a6bff')
    else: dunya(.5); isik((-3,2,6), guc=560, boy=2.2, r='#fff0cf'); isik((4,-4,3.5), guc=130, boy=4, r='#d9ecff')
    f = sm.yeni(); torna(egri([(0,0),(3.05,0),(3.2,-.05),(3.1,-.24),(2.4,-.5),(1.2,-.7),(0,-.76)], 8), mal('#3f9a55', .85), n=96); o = f()[0]; o.scale = (1,.52,1); y = mal('#d9bc85', .9); levha([(-.22,-1.5),(.22,-1.5),(.3,-.3),(1.6,.12),(1.5,.36),(.1,.1),(-1.7,.3),(-1.75,.06),(-.3,-.24)], .02, y, (0,0,.0), pah=.004)
    evcik(-1.95,.62,16,'#c8452f', b=.92, isikli=gece); evcik(-1.0,.95,4,'#3a72c4','#f3e6d0', b=.88, isikli=gece, kat=2); evcik(.12,1.02,0,'#c8452f', b=1.0, isikli=gece); evcik(1.12,.9,-6,'#8a55b8','#f7ead2', b=.88, isikli=gece, kat=2); evcik(2.05,.56,-18,'#d98a2b', b=.92, isikli=gece)
    for x, yy, b in ((-2.6,.1,.8),(-2.25,-.35,.62),(2.62,.05,.8),(2.2,-.42,.62),(-1.5,1.32,.75),(1.62,1.28,.75),(-.45,1.45,.7),(.65,1.45,.7),(-1.35,-.75,.5),(1.4,-.8,.5)): agac(x, yy, b, '#2c7f48' if x*7 % 2 < 1 else '#39995a')
    t = sm.yeni(); torna([(0,0),(.27,0),(.27,.26),(.2,.26),(.2,.12),(0,.12)], mal('#a9a196', .8)); [cizgi([(s*.24,0,.2),(s*.24,0,.62)], .025, mal('#7a4a24', .8), yumusak=False) for s in (-1,1)]; levha([(-.36,0),(.36,0),(0,.24)], .36, mal('#a8432e', .6), (0,0,.6), pah=.01, don=(90,0,0)); sm.top(t(), (.72,-.42,0), (0,0,14), .8)
    if gece: kure(.46, (-2.35,2.4,1.55), mal('#fff3c4', .6, isima='#ffeeb8', isima_guc=1.5), n=64)
    else:
        kure(.43, (-2.4,2.4,1.5), mal('#ffd23f', .5, isima='#ffc21a', isima_guc=1.5), n=64); bl = mal('#ffffff', .8, isima='#dff0ff', isima_guc=.35)
        for x, z, b in ((.55,1.86,.9),(2.55,1.42,.72)): [kure(r*b, (x+dx*b,2.4,z+dz*b), bl, olcek=(1.1,.7,.85)) for dx, dz, r in ((0,0,.3),(.36,-.05,.24),(-.36,-.06,.22),(.12,.14,.24))]
    e = rad(17); kamera((0,-9*math.cos(e),.72+9*math.sin(e)), (0,0,.72), olcek=6.7, boy=(round(900*K),round(520*K))); ciz('koy-gece' if gece else 'koy-gunduz', ORN)
def harftas(h, r, yer, don, b=1.0):
    f = sm.yeni(); kutu((1,1.3,.34), (0,0,0), mal('#f8eed6', .2, kat=.8, alt=.15), pah=.09, kesim=6); m = mal(r, .35); yazi(h, .86, .006, m, (0,.13,.175), font=YT if h in 'İŞĞ' else YF, pah=.003); silindir(.075, .014, (0,-.44,.175), m, pah=0); return sm.top(f(), yer, don, b)
HR = ['#d5122e', '#1c66c9', '#1a1f2b', '#b87400']
def ana():
    """Ana sayfanın sahnesi: harf taşlarıyla ad, çevresinde piyon, zar, kart, para"""
    temiz(); studyo(.95, ortam=.42); w = ahsap('#8a4f22', '#57300f', olcek=.5, yon=(.7,6,6))
    for k, h in enumerate('AİLE'): harftas(h, HR[k % 4], ((k-1.5)*1.1,.9,2.12), (76,0,(1.5-k)*2.2))
    for k, h in enumerate('GECESİ'): harftas(h, HR[k % 4], ((k-2.5)*1.1,-.1,.8), (74,0,(2.5-k)*1.6))
    kutu((4.9,.62,.42), (0,1.02,1.34), w, pah=.1); kutu((4.9,.2,.3), (0,.62,1.5), w, pah=.07); kutu((7.1,.7,.34), (0,.05,.17), w, pah=.1); kutu((7.1,.2,.3), (0,-.44,.3), w, pah=.07)
    for x in (-2.1,2.1): kutu((.3,.5,1.2), (x,1.1,.6), w, pah=.06)
    sm.piy('#e02038', (-3.05,.95,0), 1.62); sm.piy('#ffb300', (3.12,1.15,0), 1.5); sm.zar3(6, (-2.55,-1.55,0), (0,0,-24), .92); sm.zar3(5, (-1.35,-1.8,0), (0,0,18), .82)
    sm.kart('A', 'k', '#d5122e', (2.32,-1.62,.44), (46,-10,4), b=.8); sm.kart('K', 'm', '#1a1f2b', (2.86,-1.7,.45), (46,14,-4), b=.8)
    f = sm.yeni(); a = metal('#f0b429', .2); torna([(0,0),(.47,0),(.5,.03),(.5,.1),(.47,.13),(.41,.13),(.395,.1),(0,.1)], a); levha(sm.yildiz(.27,.12), .04, a, (0,0,.11), pah=.02); sm.top(f(), (.42,-1.85,.0), (0,0,0), .8); f = sm.yeni(); torna([(0,0),(.47,0),(.5,.03),(.5,.1),(.47,.13),(.41,.13),(.395,.1),(0,.1)], a); levha(sm.yildiz(.27,.12), .04, a, (0,0,.11), pah=.02); sm.top(f(), (1.12,-1.62,.0), (0,0,20), .8)
    golge(); e = rad(24); kamera((0,-14*math.cos(e),.92+14*math.sin(e)), (0,0,.92), olcek=8.1, boy=(round(1080*K),round(690*K))); ciz('ana-sahne', ORN)
def deste(ad, r, simge_):
    """Şans ve kader kartı destesi"""
    temiz(); studyo(.95, ortam=.45); random.seed(3); ky = mal('#fffdf4', .5)
    for k in range(9): kutu((1.5,1.0,.035), (random.uniform(-.015,.015),random.uniform(-.015,.015),.02+k*.042), ky, pah=.012, don=(0,0,random.uniform(-1.6,1.6)))
    z = .02+9*.042; kutu((1.5,1.0,.036), (0,0,z), plastik(r, .3), pah=.014); levha(sm.yuv(1.36,.86,.07), .004, mal('#ffffff', .4), (0,0,z+.02), pah=.001, delik=(sm.yuv(1.3,.8,.05),)); simge_(z+.02)
    golge(); ustten(ad, 1.86, 1.5, 260, 62, .12)
def soru_(z): yazi('?', .8, .03, metal('#f3c24a', .2), (0,.02,z+.02), font=YF, pah=.012)
def sandik_(z):
    a = metal('#f3c24a', .2); w = mal('#8a4a1f', .5); kutu((.56,.3,.05), (0,-.09,z+.02), w, pah=.02); kutu((.56,.17,.05), (0,.17,z+.02), w, pah=.02); kutu((.6,.045,.06), (0,.07,z+.025), a, pah=.01); [kutu((.05,.5,.06), (x,.0,z+.022), a, pah=.01) for x in (-.24,.24)]; kutu((.11,.13,.08), (0,.05,z+.03), a, pah=.015)
def simge():
    """Uygulama simgesi: yeşil çuha üstünde zar ve piyonlar"""
    temiz(); studyo(1.0, ortam=.42); sm.piy('#e02038', (-.72,.35,0), 1.18); sm.piy('#ffb300', (.86,.5,0), 1.05); sm.piy('#1c7fe6', (.12,1.0,0), 1.12); sm.zar3(5, (.16,-.55,0), (0,0,-24), 1.12); golge(); e = rad(27); kamera((0.04,-9*math.cos(e),.74+9*math.sin(e)), (.04,0,.74), olcek=3.05, boy=(round(1024*K),round(1024*K))); ciz('simge', ORN)
ISLER = {**{f'gm{L}{"d" if d else "y"}': (lambda L=L, d=d: gemi(L, d)) for L in (2,3,4) for d in (0,1)}, 'deniz': deniz, 'cark': cark, 'koy-gece': lambda: koy(True), 'koy-gunduz': lambda: koy(False), 'ana': ana, 'simge': simge, 'sans': lambda: deste('deste-sans', '#f0641a', soru_), 'kader': lambda: deste('deste-kader', '#1c7fe6', sandik_)}
if __name__ == '__main__':
    for a in (sys.argv[1:] or ISLER):
        try: ISLER[a]()
        except Exception as h: import traceback; traceback.print_exc(); print('HATA', a, h, flush=True)
