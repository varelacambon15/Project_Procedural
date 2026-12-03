"""Hall — forja digital (contenido 03/12, punto 5).

Fabricador industrial contra la pared del fondo, bajo la entreplanta: zócalo de acero, dos columnas con bandas
amarillo/negro, cámara de fabricación oscura con plato giratorio y anillo holográfico cian, campana con rejilla,
consola lateral inclinada con pantalla y depósitos de datos con franja cian. Sin luces: solo emisivos.

Coordenadas locales del puesto (juego): +X derecha, +Y arriba, +Z hacia la sala (el puesto se gira con `station`).
Juego (x, y, z) -> Blender (x, -z, y); se exporta con el frente a +X (convención GLB). Piezas que giran por código:
`mov_plato` (el plato de la cámara).
Medidas: 2,3 m de ancho, 2,35 m de alto, 0,9 m de fondo (caja de colisión 1,15 × 2,35 × 0,45 de semilados).

Ejecutar:  blender.exe -b --python forja.py
"""
import math
import os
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

ID = "forja"
C.limpiar(muestras=96)

pint = C.mat("acero_pint", 0x4b5462, rough=0.55, metal=0.30, variacion=0.10)
pint2 = C.mat("acero_pint2", 0x39404b, rough=0.60, metal=0.28)
acero = C.mat("acero", 0x8a8f94, rough=0.35, metal=0.80)
oscuro = C.mat("oscuro", 0x16191d, rough=0.65, metal=0.40)
amarillo = C.mat("amarillo", 0xc9a227, rough=0.52, metal=0.05)
negro = C.mat("negro", 0x1d1f21, rough=0.70, metal=0.10)
goma = C.mat("goma", 0x222426, rough=0.85, metal=0.0)
cian = C.mat("cian", 0x5fd7ff, rough=0.25, emit=0x5fd7ff, fuerza=3.0)
naranja = C.mat("naranja", 0xff8a2a, rough=0.30, emit=0xff8a2a, fuerza=2.2)
pantalla = C.mat("pantalla", 0x0d2a33, rough=0.20, emit=0x1f8fa8, fuerza=1.2)

objs = []


def caja(n, m, x0, x1, y0, y1, z0, z1, b=0.012, rx=0.0):
    """Caja por extremos en coordenadas locales del juego (x, altura y, z hacia la sala)."""
    o = C.caja(n, (abs(x1 - x0), abs(z1 - z0), abs(y1 - y0)), loc=((x0 + x1) / 2, -(z0 + z1) / 2, (y0 + y1) / 2), rot=(rx, 0, 0))
    C.acabar(o, m, bisel=b, segs=1, angulo=30.0) if b else C.acabar(o, m, bisel=0)
    objs.append(o)
    return o


def cil(n, m, r, h, x, y, z, eje="y", verts=16, b=0.004):
    rot = (0, 0, 0) if eje == "y" else (math.pi / 2, 0, 0)
    o = C.cil(n, r, h, loc=(x, -z, y), rot=rot, verts=verts)
    C.acabar(o, m, bisel=b, segs=1, angulo=30.0) if b else C.acabar(o, m, bisel=0)
    objs.append(o)
    return o


# ---------------------------------------------------------------- zócalo y columnas
caja("zocalo", pint2, -1.15, 1.15, 0.0, 0.14, -0.45, 0.45, b=0.02)
caja("zocalo_canto", negro, -1.12, 1.12, 0.14, 0.17, 0.30, 0.44, b=0)
for i in range(9):                                            # banda amarillo/negro del canto
    x = -1.05 + i * 0.26
    caja("banda", amarillo, x, x + 0.13, 0.145, 0.168, 0.435, 0.447, b=0)
for sx in (-1, 1):
    x0, x1 = (-1.15, -0.82) if sx < 0 else (0.82, 1.15)
    caja("columna", pint, x0, x1, 0.14, 2.20, -0.45, 0.40, b=0.02)
    caja("columna_frente", pint2, x0 + 0.04, x1 - 0.04, 0.30, 2.05, 0.40, 0.44, b=0.008)
    for k in range(5):                                        # bandas de peligro en la base de la columna
        y = 0.22 + k * 0.08
        caja("peligro", amarillo if k % 2 == 0 else negro, x0 + 0.05, x1 - 0.05, y, y + 0.08, 0.44, 0.452, b=0)
    caja("tira_luz", cian, (x0 + x1) / 2 - 0.012, (x0 + x1) / 2 + 0.012, 0.75, 1.95, 0.445, 0.455, b=0)
    for k in range(3):                                        # tornillería
        cil("perno", acero, 0.018, 0.02, (x0 + x1) / 2, 1.30 + k * 0.22, 0.455, eje="z", verts=8, b=0)

# ---------------------------------------------------------------- cámara de fabricación
caja("camara_fondo", oscuro, -0.82, 0.82, 0.14, 1.95, -0.45, -0.30, b=0)
caja("camara_suelo", pint2, -0.82, 0.82, 0.14, 0.62, -0.30, 0.42, b=0.015)
caja("camara_canto", acero, -0.80, 0.80, 0.60, 0.64, 0.30, 0.44, b=0.006)
plato = cil("plato", acero, 0.34, 0.05, 0.0, 0.665, 0.02, verts=32)
cil("plato_anillo", cian, 0.30, 0.012, 0.0, 0.695, 0.02, verts=32, b=0)
cil("plato_eje", oscuro, 0.08, 0.04, 0.0, 0.62, 0.02, verts=16)
for a in range(3):                                            # brazos del cabezal (tres patas desde la campana)
    ang = a * 2 * math.pi / 3 + math.pi / 2
    x, z = 0.48 * math.cos(ang), 0.02 + 0.30 * math.sin(ang)
    cil("guia", acero, 0.016, 1.05, x, 1.42, z, verts=10, b=0)
cil("cabezal", pint, 0.14, 0.16, 0.0, 1.62, 0.02, verts=24)
C.acabar(C.cono("boquilla", 0.07, 0.025, 0.12, loc=(0, -0.02, 1.48)), oscuro, bisel=0)
objs.append(bpy.context.active_object)
cil("boquilla_luz", naranja, 0.026, 0.02, 0.0, 1.415, 0.02, verts=12, b=0)
anillo = C.toro("anillo", 0.36, 0.014, loc=(0, -0.02, 1.05), seg=32, seg_min=6)
C.acabar(anillo, cian, bisel=0)
objs.append(anillo)

# ---------------------------------------------------------------- campana con rejilla
caja("campana", pint, -1.15, 1.15, 1.95, 2.35, -0.45, 0.46, b=0.02)
caja("campana_frente", pint2, -0.80, 0.80, 2.00, 2.30, 0.46, 0.48, b=0.006)
for i in range(12):
    x = -0.70 + i * 0.127
    caja("rejilla", oscuro, x, x + 0.06, 2.04, 2.26, 0.475, 0.49, b=0)
caja("campana_luz", naranja, -0.78, 0.78, 1.955, 1.975, 0.40, 0.44, b=0)

# ---------------------------------------------------------------- consola lateral (derecha) y depósitos (izquierda)
caja("consola_pie", pint2, 1.18, 1.55, 0.0, 0.95, -0.30, 0.20, b=0.015)
caja("consola_tapa", pint, 1.15, 1.58, 0.95, 1.02, -0.32, 0.36, b=0.01, rx=-0.0)
caja("consola_mesa", oscuro, 1.19, 1.54, 1.02, 1.05, -0.05, 0.32, b=0, rx=0.0)
caja("consola_marco", pint, 1.17, 1.56, 1.05, 1.55, -0.30, -0.22, b=0.01)
caja("consola_pantalla", pantalla, 1.20, 1.53, 1.10, 1.50, -0.22, -0.205, b=0)
for k in range(3):
    caja("tecla", goma, 1.22 + k * 0.105, 1.30 + k * 0.105, 1.05, 1.07, 0.10, 0.22, b=0.004)
for k, z in enumerate((-0.18, 0.12)):
    cil("deposito", pint2, 0.13, 0.80, -1.36, 0.40, z, verts=14)
    cil("deposito_tapa", acero, 0.14, 0.05, -1.36, 0.82, z, verts=14)
    cil("deposito_luz", cian, 0.132, 0.05, -1.36, 0.55 + k * 0.08, z, verts=20, b=0)

# ---------------------------------------------------------------- cables de la campana a la pared
for i, x in enumerate((-0.95, -0.55, 0.62)):
    pts = [(x, 0.44, 2.20), (x + 0.05, 0.47, 2.55), (x + 0.12, 0.47, 3.30)]   # (x, -z, y) en Blender
    t = C.tubo("cable", [(px, py, pz) for (px, py, pz) in pts], r=0.022 if i < 2 else 0.016)
    C.acabar(t, goma, bisel=0)
    objs.append(t)

total = sum(C.triangulos(o) for o in objs if o and o.type == "MESH")
print("TRIANGULOS", total)
C.foto(ID, az=-30.0, el=14.0, alto=0.8, ancho=0.9)
C.exportar_glb(ID, limite=3000, salida=SALIDA, giro=90.0, giratorios=["anillo", "plato"])
