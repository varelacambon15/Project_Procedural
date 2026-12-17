"""Modelo `suppress`: torreta de supresión con base de cuatro contrapesos y triple cañón.

Base baja con cuatro patas estabilizadoras, columna con banda ámbar, cabeza
blindada con tambor de munición lateral, sensor frontal y tres cañones
(`mov_canones`, hijo de `mov_torreta`). Se apoya en z=0 y mira a +X tras el giro.

Uso:
    blender -b --python tools/blender/equipo/suppress.py
    blender -b --python tools/blender/equipo/suppress.py -- --foto
"""
import math
import os
import re
import sys

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import _comun as C  # noqa: E402

if getattr(C, "VERSION", "") != "r1":
    raise SystemExit("_comun.py no es el esperado")

ID = "suppress"
ACENTO = 0xffc040


def pieza(o, m, b=0.0028, **kw):
    return C.acabar(o, m, bisel=b, segs=1, **kw)


C.limpiar(muestras=32)

pintura = C.mat("pintura", 0x262b33, rough=0.42, metal=0.30, variacion=0.12, barniz=0.20)
pintura2 = C.mat("pintura2", 0x39414c, rough=0.36, metal=0.35, variacion=0.12)
ambar = C.mat("ambar", ACENTO, rough=0.32, metal=0.20, variacion=0.08, barniz=0.5)
oscuro = C.mat("oscuro", 0x14161a, rough=0.62, metal=0.20)
claro = C.mat("claro", 0x8b95a1, rough=0.30, metal=0.90)
goma = C.mat("goma", 0x101216, rough=0.92, metal=0.0)
luz = C.mat("luz", ACENTO, rough=0.35, emit=0xff9c10, fuerza=2.4)

# ---------------------------------------------------------------- base de cuatro contrapesos
pieza(C.cil("base", 0.190, 0.046, loc=(0, 0, 0.023), verts=24), pintura, 0.005, borde=claro)
pieza(C.cil("tapa_base", 0.150, 0.020, loc=(0, 0, 0.056), verts=20), pintura2, 0.003)
for x, y, a in C.en_circulo(4, 0.110, math.pi / 4):
    C.acabar(C.cil("tornillo_base", 0.008, 0.008, loc=(x, y, 0.068), verts=6), claro, bisel=0.0)
for a in (math.radians(45), math.radians(135), math.radians(225), math.radians(315)):
    ca, sa = math.cos(a), math.sin(a)
    pieza(C.caja("pata", (0.200, 0.060, 0.034), loc=(0.255 * ca, 0.255 * sa, 0.055), rot=(0, 0, a)), pintura, 0.003)
    C.acabar(C.cil("pie", 0.040, 0.024, loc=(0.345 * ca, 0.345 * sa, 0.012), verts=10), goma, bisel=0.0)
    C.acabar(C.cil("perno_pata", 0.016, 0.028, loc=(0.330 * ca, 0.330 * sa, 0.060), verts=10), claro, bisel=0.0)

# ---------------------------------------------------------------- columna
pieza(C.cil("columna", 0.075, 0.140, loc=(0, 0, 0.130), verts=20), pintura, 0.004)
C.acabar(C.cil("banda_columna", 0.080, 0.016, loc=(0, 0, 0.118), verts=20), ambar, bisel=0.0)
C.acabar(C.cil("collar", 0.086, 0.022, loc=(0, 0, 0.195), verts=20), claro, bisel=0.0)
pieza(C.cil("anillo_giro", 0.105, 0.036, loc=(0, 0, 0.210), verts=20), pintura2, 0.004)

# ---------------------------------------------------------------- cabeza (se une en `mov_torreta`)
pieza(C.caja("cabeza", (0.300, 0.240, 0.140), loc=(0, 0, 0.310)), pintura, 0.006)
pieza(C.caja("mantelete", (0.220, 0.060, 0.100), loc=(0, -0.140, 0.305)), pintura2, 0.005)
pieza(C.caja("placa_sup", (0.230, 0.160, 0.016), loc=(0, 0.008, 0.386)), pintura2, 0.003)
for sx in (-0.158, 0.158):
    pieza(C.caja("mejilla", (0.018, 0.160, 0.090), loc=(sx, 0.0, 0.315)), pintura2, 0.003)
C.acabar(C.caja("franja_ambar", (0.200, 0.012, 0.014), loc=(0, -0.171, 0.345)), ambar, bisel=0.0015)
C.acabar(C.caja("placa_ambar", (0.070, 0.050, 0.006), loc=(-0.085, 0.010, 0.397)), ambar, bisel=0.0015)
# sensor frontal
pieza(C.cil("sensor_caja", 0.030, 0.030, loc=(0.080, -0.168, 0.345), rot=(math.pi / 2, 0, 0), verts=12), claro, 0.002)
C.acabar(C.esfera("ojo", 0.020, loc=(0.080, -0.186, 0.345), seg=10, anillos=5), luz, bisel=0.0, split=0)
# tambor de munición lateral
pieza(C.cil("tambor", 0.070, 0.080, loc=(0.195, 0.020, 0.310), rot=(0, math.pi / 2, 0), verts=20), pintura, 0.004)
C.acabar(C.cil("banda_tambor", 0.073, 0.016, loc=(0.195, 0.020, 0.310), rot=(0, math.pi / 2, 0), verts=20), ambar, bisel=0.0)
pieza(C.cil("tapa_tambor", 0.045, 0.018, loc=(0.243, 0.020, 0.310), rot=(0, math.pi / 2, 0), verts=16), pintura2, 0.002)
# antena y asa
C.acabar(C.cil("antena", 0.005, 0.120, loc=(-0.115, 0.065, 0.450), verts=8), oscuro, bisel=0.0)
C.acabar(C.esfera("antena_punta", 0.011, loc=(-0.115, 0.065, 0.512), seg=10, anillos=5), luz, bisel=0.0, split=0)
pieza(C.caja("asa", (0.090, 0.018, 0.018), loc=(0.020, 0.085, 0.415)), pintura2, 0.002)

# ---------------------------------------------------------------- triple cañón (se une en `mov_canones`)
for sx in (-0.070, 0.0, 0.070):
    C.acabar(C.cil("canon", 0.018, 0.300, loc=(sx, -0.315, 0.305), rot=(math.pi / 2, 0, 0), verts=12), claro, bisel=0.0)
    C.acabar(C.cil("funda", 0.032, 0.085, loc=(sx, -0.205, 0.305), rot=(math.pi / 2, 0, 0), verts=12), pintura2, bisel=0.0)
    C.acabar(C.cil("freno", 0.024, 0.042, loc=(sx, -0.470, 0.305), rot=(math.pi / 2, 0, 0), verts=10), oscuro, bisel=0.0)

if "--foto" in sys.argv:
    C.foto(ID, alto=0.82)

# ---------------------------------------------------------------- unir piezas móviles
CABEZA = {"cabeza", "mantelete", "placa_sup", "mejilla", "franja_ambar", "placa_ambar",
          "sensor_caja", "ojo", "tambor", "banda_tambor", "tapa_tambor", "antena",
          "antena_punta", "asa"}
CANONES = {"canon", "funda", "freno"}


def _base(nombre):
    m = re.match(r"^(.*?)\.\d{3}$", nombre)
    return m.group(1) if m else nombre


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


_mallas = [o for o in bpy.context.scene.objects if o.type == 'MESH']
_canones = [o for o in _mallas if _base(o.name) in CANONES]
_cabeza = [o for o in _mallas if _base(o.name) in CABEZA and o not in _canones]
if _canones:
    _unir("mov_canones", _canones)
if _cabeza:
    _unir("mov_torreta", _cabeza)

# El morro se construyó hacia -Y; giro=90 lo deja mirando a +X.
C.exportar_glb(ID, giro=90.0, limite=3000,
               salida=os.path.join(C.RAIZ, "assets", "equipo3d"),
               moviles={"mov_torreta": (0.0, 0.0, 0.230),
                        "mov_canones": (0.0, -0.175, 0.305)},
               padres={"mov_canones": "mov_torreta"})
print("[suppress] OK")
