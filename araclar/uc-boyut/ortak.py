# Aile Gecesi üç boyutlu parça üretimi: ortak sahne, ışık, malzeme ve çıktı işlevleri (Blender "bpy" modülü).
import math, os, sys, time
import bpy, bmesh
from mathutils import Vector, Euler, Matrix

BU = os.path.dirname(os.path.abspath(__file__))
CIKTI = os.environ.get('CIKTI', os.path.join(BU, 'cikti'))
os.makedirs(CIKTI, exist_ok=True)
def kalin(ad):
    """Oyunun yazı tipinin en kalın hâli; Blender değişken yazı tipini okuyamadığı için bir kez ayrılır"""
    y = os.path.join(CIKTI, ad+'800.ttf')
    if not os.path.exists(y):
        from fontTools.ttLib import TTFont
        from fontTools.varLib import instancer
        t = TTFont(os.path.join(BU, '..', '..', 'web', 'fonts', ad+'.woff2')); t.flavor = None
        instancer.instantiateVariableFont(t, {'wght': 800}).save(y)
    return y
YAZI = kalin('baloo'); YAZI_TR = kalin('baloo-tr')  # ikincisinde yalnız Ğ, İ, Ş ve ₺ var
PI = math.pi

def rad(d): return math.radians(d)
def renk(h, a=1.0):
    h = h.lstrip('#'); h = ''.join(c*2 for c in h) if len(h) == 3 else h; r = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple((c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4) for c in r) + (a,)

def temiz():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    c = s.cycles
    c.device = 'CPU'; c.samples = 64; c.use_adaptive_sampling = True; c.adaptive_threshold = .03
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = 8; c.diffuse_bounces = 3; c.glossy_bounces = 4; c.transmission_bounces = 8; c.transparent_max_bounces = 8
    c.caustics_reflective = False; c.caustics_refractive = False
    s.render.film_transparent = True
    s.view_settings.view_transform = 'Khronos PBR Neutral'
    s.view_settings.look = 'None'
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '8'
    s.render.threads_mode = 'AUTO'
    w = bpy.data.worlds.new('d'); s.world = w; w.use_nodes = True
    return s

def dunya(guc=.55, ust='#ffffff', alt='#8fa3c4'):
    """Yumuşak stüdyo ortamı: üstten aydınlık, alttan serin"""
    w = bpy.context.scene.world; nt = w.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputWorld'); b = nt.nodes.new('ShaderNodeBackground'); b.inputs[1].default_value = guc
    t = nt.nodes.new('ShaderNodeTexCoord'); s = nt.nodes.new('ShaderNodeSeparateXYZ'); r = nt.nodes.new('ShaderNodeValToRGB'); m = nt.nodes.new('ShaderNodeMapRange')
    m.inputs[1].default_value = -1; m.inputs[2].default_value = 1
    r.color_ramp.elements[0].color = renk(alt); r.color_ramp.elements[1].color = renk(ust); r.color_ramp.elements[0].position = .25; r.color_ramp.elements[1].position = .8
    nt.links.new(t.outputs['Generated'], s.inputs[0]); nt.links.new(s.outputs[2], m.inputs[0]); nt.links.new(m.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs[0]); nt.links.new(b.outputs[0], o.inputs[0])

def isik(yer, hedef=(0, 0, 0), guc=300, boy=2.5, r='#ffffff', bic='SQUARE', boy_y=None):
    l = bpy.data.lights.new('i', 'AREA'); l.energy = guc; l.size = boy; l.color = renk(r)[:3]
    if boy_y: l.shape = 'RECTANGLE'; l.size_y = boy_y
    o = bpy.data.objects.new('i', l); bpy.context.collection.objects.link(o); o.location = yer
    o.rotation_euler = (Vector(hedef)-Vector(yer)).to_track_quat('-Z', 'Y').to_euler(); return o

def studyo(k=.86, dolgu=.3, kenar=.5, ortam=.37, yatay=1.0):
    """Ana ışık tepeden ve biraz arkadan: gölge parçanın dibinde kalır, öne ve sağa düşer, üst yüzler parlar"""
    dunya(ortam)
    isik((-1.9*yatay, 1.0*yatay, 5.8), guc=360*k, boy=2.3, r='#fff3df')
    isik((2.6, -4.6, 3.0), guc=330*k*dolgu, boy=3.6, r='#e6eeff')
    isik((-4.2, -2.6, 2.2), guc=330*k*kenar*.5, boy=1.6, r='#ffffff')

def kamera(yer, hedef=(0, 0, 0), olcek=None, lens=70, boy=(256, 256)):
    s = bpy.context.scene; c = bpy.data.cameras.new('k'); o = bpy.data.objects.new('k', c); bpy.context.collection.objects.link(o); s.camera = o
    o.location = yer; o.rotation_euler = (Vector(hedef)-Vector(yer)).to_track_quat('-Z', 'Y').to_euler()
    if olcek: c.type = 'ORTHO'; c.ortho_scale = olcek
    else: c.lens = lens
    s.render.resolution_x, s.render.resolution_y = boy; s.render.resolution_percentage = 100
    return o

# ── malzemeler ──
def mal(r='#ffffff', puruz=.35, metal=0, kat=0, kat_puruz=.08, alt=0, alt_renk=None, isima=None, isima_guc=0, gecir=0, ior=1.45, ad='m', parlak=.5):
    m = bpy.data.materials.new(ad); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; i = b.inputs
    i['Base Color'].default_value = renk(r) if isinstance(r, str) else r
    i['Roughness'].default_value = puruz; i['Metallic'].default_value = metal; i['IOR'].default_value = ior
    i['Coat Weight'].default_value = kat; i['Coat Roughness'].default_value = kat_puruz
    i['Specular IOR Level'].default_value = parlak
    if alt: i['Subsurface Weight'].default_value = alt; i['Subsurface Radius'].default_value = (.5, .28, .18); i['Subsurface Scale'].default_value = .25
    if gecir: i['Transmission Weight'].default_value = gecir
    if isima: i['Emission Color'].default_value = renk(isima); i['Emission Strength'].default_value = isima_guc
    return m
def plastik(r, puruz=.22): return mal(r, puruz, kat=.6, kat_puruz=.06, alt=.08)
def metal(r='#d9a441', puruz=.22): return mal(r, puruz, metal=1)
def ahsap(a='#c98d4f', b='#8a5426', puruz=.42, olcek=1.0, yon=(1, 1, 8), kat=.35):
    m = mal(a, puruz, kat=kat, kat_puruz=.18, ad='ahsap'); nt = m.node_tree; bs = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = [olcek*x for x in yon]
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 2.2; n.inputs['Detail'].default_value = 8; n.inputs['Roughness'].default_value = .62; n.inputs['Distortion'].default_value = 1.4
    r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .32; r.color_ramp.elements[1].position = .7
    r.color_ramp.elements[0].color = renk(b); r.color_ramp.elements[1].color = renk(a)
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .08
    nt.links.new(t.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], n.inputs[0]); nt.links.new(n.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], bs.inputs['Base Color']); nt.links.new(n.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], bs.inputs['Normal'])
    return m

# ── şekiller ──
def _son(m=None, yumusak=True, pah=0, kesim=3, alt=0):
    o = bpy.context.object
    if pah:
        b = o.modifiers.new('p', 'BEVEL'); b.width = pah; b.segments = kesim; b.limit_method = 'ANGLE'; b.angle_limit = rad(28); b.harden_normals = False
    if alt:
        s = o.modifiers.new('s', 'SUBSURF'); s.levels = alt; s.render_levels = alt
    if yumusak:
        for f in o.data.polygons: f.use_smooth = True
        try: o.data.set_sharp_from_angle(angle=rad(40))
        except Exception: pass
    if m: o.data.materials.append(m)
    return o
def kutu(boy=(1, 1, 1), yer=(0, 0, 0), m=None, pah=.06, kesim=4, don=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=yer, rotation=[rad(x) for x in don]); o = bpy.context.object; o.scale = boy
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return _son(m, True, pah, kesim)
def silindir(r=.5, h=1, yer=(0, 0, 0), m=None, pah=.04, n=64, don=(0, 0, 0), r2=None, kesim=4):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=yer, vertices=n, rotation=[rad(x) for x in don])
    else: bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=h, location=yer, vertices=n, rotation=[rad(x) for x in don])
    return _son(m, True, pah, kesim)
def kure(r=.5, yer=(0, 0, 0), m=None, olcek=(1, 1, 1), don=(0, 0, 0), n=48):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=yer, segments=n, ring_count=n//2, rotation=[rad(x) for x in don]); o = bpy.context.object; o.scale = olcek
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return _son(m)
def halka(R=.5, r=.12, yer=(0, 0, 0), m=None, don=(0, 0, 0), n=72, k=28):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=yer, major_segments=n, minor_segments=k, rotation=[rad(x) for x in don]); return _son(m)
def torna(prof, m=None, n=96, yer=(0, 0, 0)):
    """Profil (yarıçap, yükseklik) noktalarını düşey eksende döndürür"""
    me = bpy.data.meshes.new('t'); bm = bmesh.new(); hal = []
    for r, z in prof:
        if r <= 1e-5: hal.append([bm.verts.new((0, 0, z))])
        else: hal.append([bm.verts.new((r*math.cos(2*PI*i/n), r*math.sin(2*PI*i/n), z)) for i in range(n)])
    for a, b in zip(hal, hal[1:]):
        for i in range(n):
            j = (i+1) % n
            if len(a) == 1 and len(b) == 1: continue
            if len(a) == 1: bm.faces.new((a[0], b[j], b[i]))
            elif len(b) == 1: bm.faces.new((a[i], a[j], b[0]))
            else: bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.normal_update(); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(o); o.location = yer; bpy.context.view_layer.objects.active = o
    for f in me.polygons: f.use_smooth = True
    try: me.set_sharp_from_angle(angle=rad(50))
    except Exception: pass
    if m: me.materials.append(m)
    return o
def egri(nokta, k=12):
    """Catmull-Rom ile yumuşatılmış profil"""
    P = [nokta[0]]+list(nokta)+[nokta[-1]]; s = []
    for i in range(1, len(P)-2):
        p0, p1, p2, p3 = P[i-1], P[i], P[i+1], P[i+2]
        for j in range(k):
            t = j/k; t2 = t*t; t3 = t2*t
            s.append(tuple(.5*((2*p1[d])+(-p0[d]+p2[d])*t+(2*p0[d]-5*p1[d]+4*p2[d]-p3[d])*t2+(-p0[d]+3*p1[d]-3*p2[d]+p3[d])*t3) for d in (0, 1)))
    s.append(tuple(nokta[-1])); return [(max(0, a), b) for a, b in s]
def cizgi(noktalar, kalin=.05, m=None, kapali=False, yumusak=True):
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = kalin; c.bevel_resolution = 6; c.resolution_u = 12; c.use_fill_caps = True
    s = c.splines.new('NURBS' if yumusak else 'POLY'); s.points.add(len(noktalar)-1)
    for p, q in zip(s.points, noktalar): p.co = (*q, 1)
    s.use_cyclic_u = kapali
    if yumusak: s.order_u = 4; s.use_endpoint_u = not kapali
    o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o)
    if m: c.materials.append(m)
    return o
def levha(nokta, kalin=.2, m=None, yer=(0, 0, 0), pah=.03, don=(0, 0, 0), delik=()):
    """Düz çokgeni kalınlaştırır (XY düzleminde)"""
    c = bpy.data.curves.new('l', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = kalin/2; c.bevel_depth = pah; c.bevel_resolution = 4
    for L in (nokta, *delik):
        s = c.splines.new('POLY'); s.points.add(len(L)-1); s.use_cyclic_u = True
        for p, q in zip(s.points, L): p.co = (q[0], q[1], 0, 1)
    o = bpy.data.objects.new('l', c); bpy.context.collection.objects.link(o); o.location = yer; o.rotation_euler = [rad(x) for x in don]
    if m: c.materials.append(m)
    return o
def yazi(t, boy=.5, kalin=.04, m=None, yer=(0, 0, 0), don=(0, 0, 0), font=None, pah=.008):
    c = bpy.data.curves.new('y', 'FONT'); c.body = t; c.size = boy; c.extrude = kalin; c.bevel_depth = pah; c.align_x = 'CENTER'; c.align_y = 'CENTER'
    if font: c.font = bpy.data.fonts.load(font)
    o = bpy.data.objects.new('y', c); bpy.context.collection.objects.link(o); o.location = yer; o.rotation_euler = [rad(x) for x in don]
    if m: c.materials.append(m)
    return o
def cikar(o, k, tur='DIFFERENCE', sil=True):
    b = o.modifiers.new('b', 'BOOLEAN'); b.object = k; b.operation = tur; b.solver = 'EXACT'
    k.hide_render = True; k.hide_set(True); return o
def golge(boy=30, z=0):
    """Yalnız gölgeyi alan zemin"""
    bpy.ops.mesh.primitive_plane_add(size=boy, location=(0, 0, z)); o = bpy.context.object; o.is_shadow_catcher = True; return o
def grup(*o):
    e = bpy.data.objects.new('g', None); bpy.context.collection.objects.link(e)
    for x in o: x.parent = e
    return e
def ciz(ad, ornek=64, esik=.03):
    s = bpy.context.scene; s.cycles.samples = ornek; s.cycles.adaptive_threshold = esik
    s.render.filepath = os.path.join(CIKTI, ad+'.png'); t = time.time(); bpy.ops.render.render(write_still=True); print('ÇİZİLDİ', ad, round(time.time()-t, 1), 'sn', flush=True)

RENKLER = ['#e02038', '#f2a100', '#1fae5c', '#1c7fe6', '#8a3ff0', '#f04fb4', '#12b3a6', '#f0641a']  # util.js COLORS sırası, boyaya uygun koyulukta
FILDISI = '#f4ead2'; ALTIN = '#d9a02e'; KOYU = '#1d2430'
