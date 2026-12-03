"""Piloto 22b — armadura MEDIANA (asalto) en Blender: casco, torso y piernas.

Listón: soldados de raw/pack18_soldados_seg y la referencia 04_negra_monocular.jpg (solo inspiración): placas
angulosas negras y gris grafito con biseles marcados sobre un traje oscuro, lente monocular, testigos cian y equipo
táctico encima (bolsa de pecho, portacargadores, pistolera, antena).

Tres GLB en assets/armaduras/ (uno por pieza, <= 3.000 triángulos):
  - arm_mediana_casco.glb, arm_mediana_torso.glb, arm_mediana_piernas.glb
Materiales con nombre fijo para que el juego los tiña según la rareza:
  - «visor»: la lente y la franja del visor (emisivo);
  - «testigo»: luces pequeñas (emisivo cian; el juego las deja cian o las pasa al color de la rareza).

Convenciones: metros, +X frente, Z arriba en Blender (+Y en el GLB), origen en el suelo, Principled, sin texturas.

Ejecutar:  blender.exe -b --python armadura_mediana.py -- casco   (y luego `-- torso` y `-- piernas`)
"""
import math
import os
import sys

import bpy

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(AQUI)))
SALIDA = os.path.join(RAIZ, "assets", "armaduras")
os.makedirs(SALIDA, exist_ok=True)
os.environ["EQUIPO_DIR"] = SALIDA
sys.path.append(os.path.join(os.path.dirname(AQUI), "equipo"))
import _comun as C

if getattr(C, "VERSION", "") != "r1":
    raise SystemExit("_comun.py no es el esperado")

R = math.radians


def mats():
    return dict(
        placa=C.mat("placa", 0x4c535d, rough=0.48, metal=0.35, variacion=0.10),
        clara=C.mat("placa_clara", 0x767e89, rough=0.42, metal=0.40, variacion=0.08),
        traje=C.mat("traje", 0x1b1d21, rough=0.85, metal=0.0),
        negro=C.mat("negro", 0x121315, rough=0.6, metal=0.2),
        goma=C.mat("goma", 0x16181b, rough=0.92),
        metal=C.mat("metal", 0x8a8f96, rough=0.32, metal=0.85),
        visor=C.mat("visor", 0xff8a2a, rough=0.2, emit=0xff8a2a, fuerza=6.0),
        testigo=C.mat("testigo", 0x5ff4ff, rough=0.2, emit=0x5ff4ff, fuerza=5.0),
        coyote=C.mat("coyote", 0x43392f, rough=0.8),
    )


def caja(n, m, tam, loc, rot=(0, 0, 0), b=0.008, segs=1, arriba=None, abajo=None, frente=None):
    """Caja biselada; `arriba`/`abajo` = (fx, fy) estrechan la cara superior/inferior y `frente` = (fy, fz)
    la cara delantera (+X), para siluetas en cuña en vez de ladrillos."""
    o = C.caja(n, tam, loc=loc, rot=tuple(R(a) for a in rot))
    for v in o.data.vertices:
        if arriba and v.co.z > 0:
            v.co.x *= arriba[0]; v.co.y *= arriba[1]
        if abajo and v.co.z < 0:
            v.co.x *= abajo[0]; v.co.y *= abajo[1]
        if frente and v.co.x > 0:
            v.co.y *= frente[0]; v.co.z *= frente[1]
    return C.acabar(o, m, bisel=b, segs=segs, angulo=30.0) if b else C.acabar(o, m, bisel=0)


def cil(n, m, r, h, loc, rot=(0, 0, 0), v=16, b=0.0):
    o = C.cil(n, r, h, loc=loc, rot=tuple(R(a) for a in rot), verts=v)
    return C.acabar(o, m, bisel=b, segs=1, angulo=30.0)


def unir(objs, nombre):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.active_object
    o.name = nombre
    o.data.name = nombre
    return o


# ------------------------------------------------------------------------------------------------- casco
def casco():
    C.limpiar(muestras=96)
    M = mats()
    z = 0.17
    # Calota facetada: esfera de pocos segmentos, aplastada abajo y con aristas vivas (placas, no plastilina)
    cal = C.esfera("calota", 1.0, loc=(-0.01, 0, z + 0.03), seg=12, anillos=8)
    for v in cal.data.vertices:
        v.co.x *= 0.16; v.co.y *= 0.135; v.co.z *= 0.12
        if v.co.z < -0.02:
            v.co.z = -0.02 + (v.co.z + 0.02) * 0.25
        if v.co.x > 0.05:
            v.co.z *= 0.9
    C.acabar(cal, M["placa"], bisel=0.004, segs=1, angulo=20.0, split=20.0)
    # Placas laterales (oreja) en cuña con módulo de comunicaciones plano
    lat = [caja(f"oreja_{s}", M["clara"], (0.13, 0.025, 0.11), (-0.015, s * 0.128, z - 0.025), rot=(s * -6, 0, 0),
                b=0.008, segs=1, arriba=(0.7, 1.0)) for s in (-1, 1)]
    com = [cil(f"com_{s}", M["negro"], 0.026, 0.016, (-0.02, s * 0.145, z - 0.03), rot=(90, 0, 0), v=8, b=0.003) for s in (-1, 1)]
    # Cara: placa frontal en cuña con visor en T y mandíbula afilada
    cara = caja("cara", M["clara"], (0.05, 0.2, 0.12), (0.125, 0, z - 0.005), rot=(0, -12, 0), b=0.008, segs=1,
                frente=(0.8, 0.85), abajo=(1.0, 0.75))
    franja = caja("franja_visor", M["visor"], (0.012, 0.16, 0.02), (0.152, 0, z + 0.03), rot=(0, -12, 0), b=0,
                  frente=(0.9, 0.7))
    vert = caja("visera", M["placa"], (0.07, 0.24, 0.018), (0.12, 0, z + 0.07), rot=(0, 14, 0), b=0.006, segs=1,
                frente=(0.75, 1.0))
    mand = caja("mandibula", M["placa"], (0.08, 0.17, 0.06), (0.1, 0, z - 0.09), rot=(0, 16, 0), b=0.008, segs=1,
                abajo=(0.7, 0.55), frente=(0.7, 1.0))
    resp = [caja(f"respirador_{s}", M["negro"], (0.04, 0.03, 0.04), (0.12, s * 0.06, z - 0.095), rot=(0, 16, 0),
                 b=0.006, segs=1) for s in (-1, 1)]
    # Lente monocular a la derecha, con su aro (sobresale del visor)
    aro = cil("aro_lente", M["metal"], 0.028, 0.04, (0.16, -0.06, z + 0.03), rot=(0, 78, 0), v=10, b=0.003)
    lente = cil("lente", M["visor"], 0.019, 0.012, (0.18, -0.06, z + 0.034), rot=(0, 78, 0), v=10)
    # Cresta fina, raíl lateral, lámpara y antena
    cresta = caja("cresta", M["clara"], (0.2, 0.03, 0.022), (-0.01, 0, z + 0.148), b=0.006, segs=1, arriba=(0.8, 0.6))
    rail = caja("rail", M["negro"], (0.11, 0.016, 0.018), (0.0, 0.14, z + 0.06), b=0.003, segs=1)
    lamp = cil("lampara", M["metal"], 0.015, 0.045, (0.05, 0.148, z + 0.075), rot=(0, 90, 0), v=8, b=0.002)
    luz = cil("luz", M["testigo"], 0.01, 0.006, (0.075, 0.148, z + 0.075), rot=(0, 90, 0), v=8)
    ant = cil("antena", M["negro"], 0.003, 0.18, (-0.1, 0.1, z + 0.17), rot=(-8, 0, 0), v=5)
    nuca = caja("nuca", M["placa"], (0.05, 0.18, 0.08), (-0.13, 0, z - 0.06), rot=(0, -14, 0), b=0.008, segs=1,
                abajo=(1.0, 0.75))
    cuello = cil("cuello", M["traje"], 0.075, 0.07, (0.0, 0, 0.035), v=12, b=0.004)
    unir([cal, cresta, nuca, mand, vert, *lat], "casco")
    unir([cara], "cara")
    C.foto("arm_mediana_casco", az=55.0, el=12.0, alto=0.82, ancho=0.9)
    C.exportar_glb("arm_mediana_casco", limite=3000, salida=SALIDA)


# ------------------------------------------------------------------------------------------------- torso
def torso():
    C.limpiar(muestras=96)
    M = mats()
    z0 = 0.0
    # Traje base (cintura y cuello) bajo las placas
    base = caja("traje", M["traje"], (0.21, 0.36, 0.5), (0, 0, z0 + 0.27), b=0.02, abajo=(0.85, 0.7))
    # Peto en dos alas angulosas y placa de esternón
    alas = [caja(f"peto_{s}", M["placa"], (0.07, 0.2, 0.25), (0.115, s * 0.095, z0 + 0.38), rot=(s * 6, -8, s * -12), b=0.012,
                 abajo=(1.0, 0.7), frente=(0.85, 0.9)) for s in (-1, 1)]
    est = caja("esternon", M["clara"], (0.04, 0.24, 0.045), (0.16, 0, z0 + 0.45), rot=(0, -10, 0), b=0.008, frente=(0.9, 0.8))
    # Abdomen segmentado
    abd = [caja(f"abdomen_{i}", M["placa"], (0.06, 0.26 - i * 0.03, 0.06), (0.12, 0, z0 + 0.22 - i * 0.065), rot=(0, 4, 0), b=0.01) for i in range(2)]
    # Espalda y mochila pequeña con batería
    esp = caja("espalda", M["placa"], (0.06, 0.34, 0.32), (-0.12, 0, z0 + 0.36), rot=(0, 6, 0), b=0.012, abajo=(1.0, 0.75))
    moch = caja("mochila", M["negro"], (0.07, 0.2, 0.18), (-0.18, 0, z0 + 0.34), b=0.012)
    bat = caja("bateria", M["testigo"], (0.005, 0.12, 0.012), (-0.217, 0, z0 + 0.39), b=0)
    # Hombreras en tres capas
    hom = []
    for s in (-1, 1):
        hom.append(caja(f"hombrera_{s}", M["placa"], (0.19, 0.13, 0.05), (0.0, s * 0.215, z0 + 0.49),
                        rot=(s * 24, 0, 0), b=0.01, arriba=(0.8, 0.85)))
        hom.append(caja(f"hombrera_baja_{s}", M["clara"], (0.15, 0.09, 0.03), (0.0, s * 0.255, z0 + 0.43),
                        rot=(s * 40, 0, 0), b=0.008, abajo=(0.85, 1.0)))
    # Cuello alto
    cue = caja("collar", M["placa"], (0.16, 0.2, 0.05), (0.0, 0, z0 + 0.53), b=0.015)
    # Bolsa de pecho con testigos cian y portacargadores
    bolsa = caja("bolsa", M["negro"], (0.045, 0.24, 0.07), (0.175, 0, z0 + 0.26), b=0.008)
    tes = [caja(f"testigo_{s}", M["testigo"], (0.004, 0.03, 0.006), (0.199, s * 0.08, z0 + 0.285), b=0) for s in (-1, 1)]
    carg = [caja(f"cargador_{i}", M["coyote"], (0.03, 0.05, 0.075), (0.205, (i - 1) * 0.065, z0 + 0.25), b=0.006, arriba=(0.9, 0.9)) for i in range(3)]
    ant = cil("antena", M["negro"], 0.004, 0.26, (-0.19, -0.08, z0 + 0.52), v=6)
    unir([*alas, est, *abd, esp, cue], "placas")
    unir(hom, "hombreras")
    C.foto("arm_mediana_torso", az=55.0, el=10.0, alto=0.84, ancho=0.9)
    C.exportar_glb("arm_mediana_torso", limite=3000, salida=SALIDA)


# ------------------------------------------------------------------------------------------------- piernas
def piernas():
    C.limpiar(muestras=96)
    M = mats()
    partes = []
    # Cinturón con placa de cadera
    partes.append(caja("cinturon", M["negro"], (0.2, 0.36, 0.05), (0, 0, 0.9), b=0.01))
    partes.append(caja("cadera", M["placa"], (0.05, 0.18, 0.1), (0.1, 0, 0.84), rot=(0, 8, 0), b=0.014))
    for s in (-1, 1):
        y = s * 0.1
        partes.append(caja(f"muslo_traje_{s}", M["traje"], (0.13, 0.12, 0.4), (0, y, 0.68), b=0.03))
        partes.append(caja(f"muslo_{s}", M["placa"], (0.05, 0.13, 0.3), (0.06, y, 0.7), rot=(0, 4, 0), b=0.014))
        partes.append(caja(f"muslo_lat_{s}", M["clara"], (0.11, 0.035, 0.22), (0.0, y + s * 0.06, 0.7), b=0.01))
        # Testigos cian en el muslo
        for k in range(2):
            partes.append(caja(f"testigo_muslo_{s}_{k}", M["testigo"], (0.004, 0.025, 0.006), (0.087, y, 0.66 - k * 0.025), b=0))
        # Rodillera angulosa
        partes.append(caja(f"rodillera_{s}", M["clara"], (0.06, 0.11, 0.12), (0.07, y, 0.46), rot=(0, -12, 0), b=0.016))
        partes.append(caja(f"rodilla_traje_{s}", M["traje"], (0.11, 0.1, 0.12), (0.0, y, 0.46), b=0.03))
        # Espinillera y pantorrilla
        partes.append(caja(f"espinillera_{s}", M["placa"], (0.05, 0.11, 0.3), (0.055, y, 0.25), rot=(0, 3, 0), b=0.014))
        partes.append(caja(f"pantorrilla_{s}", M["traje"], (0.11, 0.1, 0.32), (-0.01, y, 0.24), b=0.03))
        # Bota
        partes.append(caja(f"bota_{s}", M["negro"], (0.26, 0.11, 0.09), (0.04, y, 0.045), b=0.02))
        partes.append(caja(f"suela_{s}", M["goma"], (0.27, 0.115, 0.02), (0.04, y, 0.01), b=0.006))
    # Pistolera en el muslo derecho (−Y)
    partes.append(caja("pistolera", M["negro"], (0.06, 0.04, 0.17), (0.0, -0.19, 0.7), b=0.01))
    partes.append(caja("pistola", M["placa"], (0.03, 0.03, 0.08), (0.01, -0.19, 0.8), rot=(0, -15, 0), b=0.006))
    for s in (-1, 1):
        partes.append(caja(f"cincha_{s}", M["coyote"], (0.14, 0.13, 0.015), (0.0, s * 0.1 + (-0.03 if s < 0 else 0), 0.62), b=0.004))
    placas = [o for o in partes if o.data.materials and o.data.materials[0].name in ("placa", "placa_clara")]
    unir(placas, "placas")
    C.foto("arm_mediana_piernas", az=55.0, el=10.0, alto=0.86, ancho=0.9)
    C.exportar_glb("arm_mediana_piernas", limite=3000, salida=SALIDA)


if __name__ == "__main__":
    pieza = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "casco"
    {"casco": casco, "torso": torso, "piernas": piernas}[pieza]()
