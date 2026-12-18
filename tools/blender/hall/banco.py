"""Prop del hall 2/3: banco (sustituye a las 4 cajas de cada banco de «benches» en hallprops.ts).

Medidas iguales a las cajas actuales: 2,40 de largo (Y) x 0,50 de fondo (X); asiento a 0,46-0,50 m; respaldo de
0,40 m centrado a 0,75 m y 0,24 m detrás del eje; patas en Y = ±1,05. La colisión del juego (Box3 2,4 x 0,5 x 0,5)
no cambia. Listones de madera sobre bastidor de acero; tacos de goma.
Ejes con el grupo del juego (frente +Z): x_juego = +Y_blender, y_juego = Z, z_juego = X. Al integrarlo: rotation.y = -PI/2.

Origen: centro de la base, en el suelo. Presupuesto: 2.000 triángulos (falla si se pasa).
Ejecutar:  blender.exe -b --python tools/blender/hall/banco.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _props as P  # noqa: E402

C = P.C
ID = "banco"
C.limpiar(muestras=96)
M = P.materiales()

L, F = 2.40, 0.50
ZA = 0.48                          # cara superior del asiento ≈ 0,50 (la caja del juego: 0,42-0,50)
# ---------------------------------------------------------------- listones del asiento y del respaldo
for k, x in enumerate((-0.155, 0.0, 0.155)):
    lis = C.caja("liston_asiento", (0.14, L, 0.035), loc=(x + 0.01, 0, ZA))
    P.pieza(lis, M["madera"], 0.006)
for z in (0.66, 0.84):
    lis = C.caja("liston_respaldo", (0.03, L, 0.13), loc=(-0.24, 0, z))
    P.pieza(lis, M["madera"], 0.006)
# ---------------------------------------------------------------- bastidor lateral (en Y = ±1,05, como las patas del juego)
for sy in (-1, 1):
    y = sy * 1.05
    for x in (0.19, -0.19):
        pata = C.caja("pata", (0.05, 0.05, ZA - 0.02), loc=(x, y, (ZA - 0.02) / 2))
        P.pieza(pata, M["acero"], 0.004)
    trav = C.caja("travesano_asiento", (F - 0.04, 0.05, 0.04), loc=(0, y, ZA - 0.04))
    P.pieza(trav, M["acero"], 0.004)
    pie = C.caja("travesano_pie", (F - 0.10, 0.04, 0.03), loc=(0, y, 0.08))
    P.pieza(pie, M["acero"], 0.003)
    mastil = C.caja("soporte_respaldo", (0.04, 0.05, 0.46), loc=(-0.215, y, ZA + 0.21), rot=(0, -0.10, 0))
    P.pieza(mastil, M["acero"], 0.004)
    for x in (0.19, -0.19):
        taco = C.caja("taco", (0.06, 0.06, 0.012), loc=(x, y, 0.006))
        P.pieza(taco, M["goma"], 0)
larguero = C.caja("larguero", (0.04, 2.10, 0.04), loc=(0, 0, ZA - 0.07))
P.pieza(larguero, M["acero"], 0.004)
# ---------------------------------------------------------------- tornillería (cabezas en los extremos de los listones)
for x in (-0.145, 0.01, 0.165):
    for sy in (-1, 1):
        t = C.cil("tornillo", 0.009, 0.006, loc=(x, sy * 1.05, ZA + 0.019), verts=6)
        P.pieza(t, M["oscuro"], 0)
for z in (0.66, 0.84):
    for sy in (-1, 1):
        t = C.cil("tornillo", 0.009, 0.006, loc=(-0.222, sy * 1.05, z), rot=(0, 1.5708, 0), verts=6)
        P.pieza(t, M["oscuro"], 0)

P.cerrar(ID, foto=dict(az=30.0, el=18.0, alto=0.80, ancho=0.92), objetivo=(0, 0, 0.45))
