# Genera la base RB-454 (revólver, ref MAGNUM/JUDGE-44) en raw/pack2/RB-454:
#   piezas/{cuerpo,tambor,guardamanos_canon,empunadura,inserto,mira}.glb
#   RB-454_ensamblada.glb (un nodo por pieza + nodos vacíos por ancla)
#   manifest.json
# Uso: blender --background --factory-startup --python tools/rb454_build.py -- <salida_raw_RB-454>
# Convención (raw/kit39/LEEME_integracion.md): metros, +X boca, +Y arriba, Z grosor; origen de cada pieza
# en su ancla; un material liso mat_<pieza>; aristas vivas > 32°; < 6.000 tris.
# Silueta: revólver de armazón curvo (escudo trasero redondeado, cuna/grúa bajo el tambor, lomo y talón),
# tambor Ø45,6 mm con 6 flautas y recámaras de 12 lados, cañón de 16 lados con banda ventilada y varilla
# extractora, empuñadura de goma de ~4,0 cm (28,7 % del alto) y 22,2 mm de grosor con rake 15°.
import bpy, bmesh, math, json, os, sys
from mathutils import Vector, Matrix

OUT = sys.argv[-1]
PIECES = ["cuerpo", "tambor", "guardamanos_canon", "empunadura", "inserto", "mira"]
COLORS = {"cuerpo": [0.26, 0.26, 0.28], "tambor": [0.10, 0.10, 0.11], "guardamanos_canon": [0.15, 0.15, 0.16],
          "empunadura": [0.14, 0.14, 0.15], "inserto": [0.45, 0.06, 0.05], "mira": [0.06, 0.06, 0.07]}

# Ejes de la empuñadura: T = centro de la unión con el armazón; rake 15° hacia atrás.
GRIP_RAKE = math.radians(15.0)
GT = Vector((-0.0980, 0.0940, 0.0))
GD = Vector((-math.sin(GRIP_RAKE), -math.cos(GRIP_RAKE), 0.0))   # hacia abajo siguiendo el eje
GP = Vector((math.cos(GRIP_RAKE), -math.sin(GRIP_RAKE), 0.0))    # hacia delante (perpendicular)
GZ = Vector((0.0, 0.0, 1.0))

CYL_X, CYL_Y, CYL_R, CYL_HL = -0.0500, 0.1010, 0.0228, 0.0255
BAR_Y, MUZZLE_X = 0.1150, 0.1120
FRONT_X = 0.0040


def grip_world(t, c, z=0.0):
    return GT + GD * t + GP * c + GZ * z


ANCHORS = {
    "boca": [MUZZLE_X, BAR_Y, 0.0],
    "eje_tambor": [CYL_X, CYL_Y, 0.0],
    "cara_guardamanos": [FRONT_X, BAR_Y, 0.0],
    "raíl_superior": [-0.0760, 0.1295, 0.0],
    "cara_empunadura": [round(grip_world(0.047, 0.0).x, 4), round(grip_world(0.047, 0.0).y, 4), 0.0],
    "cara_culata": [-0.1010, 0.1110, 0.0],
    "linea_mira": [-0.0760, 0.1385, 0.0],
    "raíl_frontal": [0.1100, 0.1395, 0.0],
}
ORIGIN = {"cuerpo": [0.0, 0.0, 0.0], "tambor": ANCHORS["eje_tambor"], "guardamanos_canon": ANCHORS["cara_guardamanos"],
          "empunadura": ANCHORS["cara_empunadura"], "inserto": ANCHORS["cara_empunadura"], "mira": ANCHORS["raíl_superior"]}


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
        rim = [e for e in _shell_edges(vs) if any(len(f.verts) == segments for f in e.link_faces)]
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


def offset_poly(pts, d):
    """Encoge (d > 0) o agranda un polígono 2D desplazando cada arista hacia dentro por su normal (inglete)."""
    n = len(pts)
    area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
    P = list(pts) if area > 0 else list(reversed(pts))
    out = []
    for i in range(n):
        p0, p1, p2 = P[(i - 1) % n], P[i], P[(i + 1) % n]
        e1 = (p1[0] - p0[0], p1[1] - p0[1]); e2 = (p2[0] - p1[0], p2[1] - p1[1])
        n1 = (e1[1], -e1[0]); n2 = (e2[1], -e2[0])
        l1 = math.hypot(*n1) or 1.0; l2 = math.hypot(*n2) or 1.0
        n1 = (n1[0] / l1, n1[1] / l1); n2 = (n2[0] / l2, n2[1] / l2)
        nx, ny = n1[0] + n2[0], n1[1] + n2[1]; ln = math.hypot(nx, ny)
        if ln < 1e-9:
            nx, ny = n1
        else:
            nx, ny = nx / ln, ny / ln
        coshalf = max(0.4, nx * n1[0] + ny * n1[1])
        dd = d / coshalf
        out.append((p1[0] - nx * dd, p1[1] - ny * dd))
    return out if area > 0 else list(reversed(out))


def add_chamfer_prism(bm, pts, z0, z1, bevel=0.0):
    """Perfil XY extruido en Z con bisel de `bevel` m en todas las aristas (anillos interiores)."""
    if bevel > 1e-6 and min(z1 - z0, 0.02) > 2.4 * bevel:
        inner = offset_poly(pts, bevel)
        rings = [[(x, y, z0) for x, y in inner], [(x, y, z0 + bevel) for x, y in pts],
                 [(x, y, z1 - bevel) for x, y in pts], [(x, y, z1) for x, y in inner]]
    else:
        rings = [[(x, y, z0) for x, y in pts], [(x, y, z1) for x, y in pts]]
    return add_loft(bm, rings)


def add_prism(bm, pts, z0, z1, bevel=0.0, segments=1):
    rings = [[(x, y, z0) for x, y in pts], [(x, y, z1) for x, y in pts]]
    vr = add_loft(bm, rings)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=_shell_edges([v for r in vr for v in r]), offset=bevel, segments=segments,
                        affect="EDGES", clamp_overlap=True, profile=0.5)
    return vr


def add_lathe_x(bm, xr, segments=16, cap_start=True, cap_end=True, phase=0.0, cy=0.0, cz=0.0):
    rings = []
    for x, r in xr:
        rings.append([(x, cy + r * math.cos(phase + 2 * math.pi * k / segments), cz + r * math.sin(phase + 2 * math.pi * k / segments))
                      for k in range(segments)])
    return add_loft(bm, rings, True, cap_start, cap_end)


def catmull(ctrl, per=2):
    out = []
    for i in range(len(ctrl) - 1):
        p0 = Vector(ctrl[max(0, i - 1)]); p1 = Vector(ctrl[i]); p2 = Vector(ctrl[i + 1]); p3 = Vector(ctrl[min(len(ctrl) - 1, i + 2)])
        for k in range(per):
            u = k / float(per)
            q = 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3)
            out.append(q)
    out.append(Vector(ctrl[-1]))
    return out


def add_sweep_xy(bm, ctrl, half_h, half_w, sides=10, per=2):
    """Tubo barrido por una curva en XY con sección elíptica (semialto en el plano = half_h, semiancho Z = half_w)."""
    path = catmull(ctrl, per)
    rings = []
    for i, q in enumerate(path):
        a = path[max(0, i - 1)]; b = path[min(len(path) - 1, i + 1)]
        tg = (b - a)
        L = tg.length or 1.0
        tg = tg / L
        nrm = Vector((-tg.y, tg.x))
        ring = []
        for k in range(sides):
            th = 2 * math.pi * k / sides
            off = nrm * (half_h * math.cos(th))
            ring.append((q.x + off.x, q.y + off.y, half_w * math.sin(th)))
        rings.append(ring)
    return add_loft(bm, rings)


def add_screw(bm, x, y, z_surf, side, R=0.0032, depth=0.0014, r=0.0017, z_base_in=0.0006, z_out=0.0009):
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
    for k in range(12):
        F(O[k], O[(k + 1) % 12], Ot[(k + 1) % 12], Ot[k])
    for j in range(6):
        a, b, c = Ot[(2 * j) % 12], Ot[(2 * j + 1) % 12], Ot[(2 * j + 2) % 12]
        F(a, b, Ht[j]); F(b, Ht[(j + 1) % 6], Ht[j]); F(b, c, Ht[(j + 1) % 6])
    for j in range(6):
        F(Ht[j], Ht[(j + 1) % 6], Hb[(j + 1) % 6], Hb[j])
    F(*Hb)
    F(*list(reversed(O)))


# ---------- empuñadura: secciones (t, centro c, semiancho w, semigrosor h) ----------
# El cuerpo (armazón) baja como lomo metálico hasta t=0.052; la pieza empunadura envuelve de t=0.047 a 0.089
# (goma ~4,3 cm de alto, 28-30 % del alto del arma) con palma, lomo curvo y talón ensanchado.
GRIP_BODY = [(-0.004, 0.0008, 0.0188, 0.0100), (0.004, 0.0006, 0.0182, 0.0092), (0.016, 0.0002, 0.0174, 0.0088),
             (0.030, -0.0002, 0.0178, 0.0087), (0.046, -0.0002, 0.0172, 0.0084), (0.058, 0.0002, 0.0150, 0.0080),
             (0.066, 0.0008, 0.0134, 0.0068)]
GRIP_PANEL = [(0.0590, 0.0002, 0.0196, 0.0098), (0.0605, 0.0000, 0.0200, 0.0102),
              (0.0635, -0.0002, 0.0204, 0.0103), (0.0665, -0.0003, 0.0206, 0.0104),
              (0.0700, -0.0002, 0.0206, 0.0104), (0.0735, 0.0000, 0.0208, 0.0104),
              (0.0770, 0.0002, 0.0207, 0.0104), (0.0805, 0.0002, 0.0212, 0.0103),
              (0.0835, 0.0000, 0.0220, 0.0100), (0.0862, -0.0004, 0.0226, 0.0096),
              (0.0885, -0.0009, 0.0222, 0.0088), (0.0903, -0.0013, 0.0192, 0.0076),
              (0.0918, -0.0016, 0.0140, 0.0056)]


def grip_ring(t, c, w, h, nth=14, exp=2.6):
    ring = []
    for k in range(nth):
        th = 2 * math.pi * k / nth
        u, v = math.cos(th), math.sin(th)
        uu = math.copysign(abs(u) ** (2.0 / exp), u)
        vv = math.copysign(abs(v) ** (2.0 / exp), v)
        pt = grip_world(t, c + w * uu, h * vv)
        ring.append((pt.x, pt.y, pt.z))
    return ring


def panel_at(tq):
    for a, b in zip(GRIP_PANEL, GRIP_PANEL[1:]):
        if a[0] <= tq <= b[0]:
            u = (tq - a[0]) / (b[0] - a[0])
            return tuple(a[i] + (b[i] - a[i]) * u for i in (1, 2, 3))
    return GRIP_PANEL[-1][1:]


# ---------- piezas ----------
def build_cuerpo():
    """Armazón curvo: banda superior arqueada, poste delantero redondeado, escudo trasero curvo, cuna/grúa bajo
    el tambor, lomo metálico de la empuñadura, guardamonte barrido, gatillo, martillo con espuela, tornillos."""
    bm = bmesh.new()
    # 1) banda superior sobre el tambor (arqueada, 26,4 mm de ancho, bisel 1,6 mm)
    top = [(-0.092, 0.1248), (-0.0945, 0.1270), (-0.0925, 0.1290), (-0.086, 0.1296), (-0.060, 0.1299),
           (-0.030, 0.1299), (-0.006, 0.1296), (0.0025, 0.1288), (0.0045, 0.1268), (0.0035, 0.1247),
           (-0.020, 0.1242), (-0.074, 0.1242), (-0.085, 0.1234)]
    add_chamfer_prism(bm, top, -0.0132, 0.0132, bevel=0.0016)

    # 2) poste delantero (marco de recámara) con perfiles redondeados, bisel 1,8 mm
    post = [(-0.0230, 0.0805), (-0.0245, 0.0860), (-0.0245, 0.1030), (-0.0236, 0.1210), (-0.0202, 0.1268),
            (-0.0140, 0.1290), (0.0015, 0.1289), (0.0040, 0.1265), (0.0045, 0.1150), (0.0042, 0.1000),
            (0.0032, 0.0880), (0.0012, 0.0815), (-0.0100, 0.0796)]
    add_chamfer_prism(bm, post, -0.0132, 0.0132, bevel=0.0018)

    # 3) escudo trasero curvado tras el tambor (curva continua tipo MAGNUM/JUDGE)
    shield = [(-0.0755, 0.0800), (-0.0758, 0.1230), (-0.0800, 0.1266), (-0.0872, 0.1272), (-0.0932, 0.1260),
              (-0.0988, 0.1220), (-0.1022, 0.1160), (-0.1026, 0.1090), (-0.1006, 0.1020), (-0.0966, 0.0955),
              (-0.0916, 0.0895), (-0.0860, 0.0845), (-0.0800, 0.0802)]
    add_chamfer_prism(bm, shield, -0.0132, 0.0132, bevel=0.0018)

    # 4) cuna / grúa bajo el tambor: perfil curvo que abraza la parte baja del tambor (bisel 1,6 mm)
    cradle = [(-0.0900, 0.0820), (-0.0860, 0.0868), (-0.0600, 0.0772), (-0.0300, 0.0766), (-0.0040, 0.0796),
              (0.0030, 0.0860), (0.0022, 0.0794), (-0.0100, 0.0720), (-0.0250, 0.0678), (-0.0450, 0.0664),
              (-0.0650, 0.0690), (-0.0820, 0.0755)]
    add_chamfer_prism(bm, cradle, -0.0128, 0.0128, bevel=0.0016)
    # eje/buje de la grúa en el costado del poste (cilindro de 12 lados)
    add_cyl(bm, (-0.0170, 0.0800, 0.0), 0.0046, 0.0284, "Z", segments=12, bevel=0.0007)

    # 5) lomo metálico de la empuñadura (armazón) hasta t=0.054, sección superelíptica
    body_rings = [grip_ring(t, c, w, h, nth=10, exp=2.4) for (t, c, w, h) in GRIP_BODY]
    add_loft(bm, body_rings)

    # 6) guardamonte barrido (curva suave, sección elíptica 5,6 x 8,8 mm)
    guard_ctrl = [(-0.004, 0.0852), (-0.007, 0.0772), (-0.013, 0.0692), (-0.023, 0.0626), (-0.037, 0.0586),
                  (-0.052, 0.0574), (-0.067, 0.0594), (-0.078, 0.0644), (-0.084, 0.0712), (-0.086, 0.0786)]
    add_sweep_xy(bm, guard_ctrl, 0.0028, 0.0044, sides=10, per=2)

    # 7) gatillo curvo
    trig = [(-0.0358, 0.0760), (-0.0390, 0.0760), (-0.0400, 0.0724), (-0.0430, 0.0684), (-0.0470, 0.0654),
            (-0.0476, 0.0628), (-0.0450, 0.0622), (-0.0410, 0.0658), (-0.0380, 0.0704), (-0.0364, 0.0734)]
    add_chamfer_prism(bm, trig, -0.0028, 0.0028, bevel=0.0008)

    # 8) martillo con espuela curvada y estrías (perfil XY, 6,4 mm, bisel 0,8 mm)
    hammer = [(-0.0860, 0.1240), (-0.0900, 0.1300), (-0.0970, 0.1344), (-0.1060, 0.1368), (-0.1160, 0.1382),
              (-0.1218, 0.1388), (-0.1242, 0.1368), (-0.1182, 0.1340), (-0.1100, 0.1308), (-0.1040, 0.1262),
              (-0.1000, 0.1208), (-0.0940, 0.1184), (-0.0870, 0.1190)]
    add_chamfer_prism(bm, hammer, -0.0032, 0.0032, bevel=0.0008)
    for i in range(4):
        t = i / 3.0
        add_box(bm, (-0.1090 - 0.0100 * t, 0.1370 - 0.0005 * t, 0.0), (0.0015, 0.0011, 0.0068))

    # 9) pestillo de apertura del tambor (lado +Z) con pulsador de 12 lados
    latch = [(-0.0900, 0.1088), (-0.0850, 0.1122), (-0.0760, 0.1122), (-0.0740, 0.1094), (-0.0756, 0.1064), (-0.0880, 0.1064)]
    add_chamfer_prism(bm, latch, 0.0128, 0.0158, bevel=0.0008)
    add_cyl(bm, (-0.0820, 0.1093, 0.0160), 0.0032, 0.0018, "Z", segments=12, bevel=0.0005)

    # 10) placas laterales embutidas en el escudo (bisel 1 mm, resalte 1,4 mm)
    for s in (-1, 1):
        plate = [(-0.0978, 0.0970), (-0.0952, 0.1022), (-0.0956, 0.1104), (-0.0972, 0.1168), (-0.0912, 0.1192),
                 (-0.0840, 0.1178), (-0.0822, 0.1108), (-0.0830, 0.1030), (-0.0868, 0.0976)]
        z0, z1 = (0.0128, 0.0142) if s > 0 else (-0.0142, -0.0128)
        add_chamfer_prism(bm, plate, z0, z1, bevel=0.0007)

    # 11) tornillos laterales hexagonales (3 por lado) y pasadores de 12 lados
    screws = [(-0.0890, 0.1138, 0.0142), (-0.0876, 0.1004, 0.0142), (-0.0110, 0.1162, 0.0132), (-0.0125, 0.0920, 0.0132)]
    for s in (-1, 1):
        for (x, y, surf) in screws:
            if s > 0 and abs(x + 0.0890) < 1e-4 and abs(y - 0.1138) < 1e-4:
                continue  # ahí va el pestillo
            add_screw(bm, x, y, surf * s, s, R=0.0030)
        for (x, y, surf) in [(-0.0105, 0.1240, 0.0132), (-0.0790, 0.0890, 0.0132)]:
            add_cyl(bm, (x, y, s * (surf + 0.0002)), 0.0020, 0.0016, "Z", segments=12)
    return bm


def build_tambor():
    """Tambor de 6 recámaras, Ø45,6 x 51 mm, 42 segmentos, 6 flautas fresadas y bisel de 2 mm en las caras."""
    bm = bmesh.new()
    ax, ay = CYL_X, CYL_Y
    R, depth = CYL_R, 0.0021
    N = 42
    fdep = [0.0] * N
    fj = []
    for j in range(6):
        c = 3 + 7 * j
        for d, v in ((0, 1.0), (1, 0.68), (2, 0.30)):
            fj.append((c + d, v)); fj.append((c - d, v))
    for k, v in fj:
        fdep[k % N] = max(fdep[k % N], v)

    def ring(x, scale, flute):
        pts = []
        for k in range(N):
            th = 2 * math.pi * k / N
            r = R * scale - (depth * fdep[k] * flute)
            pts.append((ax + x, ay + r * math.cos(th), r * math.sin(th)))
        return pts
    h = CYL_HL
    rings = [ring(-h, 0.88, 0.0), ring(-h + 0.0018, 1.0, 0.0), ring(-0.0190, 1.0, 0.55), ring(-0.0162, 1.0, 1.0),
             ring(0.0162, 1.0, 1.0), ring(0.0190, 1.0, 0.55), ring(h - 0.0018, 1.0, 0.0), ring(h, 0.88, 0.0)]
    add_loft(bm, rings)
    # boca de las 6 recámaras en la cara delantera (12 lados)
    for j in range(6):
        th = math.radians(60 * j)
        cy, cz = 0.0138 * math.cos(th), 0.0138 * math.sin(th)
        ring_specs = [(h - 0.0002, 0.0074), (h + 0.0009, 0.0064), (h - 0.0012, 0.0064)]
        rr = [[(ax + x, ay + cy + r * math.cos(2 * math.pi * k / 12), cz + r * math.sin(2 * math.pi * k / 12)) for k in range(12)] for x, r in ring_specs]
        add_loft(bm, rr)
    # eje central delantero (12 lados) y estrella trasera / trinquete (12 lados)
    add_lathe_x(bm, [(ax + h - 0.0005, 0.0046), (ax + h + 0.0032, 0.0046), (ax + h + 0.0046, 0.0032)], segments=12, cy=ay)
    add_lathe_x(bm, [(ax - h - 0.0052, 0.0078), (ax - h - 0.0018, 0.0086), (ax - h + 0.0004, 0.0074), (ax - h + 0.0018, 0.0074)], segments=12, cy=ay)
    return bm


def build_guardamanos_canon():
    """Cañón pesado de 16 lados con corona y ánima, banda superior ventilada (6 tramos), punto de mira,
    contrapeso/guarda de la varilla extractora y varilla de 12 lados. Geometría en coordenadas del ARMA."""
    bm = bmesh.new()
    gx, gy = ANCHORS["cara_guardamanos"][0], ANCHORS["cara_guardamanos"][1]
    bx = MUZZLE_X  # = gx + 0.108
    # cañón: 16 lados, collar en la recámara, ligeramente cónico hacia la boca, corona y ánima
    prof = [(gx - 0.0040, 0.0134), (gx + 0.0010, 0.0134), (gx + 0.0050, 0.0117), (gx + 0.0860, 0.0111),
            (bx - 0.0080, 0.0107), (bx, 0.0102), (bx, 0.0058), (bx - 0.0140, 0.0058)]
    rings = [[(x, gy + r * math.cos(2 * math.pi * k / 16), r * math.sin(2 * math.pi * k / 16)) for k in range(16)] for x, r in prof]
    add_loft(bm, rings)
    # banda superior ventilada: base fina + 6 tramos con huecos (bisel 0,9 mm)
    add_chamfer_prism(bm, [(gx + 0.0020, 0.1248), (gx + 0.0960, 0.1248), (gx + 0.1000, 0.1252), (gx + 0.1000, 0.1272), (gx + 0.0020, 0.1272)], -0.0034, 0.0034, bevel=0.0010)
    for i in range(6):
        x0 = gx + 0.0040 + i * 0.0158
        x1 = x0 + 0.0118
        yb, yt = 0.1258, 0.1298 - 0.0002 * i
        blk = [(x0, yb), (x1, yb), (x1, yt), (x0, yt + 0.0002)]
        add_chamfer_prism(bm, blk, -0.0046, 0.0046, bevel=0.0010)
    # punto de mira (rampa) sobre el último tramo de la banda, sin invadir la boca
    fs = [(gx + 0.0840, 0.1294), (gx + 0.0948, 0.1294), (gx + 0.0948, 0.1392), (gx + 0.0910, 0.1392),
          (gx + 0.0858, 0.1318), (gx + 0.0842, 0.1308)]
    add_chamfer_prism(bm, fs, -0.0026, 0.0026, bevel=0.0010)
    # guarda/contrapeso bajo el cañón (contiene la varilla extractora), bisel 1,5 mm
    ul = [(gx + 0.0000, 0.1042), (gx + 0.0000, 0.0868), (gx + 0.0042, 0.0846), (gx + 0.0940, 0.0846),
          (gx + 0.0992, 0.0872), (gx + 0.0992, 0.1030), (gx + 0.0940, 0.1042)]
    add_chamfer_prism(bm, ul, -0.0084, 0.0084, bevel=0.0015)
    # varilla extractora de 12 lados (sobresale 4 mm por delante de la guarda, retranqueada de la boca)
    rod = [(gx + 0.0100, 0.0048), (gx + 0.0880, 0.0048), (gx + 0.0918, 0.0041), (gx + 0.0980, 0.0041), (gx + 0.0995, 0.0028)]
    rings = [[(x, 0.0952 + r * math.cos(2 * math.pi * k / 12), r * math.sin(2 * math.pi * k / 12)) for k in range(12)] for x, r in rod]
    add_loft(bm, rings)
    return bm


def build_empunadura():
    """Panel de goma de la empuñadura (28,7 % del alto, 22,2 mm de grosor con tornillos, rake 15°, lomo curvo y talón)
    con 4 tornillos de cacha de 12 lados."""
    bm = bmesh.new()
    rings = [grip_ring(t, c, w, h, nth=14, exp=2.6) for (t, c, w, h) in GRIP_PANEL]
    add_loft(bm, rings)
    # tornillos de las cachas (2 por lado, 12 lados con hueco hex)
    for s in (-1, 1):
        for tq in (0.0665, 0.0835):
            c, w, h = panel_at(tq)
            pt = grip_world(tq, c)
            add_screw(bm, pt.x, pt.y, s * h, s, R=0.0028, depth=0.0012, r=0.0014, z_base_in=0.0005, z_out=0.0007)
    return bm


def build_inserto():
    """Inserto rojo del lomo de la empuñadura (sigue la curva del lomo, resalte 1,2 mm)."""
    bm = bmesh.new()
    ts = [0.0630, 0.0670, 0.0710, 0.0750, 0.0790, 0.0830, 0.0865]
    rings = []
    for t in ts:
        c, w, h = panel_at(t)
        pb = c - w
        o1 = grip_world(t, pb - 0.0012, 0.0058)
        o2 = grip_world(t, pb - 0.0012, -0.0058)
        i1 = grip_world(t, pb + 0.0026, -0.0058)
        i2 = grip_world(t, pb + 0.0026, 0.0058)
        rings.append([tuple(o1), tuple(o2), tuple(i1), tuple(i2)])
    add_loft(bm, rings)
    return bm


def build_mira():
    """Alza trasera: base biselada, dos orejetas con hueco de puntería y tornillos de deriva de 12 lados."""
    bm = bmesh.new()
    add_chamfer_prism(bm, [(-0.0880, 0.1294), (-0.0700, 0.1294), (-0.0700, 0.1328), (-0.0880, 0.1328)], -0.0068, 0.0068, bevel=0.0009)
    ear = [(-0.0890, 0.1322), (-0.0690, 0.1322), (-0.0690, 0.1350), (-0.0710, 0.1404), (-0.0820, 0.1410), (-0.0880, 0.1396)]
    for s in (-1, 1):
        z0, z1 = (0.0028, 0.0068) if s > 0 else (-0.0068, -0.0028)
        add_chamfer_prism(bm, ear, z0, z1, bevel=0.0006)
        # tornillo de deriva (12 lados)
        add_cyl(bm, (-0.0790, 0.1366, s * 0.0068), 0.0019, 0.0016, "Z", segments=12)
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

    def r4a(v):
        return [r4(x) for x in v]
    manifest = {
        "nombre": "RB-454", "tipo_juego": "revolver", "chasis": "revolver", "era_sugerida": "moderna",
        "base_real": "Taurus Raging Bull / Judge-44 (.44 Magnum de Ghosts)",
        "largo_m": round(max(stats[n]["max"][0] + ORIGIN[n][0] for n in PIECES) - min(stats[n]["min"][0] + ORIGIN[n][0] for n in PIECES), 4),
        "alto_m": round(max(stats[n]["max"][1] + ORIGIN[n][1] for n in PIECES) - min(stats[n]["min"][1] + ORIGIN[n][1] for n in PIECES), 4),
        "orientacion": "+X = boca, +Y = arriba, Z = grosor", "unidades": "metros",
        "origen_arma": "centro en X y Z, base en Y = 0", "normales": "aristas vivas por encima de 32°",
        "piezas": {},
        "anclas": {k: r4a(v) for k, v in ANCHORS.items()},
        "triangulos_total": sum(stats[n]["tris"] for n in PIECES),
        "piezas_ausentes": ["culata"], "mira_integrada": "alza",
        "boca_diametro_m": 0.0204,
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
            entry["seccion_union_m"] = {"alto": 0.0268, "ancho": 0.0268}
        if name == "empunadura":
            entry["seccion_union_m"] = {"largo": 0.0, "ancho": 0.0232}
        if name == "mira":
            entry["tipo_mira"] = "alza"; entry["aumento"] = 1
            entry["seccion_union_m"] = {"largo": round(st["max"][0] - st["min"][0], 4), "ancho": round(st["max"][2] - st["min"][2], 4)}
        manifest["piezas"][name] = entry
    with open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("RB454_BUILD_OK", json.dumps({n: stats[n]["tris"] for n in PIECES}), "total", manifest["triangulos_total"],
          "largo", manifest["largo_m"], "alto", manifest["alto_m"])
    for n in PIECES:
        print("  PIECE", n, "min", [round(v + ORIGIN[n][i], 4) for i, v in enumerate(stats[n]["min"])],
              "max", [round(v + ORIGIN[n][i], 4) for i, v in enumerate(stats[n]["max"])])


main()
