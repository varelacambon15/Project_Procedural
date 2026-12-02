"""Encargo 80b — hall 3/6: pilar de acero en H del hangar.

Perfil H de 0,60 x 0,60 x 7,50 m: dos cordones (0,60 fondo x 0,14 ancho) con el
alma entre ellos (el frontal mira a +X y deja leer la H), placa base atornillada,
banda de seguridad amarillo/negro en las esquinas inferiores hasta 1,5 m y tira
emisiva vertical fina en el alma.

Convenciones GLB: metros, +X = cara visible, +Y arriba, origen en el suelo,
una malla por pieza, <= 3.000 triángulos.

Ejecutar:  blender.exe -b --python pilar_hangar.py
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

ID = "pilar_hangar"
C.limpiar(muestras=96)

# ---------------------------------------------------------------- materiales
acero_pint = C.mat("acero_pint", 0x4b5462, rough=0.55, metal=0.30, variacion=0.10)
acero_pint2 = C.mat("acero_pint2", 0x414956, rough=0.60, metal=0.28)
acero = C.mat("acero", 0x8a8f94, rough=0.35, metal=0.80)
acero_ox = C.mat("acero_ox", 0x7b8086, rough=0.62, metal=0.75)
amarillo = C.mat("amarillo", 0xc9a227, rough=0.52, metal=0.05)
negro = C.mat("negro", 0x1d1f21, rough=0.70, metal=0.10)
cian = C.mat("cian", 0x5fd7ff, rough=0.25, emit=0x5fd7ff, fuerza=3.0)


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
    """Crea UNA malla con caras planas (2 triángulos por cara).

    `normal`: dirección de salida deseada; si una cara apunta al revés, se invierte
    su recorrido (las caras planas deben mirar hacia el jugador).
    """
    verts, faces = [], []
    for cara in caras:
        if normal is not None and len(cara) >= 3:
            # Newell: normal de salida del polígono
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
    """Recorta un polígono (y,z) con la vertical y=limite (Sutherland-Hodgman)."""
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
    """Banda a 45° sobre un plano de eje `eje` ('x' o 'y') en el signo dado, 2 tri/caras.

    `plano` es la constante de ese eje. La base amarilla va en el plano; los
    paralelogramos negros se separan 2 mm hacia fuera (signo hacia el pasillo).
    El recorrido de las caras queda orientado hacia `signo` (normales al exterior).
    """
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
    d, ancho, paso = z1 - z0, 0.16, 0.26
    caras, yc = [], y0 - ancho - d
    while yc < y1 + ancho:
        pol = [(yc, z0), (yc + ancho, z0), (yc + ancho + d, z1), (yc + d, z1)]
        pol = recortar_y(pol, y0, False)
        if pol:
            pol = recortar_y(pol, y1, True)
        if len(pol) >= 3:
            caras.append(montar(pol, off))
        yc += paso
    malla_caras(prefijo + "_base", [montar(base)], amarillo, normal)
    malla_caras(prefijo + "_negra", caras, negro, normal)


# medidas: sección 0,60 x 0,60, alto 7,50
H = 7.50
FL_X, FL_Y = 0.60, 0.14          # cordón: fondo (X) x ancho (Y)
AL_X, AL_Y = 0.36, 0.10          # alma: fondo x espesor

# ================================================================ perfil H
for sy in (-1, 1):
    cordon = C.caja("cordon", (FL_X, FL_Y, H), loc=(0, sy * 0.23, H / 2))
    pieza(cordon, acero_pint, 0.010, borde=acero_ox)
alma = C.caja("alma", (AL_X, AL_Y, H), loc=(0, 0, H / 2))
pieza(alma, acero_pint2, 0.006, borde=acero_ox)

# ================================================================ placa base atornillada
placa = C.caja("placa_base", (0.84, 0.84, 0.05), loc=(0, 0, 0.025))
pieza(placa, acero, 0.008, borde=acero_ox)
for sx in (-1, 1):
    for sy in (-1, 1):
        perno = C.cil("perno_base", 0.045, 0.055, loc=(sx * 0.33, sy * 0.33, 0.052),
                      verts=8)
        pieza(perno, acero_ox, b=0.004, segs=1)
        tuerca = C.cil("tuerca_base", 0.034, 0.030, loc=(sx * 0.33, sy * 0.33, 0.090),
                       verts=6)
        pieza(tuerca, acero_ox, b=0)
# nervios de refuerzo entre placa y cordones
for sy in (-1, 1):
    for sx in (-1, 1):
        nervio = C.caja("nervio_base", (0.24, 0.030, 0.30),
                        loc=(sx * 0.16, sy * 0.28, 0.20))
        pieza(nervio, acero_pint2, 0.004, borde=acero_ox)

# ================================================================ banda de seguridad hasta 1,5 m
# cara frontal de cada cordón (plano X=0,30) y caras laterales (Y=+-0,30)
for sy in (-1, 1):
    banda_seg(min(sy * 0.16, sy * 0.30), max(sy * 0.16, sy * 0.30), 1.06, 1.50,
              0.302, 'x', 1, prefijo="banda_frontal")
for sx in (-1, 1):
    banda_seg(-0.30, 0.30, 1.06, 1.50,
              sx * 0.302, 'y', sx, prefijo="banda_lateral")

# ================================================================ cinturón de arriostramiento
# abraza los cordones en las 4 caras: nada sobre el hueco de la H
for zc in (3.40, 5.60):
    for (dim, loc) in (((0.68, 0.040, 0.070), (0.0, -0.32, zc)),
                       ((0.68, 0.040, 0.070), (0.0, 0.32, zc)),
                       ((0.040, 0.66, 0.070), (-0.32, 0.0, zc)),
                       ((0.040, 0.66, 0.070), (0.32, 0.0, zc))):
        cint = C.caja("cinturon", dim, loc=loc)
        pieza(cint, acero_ox, 0.004)

# ================================================================ tira emisiva vertical (alma)
tira = C.caja("tira_vertical", (0.030, 0.034, 4.90), loc=(0.195, 0.0, 4.55))
pieza(tira, cian, b=0.003, split=0)
for zc in (2.15, 6.95):
    tope = C.caja("tope_tira", (0.036, 0.060, 0.045), loc=(0.195, 0.0, zc))
    pieza(tope, acero_ox, 0.003)

# ================================================================ remate superior
remate = C.caja("remate", (0.66, 0.66, 0.045), loc=(0, 0, H - 0.022))
pieza(remate, acero, 0.006, borde=acero_ox)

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

C.foto(ID, az=34.0, el=8.0, alto=0.90, ancho=0.72)
C.exportar_glb(ID, limite=3000, salida=SALIDA)
