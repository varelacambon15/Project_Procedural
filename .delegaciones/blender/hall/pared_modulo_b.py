"""Encargo 80b — hall 2/6: módulo de pared variante B (rompe la repetición).

Misma medida que `pared_modulo` (4,00 ancho x 7,50 alto x 0.35 fondo) y mismos
cimientos: zócalo de hormigón con banda de seguridad a 0,75 m, remate metálico,
chapa inferior idéntica a la A (juntas en los mismos sitios) y listón de canto
izquierdo. Arriba cambia todo: rejilla de ventilación grande, pantallita emisiva
ámbar y armario eléctrico con pilotos.

Convenciones GLB: metros, +X = cara visible, +Y arriba, origen en el suelo,
una malla por pieza, <= 3.000 triángulos. |y| <= 2.00 siempre (para que casen
los módulos adyacentes).

Ejecutar:  blender.exe -b --python pared_modulo_b.py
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

ID = "pared_modulo_b"
C.limpiar(muestras=96)

# ---------------------------------------------------------------- materiales
hormigon = C.mat("hormigon", 0x6b6e70, rough=0.90, metal=0.0, variacion=0.10)
hormigon2 = C.mat("hormigon2", 0x5a5d5f, rough=0.92, metal=0.0)
acero_pint = C.mat("acero_pint", 0x4b5462, rough=0.55, metal=0.30, variacion=0.10)
acero_pint2 = C.mat("acero_pint2", 0x414956, rough=0.60, metal=0.28)
acero = C.mat("acero", 0x8a8f94, rough=0.35, metal=0.80)
acero_ox = C.mat("acero_ox", 0x7b8086, rough=0.62, metal=0.75)
amarillo = C.mat("amarillo", 0xc9a227, rough=0.52, metal=0.05)
negro = C.mat("negro", 0x1d1f21, rough=0.70, metal=0.10)
cian = C.mat("cian", 0x5fd7ff, rough=0.25, emit=0x5fd7ff, fuerza=3.0)
ambar = C.mat("ambar", 0xffb347, rough=0.25, emit=0xffb347, fuerza=3.0)
goma = C.mat("goma", 0x14161a, rough=0.92, metal=0.0)
negro_pant = C.mat("negro_pant", 0x0e1114, rough=0.35, metal=0.10)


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


def banda_seguridad(y0, y1, z0, z1, x):
    """Franja amarillo/negro a 45° en el plano X=cte (recorte exacto, 2 tri/caras)."""
    malla_caras("banda_base", [[(x, y0, z0), (x, y1, z0), (x, y1, z1), (x, y0, z1)]],
                amarillo)
    d, ancho, paso = z1 - z0, 0.20, 0.34

    def recortar(pol, limite, derecha):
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
        return out

    caras, yc = [], y0 - ancho - d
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


def panel_con_juntas(nombre, z0, z1, sep):
    """Chapa con juntas verticales cada `sep` (idéntica a la variante A)."""
    y0, y1 = -1.94, 1.94
    cortes = [y0] + [i * sep for i in range(int(math.ceil(y0 / sep)),
                                            int(math.floor(y1 / sep)) + 1)] + [y1]
    cortes = sorted(set(round(v, 6) for v in cortes))
    trozos = []
    for a, b in zip(cortes[:-1], cortes[1:]):
        if b - a < 0.10:
            continue
        c = C.caja(nombre, (0.030, (b - a) - 0.010, z1 - z0),
                   loc=(0.16, (a + b) / 2.0, (z0 + z1) / 2.0))
        pieza(c, acero_pint, 0.005, borde=acero_ox)
        trozos.append(c)
    return trozos


# medidas: 4.00 ancho (Y) x 7.50 alto (Z) x 0.35 fondo (X)
YW = 2.00
XFRONT = 0.175
Z = 7.50
ZSOC = 1.20

# ================================================================ cuerpo y zócalo (igual que A)
cuerpo = C.caja("cuerpo", (0.32, 4.00, Z), loc=(-0.015, 0.0, Z / 2))
pieza(cuerpo, acero_pint, 0.008, borde=acero_ox)
zocalo = C.caja("zocalo", (0.05, 4.00, ZSOC), loc=(0.15, 0.0, ZSOC / 2))
pieza(zocalo, hormigon, 0.006, borde=hormigon2)
remate = C.caja("remate_zocalo", (0.030, 4.00, 0.07), loc=(0.16, 0.0, ZSOC - 0.035))
pieza(remate, acero, 0.003, borde=acero_ox)
banda_seguridad(-YW + 0.01, YW - 0.01, 0.66, 0.84, 0.177)
for y in (-1.0, 0.0, 1.0):
    jun = C.caja("junta_zocalo", (0.010, 0.020, ZSOC - 0.14),
                 loc=(0.176, y, (ZSOC - 0.14) / 2 + 0.06))
    pieza(jun, hormigon2, b=0)
for (y, zc, dy, dz) in ((-1.15, 0.40, 0.70, 0.26), (0.85, 1.02, 0.65, 0.15),
                        (1.55, 0.30, 0.45, 0.34)):
    mancha = C.caja("mancha_zocalo", (0.006, dy, dz), loc=(0.178, y, zc))
    pieza(mancha, hormigon2, b=0.001, split=0)

# ================================================================ chapa inferior (misma que A)
panel_con_juntas("chapa_baja", 1.26, 2.70, 1.30)
rinon = C.caja("rinon", (0.040, 4.00, 0.120), loc=(0.16, 0.0, 2.84))
pieza(rinon, acero_pint2, 0.004, borde=acero_ox)
for zc in (1.34, 2.62):
    for k in range(6):
        y = -1.80 + 0.72 * k
        t = C.cil("tornillo", 0.024, 0.016, loc=(0.179, y, zc),
                  rot=(0, math.pi / 2, 0), verts=6)
        pieza(t, acero_ox, b=0)

# ================================================================ rejilla de ventilación grande
# hueco 2,40 (Y) x 1,75 (Z) entre z=3,20 y z=4,95, centrado en y=-0,20
RY0, RY1 = -1.40, 1.00
RZ0, RZ1 = 3.20, 4.95
fondo_v = C.caja("fondo_rejilla", (0.030, 2.52, 1.87), loc=(0.145, (RY0 + RY1) / 2, (RZ0 + RZ1) / 2))
pieza(fondo_v, goma, b=0)
# marco (4 cantos)
for (yy, zz, dy, dz) in (((RY0 + RY1) / 2, RZ0 - 0.075, 2.68, 0.15),
                         ((RY0 + RY1) / 2, RZ1 + 0.075, 2.68, 0.15),
                         (RY0 - 0.075, (RZ0 + RZ1) / 2, 0.15, 1.90),
                         (RY1 + 0.075, (RZ0 + RZ1) / 2, 0.15, 1.90)):
    marco = C.caja("marco_rejilla", (0.045, dy, dz), loc=(0.178, yy, zz))
    pieza(marco, acero_pint2, 0.004, borde=acero_ox)
# lamas horizontales
for k in range(8):
    zc = RZ0 + 0.14 + 0.205 * k
    lama = C.caja("lama_rejilla", (0.055, 2.40, 0.115), loc=(0.180, (RY0 + RY1) / 2, zc))
    pieza(lama, acero, 0.004, borde=acero_ox)
# montante central
montante = C.caja("montante_rejilla", (0.060, 0.070, RZ1 - RZ0),
                  loc=(0.186, (RY0 + RY1) / 2, (RZ0 + RZ1) / 2))
pieza(montante, acero_pint2, 0.003, borde=acero_ox)

# ================================================================ pantallita emisiva ámbar
housing = C.caja("caja_pantalla", (0.130, 1.30, 0.62), loc=(0.210, -1.05, 5.75))
pieza(housing, acero_pint2, 0.005, borde=acero_ox)
pantalla = C.caja("pantalla", (0.024, 0.90, 0.52), loc=(0.287, -1.15, 5.75))
pieza(pantalla, ambar, b=0.003, split=0)
# barra de estado fina en el bisel inferior de la caja
barra = C.caja("barra_estado", (0.020, 0.90, 0.030), loc=(0.280, -1.15, 5.465))
pieza(barra, ambar, b=0.0015, split=0)
# pilotos cian/ámbar sobre la cara derecha de la caja
for k in range(3):
    led = C.cil("piloto", 0.030, 0.020, loc=(0.281, -0.62, 5.95 - 0.20 * k),
                rot=(0, math.pi / 2, 0), verts=8)
    pieza(led, cian if k % 2 == 0 else ambar, b=0)

# ================================================================ armario eléctrico
AX0, AX1 = 1.05, 1.90          # Y
AZ0, AZ1 = 1.55, 3.05          # Z
armario = C.caja("armario", (0.260, AX1 - AX0, AZ1 - AZ0),
                 loc=(0.275, (AX0 + AX1) / 2, (AZ0 + AZ1) / 2))
pieza(armario, acero_pint2, 0.006, borde=acero_ox)
puerta = C.caja("puerta_armario", (0.030, (AX1 - AX0) - 0.10, (AZ1 - AZ0) - 0.10),
                loc=(0.420, (AX0 + AX1) / 2, (AZ0 + AZ1) / 2))
pieza(puerta, acero_pint, 0.005, borde=acero_ox)
# bisagras
for zc in (1.85, 2.75):
    bis = C.caja("bisagra_armario", (0.030, 0.060, 0.110), loc=(0.415, AX0 + 0.08, zc))
    pieza(bis, acero, 0.003)
# tirador
tir = C.caja("tirador", (0.030, 0.045, 0.260), loc=(0.445, AX0 + 0.22, 2.30))
pieza(tir, acero, 0.003, borde=acero_ox)
# rejilla de ventilación de la puerta
for k in range(4):
    ran = C.caja("ranura_armario", (0.012, 0.46, 0.035),
                 loc=(0.440, (AX0 + AX1) / 2 + 0.14, 1.92 + 0.115 * k))
    pieza(ran, goma, b=0)
# pilotos de estado en la puerta
for k in range(3):
    led = C.cil("led_armario", 0.032, 0.020,
                loc=(0.442, AX0 + 0.30 + 0.22 * k, 2.86),
                rot=(0, math.pi / 2, 0), verts=8)
    pieza(led, cian if k != 1 else ambar, b=0)
# chapa de aviso (amarillo) abajo en la puerta
aviso = C.caja("placa_aviso", (0.014, 0.34, 0.26),
               loc=(0.440, (AX0 + AX1) / 2 + 0.10, 1.70))
pieza(aviso, amarillo, 0.003, segs=1)
for dy in (-0.13, 0.13):
    for dz in (-0.10, 0.10):
        t = C.cil("remache_aviso", 0.014, 0.010,
                  loc=(0.450, (AX0 + AX1) / 2 + 0.10 + dy, 1.70 + dz),
                  rot=(0, math.pi / 2, 0), verts=6)
        pieza(t, acero_ox, b=0)

# ================================================================ chapa alta trasera del hueco + tornillería
# franja de chapa a la derecha de la rejilla (hasta el armario no llega arriba)
tira_alta = C.caja("chapa_alta", (0.030, 0.69, 2.36), loc=(0.16, 1.595, 4.24))
pieza(tira_alta, acero_pint, 0.005, borde=acero_ox)
tira_centro = C.caja("chapa_centro", (0.030, 0.39, 2.44), loc=(0.16, -1.775, 4.20))
pieza(tira_centro, acero_pint, 0.005, borde=acero_ox)
# tornillería: siempre con chapa detrás
for (zc, ys) in ((1.34, (-1.80, -1.08, -0.36, 0.36, 1.08, 1.80)),
                 (2.62, (-1.80, -1.08, -0.36, 0.36)),
                 (5.30, (1.40, 1.78, -1.85, -1.66))):
    for y in ys:
        t = C.cil("tornillo", 0.024, 0.016, loc=(0.179, y, zc),
                  rot=(0, math.pi / 2, 0), verts=6)
        pieza(t, acero_ox, b=0)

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
