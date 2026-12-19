"""Prop del hall 3/3: caja de suministros (sustituye a box(s, s, s) + cincha de «crates» en hallprops.ts).

Cubo de 0,90 m (la caja grande del juego) con cincha naranja de 0,08 m a media altura, como la actual. Las de
0,70 m del montón se sacan escalando el GLB por 0,7 / 0,9 (uniforme): no hace falta otro modelo.
OJO al integrar: en el juego la caja se coloca por su CENTRO (y = s/2); este GLB tiene el origen en la BASE, así que
se coloca en y = centro - s/2. La colisión (Box3 s x s x s) no cambia.

Origen: centro de la base, en el suelo. Presupuesto: 2.000 triángulos (falla si se pasa).
Ejecutar:  blender.exe -b --python tools/blender/hall/caja_suministros.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _props as P  # noqa: E402

C = P.C
ID = "caja_suministros"
C.limpiar(muestras=96)
M = P.materiales()

S = 0.90
E = 0.05                           # sección de los cantos de refuerzo
# ---------------------------------------------------------------- cuerpo y cantos
cuerpo = C.caja("cuerpo", (S - 0.03, S - 0.03, S - 0.03), loc=(0, 0, S / 2))
P.pieza(cuerpo, M["caja"], 0.006)
for a in range(3):                 # 12 cantos: 4 por eje
    for s1 in (-1, 1):
        for s2 in (-1, 1):
            d = S / 2 - E / 2
            if a == 0:
                tam, loc = (S - 2 * E, E, E), (0, s1 * d, S / 2 + s2 * d)
            elif a == 1:
                tam, loc = (E, S - 2 * E, E), (s1 * d, 0, S / 2 + s2 * d)
            else:
                tam, loc = (E, E, S - 2 * E), (s1 * d, s2 * d, S / 2)
            c = C.caja("canto", tam, loc=loc)
            P.pieza(c, M["caja"], 0.006, borde=M["acero"])
for sx in (-1, 1):                 # 8 esquineras de acero
    for sy in (-1, 1):
        for sz in (-1, 1):
            q = C.caja("esquinera", (E + 0.012, E + 0.012, E + 0.012),
                       loc=(sx * (S / 2 - E / 2), sy * (S / 2 - E / 2), S / 2 + sz * (S / 2 - E / 2)))
            P.pieza(q, M["acero"], 0.005)
# ---------------------------------------------------------------- cincha a media altura (0,08 m, como la del juego)
CH = 0.08
for sx in (-1, 1):
    b = C.caja("cincha", (0.008, S + 0.01, CH), loc=(sx * (S / 2 + 0.002), 0, S / 2))
    P.pieza(b, M["cincha"], 0)
for sy in (-1, 1):
    b = C.caja("cincha", (S + 0.01, 0.008, CH), loc=(0, sy * (S / 2 + 0.002), S / 2))
    P.pieza(b, M["cincha"], 0)
hebilla = C.caja("hebilla", (0.012, 0.10, CH + 0.03), loc=(S / 2 + 0.008, 0.18, S / 2))
P.pieza(hebilla, M["acero"], 0.003)
# ---------------------------------------------------------------- asas laterales (Y) y plantilla frontal
for sy in (-1, 1):
    base = C.caja("asa_base", (0.22, 0.012, 0.05), loc=(0, sy * (S / 2 + 0.004), S * 0.72))
    P.pieza(base, M["oscuro"], 0.003)
    barra = C.caja("asa_barra", (0.18, 0.02, 0.02), loc=(0, sy * (S / 2 + 0.03), S * 0.72))
    P.pieza(barra, M["acero"], 0.004)
for k, (dy, w) in enumerate(((-0.22, 0.10), (-0.09, 0.10), (0.04, 0.10), (0.20, 0.16))):
    pl = C.caja("plantilla", (0.004, w, 0.05), loc=(S / 2 + 0.001, dy, S * 0.30))
    P.pieza(pl, M["marfil"], 0)

P.cerrar(ID, foto=dict(az=34.0, el=20.0, alto=0.84, ancho=0.90), objetivo=(0, 0, 0.45))
