"""Modelo `dampener`: amortiguador de área con base octogonal, pistones y anillo giroscópico.

Plataforma pesada con cuatro pistones hidráulicos alrededor de un tambor central
con bandas emisivas azules, cúpula y anillo inclinado `mov_anillo`. Se apoya en z=0.

Uso:
    blender -b --python tools/blender/equipo/dampener.py
    blender -b --python tools/blender/equipo/dampener.py -- --foto
"""
import math
import os
import sys

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import _comun as C  # noqa: E402

if getattr(C, "VERSION", "") != "r1":
    raise SystemExit("_comun.py no es el esperado")

ID = "dampener"
ACENTO = 0x88b8ff


def pieza(o, m, b=0.0028, **kw):
    return C.acabar(o, m, bisel=b, segs=1, **kw)


C.limpiar(muestras=32)

pintura = C.mat("pintura", 0x252c36, rough=0.44, metal=0.35, variacion=0.10, barniz=0.20)
pintura2 = C.mat("pintura2", 0x3a4654, rough=0.38, metal=0.40, variacion=0.10)
claro = C.mat("claro", 0x8b95a1, rough=0.28, metal=0.95)
azul = C.mat("azul", 0x3f6fb0, rough=0.32, metal=0.25, variacion=0.06, barniz=0.4)
luz = C.mat("luz", ACENTO, rough=0.30, metal=0.10, emit=0x5a9cff, fuerza=3.0)
oscuro = C.mat("oscuro", 0x0e1116, rough=0.70, metal=0.20)

G = math.radians(22.5)

# ---------------------------------------------------------------- base octogonal
pieza(C.cil("base", 0.270, 0.070, loc=(0, 0, 0.035), verts=8, rot=(0, 0, G)), pintura, 0.006, borde=claro)
C.acabar(C.cil("banda", 0.273, 0.018, loc=(0, 0, 0.042), verts=8, rot=(0, 0, G)), azul, bisel=0.0)
for x, y, a in C.en_circulo(4, 0.225, math.pi / 4):
    C.acabar(C.cil("pie", 0.052, 0.026, loc=(x, y, 0.013), verts=10), oscuro, bisel=0.0)
pieza(C.cil("placa", 0.210, 0.024, loc=(0, 0, 0.082), verts=20), pintura2, 0.003)
for x, y, a in C.en_circulo(4, 0.175, math.pi / 4):
    C.acabar(C.cil("tornillo_placa", 0.008, 0.008, loc=(x, y, 0.096), verts=6), claro, bisel=0.0)

# ---------------------------------------------------------------- zócalo y tambor central
pieza(C.cil("zocalo", 0.130, 0.030, loc=(0, 0, 0.105), verts=20), pintura, 0.003, borde=claro)
pieza(C.cil("cuerpo", 0.100, 0.200, loc=(0, 0, 0.200), verts=20), pintura, 0.005, borde=claro)
for zz in (0.145, 0.200, 0.255):
    C.acabar(C.cil("banda_luz", 0.103, 0.018, loc=(0, 0, zz), verts=20), luz, bisel=0.0, split=0)
pieza(C.cil("tapa", 0.125, 0.040, loc=(0, 0, 0.355), verts=20), pintura2, 0.004, borde=claro)
C.acabar(C.esfera("cupula", 0.080, loc=(0, 0, 0.385), seg=12, anillos=6), pintura2, bisel=0.0, split=0)
C.acabar(C.toro("aro_emisor", 0.092, 0.008, loc=(0, 0, 0.388), seg=16, seg_min=5), luz, bisel=0.0, split=0)
C.acabar(C.esfera("nucleo", 0.030, loc=(0, 0, 0.452), seg=10, anillos=5), luz, bisel=0.0, split=0)

# ---------------------------------------------------------------- cuatro pistones
for x, y, a in C.en_circulo(4, 0.160, math.pi / 4):
    pieza(C.cil("piston_funda", 0.032, 0.150, loc=(x, y, 0.185), verts=12), pintura2, 0.003)
    C.acabar(C.cil("piston_vastago", 0.017, 0.130, loc=(x, y, 0.300), verts=10), claro, bisel=0.0)
    C.acabar(C.cil("piston_tapa", 0.040, 0.026, loc=(x, y, 0.372), verts=12), pintura, bisel=0.0)
    C.acabar(C.cil("piston_banda", 0.034, 0.014, loc=(x, y, 0.135), verts=12), azul, bisel=0.0)

# ---------------------------------------------------------------- anillo giroscópico móvil y antena
C.acabar(C.toro("mov_anillo", 0.150, 0.010, loc=(0, 0, 0.300), rot=(math.radians(24), 0, 0), seg=20, seg_min=5), luz, bisel=0.0, split=0)
C.acabar(C.cil("antena", 0.005, 0.110, loc=(0.095, 0.035, 0.430), verts=8), claro, bisel=0.0)
C.acabar(C.esfera("antena_punta", 0.010, loc=(0.095, 0.035, 0.490), seg=10, anillos=5), luz, bisel=0.0, split=0)

if "--foto" in sys.argv:
    C.foto(ID, alto=0.82)

C.exportar_glb(ID, giro=0.0, limite=3000,
               salida=os.path.join(C.RAIZ, "assets", "equipo3d"),
               moviles={"mov_anillo": (0.0, 0.0, 0.300)})
print("[dampener] OK")
