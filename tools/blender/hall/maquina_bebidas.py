"""Prop del hall 1/3: máquina de bebidas (sustituye a box(1.3, 2.1, 0.9) de hallprops.ts, «vending»).

Medidas iguales a la caja actual: 1,30 de ancho (Y) x 0,90 de fondo (X) x 2,10 de alto (Z), así la colisión
(Box3 de 1,4 x 2,1 x 1,0) y los planos de canvas del juego siguen valiendo sin tocar nada:
  - escaparate (canvas 1,0 x 1,5 en x=-0,1, y=1,25, z=+0,46 del grupo): aquí un hueco oscuro con marco que lo recibe;
  - tira ámbar (0,18 x 0,5 en x=0,5, y=1,3): panel emisivo de selección (material emisivo, sin luz nueva);
  - boca de salida (0,8 x 0,18 en x=-0,1, y=0,32): bandeja hundida con trampilla.
Equivalencia de ejes con el grupo del juego (frente +Z): x_juego = +Y_blender, y_juego = Z_blender, z_juego = X_blender.
Al integrarlo: rotation.y = -PI/2 sobre el GLB (su frente es +X).

Origen: centro de la base, en el suelo. Presupuesto: 2.000 triángulos (falla si se pasa).
Ejecutar:  blender.exe -b --python tools/blender/hall/maquina_bebidas.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _props as P  # noqa: E402

C = P.C
ID = "maquina_bebidas"
C.limpiar(muestras=96)
M = P.materiales()

F, A, H = 0.90, 1.30, 2.10        # fondo (X), ancho (Y), alto (Z)
FR = F / 2                         # cara frontal
ZP = 0.06                          # altura de las patas
# ---------------------------------------------------------------- cuerpo
cuerpo = C.caja("cuerpo", (F - 0.02, A - 0.02, H - ZP - 0.08), loc=(-0.01, 0, ZP + (H - ZP - 0.08) / 2))
P.pieza(cuerpo, M["roja"], 0.02, segs=2, borde=M["acero"])
tapa = C.caja("tapa", (F, A, 0.08), loc=(0, 0, H - 0.04))
P.pieza(tapa, M["oscuro"], 0.01)
zocalo = C.caja("zocalo", (F - 0.06, A - 0.06, 0.10), loc=(0, 0, ZP + 0.05))
P.pieza(zocalo, M["oscuro"], 0.006)
for sx in (-1, 1):
    for sy in (-1, 1):
        pata = C.cil("pata", 0.035, ZP, loc=(sx * (F / 2 - 0.08), sy * (A / 2 - 0.08), ZP / 2), verts=8)
        P.pieza(pata, M["goma"], 0)
# ---------------------------------------------------------------- escaparate (hueco para el canvas del juego)
YE, ZE, WE, HE = -0.10, 1.25, 1.00, 1.50
# delante de la cara del cuerpo (x 0,43) y detrás del plano de canvas del juego (x 0,46)
fondo = C.caja("escaparate_fondo", (0.012, WE, HE), loc=(FR - 0.012, YE, ZE))
P.pieza(fondo, M["cristal"], 0)
for dz in (-1, 1):
    m = C.caja("marco_escaparate", (0.05, WE + 0.10, 0.05), loc=(FR - 0.02, YE, ZE + dz * (HE / 2 + 0.025)))
    P.pieza(m, M["oscuro"], 0.008)
for dy in (-1, 1):
    m = C.caja("marco_escaparate", (0.05, 0.05, HE), loc=(FR - 0.02, YE + dy * (WE / 2 + 0.025), ZE))
    P.pieza(m, M["oscuro"], 0.008)
# ---------------------------------------------------------------- panel de selección (tira ámbar del juego)
panel = C.caja("panel_seleccion", (0.03, 0.24, 0.62), loc=(FR - 0.005, 0.50, 1.30))
P.pieza(panel, M["oscuro"], 0.006)
tira = C.caja("tira_ambar", (0.012, 0.16, 0.22), loc=(FR + 0.014, 0.50, 1.46))
P.pieza(tira, M["ambar"], 0)
for f in range(4):                 # teclado 3 x 4
    for k in range(3):
        t = C.caja("tecla", (0.012, 0.035, 0.03), loc=(FR + 0.014, 0.46 + k * 0.04, 1.27 - f * 0.045))
        P.pieza(t, M["acero"], 0)
ranura = C.caja("ranura_monedas", (0.012, 0.012, 0.06), loc=(FR + 0.014, 0.50, 1.06))
P.pieza(ranura, M["goma"], 0)
# ---------------------------------------------------------------- bandeja de salida (boca del juego)
YB, ZB, WB, HB = -0.10, 0.32, 0.80, 0.18
hueco = C.caja("bandeja_fondo", (0.012, WB, HB), loc=(FR - 0.014, YB, ZB))
P.pieza(hueco, M["oscuro"], 0)
trampilla = C.caja("trampilla", (0.010, WB - 0.06, HB * 0.62), loc=(FR - 0.002, YB, ZB + HB * 0.12), rot=(0, 0.18, 0))
P.pieza(trampilla, M["acero"], 0.003)
for dz in (-1, 1):
    m = C.caja("marco_bandeja", (0.04, WB + 0.06, 0.03), loc=(FR - 0.01, YB, ZB + dz * (HB / 2 + 0.015)))
    P.pieza(m, M["acero"], 0)
for dy in (-1, 1):
    m = C.caja("marco_bandeja", (0.04, 0.03, HB), loc=(FR - 0.01, YB + dy * (WB / 2 + 0.015), ZB))
    P.pieza(m, M["acero"], 0)
# ---------------------------------------------------------------- laterales: ranuras de panel y rejilla trasera
for sy in (-1, 1):
    for z in (0.55, 1.75):
        r = C.caja("junta_lateral", (F - 0.12, 0.006, 0.012), loc=(-0.01, sy * (A / 2 - 0.007), z))
        P.pieza(r, M["oscuro"], 0)
for k in range(5):
    rj = C.caja("rejilla_trasera", (0.006, A - 0.40, 0.025), loc=(-F / 2 + 0.003, 0, 0.30 + k * 0.06))
    P.pieza(rj, M["oscuro"], 0)
# ---------------------------------------------------------------- rótulo superior
rot = C.caja("rotulo", (0.02, A - 0.16, 0.12), loc=(FR + 0.002, 0, H - 0.16))
P.pieza(rot, M["marfil"], 0.004)

P.cerrar(ID, foto=dict(az=34.0, el=14.0, alto=0.88, ancho=0.92), objetivo=(0, 0, 1.0))
