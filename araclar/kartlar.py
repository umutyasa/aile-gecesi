# İskambil destesini tek SVG olarak çizer: web/img/kartlar.svg (13 sütun × 5 satır, hücre 100×140).
# Satırlar: maça, kupa, karo, sinek, arka yüz. Kullanım: python3 araclar/kartlar.py
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
import os
K = os.path.join(os.path.dirname(__file__), '..', 'web')
f = TTFont(K + '/fonts/baloo.woff2')
if 'fvar' in f: f = instantiateVariableFont(f, {'wght': 700})
gs, cmap = f.getGlyphSet(), f.getBestCmap()
def harf(s, x, y, boy, dar=1.0):
    """Yazıyı yola çevirir; x orta, y üst, boy büyük harf yüksekliği"""
    bp = BoundsPen(gs); gs[cmap[ord('0')]].draw(bp); h = bp.bounds[3]
    o = boy / h; adv = sum(gs[cmap[ord(c)]].width for c in s) * o * dar
    px, d = x - adv / 2, ''
    for c in s:
        p = SVGPathPen(gs, lambda v: f'{v:.1f}'.rstrip('0').rstrip('.'))
        gs[cmap[ord(c)]].draw(TransformPen(p, (o * dar, 0, 0, -o, px, y + boy)))
        d += p.getCommands(); px += gs[cmap[ord(c)]].width * o * dar
    return d
# simgeler 24×24 kutuda
SIM = {
 'S': 'M12 1C9 6 2 9.500 2 15.200c0 3.300 2.500 5.300 5.200 5.300 1.700 0 3-.7 3.900-1.900-.2 2-1 3.500-2.300 4.400h6.400c-1.300-.9-2.100-2.400-2.300-4.400.9 1.200 2.200 1.900 3.900 1.900 2.700 0 5.200-2 5.200-5.300C22 9.500 15 6 12 1z',
 'H': 'M12 22.500C6 17.500 1.500 13.500 1.500 8.500 1.500 5 4 2.500 7.200 2.500c2 0 3.800 1 4.800 2.700 1-1.700 2.800-2.700 4.800-2.700C20 2.500 22.500 5 22.500 8.500c0 5-4.500 9-10.500 14z',
 'D': 'M12 .8 21 12l-9 11.200L3 12z',
 'C': 'M12 1.200a5.300 5.300 0 0 0-4.300 8.400 5.300 5.300 0 1 0 3.300 8.500c-.2 2-1 3.700-2.400 4.900h6.800c-1.400-1.200-2.200-2.900-2.400-4.900a5.300 5.300 0 1 0 3.300-8.500A5.300 5.300 0 0 0 12 1.200z',
}
RENK = {'S': '#1b2230', 'H': '#c81e2b', 'D': '#c81e2b', 'C': '#1b2230'}
R = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'K', 'P']   # as, sayılar, vale, kız, papaz
P = {'2': [(50, 0), (50, 1)], '3': [(50, 0), (50, .5), (50, 1)], '4': [(36, 0), (64, 0), (36, 1), (64, 1)]}
P['5'] = P['4'] + [(50, .5)]; P['6'] = P['4'] + [(36, .5), (64, .5)]; P['7'] = P['6'] + [(50, .25)]; P['8'] = P['7'] + [(50, .75)]
P['9'] = [(x, y) for x in (36, 64) for y in (0, 1/3, 2/3, 1)] + [(50, .5)]
P['10'] = [(x, y) for x in (36, 64) for y in (0, 1/3, 2/3, 1)] + [(50, 1/6), (50, 5/6)]
sim = lambda s, x, y, b, ters=False: f'<use href="#{s}" transform="translate({x:g} {y:g}){" rotate(180)" if ters else ""} scale({b/24:.4g}) translate(-12 -12)"/>'
def figur(r, s):
    kir = s in 'HD'
    a, b = ('#c81e2b', '#f0b429') if kir else ('#234a86', '#f0b429')
    ten, sac = '#f6cfa6', {'V': '#7a4520', 'K': '#c98a2b' if kir else '#3b2415', 'P': '#e9e4d8' if kir else '#5a3417'}[r]
    omuz = f'<path d="M27 70V60c0-9 9-14 23-14s23 5 23 14v10z" fill="{a}"/><path d="M41 47l9 13 9-13 5 1-6 22H42l-6-22z" fill="#fff8e6"/><path d="M46.500 54h7l2 16h-11z" fill="{b}"/><path d="M27 62h12M73 62H61" stroke="{b}" stroke-width="3"/>'
    if r == 'P':
        bas = f'<path d="M38 33c0 13 5 20 12 20s12-7 12-20z" fill="{sac}"/><ellipse cx="50" cy="33" rx="9.500" ry="10.500" fill="{ten}"/><path d="M42.500 37.500c3-1.500 5-1 7.500.5 2.500-1.500 4.500-2 7.500-.5-1 6-4 9-7.500 9s-6.500-3-7.500-9z" fill="{sac}"/><path d="M36 25l-2-13 9 6 7-10 7 10 9-6-2 13z" fill="{b}" stroke="#9a6200"/><circle cx="50" cy="20" r="2.200" fill="{a}"/>'
    elif r == 'K':
        bas = f'<path d="M36 50c-3-14-1-29 14-29s17 15 14 29c-4 3-24 3-28 0z" fill="{sac}"/><ellipse cx="50" cy="34" rx="9" ry="10.500" fill="{ten}"/><path d="M41 30c3-6 15-6 18 0-4-2-14-2-18 0z" fill="{sac}"/><path d="M38 23l-1-10 6 5 7-8 7 8 6-5-1 10z" fill="{b}" stroke="#9a6200"/><path d="M47.500 40.500q2.500 2 5 0" stroke="#c0392b" stroke-width="1.800" fill="none"/>'
    else:
        bas = f'<path d="M38.500 45c-3-10-2-22 11.500-22s14.500 12 11.500 22l-4-1V32H42.500v12z" fill="{sac}"/><ellipse cx="50" cy="34.500" rx="8.700" ry="10" fill="{ten}"/><path d="M36 27c2-9 10-13 18-12 7 .8 11 5 10 11-8-3-20-3-28 1z" fill="{a}" stroke="{b}" stroke-width="1.500"/><path d="M60 16c5-6 9-7 13-6-2 5-6 8-12 9z" fill="{b}"/><path d="M47.500 41h5" stroke="#9c4a2f" stroke-width="1.600"/>'
    goz = '<circle cx="46.300" cy="33" r="1.300" fill="#1b2230"/><circle cx="53.700" cy="33" r="1.300" fill="#1b2230"/>'
    yari = f'<g>{omuz}{bas}{goz}</g>'
    ad = f'f{r}{"k" if kir else "s"}'
    return ad, yari
def kart(s, i):
    r = R[i]; c = RENK[s]; g = []
    dar = .82 if r == '10' else 1
    kose = f'<path d="{harf(r, 14.5, 7.5, 21, dar)}"/>' + sim(s, 14.5, 41, 15)
    if r in P:
        for x, y in P[r]: g.append(sim(s, x + 4, 25 + y * 90, 19 if len(P[r]) > 6 else 22, y > .5))
    elif r == 'A': g.append(sim(s, 52, 70, 54))
    else:
        ad, _ = figur(r, s)
        g.append(f'<rect x="28.500" y="14.500" width="47" height="111" rx="5" fill="#fffaf0" stroke="{c}" stroke-opacity=".35"/><svg x="27" y="0" width="50" height="140" viewBox="25 0 50 140"><use href="#{ad}"/><use href="#{ad}" transform="rotate(180 50 70)"/></svg>' + sim(s, 36, 24, 11) + sim(s, 68, 116, 11, True))
    return f'<g fill="{c}">{kose}<g transform="rotate(180 50 70)">{kose}</g>{"".join(g)}</g>'
W, H = 100, 140
govde = '<rect x=".75" y=".75" width="98.500" height="138.500" rx="10" fill="url(#k)" stroke="#00000030" stroke-width="1.500"/>'
figurler = {}
for s in 'SH':
    for r in 'VKP':
        a, y = figur(r, s); figurler[a] = y
o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W*13} {H*5}" width="{W*13}" height="{H*5}"><defs><linearGradient id="k" x2=".25" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#f3ecdc"/></linearGradient>',
     '<pattern id="a" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="#9e1f2d"/><rect x="3" y="3" width="8" height="8" rx="1.500" fill="none" stroke="#f3d9a4" stroke-width="1.300"/><circle cx="7" cy="7" r="1.300" fill="#f3d9a4"/></pattern>',
     ''.join(f'<path id="{k}" d="{v}"/>' for k, v in SIM.items()), ''.join(f'<g id="{k}">{v}</g>' for k, v in figurler.items()), f'<g id="g">{govde}</g></defs>']
for y, s in enumerate('SHDC'):
    for i in range(13): o.append(f'<g transform="translate({i*W} {y*H})"><use href="#g"/>{kart(s, i)}</g>')
o.append(f'<g transform="translate(0 {4*H})"><use href="#g"/><rect x="7" y="7" width="86" height="126" rx="6" fill="url(#a)" stroke="#7a1420" stroke-width="1.500"/><circle cx="50" cy="70" r="19" fill="#9e1f2d" stroke="#f3d9a4" stroke-width="2"/>' + '<g fill="#f3d9a4">' + sim('S', 50, 70, 22) + '</g></g></svg>')
open(K + '/img/kartlar.svg', 'w', encoding='utf8').write(''.join(o))
print(os.path.getsize(K + '/img/kartlar.svg'))
