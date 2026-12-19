"""Modelo `healgen`: generador de vida de suelo con columna, tres cápsulas y núcleo.

Base circular con patas, columna central con anillos, tres cápsulas emisivas
alrededor y cabezal con núcleo verde `mov_nucleo`. Se apoya en z=0.

Uso:
    blender -b --python tools/blender/equipo/healgen.py
    blender -b --python tools/blender/equipo/healgen.py -- --foto
"""
import math
import os
import sys

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import _comun as C  # noqa: E402

if getattr(C, "VERSION", "") != "r1":
    raise SystemExit("_comun.py no es el esperado")

ID = "healgen"
ACENTO = 0x7aff6a


def pieza(o, m, b=0.0028, **kw):
    return C.acabar(o, m, bisel=b, segs=1, **kw)


C.limpiar(muestras=32)

pintura = C.mat("pintura", 0x263029, rough=0.45, metal=0.30, variacion=0.10, barniz=0.15)
pintura2 = C.mat("pintura2", 0x3a4a40, rough=0.38, metal=0.35, variacion=0.10)
claro = C.mat("claro", 0x8b95a1, rough=0.28, metal=0.95)
verde = C.mat("verde", 0x2f9e4a, rough=0.34, metal=0.20, variacion=0.06, barniz=0.4)
luz = C.mat("luz", ACENTO, rough=0.30, metal=0.10, emit=0x5aff4a, fuerza=3.2)
goma = C.mat("goma", 0x0b0d0f, rough=0.92, metal=0.0)

# ---------------------------------------------------------------- base
pieza(C.cil("base", 0.235, 0.060, loc=(0, 0, 0.030), verts=24), pintura, 0.005, borde=claro)
C.acabar(C.cil("banda", 0.238, 0.016, loc=(0, 0, 0.042), verts=24), verde, bisel=0.0)
for x, y, a in C.en_circulo(3, 0.200, math.pi / 2):
    C.acabar(C.cil("pie", 0.045, 0.022, loc=(x, y, 0.011), verts=10), goma, bisel=0.0)
pieza(C.cil("tapa", 0.180, 0.026, loc=(0, 0, 0.074), verts=20), pintura2, 0.003, borde=claro)
for x, y, a in C.en_circulo(4, 0.155, math.pi / 4):
    C.acabar(C.cil("tornillo_base", 0.008, 0.007, loc=(x, y, 0.088), verts=6), claro, bisel=0.0)

# ---------------------------------------------------------------- columna
pieza(C.cil("collar", 0.085, 0.046, loc=(0, 0, 0.110), verts=20), pintura, 0.004, borde=claro)
pieza(C.cil("poste", 0.048, 0.330, loc=(0, 0, 0.295), verts=16), pintura2, 0.003)
C.acabar(C.toro("aro_poste", 0.054, 0.006, loc=(0, 0, 0.235), seg=16, seg_min=5), claro, bisel=0.0)
C.acabar(C.toro("aro_luz", 0.054, 0.0055, loc=(0, 0, 0.185), seg=16, seg_min=5), luz, bisel=0.0, split=0)
C.acabar(C.cil("banda_poste", 0.050, 0.022, loc=(0, 0, 0.285), verts=16), verde, bisel=0.0)

# ---------------------------------------------------------------- tres cápsulas alrededor
for x, y, a in C.en_circulo(3, 0.150, math.pi / 2):
    C.acabar(C.cil("capsula", 0.036, 0.190, loc=(x, y, 0.305), verts=12), pintura2, bisel=0.0)
    C.acabar(C.cil("capsula_luz", 0.039, 0.075, loc=(x, y, 0.305), verts=12), luz, bisel=0.0, split=0)
    C.acabar(C.cil("capsula_tapa", 0.041, 0.022, loc=(x, y, 0.207), verts=12), claro, bisel=0.0)
    C.acabar(C.cil("capsula_tapa", 0.041, 0.022, loc=(x, y, 0.403), verts=12), claro, bisel=0.0)
    brazo = C.caja("soporte", (0.070, 0.022, 0.020),
                   loc=(0.105 * math.cos(a), 0.105 * math.sin(a), 0.255), rot=(0, 0, a))
    C.acabar(brazo, pintura, bisel=0.0)

# ---------------------------------------------------------------- cabezal y núcleo
pieza(C.cil("cabezal", 0.090, 0.042, loc=(0, 0, 0.482), verts=20), pintura, 0.004, borde=claro)
C.acabar(C.toro("aro_emisor", 0.092, 0.010, loc=(0, 0, 0.505), seg=18, seg_min=4), claro, bisel=0.0)
C.acabar(C.esfera("mov_nucleo", 0.058, loc=(0, 0, 0.548), seg=14, anillos=7), luz, bisel=0.0, split=0)
C.acabar(C.toro("jaula", 0.078, 0.006, loc=(0, 0, 0.548), rot=(math.radians(32), 0, 0), seg=16, seg_min=4), claro, bisel=0.0)
for a in (math.radians(90), math.radians(210), math.radians(330)):
    garra = C.caja("garra", (0.018, 0.018, 0.060),
                   loc=(0.074 * math.cos(a), 0.074 * math.sin(a), 0.530), rot=(0, 0, a))
    C.acabar(garra, pintura2, bisel=0.0)

# antena con punta emisiva
C.acabar(C.cil("antena_base", 0.014, 0.040, loc=(0.072, 0.046, 0.535), verts=10), claro, bisel=0.0)
C.acabar(C.cil("antena", 0.0055, 0.145, loc=(0.072, 0.046, 0.6275), verts=8), claro, bisel=0.0)
C.acabar(C.esfera("antena_punta", 0.013, loc=(0.072, 0.046, 0.705), seg=10, anillos=5), luz, bisel=0.0, split=0)

if "--foto" in sys.argv:
    C.foto(ID, alto=0.85)

C.exportar_glb(ID, giro=0.0, limite=3000,
               salida=os.path.join(C.RAIZ, "assets", "equipo3d"),
               moviles={"mov_nucleo": (0.0, 0.0, 0.548)})
print("[healgen] OK")
