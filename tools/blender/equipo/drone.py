"""Modelo `drone`: dron de escolta compacto en manta con dos conductos y rotores.

Silueta de manta (~0.59 m de ancho, 0.21 m de alto): fuselaje central con morro,
dos conductos laterales con rotores `mov_rotor_l` / `mov_rotor_r`, torreta-lente
frontal `mov_torreta` (el juego la gira hacia el objetivo), franja y antena.
3 materiales Principled sin texturas, 6 mallas y <= 1.200 triangulos.

Uso:
    blender -b --python tools/blender/equipo/drone.py
    blender -b --python tools/blender/equipo/drone.py -- --foto
"""
import math
import os
import sys

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import _comun as C  # noqa: E402

if getattr(C, "VERSION", "") != "r1":
    raise SystemExit("_comun.py no es el esperado")

ID = "drone"
ACENTO = 0x7fe0a0
DX = 0.205          # centro de los conductos (eje X)
ZD = 0.158          # altura del plano de los conductos
ZR = 0.163          # plano de los rotores


def pieza(o, m, b=0.0025, **kw):
    return C.acabar(o, m, bisel=b, segs=1, **kw)


def _unir(nombre, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    unido = bpy.context.active_object
    unido.name = nombre
    unido.data.name = nombre
    return unido


C.limpiar(muestras=32)

pintura = C.mat("pintura", 0x283038, rough=0.42, metal=0.38, variacion=0.10, barniz=0.2)
metal = C.mat("metal", 0x9aa6b2, rough=0.28, metal=0.95)
luz = C.mat("luz", ACENTO, rough=0.30, metal=0.1, emit=0x5fe08a, fuerza=3.0)

# ---------------------------------------------------------------- cuerpo (se une en `cuerpo`)
cuerpo = []
cuerpo.append(pieza(C.caja("casco", (0.200, 0.320, 0.075), loc=(0, 0, 0.150)), pintura, 0.005))
cuerpo.append(pieza(C.caja("morro", (0.130, 0.100, 0.055), loc=(0, -0.195, 0.145)), pintura, 0.004))
# lomo, panza, brazos hacia los conductos y aleta (sin bisel: presupuesto de 1.200 tris)
cuerpo.append(C.acabar(C.caja("lomo", (0.090, 0.180, 0.025), loc=(0, 0.015, 0.193)), pintura, bisel=0.0))
cuerpo.append(C.acabar(C.caja("panza", (0.110, 0.160, 0.028), loc=(0, 0.010, 0.105)), pintura, bisel=0.0))
for sx in (-0.135, 0.135):
    cuerpo.append(C.acabar(C.caja("brazo", (0.150, 0.065, 0.026), loc=(sx, 0.0, 0.150)), pintura, bisel=0.0))
cuerpo.append(C.acabar(C.caja("aleta", (0.014, 0.075, 0.055), loc=(0, 0.155, 0.205)), pintura, bisel=0.0))
cuerpo.append(C.acabar(C.caja("franja_luz", (0.030, 0.110, 0.005), loc=(0, 0.020, 0.208)), luz, bisel=0.0, split=0))
# antena corta con punta emisiva
cuerpo.append(C.acabar(C.cil("antena", 0.0045, 0.085, loc=(0.055, 0.115, 0.245), verts=8), metal, bisel=0.0))
cuerpo.append(C.acabar(C.esfera("antena_punta", 0.009, loc=(0.055, 0.115, 0.291), seg=10, anillos=5), luz, bisel=0.0, split=0))
_unir("cuerpo", cuerpo)

# ---------------------------------------------------------------- conductos laterales (2 mallas)
for sx, nombre in ((DX, "conducto_l"), (-DX, "conducto_r")):
    C.acabar(C.toro(nombre, 0.070, 0.018, loc=(sx, 0.0, ZD), seg=18, seg_min=5), pintura, bisel=0.0)

# ---------------------------------------------------------------- rotores (piezas móviles)
for sx, nombre in ((DX, "mov_rotor_l"), (-DX, "mov_rotor_r")):
    piezas = []
    piezas.append(C.acabar(C.cil("buje", 0.024, 0.016, loc=(sx, 0.0, ZR), verts=10), metal, bisel=0.0))
    piezas.append(C.acabar(C.caja("pala_a", (0.125, 0.020, 0.005), loc=(sx, 0.0, ZR)), metal, bisel=0.0))
    piezas.append(C.acabar(C.caja("pala_b", (0.020, 0.125, 0.005), loc=(sx, 0.0, ZR)), metal, bisel=0.0))
    _unir(nombre, piezas)

# ---------------------------------------------------------------- torreta-lente frontal (pieza móvil)
piezas = []
piezas.append(pieza(C.cil("alojamiento", 0.038, 0.050, loc=(0, -0.205, 0.135), rot=(math.pi / 2, 0, 0), verts=12), pintura, 0.003))
piezas.append(C.acabar(C.esfera("lente", 0.028, loc=(0, -0.234, 0.135), seg=12, anillos=6), luz, bisel=0.0, split=0))
_unir("mov_torreta", piezas)

if "--foto" in sys.argv:
    C.foto(ID, alto=0.80)

# Origen en el centro de la caja (vuela a la altura del pivote del gadget).
# El morro se construyó hacia -Y; giro=90 lo deja mirando a +X.
C.exportar_glb(ID, giro=90.0, centro=True, limite=1200,
               salida=os.path.join(C.RAIZ, "assets", "equipo3d"),
               moviles={"mov_rotor_l": (DX, 0.0, ZR),
                        "mov_rotor_r": (-DX, 0.0, ZR),
                        "mov_torreta": (0.0, -0.205, 0.135)})
print("[drone] OK")
