"""Encargo 80b — hall 4/6: cercha de techo con bandeja de cables y foco.

Cercha de 4,00 m de largo (eje X) y 0,80 m de canto (eje Z), con cordones de
acero, montantes diagonales, bandeja de cables colgada debajo y un foco
emisivo rectangular.

EXCEPCIÓN DOCUMENTADA AL ORIGEN: la convención GLB del proyecto pone el origen
en el suelo, pero esta pieza se suspende en el techo, así que el encargo pide el
origen en el punto de cuelgue superior: el conjunto se exporta con z_max = 0
(la placa de cuelgue arriba, los pernos asomando ~9 cm hacia el techo) y todo
el cuerpo cuelga en z negativa. `exportar_glb(centro=False)` ceroa siempre z_min,
así que ANTES de exportar se parchea `C._limites` para que devuelva z_max como
z_min (se restaura en cuanto vuelve): el desplazamiento de la utilidad pasa a
ser -z_max y el punto de cuelgue cae en el origen. Sin tocar _comun.py.

Convenciones: metros, +X = frente, +Y arriba, una malla por pieza, <= 3.000 triángulos.
Ejecutar:  blender.exe -b --python viga_techo.py
"""
import math
import os
import re
import sys

import bpy

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(AQUI)))
SALIDA = os.path.join(RAIZ, "assets", "hall")
os.makedirs(SALIDA, exist_ok=True)
os.environ["EQUIPO_DIR"] = SALIDA

sys.path.append(os.path.join(os.path.dirname(AQUI), "equipo"))
import _comun as C

if getattr(C, "VERSION", "") != "r1":
    raise SystemExit("_comun.py no es el esperado")

ID = "viga_techo"
C.limpiar(muestras=96)

# ---------------------------------------------------------------- materiales
acero_pint = C.mat("acero_pint", 0x4b5462, rough=0.55, metal=0.30, variacion=0.10)
acero_pint2 = C.mat("acero_pint2", 0x414956, rough=0.60, metal=0.28)
acero = C.mat("acero", 0x8a8f94, rough=0.35, metal=0.80)
acero_ox = C.mat("acero_ox", 0x7b8086, rough=0.62, metal=0.75)
amarillo = C.mat("amarillo", 0xc9a227, rough=0.52, metal=0.05)
negro = C.mat("negro", 0x1d1f21, rough=0.70, metal=0.10)
cian = C.mat("cian", 0x5fd7ff, rough=0.25, emit=0x5fd7ff, fuerza=3.0)
foco = C.mat("foco", 0xfff3d6, rough=0.20, emit=0xffe9b0, fuerza=9.0)
goma = C.mat("goma", 0x14161a, rough=0.92, metal=0.0)


def pieza(o, m, b=0.004, segs=1, ang=30.0, **kw):
    return C.acabar(o, m, bisel=b, segs=segs, angulo=ang, **kw)


def tris(o):
    return sum(len(f.vertices) - 2 for f in o.data.polygons)


def renombrar(objs):
    grupos, orden = {}, []
    for o in objs:
        m = re.match(r"^(.*?)\.\d{3}$", o.name)
        base = m.group(1) if m else o.name
        if base not in grupos:
            grupos[base] = []
            orden.append(base)
        grupos[base].append(o)
    for base in orden:
        grupo = grupos[base]
        for i, o in enumerate(grupo, 1):
            o.name = base if len(grupo) == 1 else "%s_%d" % (base, i)
            o.data.name = o.name


def malla_caras(nombre, caras, material, normal=None):
    verts, faces = [], []
    for cara in caras:
        if normal is not None and len(cara) >= 3:
            nx = ny = nz = 0.0
            for i in range(len(cara)):
                a, b = cara[i], cara[(i + 1) % len(cara)]
                nx += (a[1] - b[1]) * (a[2] + b[2])
                ny += (a[2] - b[2]) * (a[0] + b[0])
                nz += (a[0] - b[0]) * (a[1] + b[1])
            if nx * normal[0] + ny * normal[1] + nz * normal[2] < 0:
                cara = list(reversed(cara))
        i0 = len(verts)
        verts.extend(cara)
        faces.append(tuple(range(i0, i0 + len(cara))))
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(verts, [], faces)
    me.update()
    o = bpy.data.objects.new(nombre, me)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(material)
    return o


def recortar_y(pol, limite, derecha):
    """Recorta un polígono (y,z) con la vertical y=limite: dentro si derecha <=> y<=lim."""
    def dentro(p):
        return p[0] <= limite if derecha else p[0] >= limite
    out = []
    for i in range(len(pol)):
        a, b = pol[i], pol[(i + 1) % len(pol)]
        da, db = dentro(a), dentro(b)
        if da:
            out.append(a)
        if da != db:
            t = (limite - a[0]) / (b[0] - a[0])
            out.append((limite, a[1] + t * (b[1] - a[1])))
    limpio = []
    for p in out:
        if not limpio or abs(p[0] - limpio[-1][0]) > 1e-6 or abs(p[1] - limpio[-1][1]) > 1e-6:
            limpio.append(p)
    return limpio


def banda_seg(y0, y1, z0, z1, plano, eje, signo, prefijo="banda"):
    """Franja diagonal amarillo/negro en el plano (eje = plano) mirando a `signo`."""
    off = signo * 0.002
    if eje == 'x':
        def montar(pol, extra=0.0):
            return [(plano + extra, p[0], p[1]) for p in pol]
        normal = (signo, 0, 0)
    else:
        def montar(pol, extra=0.0):
            return [(p[0], plano + extra, p[1]) for p in pol]
        normal = (0, signo, 0)

    base = [(y0, z0), (y1, z0), (y1, z1), (y0, z1)]
    d, ancho, paso = z1 - z0, abs(y1 - y0) * 0.35, abs(y1 - y0) * 0.55
    polis, yc = [], y0 - ancho - d
    while yc < y1 + ancho:
        pol = [(yc, z0), (yc + ancho, z0), (yc + ancho + d, z1), (yc + d, z1)]
        pol = recortar_y(pol, y0, False)
        if pol:
            pol = recortar_y(pol, y1, True)
        if len(pol) >= 3:
            polis.append(pol)
        yc += paso
    malla_caras(prefijo + "_base", [montar(base)], amarillo, normal)
    # franjas en las DOS caras del plano: la cara visible de un extremo puede ser
    # su dorso (según dónde se mire la cercha montada), y sin esto el extremo
    # izquierdo se quedaba amarillo liso mientras el derecho salía rayado.
    malla_caras(prefijo + "_negra", [montar(p, off) for p in polis], negro, normal)
    malla_caras(prefijo + "_negra_b", [montar(p, -off) for p in polis], negro,
                tuple(-v for v in normal))


# medidas: 4,00 largo (X) x 0,80 canto (Z) x 0,50 de ancho (Y)
L = 4.00
CANTO = 0.80
YW = 0.25          # semiancho

# ================================================================ cordones de la cercha
# el cordón superior queda en z=0 (origen de cuelgue); el cuerpo cuelga hacia -z
cord_sup = C.caja("cordon_superior", (L, 0.075, 0.100), loc=(0, 0, -0.05))
pieza(cord_sup, acero_pint, 0.006, borde=acero_ox)
cord_inf = C.caja("cordon_inferior", (L, 0.075, 0.100), loc=(0, 0, -CANTO + 0.05))
pieza(cord_inf, acero_pint, 0.006, borde=acero_ox)
# tira emisiva cian fina corriendo por la cara visible del cordón inferior
tira_cian = C.caja("tira_cian", (3.86, 0.022, 0.034), loc=(0, -0.046, -CANTO + 0.05))
pieza(tira_cian, cian, b=0.0015, split=0)

# ================================================================ montantes y diagonales
for k in range(5):
    x = -1.6 + 0.8 * k
    mont = C.caja("montante", (0.060, 0.060, CANTO - 0.10),
                  loc=(x, 0, -CANTO / 2))
    pieza(mont, acero_pint2, 0.004, borde=acero_ox)
for k in range(4):
    # diagonal (girada sobre Y) entre montantes
    x0, x1 = -1.6 + 0.8 * k, -0.8 + 0.8 * k
    xc = (x0 + x1) / 2
    largo = math.hypot(x1 - x0, CANTO - 0.10)
    ang = math.atan2(CANTO - 0.10, x1 - x0)
    diag = C.caja("diagonal", (largo, 0.050, 0.055),
                  loc=(xc, 0, -CANTO / 2), rot=(0, -ang if k % 2 else ang, 0))
    pieza(diag, acero_pint2, 0.003, borde=acero_ox)

# ================================================================ abrazaderas de cuelgue (losa superior)
for sx in (-1, 1):
    # placa metida 10 mm en el cordón (con la base flush en z=0 las caras
    # coincidían) y perno metido 10 mm en la placa
    placa_sup = C.caja("placa_cuelgue", (0.34, 0.42, 0.050),
                       loc=(sx * 1.70, 0, 0.015))
    pieza(placa_sup, acero, 0.005, borde=acero_ox)
    for dy in (-0.14, 0.14):
        perno = C.cil("perno_cuelgue", 0.038, 0.060,
                      loc=(sx * 1.70, dy, 0.060), verts=8)
        pieza(perno, acero_ox, b=0.003, segs=1)

# ================================================================ banda de seguridad en los extremos
for sx in (-1, 1):
    banda_seg(-YW - 0.001, YW + 0.001, -CANTO, 0.0,
              sx * (L / 2 + 0.002), 'x', sx, prefijo="banda_extremo_%d" % (1 if sx > 0 else 2))

# ================================================================ bandeja de cables colgada
# dos varillas de suspensión desde el cordón inferior
for sx in (-1, 1):
    # 0,28 de alto: se mete 5 mm en el cordón inferior y 10 mm en la bandeja
    # (con 0,26 quedaba flush arriba y con 5 mm de hueco abajo)
    var = C.caja("varilla_suspension", (0.045, 0.045, 0.28),
                 loc=(sx * 1.45, 0, -CANTO - 0.135))
    pieza(var, acero_ox, 0.003)
bandeja = C.caja("bandeja", (3.40, 0.34, 0.030), loc=(0, 0, -CANTO - 0.28))
pieza(bandeja, acero_pint2, 0.004, borde=acero_ox)
# nervios bajo la bandeja (sin el de x=0: ahí ya va la abrazadera, que lo
# envolvería con las caras coplaneras); z a -0,306 para METERSE 2 mm en la
# bandeja en vez de quedar flush (caras coincidentes = parpadeo)
for x in (-1.50, -0.75, 0.75, 1.50):
    cost = C.caja("costilla_bandeja", (0.024, 0.34, 0.026),
                  loc=(x, 0, -CANTO - 0.306))
    pieza(cost, acero_ox, 0.002)
# 4 cables corriendo por la bandeja (repartidos en Y, sin solape)
for k, cy in enumerate((-0.115, -0.04, 0.04, 0.115)):
    cable = C.poli("cable_bandeja",
                   [(-1.70, cy, -CANTO - 0.246 + 0.004 * (k % 2)),
                    (-0.55, cy, -CANTO - 0.246 + 0.004 * ((k + 1) % 2)),
                    (0.55, cy, -CANTO - 0.246 + 0.004 * (k % 2)),
                    (1.70, cy, -CANTO - 0.246 + 0.004 * ((k + 1) % 2))], r=0.024)
    pieza(cable, goma, split=0)
# abrazaderas de la bandeja (dos pletinas: por debajo y por encima de los cables)
for k in range(3):
    x = -1.20 + 1.20 * k
    abr_a = C.caja("abrazadera_bandeja", (0.030, 0.35, 0.026),
                   loc=(x, 0, -CANTO - 0.306))
    pieza(abr_a, goma, 0.002)
    abr_b = C.caja("abrazadera_tapa", (0.030, 0.35, 0.030),
                   loc=(x, 0, -CANTO - 0.214))
    pieza(abr_b, goma, 0.002)

# ================================================================ foco emisivo rectangular
# El foco cuelga DEBAJO de la bandeja (antes estaba a la misma altura y la
# carcasa se empotrab en ella); dos varillas cortas agarradas al fondo de la
# bandeja, con los extremos metidos en los cuerpos que unen (sin flush).
for sx in (-1, 1):
    var_f = C.caja("varilla_foco", (0.045, 0.045, 0.10),
                   loc=(sx * 0.45, 0, -CANTO - 0.34))
    pieza(var_f, acero_ox, 0.003)
carcasa = C.caja("carcasa_foco", (1.05, 0.42, 0.140), loc=(0, 0, -CANTO - 0.44))
pieza(carcasa, acero_pint2, 0.006, borde=acero_ox)
lente = C.caja("foco", (0.95, 0.34, 0.030), loc=(0, 0, -CANTO - 0.54))
pieza(lente, foco, b=0.004, split=0)
# junta de goma alrededor de la lente (asoma 20 mm por debajo de la carcasa,
# así desde abajo se ve el anillo oscuro rodeando la cara luminosa)
jun = C.caja("junta_foco", (1.03, 0.40, 0.030), loc=(0, 0, -CANTO - 0.52))
pieza(jun, goma, b=0.003)

# ================================================================ recuento, foto, GLB
mallas = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in mallas:
    o.data.name = o.name
renombrar(mallas)
total = sum(tris(o) for o in mallas)
print("PIEZAS", len(mallas), "TRIANGULOS", total)
for o in sorted(mallas, key=lambda x: -tris(x))[:12]:
    print("  TRI", o.name, tris(o))
if total > 2950:
    raise SystemExit("PRESUPUESTO EXCEDIDO: %d triángulos" % total)


def luz_frente(nombre, loc, energia, tam, color, objetivo=(0, 0, -0.5)):
    d = bpy.data.lights.new(nombre, 'AREA')
    d.energy = energia
    d.size = tam
    d.color = color
    o = bpy.data.objects.new(nombre, d)
    bpy.context.collection.objects.link(o)
    o.location = loc
    C.apuntar(o, objetivo)
    return o


esc = bpy.context.scene
esc.view_settings.exposure = -0.35
luz_frente("clave_frente", (7.0, -4.0, 3.0), 9000, 6.0, (1.0, 0.96, 0.90))
luz_frente("relleno_lado", (3.0, -7.0, 1.5), 3500, 6.0, (0.78, 0.86, 1.0))

C.foto(ID, az=34.0, el=14.0, alto=0.88, ancho=0.92)

# --- origen en el punto de cuelgue superior (excepción documentada arriba) ---
from mathutils import Vector
_lim_orig = C._limites


def _limites_cuelgue(objs):
    lo, hi = _lim_orig(objs)
    return Vector((lo.x, lo.y, hi.z)), hi


C._limites = _limites_cuelgue
try:
    C.exportar_glb(ID, limite=3000, salida=SALIDA)
finally:
    C._limites = _lim_orig
