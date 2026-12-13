r"""Brazos v2 (derecho e izquierdo) con esqueleto y skinning — encargos 66 + 66b.

Ejecucion (Blender headless, NO el MCP):
    & 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe' -b --python brazos_v2.py
(cwd = .delegaciones/blender/equipo)

Salidas en raw/pack17_brazos_v2/:
    brazo_v2_R.glb          brazo_v2_L.glb
    brazos_v2_info.json     hoja_brazos_v2.png

Frame (glTF / three.js): Y-up, metros.  El brazo reposo apunta a -Z (frente),
palma hacia -Y (abajo), dorso +Y, pulgar del derecho hacia -X.  Se construye
YA en ese frame y se exporta con export_yup=False (no hay conversion).

Esqueleto (20 huesos = los 19 del encargo + `root`, el ancla de hombro):
    root -> upper -> fore -> fore_twist -> hand -> (thumb_1..3, index_1..3,
    middle_1..3, ring_1..3, pinky_1..3)
Ejes locales: Y a lo largo del hueso (convencion Blender); Z = direccion de la
palma (0,-1,0) ortogonalizada, luego X = Y x Z.  La flexion de cualquier dedo
es una rotacion POSITIVA sobre su X local (la punta va hacia la palma -Y).
En el brazo izquierdo la flexion mantiene el signo; el abduccion/oposicion del
pulgar (rotacion sobre Z local) y el giro sobre Y local se invierten.

Reglas de peso (suaves, ninguna columna se estira mas de un 4 %):
    root       : campana del hombro, s <= 0,02  (mezcla a upper entre 0,02-0,08)
    upper      : hasta el codo; mezcla upper<->fore en s 0,255-0,345
    fore       : mitad proximal del antebrazo
    fore_twist : rampa 0->1 en s 0,415-0.545  (coge la mitad distal)
    hand       : muñeca, mezcla fore_twist<->hand en s 0.545-0.580
    dedos      : crossfade en cada junta +-0,010 m (mano <-> _1 <-> _2 <-> _3)
    pulgar     : crossfade en el CMC (-0,018..+0,018: hand <-> thumb_1) y en
                 sus juntas; la eminencia tenar cae en esa rampa del CMC

Encargo 66b (correccion visual del director):
  * manga NO cilindrica: perfil con medidas objetivo (brazo 11, codo 10,5,
    mitad antebrazo 9,5, puño 8,5 cm) + 4 pliegues anchos con geometria en la
    cara interna del codo + 2 ondulaciones suaves en el antebrazo;
  * costura longitudinal en la cara inferior (cinta que sigue la superficie);
  * coder a tactica (placa #2c2f34 con borde y 2 remaches) en el codo;
  * bolsillo de brazo con tapa y velcro, parche naranja ENCIMA del bolsillo;
  * puño de la manga con tira de velcro #1a1b1c y hebilla;
  * hombro con corte limpio (bisel + tapa), no campana redonda;
  * guante: manguito que entra BAJO la manga, palma 9,5 cm, mano 19 cm,
    refuerzo de palma #2c2f34 y costuras en los dedos;
  * el cilindro de la empuñadura cruza la palma en diagonal (base del meñique
    -> indice) y los dedos se resuelven con un solver de agarre.

Encargo 66c (2.ª revisión del director: la MANO y la silueta de la manga):
  * palma anatómica por loft: 9,5 x 3,0 cm, eminencia tenar y talón más
    gruesos, dorso abombado, borde del meñique redondeado (no una losa);
  * dedos octogonales CONTINUOS (un tubo por dedo, solape 20 mm con la palma,
    sin huecos al cerrar el puño), Ø 2,2 cm en la falange 1 -> punta Ø 1,7,
    nudillos con ensanchamiento y yemas redondeadas (sin botones);
  * pulgar que sale de la palma a 40° con inclinación palmar (oposición);
  * guardas de nudillo = UNA placa curva sobre los 4 nudillos (no cubos),
    costuras en el dorso de los dedos, refuerzo de palma #2c2f34, manguito;
  * manga oval que se ensancha a 1/3 del codo (10 x 8,5) y se aplana en la
    muñeca (8,5 x 6,5); 3 pliegues DIAGONALES en el codo, 3 pliegues de la
    muñeca y una arruga larga en espiral suave en el antebrazo;
  * hombro: corte plano con ribete oscuro (sin tapa lisa).
  NOTA largos: el esqueleto NO se toca (nombres, longitudes ni jerarquía);
  los largos pedidos (índice 9 / medio 9,5 / anular 9 / meñique 7 / pulgar 6,5)
  son los largos VISIBLES desde el borde de la palma y la eminencia tenar, y
  salen así enterrando la base de los dedos 20 mm en la palma y redondeando
  la yema 4 mm antes de la punta del hueso.
"""
import bpy
import math
import os
import sys
import json
from mathutils import Matrix, Vector
from bpy_extras.object_utils import world_to_camera_view

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import _comun as C

if getattr(C, "VERSION", "") != "r1":
    raise SystemExit("_comun.py no es el esperado (¿lo sobreescribio otro proceso?)")

RAIZ = C.RAIZ
DIR = os.path.join(RAIZ, "raw", "pack17_brazos_v2")
os.makedirs(DIR, exist_ok=True)

# ------------------------------------------------------------------ paleta fija
P_MANGA = 0x4b5462       # manga gris pizarra
P_GUANTE = 0x43392f      # guante coyote
P_REFUERZO = 0x2c2f34    # refuerzos de nudillos / coder a / refuerzo de palma
P_TIRA = 0x1a1b1c        # velcro
P_PARCHE = 0xe07a2a      # parche naranja
P_COSTURA = 0x241d16     # hilo (calido, sin verde)
P_BORDE = 0x6b7280       # borde metalico de la coder a
P_REMACHE = 0x9aa2ad     # remaches

C.limpiar(muestras=64, resolucion=(800, 450))
bpy.context.scene.render.film_transparent = False

manga = C.mat("manga", P_MANGA, rough=0.78, variacion=0.10)
guante = C.mat("guante", P_GUANTE, rough=0.72, variacion=0.13)
refuerzo = C.mat("refuerzo", P_REFUERZO, rough=0.40, metal=0.85, variacion=0.10, barniz=0.25)
tira = C.mat("tira", P_TIRA, rough=0.60, metal=0.10)
parche_m = C.mat("parche", P_PARCHE, rough=0.68)
costura_m = C.mat("costura", P_COSTURA, rough=0.85)
borde_m = C.mat("borde", P_BORDE, rough=0.42, metal=0.70)
remache_m = C.mat("remache", P_REMACHE, rough=0.32, metal=0.90)

# ------------------------------------------------------------------ medidas
S_HOMBRO = 0.000          # origen
S_CODO = 0.300            # upper: hombro -> codo
S_MUNECA = 0.570          # fore:   codo -> muñeca  (0,27)
S_NUDILLO = 0.658         # hand:   muñeca -> nudillos (~0,09)
S_TWIST = 0.435           # fore_twist: mitad distal del antebrazo
PUNO_FIN = 0.560          # el puño de la manga termina aqui (antes del guante)
PUNO_INI = 0.534          # tira de velcro del puño

N_ANILLO = 10             # vertices por seccion de la manga (68f: ahorro para la mano)
DEDOS_LADOS = 10          # 68f: seccion redondeada de los dedos (10 lados, no cajas)

# Relacion Y/X de la seccion (66c): oval, se ensancha a 1/3 del codo (masa
# muscular 10 x 8,5) y se aplana en la muñeca (8,5 x 6,5).
EY_PERFIL = [(-0.030, 0.880), (0.180, 0.895), (0.300, 0.890), (0.390, 0.855),
             (0.470, 0.815), (0.520, 0.790), (0.570, 0.765)]


def ey(s):
    if s <= EY_PERFIL[0][0]:
        return EY_PERFIL[0][1]
    for i in range(len(EY_PERFIL) - 1):
        s0, r0 = EY_PERFIL[i]
        s1, r1 = EY_PERFIL[i + 1]
        if s <= s1:
            t = (s - s0) / (s1 - s0)
            return r0 + (r1 - r0) * t
    return EY_PERFIL[-1][1]

# Dedos: la punta del dedo largo (middle) cae en s=0,760 -> mano de 19 cm
# desde la muñeca (0,570).  Anchura de palma 9,5 cm (ver caja de la palma).
DEDOS = [
    # nombre   x del nudillo   longitudes (f1,f2,f3)          (ancho, grosor)
    ("index", -0.0336, (0.046, 0.028, 0.022), (0.0175, 0.0165)),
    ("middle", -0.0113, (0.048, 0.030, 0.024), (0.0185, 0.0175)),
    ("ring", 0.0112, (0.046, 0.029, 0.023), (0.0175, 0.0165)),
    ("pinky", 0.0328, (0.036, 0.024, 0.019), (0.0155, 0.0145)),
]
Y_DEDO = 0.0
TH_BASE = Vector((-0.030, -0.006, -0.590))          # lado derecho
# 66c: el pulgar sale de la palma a 40 deg (plano de la palma) con inclinacion
# palmar de 15 deg (oposicion), no pegado en paralelo a los dedos.
TH_DIRS = [Vector((-0.621, -0.259, -0.740)),
           Vector((-0.520, -0.280, -0.810)),
           Vector((-0.400, -0.300, -0.870))]
TH_LEN = [0.042, 0.032, 0.026]
TH_CS = [(0.023, 0.025), (0.021, 0.023), (0.018, 0.020)]

# Malla de los dedos (66c): octogonal, Ø 2,2 cm en la falange 1 -> punta Ø 1,7.
DEDO_M = {
    "index":  (0.0262, 0.0200),
    "middle": (0.0268, 0.0202),
    "ring":   (0.0250, 0.0197),
    "pinky":  (0.0222, 0.0176),
}
TH_M = (0.0255, 0.0188)          # (base, punta) del pulgar (66d: mas cilindrico)

# palma: 9,5 cm de ancho, de la muñeca (0,570) al nudillo (0,658)
PAL_Z0 = 0.570
PAL_Z1 = 0.658
PAL_C = -(PAL_Z0 + PAL_Z1) / 2.0          # -0,614
PAL_L = PAL_Z1 - PAL_Z0                   # 0,088
PAL_ANCHO = 0.098          # 66d: 8,5 cm (antes 9,5 con el bug de t -> 19,9)
PAL_GROSOR = 0.027

# estaciones de la palma (66c): (s, kx, ky); las ultimas redondean el borde
# inferior hacia los dedos (el borde cae en s=0,6625)
PAL_EST = [(0.566, 1.00, 1.00), (0.573, 1.00, 1.00), (0.581, 1.00, 1.00),
           (0.590, 1.00, 1.00), (0.600, 1.00, 1.00),
           (0.622, 1.00, 1.00), (0.633, 1.00, 1.00), (0.643, 1.00, 1.00),
           (0.651, 1.00, 1.00), (0.6575, 0.985, 0.94), (0.6625, 0.95, 0.82)]
PAL_N = 14                                # puntos por seccion de la palma

PIEZAS = []                # [(objeto, funcion_de_pesos)]


# ------------------------------------------------------------------ utilidades
def suave(a, b, x):
    """0 en a, 1 en b, pendiente cero en los extremos."""
    if x <= a:
        return 0.0
    if x >= b:
        return 1.0
    t = (x - a) / (b - a)
    return t * t * (3.0 - 2.0 * t)


def ventana(a, b, x, w):
    """1 en el centro de [a,b], cae a 0 en los bordes con pendiente cero."""
    if x < a or x > b:
        return 0.0
    t = min((x - a) / w, (b - x) / w, 1.0)
    return t * t * (3.0 - 2.0 * t)


def mez(A, B, t):
    if t <= 0.0:
        return dict(A)
    if t >= 1.0:
        return dict(B)
    out = {}
    for k, v in A.items():
        out[k] = v * (1.0 - t)
    for k, v in B.items():
        out[k] = out.get(k, 0.0) + v * t
    return out


def trans(x, a, b, A, B):
    """Transicion A -> B entre a y b (siempre suma 1)."""
    return mez(A, B, suave(a, b, x))


def cadena(p, puntos):
    """Interpola entre pesos dadas parejas (limite, pesos), crecientes."""
    if p <= puntos[0][0]:
        return dict(puntos[0][1])
    for i in range(len(puntos) - 1):
        p0, d0 = puntos[i]
        p1, d1 = puntos[i + 1]
        if p <= p1:
            return mez(d0, d1, suave(p0, p1, p))
    return dict(puntos[-1][1])


def w_arm(s):
    """Pesos del eje del brazo (s = distancia desde el hombro a lo largo de -Z)."""
    w = trans(s, 0.020, 0.080, {"root": 1.0}, {"upper": 1.0})
    w = trans(s, 0.255, 0.345, w, {"fore": 1.0})
    w = trans(s, 0.415, 0.545, w, {"fore_twist": 1.0})
    w = trans(s, 0.545, 0.580, w, {"hand": 1.0})
    return w


def pesos_dedo(nom, js, hw=(0.0075, 0.0075, 0.0065)):
    puntos = [(js[0] - hw[0], {"hand": 1.0}),
              (js[0] + hw[0], {nom + "_1": 1.0}),
              (js[1] - hw[1], {nom + "_1": 1.0}),
              (js[1] + hw[1], {nom + "_2": 1.0}),
              (js[2] - hw[2], {nom + "_2": 1.0}),
              (js[2] + hw[2], {nom + "_3": 1.0})]
    return lambda co: cadena(-co.z, puntos)


def pesos_pulgar(base, d):
    db = Vector(base)
    dn = Vector(d).normalized()
    puntos = [(-0.018, {"hand": 1.0}),
              (0.018, {"thumb_1": 1.0}),
              (0.029, {"thumb_1": 1.0}),
              (0.055, {"thumb_2": 1.0}),
              (0.064, {"thumb_2": 1.0}),
              (0.084, {"thumb_3": 1.0})]
    return lambda co: cadena((Vector(co) - db).dot(dn), puntos)


def pesos_rigido(grupo):
    return lambda co: {grupo: 1.0}


def pesar(o, fn):
    grupos = {}
    for v in o.data.vertices:
        w = fn(v.co)
        for k, p in w.items():
            if p <= 1e-5:
                continue
            g = grupos.get(k)
            if g is None:
                g = o.vertex_groups.new(name=k)
                grupos[k] = g
            g.add([v.index], p, "REPLACE")


def pieza(o, fn):
    PIEZAS.append((o, fn))
    return o


def _bake(o):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o


def _malla(nombre, verts, caras):
    me = bpy.data.meshes.new(nombre)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(c) for c in caras])
    me.update()
    o = bpy.data.objects.new(nombre, me)
    bpy.context.collection.objects.link(o)
    return o


def _volumen(me):
    """Volumen con signo (positivo = normales hacia fuera)."""
    tot = 0.0
    for p in me.polygons:
        vs = [me.vertices[i].co for i in p.vertices]
        for k in range(1, len(vs) - 1):
            tot += vs[0].dot(vs[k].cross(vs[k + 1])) / 6.0
    return tot


def _suavizar(o, split=60.0):
    for p in o.data.polygons:
        p.use_smooth = True
    if split > 0:
        m = o.modifiers.new("Split", "EDGE_SPLIT")
        m.use_edge_angle = True
        m.split_angle = math.radians(split)
        C.aplicar(o, m)


# ------------------------------------------------------------------ superficie de la manga
# Radios objetivo (m): brazo 11,0 | codo 10,5 | masa del antebrazo a 1/3 del
# codo 10,0 (con el oval 10 x 8,5) | puño 8,5.
PERFIL = [(-0.024, 0.0545), (0.000, 0.0550), (0.060, 0.0549), (0.130, 0.0544),
          (0.200, 0.0537), (0.245, 0.0531), (0.300, 0.0525), (0.345, 0.0501),
          (0.390, 0.0505), (0.440, 0.0482), (0.490, 0.0455), (0.530, 0.0437),
          (0.560, 0.0425)]

# 3 pliegues diagonales anchos en la cara interna del codo (phi = -pi/2 es la palma)
PLIEGUES = (0.262, 0.301, 0.340)


def perfil(s):
    if s <= PERFIL[0][0]:
        return PERFIL[0][1]
    for i in range(len(PERFIL) - 1):
        s0, r0 = PERFIL[i]
        s1, r1 = PERFIL[i + 1]
        if s <= s1:
            t = (s - s0) / (s1 - s0)
            return r0 + (r1 - r0) * t
    return PERFIL[-1][1]


def pliegue(s, phi):
    """3 pliegues de tela anchos y DIAGONALES en la cara interna del codo."""
    lado = max(0.0, -math.sin(phi)) ** 1.1
    if lado <= 0.0:
        return 0.0
    env = ventana(0.243, 0.352, s, 0.014)
    if env <= 0.0:
        return 0.0
    sesgo = 0.0115 * (phi + math.pi / 2.0)       # la cresta corre en s -> diagonal
    d = 0.0
    for c in PLIEGUES:
        u = (s - c - sesgo) / 0.0155
        if u < -1.6 or u > 1.6:
            continue
        d += 0.0032 * math.cos(math.pi * u / 1.6)
    return d * env * lado


def muneca_pl(s, phi):
    """3 pliegues cortos de la muñeca, justo antes del puño de la manga."""
    env = ventana(0.492, 0.536, s, 0.009)
    if env <= 0.0:
        return 0.0
    lado = 0.35 + 0.65 * max(0.0, -math.sin(phi)) ** 0.8
    d = 0.0
    for c in (0.505, 0.519, 0.531):
        u = (s - c) / 0.0062
        if -1.6 < u < 1.6:
            d += 0.0011 * math.cos(math.pi * u / 1.6)
    return d * env * lado


def espiral(s, phi):
    """Una arruga larga en espiral suave que sube por el antebrazo."""
    fp = ventana(-2.55, 2.55, phi, 0.55)
    if fp <= 0.0:
        return 0.0
    env = ventana(0.352, 0.528, s, 0.038)
    if env <= 0.0:
        return 0.0
    centro = 0.368 + 0.150 * (phi + 2.55) / 5.1
    u = (s - centro) / 0.0135
    return 0.0019 * math.exp(-u * u) * env * fp


def radio(s, phi):
    return perfil(s) + pliegue(s, phi) + muneca_pl(s, phi) + espiral(s, phi)


def seccion(s, i, n=N_ANILLO):
    phi = 2.0 * math.pi * i / n
    r = radio(s, phi)
    return (r * math.cos(phi), r * ey(s) * math.sin(phi), -s)


def estaciones_tunica():
    pos = [-0.024, -0.012, 0.000]                 # corte limpio del hombro
    s = 0.014
    while s < 0.235 - 1e-6:                        # brazo
        pos.append(round(s, 4)); s += 0.034
    s = 0.244
    while s < 0.352 - 1e-6:                        # codo (3 pliegues diagonales)
        pos.append(round(s, 4)); s += 0.011
    s = 0.362
    while s < 0.500 - 1e-6:                        # antebrazo (espiral)
        pos.append(round(s, 4)); s += 0.018
    s = 0.504
    while s < 0.538 - 1e-6:                        # pliegues de la muñeca
        pos.append(round(s, 4)); s += 0.0065
    pos += [0.546, 0.553, PUNO_FIN]                # puño
    return pos


def construir_tunica():
    """Manga continua: corte limpio del hombro, brazo, codo con pliegues, puño."""
    pos = estaciones_tunica()
    n = N_ANILLO
    verts, caras = [], []
    for s in pos:
        for i in range(n):
            verts.append(seccion(s, i))
    for k in range(len(pos) - 1):
        for i in range(n):
            j = (i + 1) % n
            caras.append((k * n + i, (k + 1) * n + i, (k + 1) * n + j, k * n + j))

    # --- hombro: corte limpio (bisel de 45 grados) en vez de campana redonda
    rA = perfil(pos[0])
    rB = rA - 0.0055
    zA = -pos[0]                      # +0,024
    zB = zA + 0.006                   # +0,030 (hacia atras, dentro del corte)
    h0 = len(verts)
    for i in range(n):
        phi = 2.0 * math.pi * i / n
        verts.append((rB * math.cos(phi), rB * math.sin(phi) * ey(pos[0]), zB))
    cf = len(verts)
    verts.append((0.0, 0.0, zB))
    for i in range(n):
        j = (i + 1) % n
        caras.append((i, j, h0 + j, h0 + i))      # bisel (normal +X,+Z)
        caras.append((cf, h0 + i, h0 + j))        # tapa del corte (normal +Z)

    # --- puño: borde con grosor (el guante pasa por debajo)
    base = (len(pos) - 1) * n
    r0 = perfil(PUNO_FIN)
    r1 = r0 - 0.0033
    i0 = len(verts)
    for i in range(n):
        phi = 2.0 * math.pi * i / n
        verts.append((r1 * math.cos(phi), r1 * math.sin(phi) * ey(PUNO_FIN), -PUNO_FIN))
    i1 = len(verts)
    for i in range(n):
        phi = 2.0 * math.pi * i / n
        verts.append((r1 * math.cos(phi), r1 * math.sin(phi) * ey(PUNO_FIN),
                      -(PUNO_FIN - 0.008)))
    for i in range(n):
        j = (i + 1) % n
        caras.append((base + i, i0 + i, i0 + j, base + j))    # cara frontal
        caras.append((i0 + i, i1 + i, i1 + j, i0 + j))        # pared interior

    o = _malla("tunica", verts, caras)
    C.acabar(o, manga, bisel=0, split=45)
    _bake(o)
    return pieza(o, lambda co: w_arm(-co.z))


def cinta(nombre, s0, s1, paso, phi, ancho, elev, mat, fn):
    """Cinta que sigue la superficie real de la manga (costuras marcadas)."""
    est = []
    s = s0
    while s < s1 - 1e-6:
        est.append(round(s, 4)); s += paso
    est.append(s1)
    verts, caras = [], []
    for s in est:
        for dphi in (-ancho, ancho):
            p = phi + dphi
            r = radio(s, p) + elev
            verts.append((r * math.cos(p), r * math.sin(p) * ey(s), -s))
    for k in range(len(est) - 1):
        i = 2 * k
        caras.append((i, i + 2, i + 3, i + 1))
    o = _malla(nombre, verts, caras)
    C.acabar(o, mat, bisel=0, split=0)
    _bake(o)
    return pieza(o, fn)


def _borde_grilla(ns, np_):
    """Bucle CCW del borde de una grilla ns x np_ (i = s, j = phi)."""
    b = [(0, j) for j in range(np_)]
    b += [(i, np_ - 1) for i in range(1, ns)]
    b += [(ns - 1, j) for j in range(np_ - 2, -1, -1)]
    b += [(i, 0) for i in range(ns - 2, 0, -1)]
    return b


def _smap(v, i, j, s, phi):
    return v(i, j, s, phi) if callable(v) else v


def chapa(nombre, stations, phies, elev, mat, fn, base=-0.0020, split=30):
    """Placa curva pegada a la manga: cara exterior + paredes hasta `base`.

    `elev` y `base` (m sobre / bajo la superficie) pueden ser constantes o
    callables (i, j, s, phi).  La chapa no se despega de la tela.
    """
    ns, np_ = len(stations), len(phies)
    verts, caras = [], []
    for i, s in enumerate(stations):
        for j, p in enumerate(phies):
            r = radio(s, p) + _smap(elev, i, j, s, p)
            verts.append((r * math.cos(p), r * math.sin(p) * ey(s), -s))
    for i in range(ns - 1):
        for j in range(np_ - 1):
            a = i * np_ + j
            caras.append((a, a + np_, a + np_ + 1, a + 1))
    bnd = _borde_grilla(ns, np_)
    b0 = len(verts)
    for (i, j) in bnd:
        s, p = stations[i], phies[j]
        r = radio(s, p) + _smap(base, i, j, s, p)
        verts.append((r * math.cos(p), r * math.sin(p) * ey(s), -s))
    for k in range(len(bnd)):
        a, b = bnd[k], bnd[(k + 1) % len(bnd)]
        ta, tb = a[0] * np_ + a[1], b[0] * np_ + b[1]
        caras.append((ta, tb, b0 + ((k + 1) % len(bnd)), b0 + k))
    o = _malla(nombre, verts, caras)
    C.acabar(o, mat, bisel=0, split=split)
    _bake(o)
    return pieza(o, fn)


# ------------------------------------------------------------------ piezas sueltas
def toro(nombre, R, r, s, mat, seg=16, seg_min=5, fn=None):
    o = C.toro(nombre, R, r, loc=(0, 0, -s), seg=seg, seg_min=seg_min)
    C.acabar(o, mat, bisel=0, split=0)
    _bake(o)
    return pieza(o, fn or (lambda co: w_arm(-co.z)))


def caja(nombre, tam, loc, mat, bisel=0.0022, segs=1, split=45, fn=None, rot=(0, 0, 0)):
    o = C.caja(nombre, tam, loc=loc, rot=rot)
    C.acabar(o, mat, bisel=bisel, segs=segs, split=split)
    _bake(o)
    return pieza(o, fn) if fn else o


def falange(nombre, piv, dirv, largo, ancho, grosor, mat, fn, bisel=0.0022, segs=1):
    d = Vector(dirv).normalized()
    centro = Vector(piv) + d * (largo / 2.0)
    q = d.to_track_quat("Z", "Y")
    o = C.caja(nombre, (ancho, grosor, largo), loc=tuple(centro), rot=tuple(q.to_euler()))
    C.acabar(o, mat, bisel=bisel, segs=segs)
    _bake(o)
    return pieza(o, fn)


def _taper_local(o, z0, z1, fx, fy):
    for v in o.data.vertices:
        t = max(0.0, min(1.0, (v.co.z - z0) / (z1 - z0)))
        v.co.x *= 1.0 - (1.0 - fx) * t
        v.co.y *= 1.0 - (1.0 - fy) * t


# ------------------------------------------------------------------ construccion (lado derecho)
construir_tunica()

# costura longitudinal en la cara inferior (sigue los pliegues y las ondas);
# termina antes de la tira de velcro del puño, que la tapa
cinta("costura_inferior", -0.016, 0.528, 0.030, -math.pi / 2,
      0.055, 0.0020, costura_m, lambda co: w_arm(-co.z))

# parche naranja ENCIMA del bolsillo (lateral del brazo)
chapa("parche", [0.085, 0.110, 0.135], [-0.30, 0.0, 0.30],
      0.0028, parche_m, pesos_rigido("upper"))

# bolsillo de brazo con tapa y velcro
chapa("bolsillo", [0.152, 0.176, 0.200, 0.224],
      [-0.48, -0.24, 0.0, 0.24, 0.48],
      0.0095, manga, lambda co: w_arm(-co.z))
chapa("tapa_bolsillo", [0.140, 0.156, 0.190],
      [-0.48, -0.24, 0.0, 0.24, 0.48],
      (lambda i, j, s, p: (0.0012, 0.0130, 0.0142)[i]),
      manga, lambda co: w_arm(-co.z),
      base=(lambda i, j, s, p: 0.0101 if s >= 0.152 else -0.0020))
caja("velcro_bolsillo", (0.0040, 0.026, 0.014),
     (radio(0.178, 0.0) + 0.0146, 0.0, -0.178),
     tira, bisel=0.0010, fn=lambda co: w_arm(-co.z))

# coder a tactica en el codo (cara externa = +Y): placa + borde + 2 remaches
PAD_ST = [0.264, 0.2825, 0.301, 0.3195, 0.338]
PAD_PH = [math.pi / 2 - 0.90 + 1.80 * j / 4.0 for j in range(5)]
chapa("codo_placa", PAD_ST, PAD_PH, 0.0042, refuerzo,
      lambda co: w_arm(-co.z), base=-0.0025, split=22)
BOR_ST = [0.257, 0.281, 0.305, 0.327, 0.345]
BOR_PH = [math.pi / 2 - 0.99 + 1.98 * j / 4.0 for j in range(5)]
chapa("codo_borde", BOR_ST, BOR_PH, 0.0014, borde_m,
      lambda co: w_arm(-co.z), base=-0.0015, split=22)
for k, phi in enumerate((math.pi / 2 - 0.52, math.pi / 2 + 0.52)):
    s = 0.301
    r = radio(s, phi) + 0.0052
    d = Vector((math.cos(phi), math.sin(phi) * ey(s), 0.0)).normalized()
    q = d.to_track_quat("Z", "Y")
    o = C.cil("codo_remache", 0.0042, 0.0035,
              loc=(r * math.cos(phi), r * math.sin(phi) * ey(s), -s),
              rot=tuple(q.to_euler()), verts=6)
    C.acabar(o, remache_m, bisel=0, split=40)
    _bake(o)
    pieza(o, lambda co: w_arm(-co.z))

# puño de la manga: tira de velcro con grosor + hebilla
s0, s1 = PUNO_INI, 0.556
r_out0, r_in0 = radio(s0, 0.0) + 0.0030, radio(s0, 0.0) + 0.0004
r_out1, r_in1 = radio(s1, 0.0) + 0.0030, radio(s1, 0.0) + 0.0004
N_BAND = 8
vb, cb = [], []
for (s, r) in ((s0, r_out0), (s1, r_out1), (s0, r_in0), (s1, r_in1)):
    for i in range(N_BAND):
        phi = 2.0 * math.pi * i / N_BAND
        vb.append((r * math.cos(phi), r * math.sin(phi) * ey(s), -s))
for i in range(N_BAND):
    j = (i + 1) % N_BAND
    cb.append((i, N_BAND + i, N_BAND + j, j))                    # cara exterior
    cb.append((2 * N_BAND + i, 2 * N_BAND + j, 3 * N_BAND + j, 3 * N_BAND + i))
    cb.append((i, j, 2 * N_BAND + j, 2 * N_BAND + i))            # borde s0
    cb.append((N_BAND + i, 3 * N_BAND + i, 3 * N_BAND + j, N_BAND + j))
o = _malla("puno_velcro", vb, cb)
C.acabar(o, tira, bisel=0, split=35)
_bake(o)
pieza(o, lambda co: w_arm(-co.z))

caja("hebilla", (0.017, 0.005, 0.026),
     (0.0, radio(0.545, math.pi / 2) * ey(0.545) + 0.0042, -0.545),
     refuerzo, bisel=0.0012, fn=lambda co: w_arm(-co.z))

# hombro: corte plano con ribete oscuro (66c: nada de tapa redonda lisa)
RIB = [(-0.0300, perfil(-0.024) - 0.0055 + 0.0007),
       (-0.0240, perfil(-0.024) + 0.0007),
       (-0.0175, perfil(-0.0175) + 0.0007),
       (-0.0110, perfil(-0.011) + 0.0007)]
N_RIB = 10
vb, cb = [], []
for (s, r) in RIB:
    for i in range(N_RIB):
        phi = 2.0 * math.pi * i / N_RIB
        vb.append((r * math.cos(phi), r * ey(s) * math.sin(phi), -s))
for k in range(len(RIB) - 1):
    for i in range(N_RIB):
        j = (i + 1) % N_RIB
        cb.append((k * N_RIB + i, (k + 1) * N_RIB + i,
                   (k + 1) * N_RIB + j, k * N_RIB + j))
o = _malla("ribete_hombro", vb, cb)
C.acabar(o, tira, bisel=0, split=0)
_bake(o)
pieza(o, lambda co: w_arm(-co.z))

# ------------------------------------------------------------------ guante (66c)
# manguito: entra BAJO la manga (el puño termina en 0,560 y el guante sigue)
verts, caras = [], []
MANG = [(0.530, 0.0375, 0.0375), (0.548, 0.0383, 0.0368), (0.560, 0.0384, 0.0342),
        (0.572, 0.0390, 0.0252), (0.596, 0.0362, 0.0158)]
n = 10
for s, rx, ry in MANG:
    for i in range(n):
        phi = 2.0 * math.pi * i / n
        verts.append((rx * math.cos(phi), ry * math.sin(phi), -s))
for k in range(len(MANG) - 1):
    for i in range(n):
        j = (i + 1) % n
        caras.append((k * n + i, (k + 1) * n + i, (k + 1) * n + j, k * n + j))
c0 = len(verts); verts.append((0, 0, -MANG[0][0]))
for i in range(n):
    caras.append((c0, i, (i + 1) % n))
b = (len(MANG) - 1) * n
c1 = len(verts); verts.append((0, 0, -MANG[-1][0]))
for i in range(n):
    caras.append((c1, b + (i + 1) % n, b + i))
muneca = _malla("guante_muneca", verts, caras)
C.acabar(muneca, guante, bisel=0, split=45)
_bake(muneca)
pieza(muneca, lambda co: w_arm(-co.z))


def _vol_flip(o):
    if _volumen(o.data) < 0:
        o.data.flip_normals()
        o.data.update()
        print("AVISO: normales invertidas en", o.name)


# ---- palma anatómica (66c): loft de secciones, no una losa -----------------
def palma_punto(t, phi):
    """Seccion de la palma (t = 0 muñeca -> 1 nudillos): 8,5 x 2,6 cm, con
    eminencia tenar y talon mas gruesos, dorso abombado y hueco de agarre.

    66d: el t venia con signo invertido (-13 en vez de 0..1), lo que daba
    una losa de ~20 cm.  Aqui se indexa por s (distancia positiva desde el
    hombro) y se normaliza entre PAL_Z0 y PAL_Z1.
    """
    t = max(0.0, min(1.0, t))
    w = 0.5 * PAL_ANCHO * (0.84 + 0.16 * t)
    hd = 0.0125 + 0.0028 * t
    hp = 0.0128 + 0.0024 * t
    cs, sn = math.cos(phi), math.sin(phi)
    den = (abs(cs) ** 2.25 + abs(sn) ** 2.25) ** (1.0 / 2.25)
    x = w * cs / den
    y = (hd if sn >= 0.0 else hp) * sn / den
    # eminencia tenar (cara palmar del lado del pulgar)
    g = math.exp(-((phi + 2.356) / 0.55) ** 2)
    y -= 0.0050 * g * (0.20 + 0.80 * math.exp(-((t - 0.32) / 0.36) ** 2))
    # talon de la mano (cara palmar del lado del meñique)
    g2 = math.exp(-((phi + 0.78) / 0.52) ** 2)
    y -= 0.0038 * g2 * (0.25 + 0.75 * math.exp(-((t - 0.24) / 0.34) ** 2))
    # hueco de la palma (zona de agarre)
    g3 = math.exp(-((phi + 1.5708) / 0.62) ** 2)
    y += 0.0018 * g3 * math.exp(-((t - 0.58) / 0.28) ** 2)
    # dorso ligeramente abombado
    if sn > 0.0:
        y += 0.0015 * math.sin(math.pi * max(0.0, min(1.0, t))) * \
            math.exp(-((phi - 1.5708) / 0.85) ** 2)
        # 68f: arco de los nudillos (volumen de mano real sobre el dorso)
        y += 0.0022 * suave(0.42, 0.95, t) * \
            math.exp(-((phi - 1.5708) / 0.95) ** 2)
    return x, y


def construir_palma():
    ang = [2.0 * math.pi * (i + 0.5) / PAL_N for i in range(PAL_N)]
    verts, caras = [], []
    for s, kx, ky in PAL_EST:
        t = (s - PAL_Z0) / PAL_L
        for a in ang:
            x, y = palma_punto(t, a)
            verts.append((x * kx, y * ky, -s))
    for k in range(len(PAL_EST) - 1):
        for i in range(PAL_N):
            j = (i + 1) % PAL_N
            caras.append((k * PAL_N + i, (k + 1) * PAL_N + i,
                          (k + 1) * PAL_N + j, k * PAL_N + j))
    c0 = len(verts); verts.append((0.0, 0.0, -PAL_EST[0][0]))
    for i in range(PAL_N):
        caras.append((c0, i, (i + 1) % PAL_N))
    b = (len(PAL_EST) - 1) * PAL_N
    c1 = len(verts); verts.append((0.0, 0.0, -PAL_EST[-1][0]))
    for i in range(PAL_N):
        caras.append((c1, b + (i + 1) % PAL_N, b + i))
    o = _malla("palma", verts, caras)
    _vol_flip(o)
    C.acabar(o, guante, bisel=0, split=0)
    _bake(o)
    return pieza(o, pesos_rigido("hand"))


construir_palma()


# ---- dedos redondeados continuos (68f) -------------------------------------
def _radio_dedo(js, d0, d1, u, a=0.0):
    """Radio del dedo (68f): estrechamiento d0 -> d1, nudillo marcado pero
    suave, pliegue del guante en cada articulacion (comisura hundida entre
    dos anillos) y yema redondeada (domo).

    `a` = angulo en la seccion: microarrugas longitudinales junto a las
    juntas, para que el tubo no lea como plastico liso.
    """
    s0 = js[0] - 0.012
    s1 = js[3] - 0.011
    t = max(0.0, min(1.0, (u - s0) / (s1 - s0)))
    r = 0.5 * (d0 + (d1 - d0) * t)
    for j in js[:3]:
        w = (u - j) / 0.0055
        if -1.9 < w < 1.9:
            r += 0.0011 * math.exp(-w * w)                         # nudillo
            r -= 0.0010 * math.exp(-((abs(w) - 1.0) / 0.30) ** 2)  # pliegue
    cerca = min(abs(u - j) for j in js[:3])
    r *= 1.0 + 0.050 * math.exp(-(cerca / 0.0055) ** 2) * math.cos(a * 5.0)
    if u > js[3] - 0.011:                            # yema redondeada (domo)
        tt = (u - (js[3] - 0.011)) / 0.0088
        r *= math.sqrt(max(0.02, 1.0 - 0.92 * tt * tt))
    return r


def _estaciones_dedo(s_ini, js):
    punta = js[3] - 0.011
    clave = [s_ini, js[0]]
    for j in js[1:3]:
        clave += [j - 0.0055, j, j + 0.0055]
    clave = sorted(c for c in clave if c <= punta - 0.004)
    est = [clave[0]]
    for a, b in zip(clave, clave[1:]):
        if b - a <= 0.005:
            continue
        pasos = int((b - a) / 0.024) + 1
        for k in range(1, pasos):
            est.append(round(a + (b - a) * k / pasos, 5))
        est.append(round(b, 5))
    # yema: anillos cada vez mas pequenos hasta 3,5 mm de la punta del hueso
    for u in (punta, js[3] - 0.0065, js[3] - 0.0035):
        est.append(round(u, 5))
    return est


def tubo_octogonal(nombre, origen, dirv, est, radio_f, mat, fn, punta_ext=0.0013):
    """Tubo redondeado continuo (DEDOS_LADOS lados) con yema redondeada y
    base tapada.  radio_f(u, a) recibe el angulo en la seccion (68f)."""
    n = DEDOS_LADOS
    d = Vector(dirv).normalized()
    e1 = d.cross(Vector((0.0, 1.0, 0.0)))
    if e1.length < 1e-6:
        e1 = d.cross(Vector((1.0, 0.0, 0.0)))
    e1.normalize()
    e2 = e1.cross(d).normalized()          # (e1, e2, d) zurdo: como la tunica
    ang = [2.0 * math.pi * (i + 0.5) / n for i in range(n)]
    verts, caras = [], []
    for u in est:
        c = Vector(origen) + d * u
        for a in ang:
            r = radio_f(u, a)
            p = c + e1 * (r * math.cos(a)) + e2 * (r * math.sin(a))
            verts.append(tuple(p))
    m = len(est)
    for k in range(m - 1):
        for i in range(n):
            j = (i + 1) % n
            caras.append((k * n + i, (k + 1) * n + i, (k + 1) * n + j, k * n + j))
    ci = len(verts)                        # yema: abanico redondeado
    verts.append(tuple(Vector(origen) + d * (est[-1] + punta_ext)))
    for i in range(n):
        j = (i + 1) % n
        caras.append(((m - 1) * n + i, ci, (m - 1) * n + j))
    cb = len(verts)                        # base: tapon (enterrado en la palma)
    verts.append(tuple(Vector(origen) + d * est[0]))
    for i in range(n):
        j = (i + 1) % n
        caras.append((cb, i, j))
    o = _malla(nombre, verts, caras)
    _vol_flip(o)
    C.acabar(o, mat, bisel=0, split=30)
    _bake(o)
    return pieza(o, fn)


def placa_mano(nombre, filas, phis, elev, base, mat, fn, lado):
    """Placa curva pegada al dorso (lado +1) o a la palma (lado -1)."""
    verts, caras = [], []
    for s in filas:
        t = (s - PAL_Z0) / PAL_L
        for phi in phis:
            x, y = palma_punto(t, phi)
            verts.append((x, y + lado * elev, -s))
    nr, nc = len(filas), len(phis)
    for i in range(nr - 1):
        for j in range(nc - 1):
            a = i * nc + j
            caras.append((a, a + nc, a + nc + 1, a + 1))
    bnd = _borde_grilla(nr, nc)
    b0 = len(verts)
    for (i, j) in bnd:
        s, phi = filas[i], phis[j]
        t = (s - PAL_Z0) / PAL_L
        x, y = palma_punto(t, phi)
        verts.append((x, y - lado * base, -s))
    for k in range(len(bnd)):
        a, b = bnd[k], bnd[(k + 1) % len(bnd)]
        ta, tb = a[0] * nc + a[1], b[0] * nc + b[1]
        caras.append((ta, tb, b0 + ((k + 1) % len(bnd)), b0 + k))
    o = _malla(nombre, verts, caras)
    if o.data.polygons and o.data.polygons[0].normal.y * lado < 0.0:
        o.data.flip_normals()
        o.data.update()
    C.acabar(o, mat, bisel=0, split=25)
    _bake(o)
    return pieza(o, fn)


# 66d: placas PEGADAS a la superficie (offset 1,2 mm / grosor total 2,2 mm),
# con margen >= 5 mm respecto al borde de la cara y siguiendo su curvatura.
# guardas de nudillo: UNA placa curva sobre los 4 nudillos (no cubos)
for _nom, _x, _lens, _cs in DEDOS:
    caja("nudillera_" + _nom, (0.0215 if _nom != "pinky" else 0.0180, 0.0078, 0.0190), (_x * 0.97, 0.0172, -0.6490),
         refuerzo, bisel=0.0018, fn=pesos_rigido("hand"))
caja("placa_dorso", (0.052, 0.0050, 0.026), (0.0, 0.0174, -0.618), tira, bisel=0.0016, fn=pesos_rigido("hand"))
# reloj tactico: caja, esfera y correa
caja("reloj_correa", (0.066, 0.0060, 0.017), (0.0, 0.0268, -0.550), tira, bisel=0, fn=pesos_rigido("hand"))
caja("reloj_caja", (0.033, 0.0115, 0.031), (0.0, 0.0318, -0.550), borde_m, bisel=0.0030, fn=pesos_rigido("hand"))
caja("reloj_esfera", (0.022, 0.0020, 0.021), (0.0, 0.0385, -0.550), refuerzo, bisel=0, fn=pesos_rigido("hand"))

# refuerzo de palma #2c2f34 (zona de agarre, libre de la eminencia tenar)
placa_mano("refuerzo_palma", [0.6030, 0.6145, 0.6260, 0.6370],
           [math.radians(a) for a in (-102.0, -82.0, -62.0, -42.0)],
           0.0010, 0.0008, refuerzo, pesos_rigido("hand"), lado=-1)

# costuras del guante (cara palmar), pegadas a la superficie real
for k, (s_c, phi_c, sz, an) in enumerate(((0.618, -0.42, 0.040, 0.0030),
                                          (0.6455, -1.35, 0.0030, 0.032))):
    t = (s_c - PAL_Z0) / PAL_L
    x, y = palma_punto(t, phi_c)
    caja("costura_g%d" % (k + 1), (an, 0.0020, sz), (x, y - 0.0009, -s_c),
         costura_m, bisel=0, split=0, fn=pesos_rigido("hand"))

# velcro de la muñeca (sobre el manguito)
caja("velcro", (0.030, 0.0064, 0.024), (0.0, 0.0252, -0.573),
     tira, bisel=0.0012, fn=pesos_rigido("hand"))

# ------------------------------------------------------------------ dedos
JUNTAS = {}
for nom, x, lens, cs in DEDOS:
    js = [S_NUDILLO]
    t = S_NUDILLO
    for L in lens:
        t += L
        js.append(round(t, 5))
    JUNTAS[nom] = js
    fn = pesos_dedo(nom, js)
    d0, d1 = DEDO_M[nom]
    # un tubo continuo por dedo, enterrado 20 mm en la palma (sin huecos)
    tubo_octogonal(nom + "_dedo", (x, Y_DEDO, 0.0), (0.0, 0.0, -1.0),
                   _estaciones_dedo(0.642, js),
                   lambda u, a, js=js, d0=d0, d1=d1: _radio_dedo(js, d0, d1, u, a),
                   guante, fn)
    caja("%s_placa" % nom, (d0 * 0.66, 0.0030, (js[1] - js[0]) * 0.38), (x, 0.5 * d0 - 0.0012, -(js[0] + js[1]) / 2.0), refuerzo, bisel=0, fn=fn)
    # costura en el dorso del dedo (falanges proximal y media)
    rm = _radio_dedo(js, d0, d1, (js[0] + js[2]) / 2.0)
    caja("%s_costura" % nom, (0.0036, 0.0024, (js[2] - js[0]) * 0.60),
         (x, 0.92 * rm + 0.0008, -(js[0] + js[2]) / 2.0),
         costura_m, bisel=0, split=0, fn=fn)

# ------------------------------------------------------------------ pulgar
fn_th = pesos_pulgar(TH_BASE, TH_DIRS[0])
TH_JS = [0.0, TH_LEN[0], TH_LEN[0] + TH_LEN[1], sum(TH_LEN)]
tubo_octogonal("thumb_dedo", TH_BASE, TH_DIRS[0], _estaciones_dedo(-0.012, TH_JS),
               lambda u, a: _radio_dedo(TH_JS, TH_M[0], TH_M[1], u, a), guante, fn_th)

# eminencia tenar: maza que nace de la palma y entra en la base del pulgar
tubo_octogonal("thenar", TH_BASE, TH_DIRS[0], [-0.018, 0.004, 0.024, 0.040],
               lambda u, a: (0.0240 - 0.0135 * (u + 0.018) / 0.058),
               guante, fn_th, punta_ext=0.0)

# ------------------------------------------------------------------ malla unica
TRIS_PIEZAS = [(o.name, C.triangulos(o)) for o, _ in PIEZAS]
for nom, t in TRIS_PIEZAS:
    print("  PIEZA", nom, t)


def _aabb_pieza(o):
    """AABB en metros en el frame de construccion (x lateral, y dorso, z=-s)."""
    pts = [v.co for v in o.data.vertices]
    if not pts:
        return [0.0, 0.0, 0.0]
    return [round(max(p[i] for p in pts) - min(p[i] for p in pts), 5)
            for i in range(3)]


AABB_66D = {o.name: _aabb_pieza(o) for o, _ in PIEZAS if
            o.name in ("guante_muneca", "palma", "guarda_nudillos",
                       "refuerzo_palma", "costura_g1", "costura_g2", "velcro",
                       "thenar", "thumb_dedo", "index_dedo", "middle_dedo",
                       "ring_dedo", "pinky_dedo")}
print("AABB_66d_piezas " + json.dumps(AABB_66D, ensure_ascii=False))
for o, fn in PIEZAS:
    pesar(o, fn)

malla_R = C_unir = None
bpy.ops.object.select_all(action="DESELECT")
for o, _ in PIEZAS:
    o.select_set(True)
bpy.context.view_layer.objects.active = PIEZAS[0][0]
bpy.ops.object.join()
malla_R = bpy.context.active_object
malla_R.name = "brazo_v2_R"
malla_R.data.name = "brazo_v2_R"
_bake(malla_R)


def _dedupe_mat(o):
    viejos = [s.material for s in o.material_slots]
    nuevos = []
    for m in viejos:
        if m not in nuevos:
            nuevos.append(m)
    if len(nuevos) == len(viejos):
        return
    mapa = [nuevos.index(m) for m in viejos]
    orden = [mapa[p.material_index] if p.material_index < len(mapa) else 0
             for p in o.data.polygons]
    o.data.materials.clear()
    for m in nuevos:
        o.data.materials.append(m)
    for p, mi in zip(o.data.polygons, orden):
        p.material_index = mi
    print("MATERIALES dedupe:", len(viejos), "->", len(nuevos))


_dedupe_mat(malla_R)
print("VOL_R", _volumen(malla_R.data))
if _volumen(malla_R.data) < 0:
    malla_R.data.flip_normals()
    malla_R.data.update()
    print("AVISO: normales invertidas en R, corregidas")

# ------------------------------------------------------------------ esqueletos
def crear_esqueleto(nombre, lado):
    arm = bpy.data.armatures.new(nombre + "_data")
    obj = bpy.data.objects.new(nombre, arm)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm.edit_bones

    def nuevo(nom, head, tail, padre=None, conect=False):
        b = eb.new(nom)
        b.head = Vector((head[0] * lado, head[1], head[2]))
        b.tail = Vector((tail[0] * lado, tail[1], tail[2]))
        d = (b.tail - b.head).normalized()
        z = Vector((0.0, -1.0, 0.0))
        z = (z - d * z.dot(d)).normalized()      # Z local = direccion de la palma
        b.align_roll(z)
        if padre is not None:
            b.parent = eb[padre]
            b.use_connect = conect
        return b

    nuevo("root", (0, 0, 0.000), (0, 0, 0.045))
    # upper SIN use_connect: si no, Blender arrastra su cabeza a la cola de root
    # (z=+0,045) y el brazo mediria 0,345 en vez de 0,30.
    nuevo("upper", (0, 0, 0.000), (0, 0, -S_CODO), "root", False)
    nuevo("fore", (0, 0, -S_CODO), (0, 0, -S_MUNECA), "upper", True)
    nuevo("fore_twist", (0, 0, -S_TWIST), (0, 0, -S_MUNECA), "fore", False)
    nuevo("hand", (0, 0, -S_MUNECA), (0, 0, -S_NUDILLO), "fore_twist", True)
    for nom, x, lens, cs in DEDOS:
        js = JUNTAS[nom]
        padre = "hand"
        for k in range(3):
            hijo = "%s_%d" % (nom, k + 1)
            nuevo(hijo, (x, Y_DEDO, -js[k]), (x, Y_DEDO, -js[k + 1]), padre, k > 0)
            padre = hijo
    p = TH_BASE.copy()
    padre = "hand"
    for k in range(3):
        d = TH_DIRS[k].normalized()
        hijo = "thumb_%d" % (k + 1)
        nuevo(hijo, p, p + d * TH_LEN[k], padre, k > 0)
        padre = hijo
        p = p + d * TH_LEN[k]

    bpy.ops.object.mode_set(mode="OBJECT")
    return obj


arm_R = crear_esqueleto("esqueleto_brazo_v2_R", 1)
mod = malla_R.modifiers.new("Armature", "ARMATURE")
mod.object = arm_R

# ------------------------------------------------------------------ lado izquierdo (espejo nativo)
MIRROR = Matrix(((-1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))
malla_L = malla_R.copy()
malla_L.data = malla_R.data.copy()
malla_L.name = "brazo_v2_L"
malla_L.data.name = "brazo_v2_L"
bpy.context.collection.objects.link(malla_L)
malla_L.data.transform(MIRROR)
malla_L.data.flip_normals()
malla_L.data.update()
print("VOL_L", _volumen(malla_L.data))
if _volumen(malla_L.data) < 0:
    malla_L.data.flip_normals()
    malla_L.data.update()
    print("AVISO: normales invertidas en L, corregidas")

arm_L = crear_esqueleto("esqueleto_brazo_v2_L", -1)
for m in list(malla_L.modifiers):
    malla_L.modifiers.remove(m)
modL = malla_L.modifiers.new("Armature", "ARMATURE")
modL.object = arm_L

# ------------------------------------------------------------------ triángulos
t_R = C.triangulos(malla_R)
t_L = C.triangulos(malla_L)
print("TRIS_R", t_R, "TRIS_L", t_L, "(limite 4000)")
if t_R > 4000:
    raise SystemExit("PRESUPUESTO EXCEDIDO: %d tri por brazo" % t_R)

# ------------------------------------------------------------------ exportación
C._preparar_materiales([malla_R, malla_L])


def exportar(nombre, objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    ruta = os.path.join(DIR, nombre + ".glb")
    bpy.ops.export_scene.gltf(filepath=ruta, export_format="GLB",
                              use_selection=True, export_apply=False,
                              export_yup=False, export_cameras=False,
                              export_lights=False, export_extras=False,
                              export_image_format="NONE", export_animations=False)
    print("GLB", ruta)
    return ruta


exportar("brazo_v2_R", [malla_R, arm_R])
exportar("brazo_v2_L", [malla_L, arm_L])

# ------------------------------------------------------------------ poses
def pose(arm, cfg):
    for pb in arm.pose.bones:
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (0.0, 0.0, 0.0)
    for nom, rot in cfg.items():
        pb = arm.pose.bones.get(nom)
        if pb is None:
            print("AVISO: hueso inexistente en pose", nom)
            continue
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = tuple(math.radians(a) for a in rot)
    bpy.context.view_layer.update()


def dedos(*t):
    """Cuatro tuplas (a1,a2,a3) -> huesos de los cuatro dedos."""
    cfg = {}
    for nom, (a, b, c) in zip(("index", "middle", "ring", "pinky"), t):
        cfg[nom + "_1"] = (a, 0.0, 0.0)
        cfg[nom + "_2"] = (b, 0.0, 0.0)
        cfg[nom + "_3"] = (c, 0.0, 0.0)
    return cfg


def cfg_dedos(flex, abd_pulgar=0.0, flex_pulgar=None):
    cfg = dedos(tuple(flex), tuple(flex), tuple(flex), tuple(flex))
    tp = flex_pulgar or (0.0, 0.0, 0.0)
    cfg["thumb_1"] = (tp[0], 0.0, abd_pulgar)
    cfg["thumb_2"] = (tp[1], 0.0, 0.0)
    cfg["thumb_3"] = (tp[2], 0.0, 0.0)
    return cfg


# ------------------------------------------------------------------ agarre (solver)
# El eje de la empuñadura cruza la palma EN DIAGONAL: de la base del meñique
# (+X, junto a la muñeca) hacia el indice (-X, hacia los nudillos).  Los dedos
# se resuelven aqui mismo contra ese eje (sin colisionar y rodeandolo).
GRIP_TILT = math.radians(22.0)
GRIP_D = Vector((-math.cos(GRIP_TILT), 0.0, -math.sin(GRIP_TILT))).normalized()
GRIP_C = Vector((0.002, -0.0325, -0.651))
GRIP_R = 0.015


def dist_eje(p):
    v = Vector(p) - GRIP_C
    return (v - GRIP_D * v.dot(GRIP_D)).length


def _set_huesos(cfg):
    for nom, rot in cfg.items():
        pb = arm_R.pose.bones[nom]
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = tuple(math.radians(a) for a in rot)
    bpy.context.view_layer.update()


def _segmento(nom):
    """(cabeza, cola) del hueso ya posado, en espacio del objeto = mundo."""
    pb = arm_R.pose.bones[nom]
    b = arm_R.data.bones[nom]
    m = pb.matrix
    h = Vector(m.translation)
    t = Vector(m @ Vector((0.0, b.length, 0.0)))
    return h, t


PESOS_SEG = (0.35, 0.80, 1.30)


def _coste_segmento(h, t, w, c):
    d = (t - h).normalized()
    st = h - d * 0.0025
    en = t + d * 0.0025
    for i in range(4):
        p = st.lerp(en, (i + 0.5) / 4.0)
        dd = dist_eje(p)
        if dd < 0.019:                      # no atravesar el cilindro
            c += w * 60.0 * (0.019 - dd) ** 2
        elif dd > 0.0350:                   # tiene que rodearlo, no flotar
            c += w * 45.0 * (dd - 0.0350) ** 2
    return c


def _coste_punta(nom, c):
    h, t = _segmento(nom)
    punta = t + (t - h).normalized() * 0.0025
    dd = dist_eje(punta)
    if dd > 0.0245:
        c += 30.0 * (dd - 0.0245) ** 2
    return c


def coste_dedo(nom, a):
    _set_huesos({nom + "_1": (a[0], 0.0, 0.0),
                 nom + "_2": (a[1], 0.0, 0.0),
                 nom + "_3": (a[2], 0.0, 0.0)})
    c = 0.0
    for k in range(3):
        h, t = _segmento("%s_%d" % (nom, k + 1))
        c = _coste_segmento(h, t, PESOS_SEG[k], c)
    return _coste_punta(nom + "_3", c)


def coste_pulgar(th):
    _set_huesos({"thumb_1": (th[0], 0.0, th[1]),
                 "thumb_2": (th[2], 0.0, 0.0),
                 "thumb_3": (th[3], 0.0, 0.0)})
    c = 0.0
    for k in range(3):
        h, t = _segmento("thumb_%d" % (k + 1))
        c = _coste_segmento(h, t, PESOS_SEG[k], c)
    return _coste_punta("thumb_3", c)


def optimizar(fn, x0, cotas, pasos=(6.0, 3.0, 1.5, 0.7, 0.35)):
    x = list(x0)
    f = fn(x)
    for p in pasos:
        for _rep in range(40):
            mejora = False
            for i in range(len(x)):
                for s in (+1, -1):
                    y = list(x)
                    y[i] += s * p
                    if y[i] < cotas[i][0] or y[i] > cotas[i][1]:
                        continue
                    fy = fn(y)
                    if fy < f - 1e-12:
                        x, f, mejora = y, fy, True
            if not mejora:
                break
    return x, f


def resolver_agarre():
    res = {}
    for nom, x, lens, cs in DEDOS:
        a, c = optimizar(lambda a, nom=nom: coste_dedo(nom, a),
                         [21.0, 70.0, 42.0],
                         [(0.0, 140.0), (0.0, 150.0), (0.0, 130.0)])
        res[nom] = tuple(round(v, 1) for v in a)
        print("AGARRE %-7s %-24s coste %.4f" % (nom, str(res[nom]), c))
    th, c = optimizar(coste_pulgar, [25.0, 55.0, 10.0, 20.0],
                      [(0.0, 100.0), (0.0, 95.0), (0.0, 110.0), (0.0, 95.0)])
    res["thumb"] = tuple(round(v, 1) for v in th)
    print("AGARRE thumb   %-24s coste %.4f" % (str(res["thumb"]), c))
    return res


AG = resolver_agarre()
pose(arm_R, {})                       # el solver deja rotaciones puestas: limpiar

# Angulos de las demas poses: calculados con probes en el encargo 66 y
# rehechos a mano para la mano mas larga (19 cm).
POSES = {
    "reposo": {},
    "codo100": dict(dedos((16, 13, 8), (16, 13, 8), (15, 13, 8), (14, 12, 7)),
                    fore=(100.0, 0.0, 0.0)),
    "puno": dict(dedos((84, 99, 70), (87, 104, 75), (84, 99, 70), (77, 91, 62)),
                 thumb_1=(0.0, 0.0, 55.0), thumb_2=(0.0, 0.0, 0.0),
                 thumb_3=(40.0, 0.0, 0.0)),
    "cilindro": dict(dedos(AG["index"], AG["middle"], AG["ring"], AG["pinky"]),
                     thumb_1=(AG["thumb"][0], 0.0, AG["thumb"][1]),
                     thumb_2=(AG["thumb"][2], 0.0, 0.0),
                     thumb_3=(AG["thumb"][3], 0.0, 0.0)),
    "pinza": dict(dedos((30, 65, 45), (30, 65, 45), (30, 65, 45), (33, 70, 48)),
                  thumb_1=(0.0, 0.0, 30.0), thumb_2=(20.0, 0.0, 0.0),
                  thumb_3=(20.0, 0.0, 0.0)),
    "muneca90": dict(dedos((15, 15, 8), (15, 15, 8), (14, 14, 8), (14, 14, 7)),
                     fore_twist=(0.0, 45.0, 0.0), hand=(0.0, 45.0, 0.0)),
}


def pose_espejo(cfg):
    """La abduccion del pulgar (Z local) se invierte en el lado izquierdo."""
    return {k: (v[0], v[1], -v[2]) for k, v in cfg.items()}


# ------------------------------------------------------------------ info.json
def _g(v):
    return [round(v.x, 5), round(v.y, 5), round(v.z, 5)]


def datos_huesos(arm):
    out = []
    for b in arm.data.bones:
        m = b.matrix_local
        out.append({
            "nombre": b.name,
            "padre": b.parent.name if b.parent else None,
            "cabeza_reposo": _g(b.head_local),
            "cola_reposo": _g(b.tail_local),
            "eje_local_X": _g(m.col[0].xyz.normalized()),
            "eje_local_Y": _g(m.col[1].xyz.normalized()),
            "eje_local_Z": _g(m.col[2].xyz.normalized()),
        })
    return out


dedos_json = {}
for nom, x, lens, cs in DEDOS:
    dedos_json[nom] = {
        "nudillo_s": S_NUDILLO,
        "juntas_s": JUNTAS[nom],
        "huesos": ["%s_1" % nom, "%s_2" % nom, "%s_3" % nom],
        "eje_flexion_local": "X",
        "eje_flexion_mundo_reposo_R": [-1, 0, 0],
        "signo": "rotacion positiva sobre X local = flexion hacia la palma (-Y); "
                 "igual en ambos manos",
    }

info = {
    "encargo": "66 + 66b",
    "fecha": "2026-11-29",
    "archivos": {"derecho": "brazo_v2_R.glb", "izquierdo": "brazo_v2_L.glb",
                 "hoja": "hoja_brazos_v2.png"},
    "frame": "glTF/three.js Y-up, metros. -Z = frente, +Y = arriba, palma = -Y, "
             "dorso = +Y. Exportado con export_yup=False (sin conversion): "
             "las coordenadas de Blender YA son las del juego.",
    "lados": "el izquierdo es un espejo NATIVO (x -> -x, winding invertido, "
             "misma escala positiva y los mismos nombres de hueso).",
    "triangulos": {"por_brazo": t_R, "limite": 4000, "derecho": t_R, "izquierdo": t_L,
                   "por_pieza": dict(TRIS_PIEZAS)},
    "huesos_total": len(arm_R.data.bones),
    "huesos_nota": "19 huesos del encargo + `root` (ancla de hombro, padre de "
                   "`upper`): es el hueso 20 y es el que se ancla a la camara; "
                   "lleva pesos en la campana del hombro (s <= 0,08).",
    "huesos": datos_huesos(arm_R),
    "dedos": dedos_json,
    "pulgar": {
        "eje_flexion": "X local = Y x Z, con Y = direccion del pulgar y Z = "
                       "direccion de la palma; en reposo el derecho da "
                       "aprox. (-0.83, 0.00, 0.55)",
        "eje_oposicion": "Z local (rotacion positiva lleva el pulgar hacia +X, "
                         "hacia el centro de la palma). EN EL IZQUIERDO este "
                         "giro se invierte (signo -).",
        "eje_giro": "Y local; EN EL IZQUIERDO se invierte (signo -).",
        "huesos": ["thumb_1", "thumb_2", "thumb_3"],
        "longitudes": TH_LEN,
        "eminencia_tenar": "malla rigidizada con la rampa del CMC "
                           "(hand <-> thumb_1 entre t=-0,018 y t=+0,018)",
    },
    "pesos": {
        "root": "campana del hombro (s<=0,02), mezcla con upper en 0,02-0,08",
        "codo": "mezcla upper<->fore en s 0,255-0,345 (pliegue suave, sin colapso)",
        "fore_twist": "rampa 0->1 en s 0,415-0,545: se queda con la mitad distal "
                      "del antebrazo; a la muñeca se reparte con hand en 0,545-0,580",
        "dedos": "crossfade de +-0,010 m en cada junta y en el MCP",
    },
    "medidas_m": {"upper": S_CODO, "fore": S_MUNECA - S_CODO,
                  "fore_twist": S_MUNECA - S_TWIST,
                  "hand_palma": PAL_L, "mano_con_dedos": round(0.760 - S_MUNECA, 3),
                  "diametro_brazo": 0.110, "diametro_codo": 0.105,
                  "diametro_antebrazo_mitad": 0.095, "diametro_puno": 0.085,
                  "ancho_palma": PAL_ANCHO,
                  "largos_visibles_66c": {
                      "index": 0.089, "middle": 0.095, "ring": 0.091,
                      "pinky": 0.072, "thumb": 0.065,
                      "nota": "medidos desde el borde de la palma (s=0,6625) "
                              "y la eminencia tenar; el esqueleto NO se toco "
                              "(los huesos miden 9,6/10,2/9,8/7,9/10 cm)"}},
    "detalles_66d": {
        "bug_t": "corregido el signo de t en palma, placas y costuras: antes "
                 "valia -13 y generaba una losa de 19,9 cm de ancho",
        "palma": "8,5 x 2,6 cm (AABB real 8,26 x 2,65), dedos de 22,5/23/21,5/19 "
                 "mm saliendo de todo el borde de los nudillos",
        "placas": "pegadas a la superficie por palma_punto: guarda 6,76 cm con "
                  "offset 1,2 mm y refuerzo 4,01 cm con offset 1,0 mm; grosor "
                  "total 2,2 mm, margen >= 5 mm",
        "pesos": "mezcla 50/50 en +-10 mm en cada articulacion de los dedos",
        "pulgar": "mas cilindrico: Ø 21,5 mm en la base y eminencia tenar suave",
        "verificacion": "dbg_silueta.png compara la silueta real con el patron "
                        "90x90 mm + dedos 23/24/22/19 mm",
    },
    "detalles_66c": {
        "palma": "loft anatomico 9,5 x 3,0 cm en 66c (8,5 x 2,6 en 66d): eminencia tenar y talon mas "
                 "gruesos, dorso abombado, hueco de agarre y borde del meñique "
                 "redondeado; borde inferior redondeado hacia los dedos",
        "dedos": "un tubo octogonal CONTINUO por dedo (no cubos encadenados), "
                 "enterrado 20 mm en la palma (solape >= 5 mm), Ø 2,2 cm en la "
                 "falange 1 -> punta Ø 1,7, nudillo ensanchado +1,1 mm por "
                 "artculacion, yema redondeada (sin botones)",
        "pulgar": "sale de la palma a 40 deg en el plano de la palma con 15 "
                  "deg de inclinacion palmar (oposicion); eminencia tenar "
                  "como maza que entra en su base",
        "guardas": "una placa curva sobre los 4 nudillos (no cubos), mas "
                   "refuerzo de palma #2c2f34 y costuras en el dorso de los "
                   "dedos y en la palma",
        "manga_oval": "seccion oval variable: brazo 11 x 9,7 | masa del "
                      "antebrazo a 1/3 del codo 10 x 8,5 | muñeca 8,5 x 6,5 "
                      "(mas plana que redonda)",
        "pliegues": "3 pliegues DIAGONALES anchos en la cara interna del codo "
                    "(crestas +/-3,2 mm con sesgo de 11,5 mm/rad), 3 pliegues "
                    "cortos de la muñeca y una arruga larga en espiral suave "
                    "(+/-1,9 mm, una vuelta) por el antebrazo",
        "hombro": "corte plano con ribete oscuro #1a1b1c (sin tapa lisa)",
    },
    "detalles_66b": {
        "pliegues": "4 pliegues anchos con geometria (crestas +/-3 mm) en la cara "
                    "interna del codo, s 0,243-0,352, envolvente lateral",
        "ondulas_antebrazo": "2 ondulaciones de +/-2,1 mm en s 0,358-0,522 que "
                             "rompen la silueta",
        "costura": "cinta longitudinal en la cara inferior (phi=-90 deg), elevada "
                   "1,6 mm y pegada a la superficie real (sigue pliegues y ondas)",
        "coder_a": "placa #2c2f34 en el codo (s 0,264-0,338) con borde #6b7280 "
                   "y 2 remaches #9aa2ad",
        "bolsillo": "bolsillo con tapa y tira de velcro en el brazo (s 0,152-0,224), "
                    "parche naranja #e07a2a ENCIMA (s 0,085-0,135)",
        "puno": "tira de velcro #1a1b1c con grosor (s 0,534-0,556) y hebilla; "
                "el puño termina en s 0,560 ANTES del guante",
        "manguito": "el guante entra por debajo de la manga (desde s 0,530) y solo "
                    "se ve entre s 0,560 y 0,587",
        "hombro": "corte limpio con bisel de 45 deg y tapa, no campana redonda",
        "guante": "palma 9,5 cm, refuerzo de palma #2c2f34, costuras en los dedos "
                  "(falange 2) y manguito",
        "arreglo_piel": "el grupo `palm` de la rampa del CMC del pulgar no "
                        "correspondia a ningun hueso: esos vertices se quedaban "
                        "fijos en el mundo y al posar el codo dibujaban un "
                        "pincho. Ahora pesan a `hand`.",
    },
    "agarre": {
        "eje_cilindro": "diagonal en el plano de la palma, de la base del meñique "
                        "(+X, cerca de la muñeca) hacia el indice (-X, nudillos)",
        "punto": _g(GRIP_C), "direccion": _g(GRIP_D), "tilt_grados": 22.0,
        "diametro": 0.030,
        "angulos_resueltos": {k: list(v) for k, v in AG.items()},
        "solver": "descenso de coordenadas sobre la pose REAL del esqueleto: sin "
                  "penetrar el cilindro, rodeandolo y con la punta tocandolo",
    },
}
ruta_info = os.path.join(DIR, "brazos_v2_info.json")
with open(ruta_info, "w", encoding="utf-8") as fh:
    json.dump(info, fh, indent=2, ensure_ascii=False)
print("INFO", ruta_info)

# ------------------------------------------------------------------ cámara y render
def limites_f(objs):
    """BBox del objeto YA evaluado (malla + modificador de esqueleto + pose)."""
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in objs:
        oe = o.evaluated_get(dg)
        mw = oe.matrix_world
        for c in oe.bound_box:
            pts.append(mw @ Vector(c))
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi, pts


def camara_f(objs, dv, lente=50, alto=0.88, ancho=0.92, up=(0, 1, 0), region=None):
    bpy.context.view_layer.update()
    lo, hi, pts = limites_f(objs)
    if region is not None:
        lo = Vector(region[0])
        hi = Vector(region[1])
        pts = [Vector((x, y, z)) for x in (lo.x, hi.x)
               for y in (lo.y, hi.y) for z in (lo.z, hi.z)]
    centro = (lo + hi) / 2
    dv = Vector(dv).normalized()
    mira = -dv
    derecha = mira.cross(Vector(up)).normalized()
    arriba = derecha.cross(mira).normalized()

    esc = bpy.context.scene
    sx, sy = esc.render.resolution_x, esc.render.resolution_y
    lado = 36.0
    sw, sh = (lado, lado * sy / sx) if sx >= sy else (lado * sx / sy, lado)
    tan_h = (sw / 2.0) / lente
    tan_v = (sh / 2.0) / lente

    dist = 0.0
    for p in pts:
        q = p - centro
        z = q.dot(dv)
        dist = max(dist, z + abs(q.dot(derecha)) / (ancho * tan_h),
                   z + abs(q.dot(arriba)) / (alto * tan_v))
    dist = max(dist, 0.05)

    cd = bpy.data.cameras.new("cv")
    cd.lens = lente
    cd.sensor_width = lado
    cd.sensor_fit = "AUTO"
    cam = bpy.data.objects.new("cv", cd)
    bpy.context.collection.objects.link(cam)
    esc.camera = cam
    # OJO: to_track_quat('-Z','Y') usa el Z MUNDO como arriba (mundo de Blender),
    # pero aqui el mundo es Y-up: montamos la rotacion a mano con los ejes que
    # ya hemos calculado (X=derecha, Y=arriba, Z=-mira).
    giro = Matrix((derecha, arriba, -mira)).transposed().to_euler()
    objetivo = Vector(centro)

    def colocar():
        cam.location = objetivo + dv * dist
        cam.rotation_euler = giro

    for it in range(6):
        colocar()
        bpy.context.view_layer.update()
        xs, ys = [], []
        for p in pts:
            pv = world_to_camera_view(esc, cam, p)
            xs.append(pv.x)
            ys.append(pv.y)
        cx, cy = (min(xs) + max(xs)) / 2.0, (min(ys) + max(ys)) / 2.0
        fx, fy = max(xs) - min(xs), max(ys) - min(ys)
        k = max(fx / ancho, fy / alto)
        print("    ENCAJE it=%d dist=%.3f cx=%.3f cy=%.3f fx=%.3f fy=%.3f k=%.3f"
              % (it, dist, cx, cy, fx, fy, k))
        objetivo = objetivo + derecha * ((cx - 0.5) * 2 * dist * tan_h) + \
            arriba * ((cy - 0.5) * 2 * dist * tan_v)
        if abs(k - 1.0) <= 0.004 and abs(cx - 0.5) < 0.004 and abs(cy - 0.5) < 0.004:
            break
        dist = max(0.02, dist * k)
    colocar()
    return cam


def camara_ojo(ojos, mira, lente=34):
    """Camara a la altura del ojo (mundo Y-up): X=derecha, Y=arriba, Z=-vista."""
    esc = bpy.context.scene
    cd = bpy.data.cameras.new("vo")
    cd.lens = lente
    cd.sensor_width = 36.0
    cd.sensor_fit = "AUTO"
    cam = bpy.data.objects.new("vo", cd)
    bpy.context.collection.objects.link(cam)
    esc.camera = cam
    v = (Vector(mira) - Vector(ojos)).normalized()
    der = v.cross(Vector((0.0, 1.0, 0.0))).normalized()
    zc = -v
    arr = zc.cross(der).normalized()
    cam.location = Vector(ojos)
    cam.rotation_euler = Matrix((der, arr, zc)).transposed().to_euler()
    return cam


def estudio_y(centro, escala=1.0):
    """Luces para este frame (Y-up): C.estudio() esta pensado para mundo Z-up.

    Fuentes pequenas (0,65 m) y menos relleno: luz con mas caracter para que
    los pliegues, las chapas y las costuras se lean (nivel pack11/pack13).
    """
    w = bpy.data.worlds.new("estudio")
    w.use_nodes = True
    bpy.context.scene.world = w
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (0.10, 0.105, 0.125, 1.0)
    bg.inputs[1].default_value = 0.85

    def area(nombre, desp, energia, tam, color):
        d = bpy.data.lights.new(nombre, "AREA")
        d.energy = energia * escala ** 2
        d.shape = "SQUARE"
        d.size = tam * escala
        d.color = color
        o = bpy.data.objects.new(nombre, d)
        bpy.context.collection.objects.link(o)
        o.location = Vector(centro) + Vector(desp) * escala
        C.apuntar(o, centro)
        return o

    area("clave", (-1.3, 1.7, 1.0), 82, 1.0, (1.0, 0.955, 0.90))
    area("clave_frente", (1.1, 1.3, -1.5), 63, 1.0, (1.0, 0.96, 0.92))
    area("relleno", (1.8, 0.2, 0.9), 22, 2.2, (0.72, 0.82, 1.0))
    area("contraluz", (-0.5, 0.9, 2.0), 42, 1.0, (1.0, 0.76, 0.52))
    area("bajo", (0.15, -1.05, -0.45), 55, 2.4, (0.62, 0.68, 0.78))


estudio_y((0, 0, -0.42), 0.85)
bpy.context.scene.view_settings.exposure = -1.0

# empuñadura (cilindro Ø3 cm) montada SOBRE el eje diagonal resuelto
py, pz = GRIP_C.y, GRIP_C.z
gdir = GRIP_D
rot_eje = gdir.to_track_quat("Z", "Y").to_euler()
bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=GRIP_R, depth=0.15,
                                    location=(GRIP_C.x, py, pz),
                                    rotation=tuple(rot_eje))
barra = bpy.context.active_object
barra.name = "empunadura"
C.acabar(barra, refuerzo, bisel=0, split=60)
barra.hide_render = True


def render(ruta, objs, dv, lente=50, alto=0.88, ancho=0.92, region=None):
    cam = camara_f(objs, dv, lente=lente, alto=alto, ancho=ancho, region=region)
    bpy.context.scene.render.filepath = ruta
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam, do_unlink=True)
    print("VISTA", ruta)
    return ruta


def render_con(cam, ruta):
    bpy.context.scene.render.filepath = ruta
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam, do_unlink=True)
    print("VISTA", ruta)
    return ruta


def visibles(lista, ocultos):
    for o in lista:
        o.hide_render = False
    for o in ocultos:
        o.hide_render = True


def diagnosticar_malla(obj, etiqueta, top=8):
    """Caras cuyo area se dispara al posar (artefacto de skinning / pincho)."""
    dg = bpy.context.evaluated_depsgraph_get()
    oe = obj.evaluated_get(dg)
    me = oe.to_mesh()

    def area_de(vs):
        a = 0.0
        for k in range(1, len(vs) - 1):
            a += (vs[0] - vs[k]).cross(vs[0] - vs[k + 1]).length * 0.5
        return a

    ratios = []
    for i, p in enumerate(me.polygons):
        a = area_de([me.vertices[j].co for j in p.vertices])
        a0 = max(area_de([obj.data.vertices[j].co for j in p.vertices]), 1e-9)
        ratios.append(a / a0)
    print("DIAG", etiqueta, "caras", len(ratios), "max_ratio %.1f" % max(ratios))
    for i in sorted(range(len(ratios)), key=lambda i: -ratios[i])[:top]:
        p = me.polygons[i]
        v0 = obj.data.vertices[p.vertices[0]]
        gs = sorted(v0.groups, key=lambda g: -g.weight)[:2]
        nom_grupos = ",".join("%s:%.2f" % (obj.vertex_groups[g.group].name, g.weight)
                              for g in gs) or "SIN PESOS"
        mat = obj.material_slots[p.material_index].material
        print("   ratio %6.1f  mat=%-12s  %s  v0=%s" %
              (ratios[i], mat.name if mat else "?", nom_grupos,
               ["%.3f" % c for c in v0.co]))
    oe.to_mesh_clear()


rutas = []
MALLAS = [malla_R, malla_L]


def v(i):
    return os.path.join(DIR, "v_%d.png" % i)


# --- hoja: mismas vistas del encargo 66, encuadre con el brazo ENTERO y centrado
# 1 reposo
visibles(MALLAS, [malla_L])
pose(arm_R, POSES["reposo"])
rutas.append(render(v(0), [malla_R], (0.92, 0.26, 0.12), lente=54,
                    alto=0.86, ancho=0.95))
# 2 codo a 100 grados
pose(arm_R, POSES["codo100"])
rutas.append(render(v(1), [malla_R], (0.88, -0.30, 0.16), lente=56,
                    alto=0.86, ancho=0.95))
# 3 puño cerrado
pose(arm_R, POSES["puno"])
rutas.append(render(v(2), [malla_R], (0.52, 0.70, -0.42), lente=62,
                    alto=0.86, ancho=0.95))
# 4 mano rodeando el cilindro
barra.hide_render = False
pose(arm_R, POSES["cilindro"])
rutas.append(render(v(3), [malla_R, barra], (0.58, -0.52, -0.62), lente=62,
                    alto=0.86, ancho=0.95))
barra.hide_render = True
# 5 mano abierta en pinza (guardamanos)
pose(arm_R, POSES["pinza"])
rutas.append(render(v(4), [malla_R], (0.76, -0.42, -0.50), lente=62,
                    alto=0.86, ancho=0.95))
# 6 muñeca girada 90 grados (antebrazo sin "caramelo")
pose(arm_R, POSES["muneca90"])
rutas.append(render(v(5), [malla_R], (0.80, 0.50, 0.10), lente=56,
                    alto=0.86, ancho=0.95))
# 7 vista FPS clasica (brazo desde la camara, como en el encargo 66)
pose(arm_R, POSES["reposo"])
rutas.append(render(v(6), [malla_R], (0.22, 0.32, 0.92), lente=40,
                    alto=0.86, ancho=0.95))
# 8 PRIMERA PERSONA: ojo a la altura de la cabeza, antebrazo derecho + mano
pose(arm_R, POSES["cilindro"])
barra.hide_render = False
cam = camara_ojo((0.23, 0.16, -0.30), (-0.03, -0.06, -0.68), lente=40)
rutas.append(render_con(cam, v(7)))
barra.hide_render = True
# 9 izquierdo en puño
visibles(MALLAS, [malla_R])
pose(arm_R, POSES["reposo"])
pose(arm_L, pose_espejo(POSES["puno"]))
rutas.append(render(v(8), [malla_L], (-0.52, 0.70, -0.42), lente=62,
                    alto=0.86, ancho=0.95))
visibles(MALLAS, [])


# ------------------------------------------------------------------ diagnóstico (fuera de la hoja)
visibles(MALLAS, [malla_L])
CAJA_MANO = ((-0.096, -0.037, -0.762), (0.046, 0.026, -0.552))
CAJA_CODO = ((-0.075, 0.010, -0.355), (0.075, 0.075, -0.250))
CAJA_BRAZO = ((-0.015, -0.075, -0.240), (0.075, 0.075, -0.130))
CAJA_PUNO = ((-0.085, -0.085, -0.615), (0.085, 0.085, -0.505))
CAJA_HOMBRO = ((-0.085, -0.085, -0.060), (0.085, 0.085, 0.045))
CAJA_FIST = ((-0.078, -0.090, -0.732), (0.080, 0.038, -0.562))

pose(arm_R, POSES["reposo"])
render(os.path.join(DIR, "dbg_hombro.png"), [malla_R],
       (0.55, 0.55, 0.65), lente=60, alto=0.85, ancho=0.90, region=CAJA_HOMBRO)
render(os.path.join(DIR, "dbg_bolsillo.png"), [malla_R],
       (0.62, -0.45, -0.64), lente=60, alto=0.85, ancho=0.90, region=CAJA_BRAZO)
render(os.path.join(DIR, "dbg_placa_codo.png"), [malla_R],
       (0.45, 0.72, -0.55), lente=60, alto=0.85, ancho=0.90, region=CAJA_CODO)
render(os.path.join(DIR, "dbg_puno_manga.png"), [malla_R],
       (0.60, -0.55, -0.58), lente=60, alto=0.85, ancho=0.90, region=CAJA_PUNO)
render(os.path.join(DIR, "dbg_mano_reposo.png"), [malla_R],
       (0.35, 0.72, -0.60), lente=60, alto=0.85, ancho=0.90, region=CAJA_MANO)
pose(arm_R, POSES["puno"])
render(os.path.join(DIR, "dbg_puno_lateral.png"), [malla_R],
       (0.97, 0.12, -0.20), lente=60, alto=0.85, ancho=0.90, region=CAJA_MANO)
pose(arm_R, POSES["codo100"])
diagnosticar_malla(malla_R, "codo100")
render(os.path.join(DIR, "dbg_codo.png"), [malla_R],
       (0.55, -0.72, 0.42), lente=55, alto=0.85, ancho=0.90,
       region=((-0.13, -0.42, -0.470), (0.13, 0.10, -0.150)))
barra.hide_render = False
pose(arm_R, POSES["cilindro"])
render(os.path.join(DIR, "dbg_cilindro.png"), [malla_R, barra],
       (0.62, -0.45, -0.64), lente=60, alto=0.85, ancho=0.90, region=CAJA_MANO)
render(os.path.join(DIR, "dbg_agarre_frontal.png"), [malla_R, barra],
       (0.05, -0.95, -0.30), lente=60, alto=0.85, ancho=0.90, region=CAJA_MANO)
barra.hide_render = True
pose(arm_R, POSES["reposo"])

# ------------------------------------------------------------------ 66c: vistas nuevas
# diagnostico: la malla en reposo NO debe deformarse respecto a la malla base
dg = bpy.context.evaluated_depsgraph_get()
oe = malla_R.evaluated_get(dg)
me_d = oe.to_mesh()
zp = [v.co.z for v in me_d.vertices if -0.042 < v.co.x < -0.016 and v.co.z < -0.70]
zr = [v.co.z for v in malla_R.data.vertices if -0.042 < v.co.x < -0.016 and v.co.z < -0.70]
if zp and zr:
    print("DIAG-REPOSO indice: posado z[%.4f,%.4f] n=%d | base z[%.4f,%.4f] n=%d"
          % (min(zp), max(zp), len(zp), min(zr), max(zr), len(zr)))
else:
    print("DIAG-REPOSO indice: sin vertices", len(zp), len(zr))
oe.to_mesh_clear()

# mano abierta: palma y dorso, cerca (vistas casi frontales, sin escorzo)
R_MANO = []
_vieja_exp = bpy.context.scene.view_settings.exposure
bpy.context.scene.view_settings.exposure = _vieja_exp + 0.9
R_MANO.append(render(os.path.join(DIR, "dbg_mano_abierta_palma.png"), [malla_R],
                     (0.28, -0.93, -0.24), lente=58, alto=1.04, ancho=1.00,
                     region=CAJA_MANO))
bpy.context.scene.view_settings.exposure = _vieja_exp + 0.3
R_MANO.append(render(os.path.join(DIR, "dbg_mano_abierta_dorso.png"), [malla_R],
                     (0.28, 0.93, -0.24), lente=58, alto=1.04, ancho=1.00,
                     region=CAJA_MANO))
bpy.context.scene.view_settings.exposure = _vieja_exp

# puño cerrado sobre el cilindro de 3 cm: vista lateral y frontal
barra.hide_render = False
pose(arm_R, POSES["cilindro"])
R_PUNO = []
R_PUNO.append(render(os.path.join(DIR, "dbg_puno_cerrado_lateral.png"),
                     [malla_R, barra], (0.97, 0.12, -0.20), lente=58,
                     alto=1.02, ancho=1.00, region=CAJA_FIST))
R_PUNO.append(render(os.path.join(DIR, "dbg_puno_cerrado_frontal.png"),
                     [malla_R, barra], (0.15, -0.55, -0.82), lente=58,
                     alto=1.02, ancho=1.00, region=CAJA_FIST))
barra.hide_render = True
pose(arm_R, POSES["reposo"])


def vista_fps():
    """dbg_fps: camara a la altura del ojo, antebrazo derecho entrando desde
    abajo-derecha y mano cogiendo una empuñadura de pistola inclinada 15 deg.

    La mano se prona 85 deg (muneca90 con los mismos ejes) para que la palma
    mire a -X y el cilindro cuelgue como la empuñadura de una pistola; el
    conjunto se inclina 8 deg sobre X para dejar el eje de la empuñadura a
    15 deg de la vertical.  El cilindro gira CON la mano (mismo eje Z).
    """
    cfg = dict(POSES["cilindro"])
    cfg["fore_twist"] = (0.0, 42.5, 0.0)
    cfg["hand"] = (0.0, 42.5, 0.0)
    pose(arm_R, cfg)

    piv = Vector((0.0, 0.0, -S_MUNECA))
    m_prona = Matrix.Rotation(math.radians(-85.0), 4, "Z")
    m_incl = Matrix.Rotation(math.radians(8.0), 4, "X")
    M = (Matrix.Translation(piv) @ m_incl @ Matrix.Translation(-piv) @
         Matrix.Translation(piv) @ m_prona @ Matrix.Translation(-piv))
    guardados = {o.name: o.matrix_world.copy() for o in (malla_R, arm_R, barra)}
    for o in (malla_R, arm_R, barra):
        o.matrix_world = M @ o.matrix_world
    barra.hide_render = False
    bpy.context.view_layer.update()

    cam = camara_ojo((-0.10, 0.135, -0.20), (0.015, -0.035, -0.62), lente=40)
    esc = bpy.context.scene
    lo = Vector((-0.055, -0.085, -0.735))
    hi = Vector((0.062, 0.032, -0.585))
    pts = [Vector((x, y, z)) for x in (lo.x, hi.x)
           for y in (lo.y, hi.y) for z in (lo.z, hi.z)]
    for it in range(8):
        bpy.context.view_layer.update()
        xs, ys = [], []
        for p in pts:
            pv = world_to_camera_view(esc, cam, M @ p)
            xs.append(pv.x)
            ys.append(pv.y)
        fx, fy = max(xs) - min(xs), max(ys) - min(ys)
        k = max(fx / 0.46, fy / 0.62)          # la mano ~1/4 del area
        print("    FPS encaje it=%d fx=%.3f fy=%.3f k=%.3f lens=%.1f"
              % (it, fx, fy, k, cam.data.lens))
        if abs(k - 1.0) <= 0.02:
            break
        cam.data.lens = max(18.0, min(120.0, cam.data.lens / k))
    render_con(cam, os.path.join(DIR, "dbg_fps.png"))

    for o in (malla_R, arm_R, barra):
        o.matrix_world = guardados[o.name]
    barra.hide_render = True
    bpy.context.view_layer.update()


vista_fps()


# ------------------------------------------------------------------ 66d: silueta mano real vs referencia
def dbg_silueta():
    """Dos siluetas negras sobre blanco, a la misma escala y en la misma vista
    (dorso, ortografica): la mano generada y el rectangulo 9x9 + 4 dedos del
    encargo (anchos 23/24/22/19 mm, largos 90/95/90/70 mm).
    """
    esc = bpy.context.scene
    pose(arm_R, POSES["reposo"])
    visibles(MALLAS, [malla_L])
    barra.hide_render = True

    rx, ry = esc.render.resolution_x, esc.render.resolution_y
    rp = esc.render.resolution_percentage
    exp0 = esc.view_settings.exposure
    vt0 = esc.view_settings.view_transform
    slots0 = list(malla_R.data.materials)
    w0 = esc.world

    def emision(nombre, rgb):
        m = bpy.data.materials.new(nombre)
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        e = nt.nodes.new("ShaderNodeEmission")
        e.inputs[0].default_value = (*rgb, 1.0)
        e.inputs[1].default_value = 1.0
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        nt.links.new(e.outputs[0], out.inputs["Surface"])
        return m

    negro = emision("silueta_negro", (0.0, 0.0, 0.0))
    gris = emision("silueta_gris", (0.42, 0.42, 0.42))
    malla_R.data.materials.clear()
    for _ in slots0:
        malla_R.data.materials.append(negro)

    w = bpy.data.worlds.new("silueta_blanco")
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (1.0, 1.0, 1.0, 1.0)
    bg.inputs[1].default_value = 1.0
    esc.world = w
    esc.view_settings.exposure = 0.0
    try:
        esc.view_settings.view_transform = "Standard"
    except TypeError:
        pass
    esc.render.resolution_x = 800
    esc.render.resolution_y = 800
    esc.render.resolution_percentage = 100

    refs = []

    def plano(nombre, x0, x1, z0, z1, y, mat):
        v = [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)]
        o = _malla(nombre, v, [(0, 1, 2, 3)])
        o.data.materials.append(mat)
        refs.append(o)
        return o

    # referencia: palma 90 x 90 mm + dedos 23/24/22/19 mm
    ref_x = 0.092
    plano("ref_palma", ref_x, ref_x + 0.090, -0.660, -0.570, 0.0004, negro)
    anchos = (0.023, 0.024, 0.022, 0.019)
    largos = (0.090, 0.095, 0.090, 0.070)
    px = ref_x
    for k, (an, lo) in enumerate(zip(anchos, largos)):
        plano("ref_dedo_%d" % k, px, px + an - 0.0012, -0.660 - lo, -0.660,
              0.0004, negro)
        px += an

    def etiqueta(texto, x, z, tam=0.007):
        cu = bpy.data.curves.new(texto, "FONT")
        cu.body = texto
        cu.size = tam
        cu.extrude = 0.0
        o = bpy.data.objects.new(texto, cu)
        bpy.context.collection.objects.link(o)
        o.location = (x, 0.0012, z)
        o.rotation_euler = (-math.pi / 2, 0.0, 0.0)
        o.data.materials.append(gris)
        refs.append(o)

    etiqueta("66d", -0.040, -0.548)
    etiqueta("REF 90x90 / 23-24-22-19", ref_x, -0.548, 0.006)

    cd = bpy.data.cameras.new("silueta_cam")
    cd.type = "ORTHO"
    cd.ortho_scale = 0.292
    cam = bpy.data.objects.new("silueta_cam", cd)
    bpy.context.collection.objects.link(cam)
    esc.camera = cam
    centro = Vector((0.050, 0.0, -0.667))
    # derecha +X, arriba -Z, atras +Y: la vista mira por la cara del dorso
    der, arr, atr = Vector((1, 0, 0)), Vector((0, 0, -1)), Vector((0, 1, 0))
    cam.location = centro + atr * 0.5
    cam.rotation_euler = Matrix((der, arr, atr)).transposed().to_euler()
    esc.render.filepath = os.path.join(DIR, "dbg_silueta.png")
    bpy.ops.render.render(write_still=True)
    print("VISTA", esc.render.filepath)

    for o in refs:
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.objects.remove(cam, do_unlink=True)
    malla_R.data.materials.clear()
    for m in slots0:
        malla_R.data.materials.append(m)
    esc.world = w0
    esc.view_settings.exposure = exp0
    try:
        esc.view_settings.view_transform = vt0
    except TypeError:
        pass
    esc.render.resolution_x, esc.render.resolution_y = rx, ry
    esc.render.resolution_percentage = rp
    bpy.data.materials.remove(negro)
    bpy.data.materials.remove(gris)
    bpy.data.worlds.remove(w)


dbg_silueta()


# ------------------------------------------------------------------ hoja
def componer(rutas, salida, cols=4, tw=800, th=450):
    """Pega las vistas en una hoja (numpy: rapido y sin reventar la memoria)."""
    import numpy as np
    filas = (len(rutas) + cols - 1) // cols
    W, H = cols * tw, filas * th
    px = np.empty((H, W, 4), dtype=np.float32)
    px[..., 0] = 0.030
    px[..., 1] = 0.032
    px[..., 2] = 0.038
    px[..., 3] = 1.0
    for i, r in enumerate(rutas):
        im = bpy.data.images.load(r)
        iw, ih = im.size
        buf = np.empty(iw * ih * 4, dtype=np.float32)
        im.pixels.foreach_get(buf)
        buf = buf.reshape(ih, iw, 4)
        c, f = i % cols, i // cols
        dx, dy = c * tw, (filas - 1 - f) * th      # Image.pixels va de abajo arriba
        alto = min(ih, th)
        ancho = min(iw, tw)
        px[dy:dy + alto, dx:dx + ancho] = buf[0:alto, 0:ancho]
        bpy.data.images.remove(im)
    img = bpy.data.images.new("hoja", width=W, height=H, alpha=True)
    img.pixels.foreach_set(px.reshape(-1))
    img.filepath_raw = salida
    img.file_format = "PNG"
    img.save()
    print("HOJA", salida)


componer(rutas, os.path.join(DIR, "hoja_brazos_v2.png"), cols=3)
componer(R_MANO, os.path.join(DIR, "dbg_mano_abierta.png"), cols=2)
componer(R_PUNO, os.path.join(DIR, "dbg_puno_cerrado.png"), cols=2)

# ------------------------------------------------------------------ 68f: hoja mano antes/despues
# fila 1 (ANTES): capturas del pack previo (*_antes renombradas de dbg_*);
# fila 2 (DESPUES): las recien renderizadas.  Abierta (palma y dorso),
# puño cerrado frontal y agarre frontal del cilindro de 3 cm.
_PARES_68F = [
    ("antes_mano_abierta_palma.png", "dbg_mano_abierta_palma.png"),
    ("antes_mano_abierta_dorso.png", "dbg_mano_abierta_dorso.png"),
    ("antes_puno_cerrado_frontal.png", "dbg_puno_cerrado_frontal.png"),
    ("antes_agarre_frontal.png", "dbg_agarre_frontal.png"),
]
if all(os.path.exists(os.path.join(DIR, a)) for a, _ in _PARES_68F):
    componer([os.path.join(DIR, x) for par in _PARES_68F for x in par],
             os.path.join(DIR, "hoja_mano_antes_despues.png"), cols=4)
else:
    print("68f: faltan capturas ANTES -> hoja antes/despues omitida")
print("LISTO brazos_v2  R=%d L=%d huesos=%d" % (t_R, t_L, len(arm_R.data.bones)))
