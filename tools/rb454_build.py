# Genera la base RB-454 (revólver, ref MAGNUM) en raw/pack2/RB-454:
#   piezas/{cuerpo,tambor,guardamanos_canon,empunadura,inserto,mira}.glb
#   RB-454_ensamblada.glb (un nodo por pieza + nodos vacíos por ancla)
#   manifest.json
# Uso: blender --background --factory-startup --python tools/rb454_build.py -- <salida_raw_RB-454>
# Convención (raw/kit39/LEEME_integracion.md): metros, +X boca, +Y arriba, Z grosor; origen de cada pieza
# en su ancla; un material liso mat_<pieza>; aristas vivas > 32°; < 6.000 tris.
import bpy, bmesh, math, json, os, sys
from mathutils import Vector, Matrix

OUT = sys.argv[-1]
PIECES = ["cuerpo", "tambor", "guardamanos_canon", "empunadura", "inserto", "mira"]
COLORS = {"cuerpo": [0.28, 0.28, 0.3], "tambor": [0.1, 0.1, 0.11], "guardamanos_canon": [0.16, 0.16, 0.17],
          "empunadura": [0.14, 0.14, 0.15], "inserto": [0.45, 0.06, 0.05], "mira": [0.06, 0.06, 0.07]}
ANCHORS = {
    "boca": [0.16, 0.108, 0.0],
    "eje_tambor": [-0.045, 0.108, 0.0],
    "cara_guardamanos": [0.016, 0.108, 0.0],
    "raíl_superior": [-0.078, 0.1385, 0.0],
    "cara_empunadura": [-0.09, 0.0767, 0.0],
    "cara_culata": [-0.108, 0.118, 0.0],
    "linea_mira": [-0.078, 0.1463, 0.0],
    "raíl_frontal": [0.145, 0.1377, 0.0],
}
ORIGIN = {"cuerpo": [0.0, 0.0, 0.0], "tambor": ANCHORS["eje_tambor"], "guardamanos_canon": ANCHORS["cara_guardamanos"],
          "empunadura": ANCHORS["cara_empunadura"], "inserto": ANCHORS["cara_empunadura"], "mira": ANCHORS["raíl_superior"]}
AXIS = {"X": Vector((1, 0, 0)), "Y": Vector((0, 1, 0)), "Z": Vector((0, 0, 1))}


# ---------- primitivas ----------
def _shell_edges(verts):
    return list({e for v in verts for e in v.link_edges})


def add_box(bm, center, size, bevel=0.0, segments=1):
    ret = bmesh.ops.create_cube(bm, size=1.0)
    vs = ret["verts"]
    bmesh.ops.scale(bm, vec=Vector(size), verts=vs)
    bmesh.ops.translate(bm, vec=Vector(center), verts=vs)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=_shell_edges(vs), offset=bevel, segments=segments, affect="EDGES", clamp_overlap=True, profile=0.5)
    return vs


def add_cyl(bm, center, radius, depth, axis="Z", segments=16, radius2=None, bevel=0.0):
    ret = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segments, radius1=radius,
                                radius2=radius if radius2 is None else radius2, depth=depth)
    vs = ret["verts"]
    if axis == "X":
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "Y"), verts=vs)
    elif axis == "Y":
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "X"), verts=vs)
    bmesh.ops.translate(bm, vec=Vector(center), verts=vs)
    if bevel > 0:
        rim = []
        for e in _shell_edges(vs):
            if any(len(f.verts) == segments for f in e.link_faces):
                rim.append(e)
        bmesh.ops.bevel(bm, geom=rim, offset=bevel, segments=1, affect="EDGES", clamp_overlap=True, profile=0.5)
    return vs


def add_loft(bm, rings, close_loop=True, cap_start=True, cap_end=True):
    vr = [[bm.verts.new(Vector(p)) for p in ring] for ring in rings]
    n = len(rings[0])
    for a, b in zip(vr, vr[1:]):
        for k in range(n if close_loop else n - 1):
            k2 = (k + 1) % n
            try:
                bm.faces.new((a[k], a[k2], b[k2], b[k]))
            except ValueError:
                pass
    if cap_start and close_loop:
        try:
            bm.faces.new(list(reversed(vr[0])))
        except ValueError:
            pass
    if cap_end and close_loop:
        try:
            bm.faces.new(vr[-1])
        except ValueError:
            pass
    return vr


def add_prism(bm, pts, z0, z1, bevel=0.0, segments=1):
    """Perfil 2D (x,y) extruido en Z, con bisel opcional en todas sus aristas."""
    rings = [[(x, y, z0) for x, y in pts], [(x, y, z1) for x, y in pts]]
    vr = add_loft(bm, rings)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=_shell_edges([v for r in vr for v in r]), offset=bevel, segments=segments,
                        affect="EDGES", clamp_overlap=True, profile=0.5)
    return vr


def add_lathe_x(bm, xr, segments=16, cap_start=True, cap_end=True, phase=0.0, radius_fn=None, cy=0.0, cz=0.0):
    """Perfil de revolución alrededor de X: xr = [(x, radio)] o radio puede ser función(theta)->r."""
    rings = []
    for x, r in xr:
        ring = []
        for k in range(segments):
            th = phase + 2 * math.pi * k / segments
            rr = radius_fn(k, th) if callable(r) else r
            ring.append((x, cy + rr * math.cos(th), cz + rr * math.sin(th)))
        rings.append(ring)
    return add_loft(bm, rings, True, cap_start, cap_end)


def add_screw(bm, x, y, z_surf, side, R=0.0034, depth=0.0014, r=0.0018, z_base_in=0.0006, z_out=0.0009):
    """Tornillo lateral (eje Z) con hueco hexagonal: cabeza 12 lados + hueco hex."""
    zb = z_surf - side * z_base_in
    zt = z_surf + side * z_out
    O = [bm.verts.new((x + R * math.cos(math.radians(30 * k)), y + R * math.sin(math.radians(30 * k)), zb)) for k in range(12)]
    Ot = [bm.verts.new((x + R * math.cos(math.radians(30 * k)), y + R * math.sin(math.radians(30 * k)), zt)) for k in range(12)]
    Ht = [bm.verts.new((x + r * math.cos(math.radians(60 * j)), y + r * math.sin(math.radians(60 * j)), zt)) for j in range(6)]
    Hb = [bm.verts.new((x + r * math.cos(math.radians(60 * j)), y + r * math.sin(math.radians(60 * j)), zt - side * depth)) for j in range(6)]
    def F(*vs):
        try:
            bm.faces.new(vs if side > 0 else tuple(reversed(vs)))
        except ValueError:
            pass
    # pared exterior
    for k in range(12):
        F(O[k], O[(k + 1) % 12], Ot[(k + 1) % 12], Ot[k])
    # cara superior: anillo 12->hex (2 arcos de 12 por lado de hex)
    for j in range(6):
        a, b, c = Ot[(2 * j) % 12], Ot[(2 * j + 1) % 12], Ot[(2 * j + 2) % 12]
        F(a, b, Ht[j]); F(b, Ht[(j + 1) % 6], Ht[j]); F(b, c, Ht[(j + 1) % 6])
    # pared del hueco y fondo
    for j in range(6):
        F(Ht[j], Ht[(j + 1) % 6], Hb[(j + 1) % 6], Hb[j])
    F(*Hb)
    F(*list(reversed(O)))


# ---------- piezas ----------
def build_cuerpo():
    """Armazón: banda superior, bastidor inferior, poste delantero, escudo trasero curvo, martillo, tornillos, pestillo."""
    bm = bmesh.new()
    # banda superior sobre el tambor y bastidor inferior bajo él
    add_box(bm, (-0.036, 0.135, 0.0), (0.104, 0.007, 0.0224), bevel=0.0016)
    add_box(bm, (-0.040, 0.081, 0.0), (0.112, 0.010, 0.0224), bevel=0.0016)
    # poste delantero (marco alrededor de la recámara del cañón)
    add_box(bm, (-0.0005, 0.1075, 0.0), (0.033, 0.061, 0.021), bevel=0.002, segments=2)
    # refuerzo / nervio superior del poste (bisel 1,2 mm)
    add_box(bm, (-0.002, 0.1365, 0.0), (0.028, 0.004, 0.012), bevel=0.0012)
    # escudo trasero + curva del armazón tras el tambor (perfil XY con curva muestreada)
    hump = [(-0.074, 0.080), (-0.074, 0.133), (-0.090, 0.133), (-0.0985, 0.1305), (-0.104, 0.125),
            (-0.1075, 0.1175), (-0.1075, 0.110), (-0.105, 0.102), (-0.100, 0.095), (-0.094, 0.0885),
            (-0.089, 0.082), (-0.086, 0.078), (-0.074, 0.078)]
    add_prism(bm, hump, -0.012, 0.012, bevel=0.0014)
    # martillo con espuela (perfil XY, 6,5 mm de grosor, bisel 0,8 mm)
    hammer = [(-0.086, 0.129), (-0.088, 0.135), (-0.094, 0.1385), (-0.103, 0.1405), (-0.112, 0.1425),
              (-0.1195, 0.1435), (-0.121, 0.1418), (-0.114, 0.1395), (-0.106, 0.137), (-0.100, 0.1335),
              (-0.097, 0.128), (-0.094, 0.125), (-0.086, 0.125)]
    add_prism(bm, hammer, -0.0033, 0.0033, bevel=0.0008)
    # estrías de agarre en la espuela del martillo (4 resaltes finos)
    for i in range(4):
        t = i / 3.0
        cx = -0.106 - 0.010 * t
        cy = 0.1418 - 0.0010 * t + 0.0
        add_box(bm, (cx, cy - 0.0006, 0.0), (0.0016, 0.0012, 0.0070))
    # pestillo de apertura del tambor (lado +Z) con pulsador redondeado
    add_box(bm, (-0.082, 0.1115, 0.0130), (0.017, 0.0075, 0.0050), bevel=0.0012)
    add_cyl(bm, (-0.082, 0.1115, 0.0160), 0.0038, 0.0036, "Z", segments=12, bevel=0.0007)
    # placas laterales embutidas/resaltadas en el escudo (1 mm) y en el poste
    for s in (-1, 1):
        add_box(bm, (-0.083, 0.105, s * 0.0122), (0.020, 0.022, 0.0030), bevel=0.0010)
        add_box(bm, (-0.002, 0.099, s * 0.0107), (0.022, 0.016, 0.0020), bevel=0.0009)
    # tornillos laterales hexagonales (4 por lado)
    screws = [(-0.086, 0.119, 0.012), (-0.030, 0.081, 0.0112), (-0.052, 0.081, 0.0112), (-0.002, 0.125, 0.0105)]
    for s in (-1, 1):
        for (x, y, surf) in screws:
            if s > 0 and x == -0.086 and y == 0.119:
                continue  # ese punto lo ocupa el pestillo
            add_screw(bm, x, y, surf * s, s)
        # pasadores cilíndricos pequeños (12 lados) en el poste y en el bastidor
        for (x, y, surf, r) in [(-0.008, 0.131, 0.0105, 0.0021), (-0.068, 0.081, 0.0112, 0.0021)]:
            add_cyl(bm, (x, y, s * (surf + 0.0002)), r, 0.0016, "Z", segments=12)
    # resalte de la banda superior (nervio central biselado)
    add_box(bm, (-0.038, 0.1390, 0.0), (0.088, 0.0016, 0.0080), bevel=0.0006)
    return bm


def build_tambor():
    """Tambor de 6 recámaras con estrías (flautas) fresadas, 36 segmentos, eje y boca de recámaras."""
    bm = bmesh.new()
    ax, ay = ANCHORS["eje_tambor"][0], ANCHORS["eje_tambor"][1]
    R, depth = 0.0225, 0.0019
    N = 36
    # flautas centradas entre recámaras (k = 3 + 6j); profundidad 1 en el centro, 0.5 a ±1 paso
    fdep = [0.0] * N
    for j in range(6):
        c = 3 + 6 * j
        for d, v in ((0, 1.0), (1, 0.55)):
            fdep[(c + d) % N] = max(fdep[(c + d) % N], v)
            fdep[(c - d) % N] = max(fdep[(c - d) % N], v)
    def ring(x, scale, flute):
        pts = []
        for k in range(N):
            th = 2 * math.pi * k / N
            r = R * scale - (depth * fdep[k] if flute else 0.0)
            pts.append((ax + x, ay + r * math.cos(th), r * math.sin(th)))
        return pts
    rings = [ring(-0.029, 0.86, False), ring(-0.0272, 1.0, False), ring(-0.0225, 1.0, False),
             ring(-0.0205, 1.0, True), ring(-0.0175, 1.0, True), ring(0.0175, 1.0, True),
             ring(0.0205, 1.0, True), ring(0.0225, 1.0, False), ring(0.0272, 1.0, False), ring(0.029, 0.86, False)]
    add_loft(bm, rings)
    # boca de las 6 recámaras en la cara delantera (+X)
    for j in range(6):
        th = math.radians(60 * j)
        cy, cz = 0.0132 * math.cos(th), 0.0132 * math.sin(th)
        ring_specs = [(0.0300, 0.0072), (0.0308, 0.0066), (0.0308, 0.0052), (0.0292, 0.0052)]
        rr = [[(ax + x, ay + cy + r * math.cos(2 * math.pi * k / 12), cz + r * math.sin(2 * math.pi * k / 12)) for k in range(12)] for x, r in ring_specs]
        add_loft(bm, rr)
    # eje central delantero y estrella trasera (trinquete)
    add_lathe_x(bm, [(ax + 0.029, 0.0048), (ax + 0.0312, 0.0048), (ax + 0.0322, 0.0036)], segments=12, cy=ay)
    add_lathe_x(bm, [(ax - 0.0330, 0.0085), (ax - 0.0312, 0.0092), (ax - 0.0302, 0.0082), (ax - 0.0290, 0.0082)], segments=12, cy=ay)
    return bm


def build_guardamanos_canon():
    """Cañón pesado con boca coronada y ánima, banda superior ventilada, punto de mira, contrapeso y varilla extractora.
    Geometría en coordenadas del ARMA (el horno resta el origen cara_guardamanos)."""
    bm = bmesh.new()
    O = Vector(ORIGIN["guardamanos_canon"])
    gx, gy = O.x, O.y
    def G(x, y, z=0.0):
        return (gx + x, gy + y, z)
    x1 = 0.144
    prof = [(0.0, 0.0122), (0.112, 0.0122), (0.130, 0.0119), (0.141, 0.0112), (x1, 0.0108), (x1, 0.0056), (0.128, 0.0056)]
    rings = [[(gx + x, gy + r * math.cos(2 * math.pi * k / 16), r * math.sin(2 * math.pi * k / 16)) for k in range(16)] for x, r in prof]
    add_loft(bm, rings)
    add_lathe_x(bm, [(gx - 0.0009, 0.0122), (gx - 0.0006, 0.0134), (gx + 0.0045, 0.0134), (gx + 0.0052, 0.0122)], segments=16, cy=gy)
    add_box(bm, G(0.070, 0.0164), (0.132, 0.0056, 0.0096), bevel=0.0011)
    for i in range(6):
        px = 0.014 + i * 0.0232
        add_box(bm, G(px, 0.0106), (0.0052, 0.0072, 0.0062))
    fs = [(0.123, 0.0192), (0.137, 0.0192), (0.137, 0.0282), (0.132, 0.0296), (0.123, 0.0262)]
    add_prism(bm, [(gx + x, gy + y) for x, y in fs], -0.0032, 0.0032, bevel=0.0007)
    add_box(bm, G(0.062, -0.0212), (0.112, 0.0222, 0.0170), bevel=0.0022, segments=2)
    add_box(bm, G(0.060, -0.0328), (0.096, 0.0024, 0.0090), bevel=0.0009)
    rod = [(0.104, 0.0048), (0.121, 0.0048), (0.1235, 0.0043), (0.125, 0.0026)]
    rings = [[(gx + x, gy - 0.0265 + r * math.cos(2 * math.pi * k / 12), r * math.sin(2 * math.pi * k / 12)) for k in range(12)] for x, r in rod]
    add_loft(bm, rings)
    for s in (-1, 1):
        add_box(bm, G(0.060, -0.0212, s * 0.0086), (0.086, 0.0100, 0.0016), bevel=0.0005)
    return bm

GRIP_RAKE = math.radians(12.8)
GRIP_RINGS = [  # (t a lo largo del eje, desplazamiento centro, semiancho lomo-frente, semigrosor Z)
    (-0.0060, -0.0032, 0.0240, 0.00974),
    (0.0000, -0.0030, 0.0240, 0.00974),
    (0.0060, -0.0020, 0.0260, 0.00991),
    (0.0130, 0.0000, 0.0252, 0.00974),
    (0.0195, 0.0022, 0.0238, 0.00956),
    (0.0255, 0.0012, 0.0218, 0.00938),
    (0.0315, 0.0010, 0.0232, 0.00965),
    (0.0390, 0.0005, 0.0242, 0.00974),
    (0.0470, -0.0005, 0.0238, 0.00974),
    (0.0550, -0.0015, 0.0232, 0.00956),
    (0.0620, -0.0020, 0.0226, 0.00938),
    (0.0680, -0.0015, 0.0218, 0.00894),
    (0.0720, -0.0010, 0.0206, 0.00832),
    (0.0748, -0.0008, 0.0178, 0.00726),
]


def grip_frame(t, c, w):
    """Punto del plano medio de la empuñadura en coordenadas del arma."""
    ax, ay = ANCHORS["cara_empunadura"][0], ANCHORS["cara_empunadura"][1]
    d = Vector((-math.sin(GRIP_RAKE), -math.cos(GRIP_RAKE), 0.0))
    p = Vector((math.cos(GRIP_RAKE), -math.sin(GRIP_RAKE), 0.0))
    return Vector((ax, ay, 0.0)) + d * t + p * c


def build_empunadura():
    """Empuñadura de goma inclinada 15° (8,5 cm, 22 mm de grosor) con guardamonte redondeado, gatillo y paneles."""
    bm = bmesh.new()
    ax, ay = ANCHORS["cara_empunadura"][0], ANCHORS["cara_empunadura"][1]
    d = Vector((-math.sin(GRIP_RAKE), -math.cos(GRIP_RAKE), 0.0))
    p = Vector((math.cos(GRIP_RAKE), -math.sin(GRIP_RAKE), 0.0))
    base = Vector((ax, ay, 0.0))
    N = 14
    def superellipse(t, c, w, h, exp=2.6, pad=0.0):
        ring = []
        for k in range(N):
            th = 2 * math.pi * k / N
            u, v = math.cos(th), math.sin(th)
            uu = math.copysign(abs(u) ** (2.0 / exp), u)
            vv = math.copysign(abs(v) ** (2.0 / exp), v)
            pt = base + d * t + p * (c + (w + pad) * uu) + Vector((0, 0, (h + pad * 0.7) * vv))
            ring.append((pt.x, pt.y, pt.z))
        return ring
    # cuerpo de la empuñadura (secciones con palma y dedos)
    rings = [superellipse(t, c, w, h) for (t, c, w, h) in GRIP_RINGS]
    add_loft(bm, rings)
    # paneles de goma resaltados a ambos lados (relieve de 1,3 mm, borde biselado)
    for s in (-1, 1):
        for (t0, t1, idx0, idx1) in [(0.014, 0.064, 3, 11)]:
            sub = [GRIP_RINGS[i] for i in range(len(GRIP_RINGS)) if t0 - 1e-6 <= GRIP_RINGS[i][0] <= t1 + 1e-6]
            # anillo elíptico desplazado hacia el lateral s, con 12 puntos
            prings = []
            for (t, c, w, h) in sub:
                ring = []
                for k in range(12):
                    th = 2 * math.pi * k / 12
                    u, v = math.cos(th), math.sin(th)
                    uu = math.copysign(abs(u) ** (2.0 / 2.2), u)
                    vv = math.copysign(abs(v) ** (2.0 / 2.2), v)
                    pt = base + d * t + p * (c + (w * 0.66) * uu) + Vector((0, 0, s * (h * 0.98 * vv + 0.0011)))
                    ring.append((pt.x, pt.y, pt.z))
                prings.append(ring)
            # panel extruido en Z: cara exterior + faldón hacia dentro
            add_loft(bm, prings)

    # tornillos de las cachas (2 por lado, 12 lados)
    for s in (-1, 1):
        for (t, c, w, h) in [(GRIP_RINGS[3]), (GRIP_RINGS[9])]:
            pt = base + d * t + p * c
            add_cyl(bm, (pt.x, pt.y, s * (h + 0.0002)), 0.0030, 0.0018, "Z", segments=12)
    # guardamonte: tubo barrido con sección elíptica (8 lados) por una curva suave
    ctrl = [(ax + 0.026, ay + 0.0045), (ax + 0.021, ay - 0.008), (ax + 0.0165, ay - 0.020), (ax + 0.023, ay - 0.0275),
            (ax + 0.036, ay - 0.0300), (ax + 0.050, ay - 0.0280), (ax + 0.061, ay - 0.0205), (ax + 0.0665, ay - 0.009),
            (ax + 0.0675, ay + 0.0030)]
    path = []
    for i in range(len(ctrl) - 1):
        p0 = Vector(ctrl[max(0, i - 1)]); p1 = Vector(ctrl[i]); p2 = Vector(ctrl[i + 1]); p3 = Vector(ctrl[min(len(ctrl) - 1, i + 2)])
        for k in range(2):
            u = k / 2.0
            q = 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3)
            path.append(q)
    path.append(Vector(ctrl[-1]))
    # recortar el primer punto si queda por delante del anclaje
    rings = []
    for i, q in enumerate(path):
        a = path[max(0, i - 1)]; b = path[min(len(path) - 1, i + 1)]
        tg = (b - a).normalized()
        nrm = Vector((-tg.y, tg.x))
        # sección: 12 puntos, semialto en el plano 2,8 mm, semiancho Z 4,4 mm
        rr = []
        for k in range(12):
            th = 2 * math.pi * k / 12
            off = nrm * (0.0028 * math.cos(th))
            rr.append((q.x + off.x, q.y + off.y, 0.0044 * math.sin(th)))
        rings.append(rr)
    add_loft(bm, rings)
    # gatillo curvo (perfil XY, 5,6 mm de grosor, bisel 0,6 mm)
    trig = [(ax + 0.048, ay + 0.0045), (ax + 0.052, ay + 0.0035), (ax + 0.050, ay - 0.0040), (ax + 0.045, ay - 0.0110),
            (ax + 0.039, ay - 0.0165), (ax + 0.0355, ay - 0.0155), (ax + 0.039, ay - 0.0090), (ax + 0.043, ay - 0.0010),
            (ax + 0.0445, ay + 0.0045)]
    add_prism(bm, trig, -0.0028, 0.0028, bevel=0.0006)
    return bm


def build_inserto():
    """Inserto rojo del lomo de la empuñadura (sigue la curva del lomo, resalte 1,3 mm)."""
    bm = bmesh.new()
    ax, ay = ANCHORS["cara_empunadura"][0], ANCHORS["cara_empunadura"][1]
    d = Vector((-math.sin(GRIP_RAKE), -math.cos(GRIP_RAKE), 0.0))
    p = Vector((math.cos(GRIP_RAKE), -math.sin(GRIP_RAKE), 0.0))
    base = Vector((ax, ay, 0.0))
    ts = [0.0070, 0.0130, 0.0195, 0.0255, 0.0315, 0.0390, 0.0470, 0.0550, 0.0620, 0.0670]
    def interp(tq):
        for a, b in zip(GRIP_RINGS, GRIP_RINGS[1:]):
            if a[0] <= tq <= b[0]:
                u = (tq - a[0]) / (b[0] - a[0])
                return tuple(a[i] + (b[i] - a[i]) * u for i in (1, 2, 3))
        return GRIP_RINGS[-1][1:]
    rings = []
    for t in ts:
        c, w, h = interp(t)
        pb = c - w  # borde del lomo
        # sección rectangular de 4 puntos: exterior -1,4 mm (más allá del lomo), interior +2,2 mm
        o1 = base + d * t + p * (pb - 0.0014) + Vector((0, 0, -0.0072))
        o2 = base + d * t + p * (pb - 0.0014) + Vector((0, 0, 0.0072))
        i1 = base + d * t + p * (pb + 0.0020) + Vector((0, 0, 0.0072))
        i2 = base + d * t + p * (pb + 0.0020) + Vector((0, 0, -0.0072))
        rings.append([tuple(o1), tuple(o2), tuple(i1), tuple(i2)])
    add_loft(bm, rings)
    return bm


def build_mira():
    """Alza trasera: base, dos orejetas inclinadas con hueco de puntería y tornillos de deriva."""
    bm = bmesh.new()
    def G(x, y, z=0.0):
        return (x, y, z)
    add_box(bm, G(-0.078, 0.1385 + 0.0016), (0.017, 0.0032, 0.0136), bevel=0.0007)
    ear = [(-0.0865, 0.1406), (-0.0715, 0.1406), (-0.0715, 0.1460), (-0.0745, 0.1470), (-0.083, 0.1470), (-0.0865, 0.1458)]
    for s in (-1, 1):
        z0, z1 = (0.0026, 0.0068) if s > 0 else (-0.0068, -0.0026)
        add_prism(bm, ear, z0, z1, bevel=0.0005)
        # tornillo de deriva (12 lados, eje Z)
        add_cyl(bm, G(-0.0805, 0.1420, s * 0.0068), 0.0019, 0.0016, "Z", segments=12)
    return bm


# ---------- horno / exportación ----------
def main():
    os.makedirs(os.path.join(OUT, "piezas"), exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    builders = {"cuerpo": build_cuerpo, "tambor": build_tambor, "guardamanos_canon": build_guardamanos_canon,
                "empunadura": build_empunadura, "inserto": build_inserto, "mira": build_mira}
    objs, meshes, stats = {}, {}, {}
    for name in PIECES:
        bm = builders[name]()
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        sharp = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > math.radians(32.0)]
        bmesh.ops.split_edges(bm, edges=sharp)
        o = Vector(ORIGIN[name])
        bmesh.ops.translate(bm, vec=-o, verts=bm.verts)
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me); bm.free()
        for p in me.polygons:
            p.use_smooth = True
        mat = bpy.data.materials.new("mat_" + name)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        c = COLORS[name]
        bsdf.inputs["Base Color"].default_value = (c[0], c[1], c[2], 1.0)
        bsdf.inputs["Metallic"].default_value = 0.0
        bsdf.inputs["Roughness"].default_value = 1.0
        mat.use_backface_culling = True
        me.materials.append(mat)
        ob = bpy.data.objects.new(name, me)
        ob.location = o
        bpy.context.collection.objects.link(ob)
        objs[name] = ob; meshes[name] = me
        tris = sum(len(p.vertices) - 2 for p in me.polygons)
        xs = [v.co.x for v in me.vertices]; ys = [v.co.y for v in me.vertices]; zs = [v.co.z for v in me.vertices]
        stats[name] = {"tris": tris, "min": [min(xs), min(ys), min(zs)], "max": [max(xs), max(ys), max(zs)]}
    empties = []
    for an, pos in ANCHORS.items():
        e = bpy.data.objects.new(an, None)
        e.location = Vector(pos)
        e.empty_display_size = 0.01
        bpy.context.collection.objects.link(e)
        empties.append(e)
    def export(path, sel):
        bpy.ops.object.select_all(action="DESELECT")
        for o in sel:
            o.select_set(True)
        bpy.context.view_layer.objects.active = sel[0]
        bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_yup=False,
                                  export_apply=True, export_normals=True, export_texcoords=False, export_tangents=False,
                                  export_animations=False, export_cameras=False, export_lights=False)
    export(os.path.join(OUT, "RB-454_ensamblada.glb"), list(objs.values()) + empties)
    for name in PIECES:
        ob = objs[name]
        saved = ob.location.copy()
        ob.location = (0.0, 0.0, 0.0)
        export(os.path.join(OUT, "piezas", name + ".glb"), [ob])
        ob.location = saved
    r4 = lambda v: round(float(v), 4)
    def r4a(v): return [r4(x) for x in v]
    manifest = {
        "nombre": "RB-454", "tipo_juego": "revolver", "chasis": "revolver", "era_sugerida": "moderna",
        "base_real": "Taurus Raging Bull (.44 Magnum de Ghosts)",
        "largo_m": round(max(stats[n]["max"][0] + ORIGIN[n][0] for n in PIECES) - min(stats[n]["min"][0] + ORIGIN[n][0] for n in PIECES), 4),
        "alto_m": round(max(stats[n]["max"][1] + ORIGIN[n][1] for n in PIECES) - min(stats[n]["min"][1] + ORIGIN[n][1] for n in PIECES), 4),
        "orientacion": "+X = boca, +Y = arriba, Z = grosor", "unidades": "metros",
        "origen_arma": "centro en X y Z, base en Y = 0", "normales": "aristas vivas por encima de 32°",
        "piezas": {},
        "anclas": {k: r4a(v) for k, v in ANCHORS.items()},
        "triangulos_total": sum(stats[n]["tris"] for n in PIECES),
        "piezas_ausentes": ["culata"], "mira_integrada": "alza",
        "boca_diametro_m": round((stats["guardamanos_canon"]["max"][1] + ORIGIN["guardamanos_canon"][1]) * 0 + 2 * 0.0108, 4),
        "accion": "revolver_doble",
    }
    origen_local = {"cuerpo": "origen del arma", "tambor": "eje_tambor", "guardamanos_canon": "cara_guardamanos",
                    "empunadura": "cara_empunadura", "inserto": "cara_empunadura", "mira": "raíl_superior"}
    for name in PIECES:
        st = stats[name]
        entry = {"triangulos": st["tris"], "origen_local": origen_local[name], "posicion_en_arma": r4a(ORIGIN[name]),
                 "bbox_local_min": r4a(st["min"]), "bbox_local_max": r4a(st["max"]),
                 "material": "mat_" + name, "color": COLORS[name]}
        if name == "guardamanos_canon":
            entry["seccion_union_m"] = {"alto": round(2 * 0.0122, 4), "ancho": round(2 * 0.0122, 4)}
        if name == "empunadura":
            entry["seccion_union_m"] = {"largo": 0.0, "ancho": 0.022}
        if name == "mira":
            entry["tipo_mira"] = "alza"; entry["aumento"] = 1
            entry["seccion_union_m"] = {"largo": round(st["max"][0] - st["min"][0], 4), "ancho": round(st["max"][2] - st["min"][2], 4)}
        manifest["piezas"][name] = entry
    with open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("RB454_BUILD_OK", json.dumps({n: stats[n]["tris"] for n in PIECES}), "total", manifest["triangulos_total"],
          "largo", manifest["largo_m"], "alto", manifest["alto_m"])


main()
