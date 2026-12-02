"""Encargo 80b — hall 5/6: módulo de suelo «hangar militar futurista usado».

Placa de 4,00 x 4,00 m y 0,05 m de grosor pensada para teselar el hall (48 x 28 m).
Losas de hormigón con juntas, franja de seguridad amarillo/negro en un borde
(girándola se reparte por el suelo), tapa de registro metálica y manchas de aceite
como caras oscuras (sin texturas: caras aparte con tono distinto).

Convenciones GLB del proyecto: metros, +X = frente, +Y arriba en el GLB (el
exportador pasa de Z-up), origen en el suelo (x=y=0, base apoyada en z=0), una
malla por pieza, <= 3.000 triángulos. Cantos planos en x=+-2.00 e y=+-2.00:
módulos adyacentes casan sin solape ni hueco (toda la geometría respeta el cajón).

Ejecutar:  blender.exe -b --python suelo_modulo.py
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

ID = "suelo_modulo"
C.limpiar(muestras=96)

# ---------------------------------------------------------------- materiales
hormigon = C.mat("hormigon", 0x6b6e70, rough=0.90, metal=0.0, variacion=0.10)
hormigon2 = C.mat("hormigon2", 0x5a5d5f, rough=0.92, metal=0.0)   # juntas / desgaste
aceite = C.mat("aceite", 0x33363a, rough=0.38, metal=0.0)         # manchas de aceite
acero = C.mat("acero", 0x8a8f94, rough=0.35, metal=0.80)
acero_ox = C.mat("acero_ox", 0x7b8086, rough=0.62, metal=0.75)    # bordes rozados
acero_osc = C.mat("acero_osc", 0x565b60, rough=0.55, metal=0.70)
amarillo = C.mat("amarillo", 0xc9a227, rough=0.52, metal=0.05)
negro = C.mat("negro", 0x1d1f21, rough=0.70, metal=0.10)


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


# medidas: 4,00 x 4,00 m, 0,05 de grosor
S = 4.00
G = 0.05
MIT = S / 2

# ================================================================ placa de hormigón
# una sola pieza con bisel: el grosor completo apoyado en z=0
placa = C.caja("placa", (S, S, G), loc=(0, 0, G / 2))
pieza(placa, hormigon, 0.006, borde=hormigon2)

# ================================================================ juntas de losas
# losas de 2 x 2 m: juntas hundidas en cruz (retalladas 2 mm bajo la cara vista)
for k in (-1, 0, 1):
    for eje in (0, 1):
        if eje == 0:
            j = C.caja("junta_losa", (0.018, S - 0.10, 0.012), loc=(k * 2.0, 0, G - 0.004))
        else:
            j = C.caja("junta_losa", (S - 0.10, 0.018, 0.012), loc=(0, k * 2.0, G - 0.004))
        pieza(j, hormigon2, b=0)

# micro-desnivel: una losa con la cara un pelo más alta (parche de reparación)
parche = C.caja("parche_reparacion", (1.86, 1.10, 0.014), loc=(1.02, 1.42, G - 0.001))
pieza(parche, hormigon2, 0.002, borde=acero_ox)

# ================================================================ banda de seguridad
# franja amarillo/negro a 45° a lo largo del borde y=-2.00 (se puede girar al montar)
BW = 0.30                      # ancho de la franja
y0 = -MIT + 0.004              # pegada al canto (2 mm de margen para el bisel)
yb = y0 + BW / 2
base = [(-MIT + 0.004, y0), (MIT - 0.004, y0), (MIT - 0.004, y0 + BW), (-MIT + 0.004, y0 + BW)]
malla_caras("banda_base", [[(x, y, G + 0.0015) for (x, y) in base]], amarillo)

d = BW * 1.35                  # flanco inclinado (aparece a ~45° con ancho 0.30)
ancho = BW * 0.72
paso = BW * 1.55
caras = []
xc = -MIT - ancho - d
while xc < MIT + ancho:
    pol = [(xc, y0), (xc + ancho, y0), (xc + ancho + d, y0 + BW), (xc + d, y0 + BW)]

    def recortar(pol, lim, derecha):
        out = []
        for i in range(len(pol)):
            a, b = pol[i], pol[(i + 1) % len(pol)]
            da = a[0] <= lim if derecha else a[0] >= lim
            db = b[0] <= lim if derecha else b[0] >= lim
            if da:
                out.append(a)
            if da != db:
                t = (lim - a[0]) / (b[0] - a[0])
                out.append((lim, a[1] + t * (b[1] - a[1])))
        return out

    pol = recortar(pol, -MIT + 0.004, False)
    pol = recortar(pol, MIT - 0.004, True)
    limpio = []
    for p in pol:
        if not limpio or abs(p[0] - limpio[-1][0]) > 1e-6 or abs(p[1] - limpio[-1][1]) > 1e-6:
            limpio.append(p)
    if len(limpio) >= 3:
        caras.append([(p[0], p[1], G + 0.0030) for p in limpio])
    xc += paso
malla_caras("banda_negra", caras, negro)

# ================================================================ tapa de registro
# placa metálica empotrada en una losa, con marco, anilla y tornillería
TX, TY = 0.62, 0.62            # tapa cuadrada
cx, cy = -0.92, 0.98
ZT = G - 0.008                 # cara de la tapa un pelo bajo la del hormigón
marco = C.caja("marco_registro", (TX + 0.10, TY + 0.10, 0.052), loc=(cx, cy, ZT - 0.018))
pieza(marco, acero_osc, 0.004, borde=acero_ox)
tapa = C.caja("tapa_registro", (TX, TY, 0.030), loc=(cx, cy, ZT - 0.006))
pieza(tapa, acero, 0.003, borde=acero_ox)
# nervios antideslizantes de la tapa
for k in range(5):
    nrv = C.caja("nervio_tapa", (TX - 0.06, 0.028, 0.006),
                 loc=(cx, cy - 0.24 + 0.12 * k, ZT + 0.012))
    pieza(nrv, acero_ox, b=0)
# anilla de izado (toro medio, medio hundida en la tapa)
anilla = C.toro("anilla_registro", 0.055, 0.010, loc=(cx, cy, ZT + 0.012), seg=20, seg_min=8)
pieza(anilla, acero_ox, b=0.001, segs=1)
for sx in (-1, 1):
    for sy in (-1, 1):
        torn = C.cil("tornillo_tapa", 0.016, 0.010,
                     loc=(cx + sx * (TX / 2 - 0.03), cy + sy * (TY / 2 - 0.03), ZT + 0.013),
                     verts=6)
        pieza(torn, acero_ox, b=0)

# ================================================================ desgaste y manchas
# manchas de aceite: caras planas oscuras apenas sobre el hormigón (2 mm de retranqueo)
# (retiradas 03/12: rectángulos girados y brillantes que parecían espejos, no manchas)

# rozaduras de borde (chapa desnuda en las esquinas de paso de vehículos)
for (rx, ry) in ((-MIT + 0.30, -MIT + 0.02), (MIT - 0.42, -MIT + 0.02)):
    roz = C.caja("rozadura_borde", (0.34, 0.05, 0.0028), loc=(rx, ry, G + 0.0012))
    pieza(roz, acero_ox, b=0, split=0)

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


def luz_frente(nombre, loc, energia, tam, color, objetivo=(0, 0, 0.05)):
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
luz_frente("clave_frente", (5.0, -6.0, 4.5), 9000, 6.0, (1.0, 0.96, 0.90))
luz_frente("relleno_lado", (-6.0, -3.0, 2.5), 3500, 6.0, (0.78, 0.86, 1.0))

C.foto(ID, az=38.0, el=32.0, alto=0.90, ancho=0.93)
C.exportar_glb(ID, limite=3000, salida=SALIDA)
