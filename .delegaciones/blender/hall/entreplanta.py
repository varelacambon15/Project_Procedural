"""Hall — entreplanta en L comprable (pedida el 03/12/2026).

Segundo piso transitable sobre la pared izquierda (armería) y la del fondo, con escalera recta junto a la puerta del
campo de tiro, barandilla y estructura de acero a juego con el kit del hangar (80b): acero pintado gris azulado,
bandas amarillo/negro, chapa oscura de pisada y una tira emisiva cian fina bajo el canto (sin luces reales).

Se modela EN COORDENADAS DEL HALL para que el juego lo ponga en el origen sin moverlo (las colisiones son cajas por
código en `hallprops.ts`, con las mismas medidas que las constantes de abajo):
  - brazo izquierdo: x [-24, -20], z [11, 28];   brazo del fondo: x [-20, -5], z [24, 28];
  - pisada a 3,40 m (losa de 3,20 a 3,40; deja libre la puerta sellada de 3,20 m);
  - escalera: x [-8, -6.6], de z = 20,7 (suelo) a z = 24 (pisada), 10 peldaños de 0,34 m.
Hall (x, altura, z) -> Blender (x, -z, altura); el GLB vuelve a ser (x, altura, z).

Ejecutar:  blender.exe -b --python entreplanta.py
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

ID = "entreplanta"
TOP, LOSA = 3.40, 3.20
STAIR_X0, STAIR_X1, STAIR_Z0, STAIR_Z1, PELD = -8.0, -6.6, 20.7, 24.0, 10
C.limpiar(muestras=96)

pint = C.mat("acero_pint", 0x4b5462, rough=0.55, metal=0.30, variacion=0.10)
pint2 = C.mat("acero_pint2", 0x414956, rough=0.60, metal=0.28)
acero = C.mat("acero", 0x8a8f94, rough=0.35, metal=0.80)
chapa = C.mat("chapa", 0x2a2f35, rough=0.75, metal=0.45, variacion=0.12)
amarillo = C.mat("amarillo", 0xc9a227, rough=0.52, metal=0.05)
negro = C.mat("negro", 0x1d1f21, rough=0.70, metal=0.10)
cian = C.mat("cian", 0x5fd7ff, rough=0.25, emit=0x5fd7ff, fuerza=3.0)

objs = []


def caja(n, m, x0, x1, y0, y1, z0, z1, b=0.0, rot_x=0.0):
    """Caja por extremos en coordenadas del hall."""
    cx, cy, cz = (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2
    o = C.caja(n, (abs(x1 - x0), abs(z1 - z0), abs(y1 - y0)), loc=(cx, -cz, cy), rot=(rot_x, 0, 0))
    C.acabar(o, m, bisel=b, segs=1, angulo=30.0) if b else C.acabar(o, m, bisel=0)
    objs.append(o)
    return o


# ---------------------------------------------------------------- pisada y estructura
for (x0, x1, z0, z1) in ((-24, -20, 11, 28), (-20, -5, 24, 28)):
    caja("losa", pint2, x0, x1, LOSA, TOP - 0.05, z0, z1)
    caja("pisada", chapa, x0 + 0.02, x1 - 0.02, TOP - 0.05, TOP, z0 + 0.02, z1 - 0.02)
# viguetas bajo la losa (se ven desde abajo)
for z in range(12, 28, 2):
    caja("vigueta", pint, -24, -20, LOSA - 0.16, LOSA, z - 0.06, z + 0.06)
for x in (-18, -15.5, -13, -10.5, -8):
    caja("vigueta", pint, x - 0.06, x + 0.06, LOSA - 0.16, LOSA, 24, 28)
# canto (frente de la losa) y tira cian por debajo, en los bordes abiertos
cantos = [(-20.05, -19.85, 11, 24), (-24, -20, 10.85, 11.05), (-20, -5, 23.85, 24.05), (-5.05, -4.85, 24, 28)]
for (x0, x1, z0, z1) in cantos:
    caja("canto", pint, x0, x1, LOSA - 0.12, TOP, z0, z1, b=0.01)
for (x0, x1, z0, z1) in cantos:
    caja("tira", cian, x0 + (0.04 if x1 - x0 < 1 else 0.1), x1 - (0.04 if x1 - x0 < 1 else 0.1), LOSA - 0.15, LOSA - 0.12,
         z0 + (0.04 if z1 - z0 < 1 else 0.1), z1 - (0.04 if z1 - z0 < 1 else 0.1))
# durmiente contra las paredes
caja("durmiente", pint, -24, -23.82, LOSA - 0.22, LOSA, 11, 28)
caja("durmiente", pint, -24, -5, LOSA - 0.22, LOSA, 27.82, 28)

# pilares (perfil cuadrado con placa base y banda amarillo/negro)
for (x, z) in ((-20, 11.2), (-20, 17.5), (-20, 23.8), (-14, 23.8), (-9.2, 23.8), (-5.2, 23.8)):
    caja("pilar", pint, x - 0.13, x + 0.13, 0.0, LOSA - 0.16, z - 0.13, z + 0.13, b=0.01)
    caja("placa_base", acero, x - 0.22, x + 0.22, 0.0, 0.03, z - 0.22, z + 0.22)
    for k in range(3):
        caja("banda", amarillo if k % 2 == 0 else negro, x - 0.135, x + 0.135, 0.1 + k * 0.25, 0.35 + k * 0.25, z - 0.135, z + 0.135)

# ---------------------------------------------------------------- barandilla
def barandilla(x0, x1, z0, z1):
    largo = max(abs(x1 - x0), abs(z1 - z0))
    n = max(1, math.ceil(largo / 1.9))
    along_x = abs(x1 - x0) > abs(z1 - z0)
    for i in range(n + 1):
        t = i / n
        px, pz = x0 + (x1 - x0) * t, z0 + (z1 - z0) * t
        caja("poste", acero, px - 0.03, px + 0.03, TOP, TOP + 1.05, pz - 0.03, pz + 0.03)
    w = 0.025
    for y, h, m in ((TOP + 1.02, 0.05, amarillo), (TOP + 0.55, 0.03, acero)):
        if along_x:
            caja("pasamanos", m, min(x0, x1), max(x0, x1), y - h / 2, y + h / 2, z0 - w, z0 + w)
        else:
            caja("pasamanos", m, x0 - w, x0 + w, y - h / 2, y + h / 2, min(z0, z1), max(z0, z1))
    if along_x:
        caja("rodapie", negro, min(x0, x1), max(x0, x1), TOP, TOP + 0.12, z0 - 0.015, z0 + 0.015)
    else:
        caja("rodapie", negro, x0 - 0.015, x0 + 0.015, TOP, TOP + 0.12, min(z0, z1), max(z0, z1))


barandilla(-19.95, -19.95, 11.05, 23.95)
barandilla(-23.8, -19.95, 11.05, 11.05)
barandilla(-19.95, STAIR_X0, 23.95, 23.95)
barandilla(STAIR_X1, -5.05, 23.95, 23.95)
barandilla(-5.05, -5.05, 23.95, 27.8)

# ---------------------------------------------------------------- escalera
paso = (STAIR_Z1 - STAIR_Z0) / PELD
alto = TOP / PELD
for k in range(1, PELD + 1):
    top = k * alto
    z1 = STAIR_Z0 + k * paso
    caja("huella", chapa, STAIR_X0 + 0.06, STAIR_X1 - 0.06, top - 0.05, top, z1 - paso, z1)
    caja("borde_huella", amarillo, STAIR_X0 + 0.06, STAIR_X1 - 0.06, top - 0.05, top, z1 - paso, z1 - paso + 0.05)
ang = math.atan2(TOP, STAIR_Z1 - STAIR_Z0)
largo = math.hypot(TOP, STAIR_Z1 - STAIR_Z0)
for x in (STAIR_X0, STAIR_X1):
    # zanca: placa inclinada (se crea a lo largo de z y se gira sobre x)
    zc, yc = (STAIR_Z0 + STAIR_Z1) / 2, TOP / 2 - 0.12
    caja("zanca", pint, x - 0.04 if x == STAIR_X0 else x - 0.04, x + 0.04, yc - 0.15, yc + 0.15, zc - largo / 2, zc + largo / 2,
         b=0.006, rot_x=-ang)
    caja("pasamanos_esc", amarillo, x - 0.025, x + 0.025, yc + 0.95, yc + 1.0, zc - largo / 2, zc + largo / 2, rot_x=-ang)
    for k in (0, PELD // 2, PELD - 1):
        top = (k + 1) * alto
        z = STAIR_Z0 + (k + 0.5) * paso
        caja("poste_esc", acero, x - 0.025, x + 0.025, top, top + 0.95, z - 0.025, z + 0.025)

# ---------------------------------------------------------------- unir por material y exportar
bpy.ops.object.select_all(action='DESELECT')
por_mat = {}
for o in objs:
    por_mat.setdefault(o.data.materials[0].name, []).append(o)
for nombre, lista in por_mat.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in lista:
        o.select_set(True)
    bpy.context.view_layer.objects.active = lista[0]
    if len(lista) > 1:
        bpy.ops.object.join()
    u = bpy.context.active_object
    u.name = f"entreplanta_{nombre}"
    u.data.name = u.name
total = sum(sum(len(f.vertices) - 2 for f in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
print("TRIANGULOS", total)
C.foto(ID, az=150.0, el=28.0, alto=0.8, ancho=0.9)
C.exportar_glb(ID, limite=3000, salida=SALIDA)
