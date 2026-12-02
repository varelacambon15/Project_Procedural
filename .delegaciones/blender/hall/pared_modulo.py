"""Encargo 80b — hall 1/6: módulo de pared «hangar militar futurista usado».

Módulo de 4,00 (ancho, eje Y) x 7,50 (alto, Z) x 0.35 (fondo, X), pensado para
repetirse en el hall (48 x 28 x 7.5 m). Zócalo de hormigón con banda de seguridad,
chapas de acero en dos alturas con juntas y tornillería, tira emisiva cian a 2,6 m,
bandeja de cables con 4 cables a 5,5 m y conducto vertical en el canto derecho.

Convenciones GLB del proyecto: metros, +X = cara visible del panel (el frente del
módulo), +Y arriba, origen en el suelo (x=y=0 al exportar), una malla por pieza,
<= 3.000 triángulos. Cantos planos sobre el eje Z en y=-2.00 e y=+2.00: dos módulos
adyacentes casan sin solape ni hueco (todo la geometría respeta |y| <= 2.00).

Ejecutar:  blender.exe -b --python pared_modulo.py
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

ID = "pared_modulo"
C.limpiar(muestras=96)

# ---------------------------------------------------------------- materiales
hormigon = C.mat("hormigon", 0x6b6e70, rough=0.90, metal=0.0, variacion=0.10)
hormigon2 = C.mat("hormigon2", 0x5a5d5f, rough=0.92, metal=0.0)   # manchas / desgaste
acero_pint = C.mat("acero_pint", 0x4b5462, rough=0.55, metal=0.30, variacion=0.10)
acero_pint2 = C.mat("acero_pint2", 0x414956, rough=0.60, metal=0.28)  # desgaste pintura
acero = C.mat("acero", 0x8a8f94, rough=0.35, metal=0.80)
acero_ox = C.mat("acero_ox", 0x7b8086, rough=0.62, metal=0.75)     # bordes rozados
amarillo = C.mat("amarillo", 0xc9a227, rough=0.52, metal=0.05)
negro = C.mat("negro", 0x1d1f21, rough=0.70, metal=0.10)
cian = C.mat("cian", 0x5fd7ff, rough=0.25, emit=0x5fd7ff, fuerza=3.0)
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


def malla_caras(nombre, caras, material):
    """Crea UNA malla con caras planas (2 triángulos por cuadrilátero)."""
    verts, faces = [], []
    for cara in caras:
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


def banda_seguridad(y0, y1, z0, z1, x, pasos=None):
    """Franja amarillo/negro a 45° sobre el plano X=cte: base amarilla + paralelogramos negros.

    Los paralelogramos se recortan EXACTAMENTE a la altura de la banda (sin rotar cajas),
    así que no se desbordan y la malla sale barata (2 tri por cara).
    """
    h = z1 - z0
    alto_base = [(x, y0, z0), (x, y1, z0), (x, y1, z1), (x, y0, z1)]
    malla_caras("banda_base", [alto_base], amarillo)
    d = h                                   # desplazamiento vertical del flanco (45°)
    ancho = 0.20                            # ancho horizontal del flanco
    paso = 0.34

    def recortar(pol, limite, corte_al_derecha):
        """Recorta un polígono (lista de (y,z)) con la vertical y=limite."""
        def dentro(p):
            return p[0] <= limite if corte_al_derecha else p[0] >= limite
        out = []
        for i in range(len(pol)):
            a, b = pol[i], pol[(i + 1) % len(pol)]
            da, db = dentro(a), dentro(b)
            if da:
                out.append(a)
            if da != db:
                t = (limite - a[0]) / (b[0] - a[0])
                out.append((limite, a[1] + t * (b[1] - a[1])))
        return out

    caras = []
    yc = y0 - ancho - d
    while yc < y1 + ancho:
        pol = [(yc, z0), (yc + ancho, z0), (yc + ancho + d, z1), (yc + d, z1)]
        pol = recortar(pol, y0, False)
        if pol:
            pol = recortar(pol, y1, True)
        limpio = []
        for p in pol:
            if not limpio or abs(p[0] - limpio[-1][0]) > 1e-6 or abs(p[1] - limpio[-1][1]) > 1e-6:
                limpio.append(p)
        if len(limpio) >= 3:
            caras.append([(x + 0.002, p[0], p[1]) for p in limpio])
        yc += paso
    malla_caras("banda_negra", caras, negro)


# medidas: 4.00 ancho (Y) x 7.50 alto (Z) x 0.35 fondo (X)
YW = 2.00          # semiancho
XFRONT = 0.175     # cara visible (mira a +X)
XBACK = -0.175
Z = 7.50
ZSOC = 1.20        # zócalo de hormigón

# ================================================================ cuerpo y zócalo
cuerpo = C.caja("cuerpo", (0.32, 4.00, Z), loc=(-0.015, 0.0, Z / 2))
pieza(cuerpo, acero_pint, 0.008, borde=acero_ox)

zocalo = C.caja("zocalo", (0.05, 4.00, ZSOC), loc=(0.15, 0.0, ZSOC / 2))
pieza(zocalo, hormigon, 0.006, borde=hormigon2)
remate = C.caja("remate_zocalo", (0.030, 4.00, 0.07), loc=(0.16, 0.0, ZSOC - 0.035))
pieza(remate, acero, 0.003, borde=acero_ox)
# banda de seguridad a 0,75 m (amarillo/negro a 45°)
banda_seguridad(-YW + 0.01, YW - 0.01, 0.66, 0.84, 0.177)
# juntas verticales de las losas del zócalo
for y in (-1.0, 0.0, 1.0):
    jun = C.caja("junta_zocalo", (0.010, 0.020, ZSOC - 0.14),
                 loc=(0.176, y, (ZSOC - 0.14) / 2 + 0.06))
    pieza(jun, hormigon2, b=0)
# manchas de humedad / desgaste en el zócalo
for (y, zc, dy, dz) in ((-1.35, 0.42, 0.60, 0.30), (0.55, 1.00, 0.75, 0.16),
                        (1.55, 0.34, 0.45, 0.36), (-0.45, 1.05, 0.90, 0.13)):
    mancha = C.caja("mancha_zocalo", (0.006, dy, dz), loc=(0.178, y, zc))
    pieza(mancha, hormigon2, b=0.001, split=0)

# ================================================================ chapa superior
# (chapas de acero con juntas verticales cada 1,30 m)


def panel_con_juntas(nombre, z0, z1, sep):
    y0, y1 = -YW + 0.06, YW - 0.06
    cortes = [y0] + [i * sep for i in range(int(math.ceil(y0 / sep)),
                                            int(math.floor(y1 / sep)) + 1)] + [y1]
    cortes = sorted(set(round(v, 6) for v in cortes))
    trozos = []
    for a, b in zip(cortes[:-1], cortes[1:]):
        if b - a < 0.10:
            continue
        c = C.caja(nombre, (0.030, (b - a) - 0.010, z1 - z0),
                   loc=(XFRONT - 0.015, (a + b) / 2.0, (z0 + z1) / 2.0))
        pieza(c, acero_pint, 0.005, borde=acero_ox)
        trozos.append(c)
    return trozos


panel_con_juntas("chapa_baja", 1.26, 2.70, 1.30)
panel_con_juntas("chapa_alta", 2.98, 5.42, 1.30)

# riñón (listón horizontal entre bandas de chapa)
rinon = C.caja("rinon", (0.040, 4.00, 0.120), loc=(0.16, 0.0, 2.84))
pieza(rinon, acero_pint2, 0.004, borde=acero_ox)

# ================================================================ tira emisiva cian a 2,6 m
perfil = C.caja("perfil_cian", (0.060, 4.00, 0.130), loc=(0.157, 0.0, 2.60))
pieza(perfil, acero, 0.004, borde=acero_ox)
tira = C.caja("tira_cian", (0.036, 3.94, 0.052), loc=(0.179, 0.0, 2.60))
pieza(tira, cian, b=0.002, split=0)

# ================================================================ tornillería sugerida
for zc in (1.34, 2.62, 3.06, 5.34):
    for k in range(6):
        y = -1.80 + 0.72 * k
        t = C.cil("tornillo", 0.024, 0.016, loc=(0.179, y, zc),
                  rot=(0, math.pi / 2, 0), verts=6)
        pieza(t, acero_ox, b=0)

# ================================================================ bandeja de cables (5,5 m)
# la bandeja vive DELANTE de la cara visible: soportes salen de la pared a +X
for sy in (-1.85, 1.85):
    sop = C.caja("soporte_bandeja", (0.270, 0.030, 0.120), loc=(0.240, sy, 5.500))
    pieza(sop, acero_pint2, 0.003, borde=acero_ox)
bandeja = C.caja("bandeja", (0.240, 3.70, 0.030), loc=(0.31, 0.0, 5.555))
pieza(bandeja, acero_pint2, 0.004, borde=acero_ox)
for k in range(5):
    # nervios de refuerzo bajo la bandeja (5 mm empotrados: sin caras coplaneras)
    cost = C.caja("costilla_bandeja", (0.240, 0.018, 0.026),
                  loc=(0.31, -1.60 + 0.80 * k, 5.528))
    pieza(cost, acero_ox, 0.002)
# 4 cables apoyados en la bandeja (repartidos en X, sin solape)
for k, cx in enumerate((0.24, 0.295, 0.35, 0.405)):
    cable = C.poli("cable_bandeja",
                   [(cx, -1.88, 5.588 + 0.004 * (k % 2)),
                    (cx, -0.60, 5.588 + 0.004 * ((k + 1) % 2)),
                    (cx, 0.60, 5.588 + 0.004 * (k % 2)),
                    (cx, 1.88, 5.588 + 0.004 * ((k + 1) % 2))], r=0.024)
    pieza(cable, goma, split=0)
# abrazaderas de la bandeja (dos pletinas: por debajo y por encima de los cables)
for k in range(4):
    y = -1.55 + 1.03 * k
    abr_a = C.caja("abrazadera_bandeja", (0.250, 0.030, 0.030), loc=(0.31, y, 5.532))
    pieza(abr_a, goma, 0.002)
    abr_b = C.caja("abrazadera_tapa", (0.250, 0.030, 0.030), loc=(0.31, y, 5.600))
    pieza(abr_b, goma, 0.002)

# ================================================================ conducto vertical (canto derecho)
DY = 1.910                    # dentro de |y| <= 2.00
conducto = C.caja("conducto", (0.240, 0.170, 5.90), loc=(0.07, DY, 3.55))
pieza(conducto, acero_pint2, 0.006, borde=acero_ox)
for zc in (1.35, 3.15, 4.95, 6.20):
    abra = C.caja("abrazadera", (0.262, 0.180, 0.055), loc=(0.07, DY, zc))
    pieza(abra, goma, 0.003)
boquilla = C.caja("boquilla", (0.300, 0.180, 0.160), loc=(0.08, DY, 6.42))
pieza(boquilla, acero, 0.005, borde=acero_ox)

# ================================================================ listón del canto izquierdo
liston = C.caja("liston_canto", (0.350, 0.030, Z - 0.10),
                loc=(0.003, -YW + 0.015, (Z - 0.10) / 2 + 0.05))
pieza(liston, acero_pint2, 0.004, borde=acero_ox)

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

# luces extra para la revisión (el estudio de _comun ilumina -X/-Y: detrás del panel)
def luz_frente(nombre, loc, energia, tam, color, objetivo=(0, 0, 3.7)):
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
luz_frente("clave_frente", (9.0, -4.0, 6.0), 14000, 8.0, (1.0, 0.96, 0.90))
luz_frente("relleno_lado", (3.5, -9.0, 4.5), 5000, 7.0, (0.78, 0.86, 1.0))

C.foto(ID, az=34.0, el=8.0, alto=0.88, ancho=0.92)
C.exportar_glb(ID, limite=3000, salida=SALIDA)
