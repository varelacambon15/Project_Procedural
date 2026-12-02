"""Encargo 80b — hall 6/6: contenedor de carga militar «hangar futurista usado».

Caja de 2,00 (ancho, eje Y) x 1,20 (fondo, X) x 1,20 (alto, Z), para apilarse y
esparcirse por el hall. Acero pintado gris pizarra con nervios verticales,
esquineras reforzadas con agujeros de acople, plantilla de número de unidad
(dígitos con caras planas), asas laterales plegadas y una tira emisiva de estado
diminuta (cian) en la esquina frontal. Sin texturas: desgaste con materiales.

Convenciones GLB del proyecto: metros, +X = frente (cara de la plantilla), +Y
arriba, origen en el centro de la base apoyado en el suelo, una malla por pieza,
<= 3.000 triángulos.

Ejecutar:  blender.exe -b --python contenedor_carga.py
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

ID = "contenedor_carga"
C.limpiar(muestras=96)

# ---------------------------------------------------------------- materiales
acero_pint = C.mat("acero_pint", 0x4b5462, rough=0.55, metal=0.30, variacion=0.10)
acero_pint2 = C.mat("acero_pint2", 0x414956, rough=0.60, metal=0.28)  # nervios / desgaste
acero = C.mat("acero", 0x8a8f94, rough=0.35, metal=0.80)
acero_ox = C.mat("acero_ox", 0x7b8086, rough=0.62, metal=0.75)    # bordes rozados
amarillo = C.mat("amarillo", 0xc9a227, rough=0.52, metal=0.05)
negro = C.mat("negro", 0x1d1f21, rough=0.70, metal=0.10)
cian = C.mat("cian", 0x5fd7ff, rough=0.25, emit=0x5fd7ff, fuerza=3.0)
goma = C.mat("goma", 0x14161a, rough=0.92, metal=0.0)
marfil = C.mat("marfil", 0xcfc9b8, rough=0.60, metal=0.0)         # plantilla pintada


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


# medidas: 1,20 fondo (X) x 2,00 ancho (Y) x 1,20 alto
F = 1.20
A = 2.00
H = 1.20
ZF = 0.10                       # respaldo inferior: el suelo del cajón vuela 10 cm

# ================================================================ bastidor (skid)
# dos largueros bajo el cajón + travesaños: dejan hueco para horquillas
for sy in (-1, 1):
    larg = C.caja("larguero", (F, 0.10, ZF), loc=(0, sy * (A / 2 - 0.06), ZF / 2))
    pieza(larg, acero_pint2, 0.004, borde=acero_ox)
for k in (-1, 0, 1):
    trav = C.caja("travesano", (0.08, A - 0.20, 0.06), loc=(k * 0.44, 0, 0.035))
    pieza(trav, acero_ox, 0.003)

# ================================================================ cajón
suelo = C.caja("suelo_cajon", (F - 0.04, A - 0.04, 0.030), loc=(0, 0, ZF + 0.015))
pieza(suelo, acero_pint2, 0.003, borde=acero_ox)
techo = C.caja("techo", (F + 0.02, A + 0.02, 0.035), loc=(0, 0, H - ZF / 2 + 0.012))
pieza(techo, acero_pint, 0.005, borde=acero_ox)
for sy in (-1, 1):
    pared = C.caja("pared_lateral", (F - 0.02, 0.025, H - ZF - 0.05),
                   loc=(0, sy * (A / 2 - 0.0025), ZF + (H - ZF - 0.05) / 2 + 0.015))
    pieza(pared, acero_pint, 0.004, borde=acero_ox)
trasera = C.caja("pared_trasera", (0.025, A - 0.04, H - ZF - 0.05),
                 loc=(-F / 2 + 0.010, 0, ZF + (H - ZF - 0.05) / 2 + 0.015))
pieza(trasera, acero_pint, 0.004, borde=acero_ox)
frente = C.caja("pared_frontal", (0.025, A - 0.04, H - ZF - 0.05),
                loc=(F / 2 - 0.010, 0, ZF + (H - ZF - 0.05) / 2 + 0.015))
pieza(frente, acero_pint, 0.004, borde=acero_ox)

# ================================================================ nervios verticales
# nervios en las 4 caras (chaflán fino): refuerzo visual barato
for sy in (-1, 1):
    for k in (-1, 0, 1):
        nrv = C.caja("nervio_lateral", (0.06, 0.016, H - ZF - 0.18),
                     loc=(0, sy * (A / 2 + 0.006), ZF + (H - ZF) / 2 + 0.01))
        nrv.scale = (1, 1, 1)
        nrv.location = (k * 0.40, sy * (A / 2 + 0.006), ZF + (H - ZF) / 2 + 0.01)
        pieza(nrv, acero_pint2, 0.002, borde=acero_ox)
for sx in (-1, 1):
    for k in (-1, 0, 1):
        nrv = C.caja("nervio_frontal", (0.016, 0.06, H - ZF - 0.18),
                     loc=(sx * (F / 2 + 0.006), k * 0.66, ZF + (H - ZF) / 2 + 0.01))
        pieza(nrv, acero_pint2, 0.002, borde=acero_ox)

# ================================================================ esquineras reforzadas
# los 8 cubos de esquina con agujero de acople (como contenedor ISO, más sobrio)
for sx in (-1, 1):
    for sy in (-1, 1):
        for z in (0.05, H - 0.05):
            esq = C.caja("esquinera", (0.14, 0.14, 0.10), loc=(sx * (F / 2 - 0.03),
                                                              sy * (A / 2 - 0.03), z))
            pieza(esq, acero_pint2, 0.005, borde=acero_ox)
            ag = C.cil("agujero_esquinera", 0.028, 0.030,
                       loc=(sx * (F / 2 + 0.018), sy * (A / 2 + 0.018) if z < 0.5 else sy * (A / 2 - 0.03),
                            z),
                       rot=(0, math.pi / 2, 0) if False else (math.pi / 2, 0, 0) if False else (0, math.pi / 2, 0),
                       verts=8)
            pieza(ag, negro, b=0)

# ================================================================ asas laterales
# U plegada (tubo) en cada lateral, dos por cara, metidas en chapa
for sy in (-1, 1):
    for k in (-1, 1):
        asa = C.poli("asa_lateral", [
            (-0.16, sy * (A / 2 + 0.030), 0.62 + k * 0.0),
            (0.0, sy * (A / 2 + 0.052), 0.62 + k * 0.0),
            (0.16, sy * (A / 2 + 0.030), 0.62 + k * 0.0)], r=0.014)
        pieza(asa, acero_ox, split=0)
        for dx in (-0.16, 0.16):
            pie = C.caja("pie_asa", (0.030, 0.040, 0.055),
                         loc=(dx, sy * (A / 2 + 0.012), 0.62 + k * 0.0 - 0.028))
            pieza(pie, acero_ox, 0.002)

# ================================================================ tapa de cierre superior
# marco del canto del techo (refuerzo perimetral visible desde arriba)
for sy in (-1, 1):
    cant = C.caja("canto_techo", (F + 0.02, 0.030, 0.045),
                  loc=(0, sy * (A / 2 + 0.005), H - 0.02))
    pieza(cant, acero_pint2, 0.003, borde=acero_ox)
for sx in (-1, 1):
    cant = C.caja("canto_techo", (0.030, A + 0.02, 0.045),
                  loc=(sx * (F / 2 + 0.005), 0, H - 0.02))
    pieza(cant, acero_pint2, 0.003, borde=acero_ox)

# ================================================================ plantilla de número
# "07" pintado sobre la cara frontal (caras planas ligeramente salientes)
cara = F / 2 + 0.003
AL, AN = 0.22, 0.14             # alto y ancho del dígito
E = 0.035                       # grosor de trazo
z0 = 0.62                       # base del dígito


def digito(nombre, x0, forma):
    caras = []
    for pol in forma:
        caras.append([(x0, cara + 0.0015 * (i % 1), 0) for i, (x0_, _) in enumerate(pol)])
    return caras


def pintar(nombre, x0, trazos):
    """Trazos horizontales/verticales como cajas planas de marfil."""
    for j, (dx, dz, w, h) in enumerate(trazos):
        t = C.caja("plantilla_" + nombre, (0.004, w, h),
                   loc=(F / 2 + 0.002, x0 + dx, z0 + dz))
        pieza(t, marfil, b=0, split=0)


# "0": marco rectangular con hueco
pintar("cero", -0.34, [
    (0.0, 0.11, AN, E), (0.0, -0.11, AN, E),
    (-AN / 2 + E / 2, 0.0, E, 0.22 - E), (AN / 2 - E / 2, 0.0, E, 0.22 - E)])
# "7": techo + diagonal
pintar("siete", 0.30, [
    (0.0, 0.11, AN, E),
    (AN / 2 - E * 0.9, -0.02, E * 0.9, 0.16),
    (AN / 4, -0.045, 0.055, E)])

# rótulo de texto de identificación: placa con marco sobre el lateral derecho
placa = C.caja("placa_ident", (0.005, 0.46, 0.11), loc=(-F / 2 - 0.004, 0.35, 0.78))
pieza(placa, amarillo, 0.0015, segs=1)
for sx in (-1, 1):
    for dz in (-0.045, 0.045):
        torn = C.cil("tornillo_placa", 0.008, 0.008,
                     loc=(-F / 2 - 0.008, 0.35 + sx * 0.20, 0.78 + dz),
                     rot=(0, math.pi / 2, 0), verts=6)
        pieza(torn, acero_ox, b=0)
# banda diagonal de peligro corta bajo la placa
bd = C.caja("banda_peligro", (0.004, 0.30, 0.05), loc=(-F / 2 - 0.003, -0.42, 0.78))
pieza(bd, amarillo, 0.001, segs=1)
bd2 = C.caja("banda_peligro", (0.004, 0.05, 0.05), loc=(-F / 2 - 0.003, -0.52, 0.78))
pieza(bd2, negro, 0.001, segs=1)

# ================================================================ tira emisiva de estado
# pequeña ventana cian en la esquina frontal superior
marco_t = C.caja("marco_estado", (0.030, 0.070, 0.030), loc=(F / 2 + 0.010, 0.72, H - 0.10))
pieza(marco_t, acero_ox, 0.002)
led = C.caja("tira_estado", (0.010, 0.044, 0.014), loc=(F / 2 + 0.026, 0.72, H - 0.10))
pieza(led, cian, b=0.0015, split=0)

# ================================================================ desgaste
# golpes de carga en cantos (chapa desnuda)
for (gx, gy) in ((0.58, 0.90), (0.58, -0.95), (-0.55, 0.92)):
    golpe = C.caja("golpe_carga", (0.10, 0.06, 0.006),
                   loc=(gx, gy, 0.48), rot=(0, 0, math.radians(18)))
    pieza(golpe, acero_ox, b=0, split=0)
# manchas de óxido en la base de un lateral
for (mx, my, dx, dy) in ((-0.30, -1.006, 0.42, 0.10), (0.15, -1.006, 0.26, 0.07)):
    m = C.caja("mancha_oxido", (dx, 0.004, dy), loc=(mx, my, 0.30))
    pieza(m, acero_ox, b=0, split=0)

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


def luz_frente(nombre, loc, energia, tam, color, objetivo=(0, 0, 0.6)):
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
luz_frente("clave_frente", (6.0, -5.0, 3.0), 9000, 5.0, (1.0, 0.96, 0.90))
luz_frente("relleno_lado", (-5.0, -6.0, 1.6), 3500, 5.0, (0.78, 0.86, 1.0))

C.foto(ID, az=34.0, el=16.0, alto=0.88, ancho=0.92)
C.exportar_glb(ID, limite=3000, salida=SALIDA)
