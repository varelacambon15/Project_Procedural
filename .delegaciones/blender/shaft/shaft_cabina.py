"""Encargo 81b — SHAFT//: cabina del ascensor y marco de puerta de planta.

Dos GLB en assets/shaft/:
  - shaft_cabina.glb: cabina de 4 x 4 x 3,2 m (interior), puertas dobles correderas al frente (+X), trampilla en el
    techo, botonera con pantalla junto a la puerta, indicador de planta sobre ella, pasamanos y tiras de luz.
    Piezas móviles (origen en su centro):
      - mov_puerta_L / mov_puerta_R: se deslizan a lo ancho (eje Y de Blender = -Z del GLB) 1,0 m hacia fuera;
      - mov_trampilla: bisagra en su canto trasero (-X); se abre girando hacia abajo;
      - pantalla_planta, pantalla_botonera, boton_salida: pantallas y botón (emisivos) que el código puede teñir.
  - shaft_marco.glb: marco de puerta de planta (6 m de ancho x 4 m de alto x 0,3 m), con hueco de 2,2 x 2,6 m
    centrado y abierto hacia +X, bandas de seguridad y placa de planta.

Convenciones del proyecto: metros, +X = frente, +Y arriba en el GLB (aquí Z arriba), origen en el suelo, una malla
por pieza, Principled, sin texturas, luces ni cámaras; <= 3.000 triángulos por GLB.

Ejecutar:  blender.exe -b --python shaft_cabina.py -- cabina   (y luego `-- marco`)
"""
import math
import os
import sys

import bpy

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(AQUI)))
SALIDA = os.path.join(RAIZ, "assets", "shaft")
os.makedirs(SALIDA, exist_ok=True)
os.environ["EQUIPO_DIR"] = SALIDA
sys.path.append(os.path.join(os.path.dirname(AQUI), "equipo"))
import _comun as C

if getattr(C, "VERSION", "") != "r1":
    raise SystemExit("_comun.py no es el esperado")


def materiales():
    return dict(
        acero=C.mat("acero_pint", 0x4b5462, rough=0.55, metal=0.30, variacion=0.10),
        acero2=C.mat("acero_pint2", 0x3a414c, rough=0.60, metal=0.30),
        metal=C.mat("acero", 0x8a8f94, rough=0.35, metal=0.80),
        suelo=C.mat("rejilla", 0x2b2f35, rough=0.75, metal=0.55),
        negro=C.mat("negro", 0x1d1f21, rough=0.70, metal=0.10),
        amarillo=C.mat("amarillo", 0xc9a227, rough=0.52, metal=0.05),
        goma=C.mat("goma", 0x14161a, rough=0.92),
        cian=C.mat("cian", 0x5fd7ff, rough=0.25, emit=0x5fd7ff, fuerza=3.0),
        naranja=C.mat("pantalla", 0xff8a3a, rough=0.30, emit=0xff8a3a, fuerza=2.5),
        rojo=C.mat("boton_rojo", 0xd8362f, rough=0.35, emit=0xd8362f, fuerza=1.5),
        hormigon=C.mat("hormigon", 0x6b6e70, rough=0.90, variacion=0.10),
    )


def P(o, m, b=0.0, segs=1):
    """Material y, si se pide, un bisel barato."""
    if b > 0:
        return C.acabar(o, m, bisel=b, segs=segs, angulo=30.0)
    o.data.materials.clear(); o.data.materials.append(m)
    return o


def caja(nombre, m, tam, loc, b=0.0, rot=(0, 0, 0)):
    return P(C.caja(nombre, tam, loc=loc, rot=rot), m, b)


def unir(objs, nombre):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = nombre; o.data.name = nombre
    return o


def bandas(nombre, M, y0, y1, z0, z1, x, paso=0.30):
    """Franja amarilla con trazos negros inclinados (paralelogramos planos sobre X = cte)."""
    caja(nombre + "_base", M["amarillo"], (0.012, y1 - y0, z1 - z0), (x, (y0 + y1) / 2, (z0 + z1) / 2))
    h = z1 - z0
    trazos = []
    y = y0 + 0.05
    while y + 0.10 < y1:
        t = C.caja(nombre + "_trazo", (0.014, 0.10, h * 1.0), loc=(x + 0.002, y + 0.05, (z0 + z1) / 2))
        trazos.append(P(t, M["negro"]))
        y += paso
    if trazos:
        unir(trazos, nombre + "_trazos")


PARTE = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "cabina"


def cabina():
    C.limpiar(muestras=96)
    M = materiales()
    W, D, H, T = 4.0, 4.0, 3.2, 0.12          # interior 4 x 4 x 3,2; grosor de pared
    X0, X1, Y0, Y1 = -D / 2, D / 2, -W / 2, W / 2
    PW, PH = 2.0, 2.4                          # hueco de la puerta

    # Suelo: placa con rejilla y canto de goma
    caja("suelo", M["acero2"], (D + 2 * T, W + 2 * T, 0.10), (0, 0, -0.05))
    rej = []
    for i in range(7):
        rej.append(P(C.caja("rejilla", (D - 0.5, 0.05, 0.012), loc=(0, -1.5 + i * 0.5, 0.006)), M["suelo"]))
    unir(rej, "rejilla_suelo")
    caja("rodapie", M["goma"], (D, 0.03, 0.12), (0, Y0 + 0.015, 0.06))
    caja("rodapie", M["goma"], (D, 0.03, 0.12), (0, Y1 - 0.015, 0.06))
    caja("rodapie", M["goma"], (0.03, W, 0.12), (X0 + 0.015, 0, 0.06))
    caja("umbral", M["metal"], (0.14, PW + 0.1, 0.02), (X1 + 0.01, 0, 0.01), b=0.004)

    # Paredes laterales y trasera, con paneles y juntas
    caja("pared_trasera", M["acero"], (T, W + 2 * T, H), (X0 - T / 2, 0, H / 2))
    caja("pared_izq", M["acero"], (D, T, H), (0, Y0 - T / 2, H / 2))
    caja("pared_der", M["acero"], (D, T, H), (0, Y1 + T / 2, H / 2))
    paneles = []
    for k in range(4):  # paneles en relieve en las laterales (2 alturas)
        yc = -1.5 + k * 1.0
        for z0, z1 in ((0.15, 1.05), (1.15, 2.75)):
            paneles.append(P(C.caja("panel", (0.02, 0.92, z1 - z0), loc=(X0 + 0.01, yc, (z0 + z1) / 2)), M["acero2"]))
    for side in (-1, 1):
        for k in range(4):
            xc = -1.5 + k * 1.0
            for z0, z1 in ((0.15, 1.05), (1.15, 2.75)):
                paneles.append(P(C.caja("panel", (0.92, 0.02, z1 - z0), loc=(xc, side * (W / 2 - 0.01), (z0 + z1) / 2)), M["acero2"]))
    unir(paneles, "paneles")

    # Pasamanos en las tres paredes (tubo con soportes)
    pas = []
    for side in (-1, 1):
        pas.append(C.cil("pasamanos", 0.022, D - 0.6, loc=(0, side * (W / 2 - 0.09), 1.0), rot=(0, math.pi / 2, 0), verts=10))
        for xs in (-1.4, 0, 1.4):
            pas.append(C.cil("soporte", 0.014, 0.08, loc=(xs, side * (W / 2 - 0.045), 1.0), rot=(math.pi / 2, 0, 0), verts=8))
    pas.append(C.cil("pasamanos", 0.022, W - 0.6, loc=(X0 + 0.09, 0, 1.0), rot=(math.pi / 2, 0, 0), verts=10))
    for ys in (-1.4, 0, 1.4):
        pas.append(C.cil("soporte", 0.014, 0.08, loc=(X0 + 0.045, ys, 1.0), rot=(0, math.pi / 2, 0), verts=8))
    for o in pas:
        P(o, M["metal"])
    unir(pas, "pasamanos")

    # Pared frontal con el hueco de la puerta
    ladoW = (W - PW) / 2
    for side in (-1, 1):
        caja("pared_frontal", M["acero"], (T, ladoW + T, H), (X1 + T / 2, side * (PW / 2 + (ladoW + T) / 2), H / 2))
    caja("dintel", M["acero"], (T, PW, H - PH), (X1 + T / 2, 0, PH + (H - PH) / 2))
    # Marco interior del hueco (amarillo de seguridad en las jambas)
    for side in (-1, 1):
        caja("jamba", M["amarillo"], (0.05, 0.06, PH), (X1 - 0.02, side * (PW / 2 + 0.03), PH / 2), b=0.003)
    caja("cabecero", M["metal"], (0.06, PW + 0.12, 0.08), (X1 - 0.02, 0, PH + 0.04), b=0.003)

    # Puertas dobles (dentro del hueco, por detrás del plano de la pared)
    for nom, side in (("mov_puerta_L", -1), ("mov_puerta_R", 1)):
        hoja = P(C.caja(nom, (0.06, PW / 2 - 0.01, PH - 0.01), loc=(X1 + 0.06, side * PW / 4, PH / 2)), M["acero"], b=0.004)
        vent = P(C.caja("ventanilla", (0.065, 0.10, 0.9), loc=(X1 + 0.06, side * 0.12, 1.55)), M["negro"])
        franja = P(C.caja("franja", (0.066, 0.04, PH - 0.4), loc=(X1 + 0.06, side * 0.025, PH / 2)), M["amarillo"])
        unir([hoja, vent, franja], nom)

    # Techo con la trampilla (hueco de 0,9 x 0,9 hacia atrás)
    TX, TS = -0.9, 0.9
    for (x0, x1, y0, y1) in ((X0 - T, TX - TS / 2, Y0 - T, Y1 + T), (TX + TS / 2, X1 + T, Y0 - T, Y1 + T),
                             (TX - TS / 2, TX + TS / 2, Y0 - T, -TS / 2), (TX - TS / 2, TX + TS / 2, TS / 2, Y1 + T)):
        caja("techo", M["acero2"], (x1 - x0, y1 - y0, 0.10), ((x0 + x1) / 2, (y0 + y1) / 2, H + 0.05))
    tram = P(C.caja("mov_trampilla", (TS - 0.02, TS - 0.02, 0.05), loc=(TX, 0, H + 0.03)), M["acero"], b=0.004)
    asa = P(C.caja("asa", (0.30, 0.03, 0.03), loc=(TX + 0.2, 0, H - 0.01)), M["metal"])
    unir([tram, asa], "mov_trampilla")
    # Tiras de luz a lo largo del techo y plafón
    caja("tira_luz", M["cian"], (D - 0.4, 0.06, 0.03), (0.2, Y0 + 0.25, H - 0.015))
    caja("tira_luz", M["cian"], (D - 0.4, 0.06, 0.03), (0.2, Y1 - 0.25, H - 0.015))

    # Indicador de planta sobre la puerta (pantalla) y botonera a la derecha
    caja("caja_indicador", M["negro"], (0.06, 0.80, 0.30), (X1 - 0.03, 0, PH + 0.32), b=0.004)
    caja("pantalla_planta", M["naranja"], (0.012, 0.70, 0.20), (X1 - 0.065, 0, PH + 0.32))
    BY = PW / 2 + 0.45
    caja("botonera", M["negro"], (0.06, 0.32, 0.70), (X1 - 0.03, BY, 1.25), b=0.006)
    caja("pantalla_botonera", M["naranja"], (0.012, 0.24, 0.14), (X1 - 0.065, BY, 1.48))
    bot = []
    for k in range(3):
        bot.append(P(C.cil("boton", 0.028, 0.02, loc=(X1 - 0.07, BY, 1.30 - k * 0.10), rot=(0, math.pi / 2, 0), verts=12), M["metal"]))
    unir(bot, "botones")
    caja("boton_salida", M["rojo"], (0.03, 0.16, 0.08), (X1 - 0.07, BY, 0.98), b=0.004)
    # Rejilla de ventilación y placa en la pared trasera
    caja("ventilacion", M["negro"], (0.03, 0.9, 0.25), (X0 + 0.02, 0, 2.95))
    caja("placa", M["amarillo"], (0.015, 0.6, 0.12), (X0 + 0.015, 0, 2.2))

    C.foto("shaft_cabina", az=210.0, el=22.0, alto=0.85, ancho=0.92)
    C.exportar_glb("shaft_cabina", limite=3000, salida=SALIDA,
                   moviles={"mov_puerta_L": "centro", "mov_puerta_R": "centro", "mov_trampilla": (TX - TS / 2, 0.0, H + 0.03)})

def marco():
    C.limpiar(muestras=96)
    M = materiales()
    FW, FH, FT = 6.0, 4.0, 0.30
    HW, HH = 2.2, 2.6
    lado = (FW - HW) / 2
    for side in (-1, 1):
        caja("muro", M["hormigon"], (FT, lado, FH), (0, side * (HW / 2 + lado / 2), FH / 2))
    caja("muro_dintel", M["hormigon"], (FT, HW, FH - HH), (0, 0, HH + (FH - HH) / 2))
    # Marco de acero
    for side in (-1, 1):
        caja("jamba", M["metal"], (FT + 0.08, 0.14, HH), (0, side * (HW / 2 + 0.07), HH / 2), b=0.005)
    caja("cabecero", M["metal"], (FT + 0.08, HW + 0.28, 0.16), (0, 0, HH + 0.08), b=0.005)
    caja("umbral", M["metal"], (FT + 0.2, HW + 0.28, 0.03), (0.05, 0, 0.015), b=0.004)
    # Bandas de seguridad en las jambas (cara frontal) y suelo
    for side in (-1, 1):
        y = side * (HW / 2 + 0.22)
        bandas("banda_jamba_%s" % ("L" if side < 0 else "R"), M, y - 0.08, y + 0.08, 0.0, HH, FT / 2 + 0.006, paso=0.22)
    bandas("banda_cabecero", M, -HW / 2 - 0.3, HW / 2 + 0.3, HH + 0.18, HH + 0.36, FT / 2 + 0.006)
    # Placa de planta y luz
    caja("placa_planta", M["negro"], (0.05, 0.7, 0.36), (FT / 2 + 0.02, 0, HH + 0.75), b=0.005)
    caja("pantalla_planta", M["naranja"], (0.012, 0.6, 0.26), (FT / 2 + 0.05, 0, HH + 0.75))
    for side in (-1, 1):
        caja("baliza", M["cian"], (0.04, 0.06, 0.5), (FT / 2 + 0.02, side * (HW / 2 + 0.5), 1.6))
    # Tubos y caja de mando
    caja("caja_mando", M["acero"], (0.10, 0.30, 0.45), (FT / 2 + 0.05, HW / 2 + 0.75, 1.3), b=0.006)
    caja("boton_llamada", M["rojo"], (0.03, 0.10, 0.10), (FT / 2 + 0.11, HW / 2 + 0.75, 1.35), b=0.004)
    tubos = []
    for k, z in enumerate((3.55, 3.7)):
        tubos.append(P(C.cil("tubo", 0.04, FW - 0.2, loc=(FT / 2 + 0.07, 0, z), rot=(math.pi / 2, 0, 0), verts=10), M["acero2"]))
    unir(tubos, "tubos")

    C.foto("shaft_marco", az=30.0, el=10.0, alto=0.85, ancho=0.92)
    C.exportar_glb("shaft_marco", limite=3000, salida=SALIDA)


(cabina if PARTE == "cabina" else marco)()
print("SHAFT_OK", PARTE)
