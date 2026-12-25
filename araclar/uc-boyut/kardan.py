# Kardan adam: her yanlışta biraz daha erir (0 sağlam, 7 su birikintisi)
import sys
from ortak import *
def kardan_adam(n, E=7):
    m = n/E; kar = mal('#f4f9ff', .55, alt=.35, kat=.12); su = mal('#8fd0f5', .04, kat=1, gecir=.35, alt=.1); komur = mal('#1b202c', .35, kat=.5); hav = mal('#ff8a1f', .45); atki = mal('#d5122e', .75, alt=.1); dal = mal('#6b4322', .8)
    def L(*a): # adımlara göre ara değer
        k = min(int(m*(len(a)-1)), len(a)-2); t = m*(len(a)-1)-k; return a[k]*(1-t)+a[k+1]*t
    if n: r = L(0,.62,1.0,1.2); torna(egri([(0,0),(r*.7,0),(r,.02),(r*.96,.045),(r*.6,.05),(0,.05)], 8), su); [kure(.12+.05*k, (r*.92*math.cos(a), r*.85*math.sin(a), .01), su, olcek=(1,.8,.12)) for k, a in enumerate((.6, 2.4, 4.0, 5.2))]
    if n == E:
        kure(.3, (.1,.2,.02), kar, olcek=(1.3,1,.32)); kure(.16, (.5,.02,.02), kar, olcek=(1.2,1,.4))
        sk = mal('#262c3d', .5, kat=.4); g = grup(torna([(0,0),(.36,0),(.38,.02),(.36,.045),(.24,.045),(.225,.36),(.21,.39),(0,.39)], sk), torna([(.243,.045),(.25,.045),(.246,.13),(.238,.13)], atki)); g.location = (-.42,-.1,.1); g.rotation_euler = (rad(-14), rad(-16), 0)
        silindir(.055, .36, (.34,-.42,.07), hav, pah=0, r2=.006, n=28, don=(90,0,62)); halka(.2, .05, (.62,-.12,.05), atki, don=(8,0,0))
    ra = L(.62,.62,.56,.42,.0); za = .5*L(1,.95,.8,.55,.1)
    if n < E:
        kure(ra+.02, (0,0,za), kar, olcek=(L(1,1.08,1.24,1.5), L(1,1.05,1.2,1.4), L(.92,.84,.7,.5)), n=80)
    ust = za+ra*L(.92,.84,.7,.5)*.82
    if n < E-1:
        rb = L(.45,.44,.4,.34,.2); zb = ust+rb*.62; e = L(0,2,6,12,20); x = L(0,.01,.05,.1); kure(rb, (x,0,zb), kar, olcek=(1,1,L(.95,.9,.82,.7)), n=72); ub = zb+rb*L(.95,.9,.82,.7)*.8
        for k in range(2 if n < 4 else 1): kure(.045, (x, -rb*(.97-.07*k), zb+.06-.17*k), komur)
        if n < 5:
            for s in (-1,1):
                d = L(0,8,26,44)*s; a0 = (x+s*rb*.86,0,zb+.05); t = rad(28)-rad(abs(d)); b0 = (a0[0]+s*.56*math.cos(t),-.05,a0[2]+.56*math.sin(t)); c0 = (a0[0]+s*.4*math.cos(t),-.04,a0[2]+.4*math.sin(t)); cizgi([a0,b0], .024, dal, yumusak=False); [cizgi([c0,(c0[0]+s*.16*math.cos(t+q),-.05,c0[2]+.16*math.sin(t+q))], .016, dal, yumusak=False) for q in (.8,-.7)]
    else: x = .12; ub = ust; e = 24
    if n < E:
        rc = L(.34,.33,.31,.28,.24,.2); zc = ub+rc*.7; xc = x+L(0,.02,.05,.1,.16); H = [kure(rc, (0,0,0), kar, olcek=(1,1,L(1,.96,.9,.82)), n=72)]
        if n < E-1: H.append(halka(rc*.8, .075, (0,0,-rc*.82), atki)); H.append(kutu((.13,.07,.36), (rc*.42,-rc*.86,-rc*1.3), atki, pah=.03, don=(8,-12,0)))
        for s in (-1,1): H.append(kure(.04, (.12*s,-rc*.93,.09), komur)) if n < E-1 or s < 0 else None
        o = silindir(.052, .34, (0,-rc-.12,-.0), hav, pah=0, r2=.006, n=28, don=(L(92,92,98,112,130),0,0)); H.append(o)
        for q in range(5):
            if n < 4: a = rad(-52+26*q); H.append(kure(.021, (.17*math.sin(a),-rc*.9,-.02-.12*math.cos(a)), komur))
        sk = mal('#262c3d', .5, kat=.4); hz = L(0,-.01,-.03,-.06,-.1,-.12)
        sap = [torna([(0,0),(.36,0),(.38,.02),(.36,.045),(.24,.045),(.225,.36),(.21,.39),(0,.39)], sk), torna([(.243,.045),(.25,.045),(.246,.13),(.238,.13)], atki)]; g = grup(*sap); g.location = (L(0,.02,.05,.1,.12), 0, rc*.74+hz); g.rotation_euler = (rad(-6), rad(L(6,10,16,24,32)), 0); H.append(g)
        k = grup(*[h for h in H if h]); k.location = (xc,0,zc); k.rotation_euler[1] = rad(e)
if __name__ == '__main__':
    ORN = int(os.environ.get('ORN', '72'))
    for n in ([int(a) for a in sys.argv[1:]] or range(8)):
        temiz(); studyo(.8, ortam=.46); kardan_adam(n); golge(); e = rad(14); kamera((0,-8*math.cos(e),1.1+8*math.sin(e)), (0,0,1.1), olcek=2.9, boy=(560,560)); ciz(f'kardan{n}', ORN)
