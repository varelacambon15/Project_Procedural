"""Granadero (humanoide_granadero) — piloto del estándar de enemigos de Blender (18/12).

  blender -b -P tools/blender/enemigos/humanoide_granadero.py
  → raw/enemigos_v2/humanoide_granadero.glb   (NO va a assets/: sin integrar en el juego todavía)

Diseño: corpulento y ancho (1,90 m), lectura de silueta por tres masas: hombrera pesada a la IZQUIERDA, lanzagranadas
de tambor en el antebrazo DERECHO y tambor de munición a la espalda. Visera ancha con visor naranja. Cuerpo de traje
gris con chaleco y placas oliva; acento naranja (granadas, aros, boca del cañón). Volumen continuo: cada segmento entra
en el siguiente (gola, cintura bajo el chaleco, hombrera, bola de codo/rodilla, faldones sobre la cadera).
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _enemigo as E  # noqa: E402

NOMBRE = "humanoide_granadero"
ALTO = 1.90
# Presupuesto (triángulos leídos del GLB; el test lo vuelve a comprobar): total y por segmento con sus piezas.
LIMITE = 4000
POR_SEGMENTO = {"pelvis": 560, "mov_torso": 720, "mov_cabeza": 450, "mov_brazo_der": 320, "mov_brazo_izq": 400,
                "mov_antebrazo_der": 520, "mov_antebrazo_izq": 230, "mov_muslo_der": 160, "mov_muslo_izq": 160,
                "mov_espinilla_der": 300, "mov_espinilla_izq": 300}

E.escena()
M = E.materiales(traje=0x4b5462, oscuro=0x23272d, chaleco=0x4a4a36, acento=0xff8a2a, visor=0xff7a1a)
L, C, P = E.loft, E.capsula, E.placa

# ------------------------------------------------------------------ pelvis
E.unir("pelvis", [
    L("pelvis_a", [(0.84, 0, 0, .30, .22, 2.6), (0.90, 0, 0, .38, .26, 3), (0.98, 0, 0, .41, .28, 3), (1.06, 0, 0, .38, .26, 3), (1.12, 0, 0, .32, .23, 3)], M["oscuro"], n=14),
    P("faldon_frente", (.03, .17, .15), (.150, 0, .905), M["chaleco"], rot=(0, -0.18, 0)),
    P("faldon_d", (.16, .03, .17), (0, -.218, .905), M["chaleco"], rot=(0.12, 0, 0)),
    P("faldon_i", (.16, .03, .17), (0, .218, .905), M["chaleco"], rot=(-0.12, 0, 0)),
])
cint = [L("cinturon", [(1.00, 0, 0, .445, .315, 3.2), (1.065, 0, 0, .445, .315, 3.2)], M["chaleco"], n=14)]
for k, a in enumerate((-62, -30, 30, 62)):
    r = math.radians(a)
    x, y = .160 * math.cos(r), .225 * math.sin(r)
    cint.append(C("granada_%d" % k, (x + .012 * math.cos(r), y + .012 * math.sin(r), .985), (x + .012 * math.cos(r), y + .012 * math.sin(r), 1.045), .029, .029, M["acento"], n=6, casquete=1))
cint += [P("cartuchera_d", (.08, .07, .09), (-.10, -.20, 1.0), M["oscuro"], bisel=0), P("cartuchera_i", (.08, .07, .09), (-.10, .20, 1.0), M["oscuro"], bisel=0)]
E.unir("pieza_granadero_cinturon", cint)

# ------------------------------------------------------------------ torso
E.unir("mov_torso", [
    L("torso_a", [(1.02, 0, 0, .34, .25, 3), (1.14, .005, 0, .40, .29, 3), (1.28, .01, 0, .50, .34, 3.2), (1.40, 0, 0, .58, .36, 3.5),
                  (1.49, -.01, 0, .60, .33, 3.5), (1.555, -.015, 0, .42, .26, 3), (1.60, -.01, 0, .20, .17, 2.4)], M["traje"], n=16),
    L("chaleco", [(1.15, 0, 0, .445, .335, 3.3), (1.30, .015, 0, .555, .395, 3.5), (1.44, .005, 0, .625, .405, 3.8), (1.505, -.01, 0, .60, .36, 3.8)], M["chaleco"], n=16),
    L("gola", [(1.53, -.01, 0, .30, .25, 2.6), (1.60, -.01, 0, .26, .22, 2.4), (1.63, -.01, 0, .22, .19, 2.2)], M["oscuro"], n=12),
    P("placa_pecho", (.03, .30, .16), (.205, 0, 1.36), M["chaleco"], rot=(0, .08, 0)),
])
E.unir("pieza_granadero_tambor", [
    P("bastidor", (.08, .30, .30), (-.205, 0, 1.33), M["oscuro"]),
    E.cilindro("tambor", (-.29, -.17, 1.34), (-.29, .17, 1.34), .14, M["oscuro"], n=12),
    E.cilindro("aro_d", (-.29, -.185, 1.34), (-.29, -.165, 1.34), .147, M["acento"], n=12, bisel=0),
    E.cilindro("aro_i", (-.29, .165, 1.34), (-.29, .185, 1.34), .147, M["acento"], n=12, bisel=0),
])

# ------------------------------------------------------------------ cabeza
E.unir("mov_cabeza", [
    C("cuello", (0, 0, 1.53), (0, 0, 1.66), .072, .068, M["oscuro"], n=10, casquete=0),
    L("casco", [(1.64, 0, 0, .21, .23, 2.4), (1.70, 0, 0, .27, .29, 2.6), (1.78, -.005, 0, .28, .30, 2.8), (1.85, -.01, 0, .25, .26, 2.6),
                (1.89, -.015, 0, .17, .18, 2.2), (ALTO, -.015, 0, .06, .07, 2)], M["chaleco"], n=14),
    P("mascara", (.07, .19, .09), (.118, 0, 1.665), M["oscuro"], rot=(0, .15, 0)),
    P("visor", (.03, .25, .045), (.148, 0, 1.755), M["visor"], bisel=.004),
    P("oido_d", (.08, .035, .08), (-.01, -.147, 1.75), M["oscuro"], bisel=.01),
    P("oido_i", (.08, .035, .08), (-.01, .147, 1.75), M["oscuro"], bisel=.01),
])
E.unir("pieza_granadero_visera", [P("visera", (.11, .32, .022), (.125, 0, 1.795), M["chaleco"], rot=(0, -.10, 0), bisel=.006)])


# ------------------------------------------------------------------ brazos y piernas (s = -1 derecha, +1 izquierda)
def brazo(lado, s):
    partes = [
        L("deltoide_" + lado, [(1.36, 0, s * .285, .16, .17, 2.2), (1.44, 0, s * .28, .20, .20, 2.2), (1.52, -.005, s * .27, .19, .19, 2.2), (1.565, -.005, s * .255, .10, .10, 2)], M["traje"], n=12),
        C("biceps_" + lado, (-.005, s * .285, 1.42), (.02, s * .325, 1.215), .074, .063, M["traje"], n=10, casquete=1),
        C("codo_" + lado, (.03, s * .333, 1.215), (.03, s * .333, 1.19), .064, .064, M["oscuro"], n=8, casquete=1),
    ]
    if s < 0:  # derecha: hombrera ligera (la pesada va a la izquierda, como pieza)
        partes.append(L("hombrera_ligera", [(1.45, 0, s * .29, .20, .22, 2.4), (1.555, -.005, s * .275, .21, .22, 2.4), (1.59, -.01, s * .25, .12, .15, 2.2)], M["chaleco"], n=12))
    E.unir("mov_brazo_" + lado, partes)
    E.unir("mov_antebrazo_" + lado, [
        C("antebrazo_" + lado, (.03, s * .333, 1.19), (.06, s * .36, .975), .067, .058, M["traje"], n=10),
        L("brazal_" + lado, [(.99, .06, s * .36, .135, .145, 3), (1.15, .04, s * .345, .15, .16, 3)], M["chaleco"], n=10),
        L("puno_" + lado, [(.855, .075, s * .365, .08, .095, 2.6), (.90, .075, s * .365, .105, .12, 3), (.965, .07, s * .36, .10, .115, 3)], M["oscuro"], n=10),
    ])


def pierna(lado, s):
    E.unir("mov_muslo_" + lado, [
        L("muslo_" + lado, [(.58, .02, s * .14, .135, .155, 2.4), (.70, .015, s * .135, .16, .18, 2.6), (.84, .005, s * .128, .19, .21, 2.6),
                            (.96, 0, s * .125, .20, .22, 2.6), (1.03, -.005, s * .12, .17, .19, 2.4)], M["traje"], n=12, tapas=False),
        P("placa_muslo_" + lado, (.03, .13, .20), (.11, s * .13, .78), M["chaleco"], rot=(0, .05, 0)),
    ])
    E.unir("mov_espinilla_" + lado, [
        L("rodilla_" + lado, [(.52, .04, s * .14, .12, .13, 2.2), (.565, .045, s * .14, .15, .15, 2.2), (.61, .04, s * .14, .12, .13, 2.2)], M["oscuro"], n=10, tapas=False),
        P("rodillera_" + lado, (.05, .12, .12), (.115, s * .14, .565), M["chaleco"], rot=(0, .10, 0)),
        L("tibia_" + lado, [(.14, .03, s * .145, .10, .115, 2.4), (.30, .035, s * .145, .115, .13, 2.4), (.46, .04, s * .14, .13, .145, 2.4), (.56, .04, s * .14, .13, .14, 2.4)], M["traje"], n=10, tapas=False),
        P("espinillera_" + lado, (.03, .10, .30), (.105, s * .145, .33), M["chaleco"], rot=(0, -.06, 0)),
        L("bota_" + lado, [(0.0, .05, s * .15, .13, .30, 3.5), (.06, .05, s * .15, .135, .31, 3.5), (.11, .02, s * .15, .13, .22, 3), (.18, .025, s * .148, .11, .13, 2.6)], M["oscuro"], n=12),
    ])


for lado, s in (("der", -1), ("izq", 1)):
    brazo(lado, s); pierna(lado, s)

E.unir("pieza_granadero_hombrera", [
    L("hombrera", [(1.43, 0, .29, .245, .255, 2.4), (1.535, -.005, .275, .255, .265, 2.4), (1.60, -.01, .25, .16, .20, 2.2)], M["chaleco"], n=12),
    L("lama_1", [(1.365, 0, .30, .215, .225, 2.4), (1.43, 0, .30, .225, .235, 2.4)], M["chaleco"], n=12, tapas=False),
    P("remache", (.02, .05, .02), (.13, .30, 1.53), M["acento"], bisel=.004),
])
E.unir("pieza_granadero_lanzagranadas", [
    P("soporte", (.06, .05, .14), (.05, -.405, 1.05), M["chaleco"]),
    E.cilindro("tambor_lg", (.05, -.45, 1.12), (.07, -.45, .98), .085, M["oscuro"], n=12),
    E.cilindro("aro_lg", (.06, -.45, 1.058), (.061, -.45, 1.042), .089, M["acento"], n=12, bisel=0),
    C("canon_lg", (.07, -.45, .98), (.09, -.45, .80), .036, .034, M["oscuro"], n=8, casquete=1),
    E.cilindro("boca_lg", (.09, -.45, .815), (.095, -.45, .765), .046, M["acento"], n=10, bisel=0),
])

PIV = {"pelvis": (0, 0, 0), "mov_torso": (0, 0, 1.076), "mov_cabeza": (0, 0, 1.566)}
for lado, s in (("der", -1), ("izq", 1)):
    PIV["mov_brazo_" + lado] = (-.006, s * .262, 1.482)
    PIV["mov_antebrazo_" + lado] = (.03, s * .333, 1.20)
    PIV["mov_muslo_" + lado] = (-.005, s * .125, .94)
    PIV["mov_espinilla_" + lado] = (.035, s * .14, .565)
E.montar(PIV, {"pieza_granadero_cinturon": "pelvis", "pieza_granadero_tambor": "mov_torso", "pieza_granadero_visera": "mov_cabeza",
               "pieza_granadero_hombrera": "mov_brazo_izq", "pieza_granadero_lanzagranadas": "mov_antebrazo_der"})


# ------------------------------------------------------------------ clips (pose = {seg: (rx, ry, rz, dx, dy, dz)})
# Ejes de Blender sobre el pivote: ry<0 adelanta brazo/pierna y ry>0 inclina el torso hacia delante o dobla la rodilla;
# rx>0 lleva la mano hacia la izquierda (+Y); rz>0 adelanta el hombro derecho.
Z6 = (0, 0, 0, 0, 0, 0)
BASE = {"mov_brazo_der": (-.06, -.18, 0, 0, 0, 0), "mov_antebrazo_der": (0, -.35, 0, 0, 0, 0),
        "mov_brazo_izq": (.06, -.05, 0, 0, 0, 0), "mov_antebrazo_izq": (0, -.15, 0, 0, 0, 0)}


def suma(*ps):
    out = {}
    for p in ps:
        for k, v in p.items():
            out[k] = tuple(a + b for a, b in zip(out.get(k, Z6), v))
    return out


def mezcla(a, b, u):
    return {k: tuple(x + (y - x) * u for x, y in zip(a.get(k, Z6), b.get(k, Z6))) for k in set(a) | set(b)}


def suave(u):
    u = max(0.0, min(1.0, u)); return u * u * (3 - 2 * u)


def tramos(t, claves):
    """claves: [(t, pose, curva)] — interpola de la anterior a esta con `curva` (suave por defecto)."""
    for (t0, p0, _), (t1, p1, cur) in zip(claves, claves[1:]):
        if t <= t1:
            return mezcla(p0, p1, (cur or suave)((t - t0) / max(1e-6, t1 - t0)))
    return claves[-1][1]


def idle(t, dur=2.4):
    ph = 2 * math.pi * t / dur; b = math.sin(ph)
    return suma(BASE, {"mov_torso": (0, .02 + .015 * b, 0, 0, 0, .004 * b), "mov_cabeza": (0, -.012 * b, .08 * math.sin(ph), 0, 0, 0),
                       "mov_brazo_izq": (0, .03 * math.sin(ph + .5), 0, 0, 0, 0), "mov_brazo_der": (0, .015 * b, 0, 0, 0, 0)})


def andar(t, dur=1.0):
    ph = 2 * math.pi * t / dur; A = .42; s = math.sin(ph)
    rod = lambda f: .06 + .85 * max(0.0, math.cos(f)) ** 1.5  # noqa: E731
    return suma(BASE, {
        "pelvis": (0, 0, 0, 0, 0, -.94 * (1 - math.cos(A * s)) * .45),  # (la bota es rígida con la tibia: bajar más la hunde)
        "mov_muslo_der": (0, -A * s, 0, 0, 0, 0), "mov_muslo_izq": (0, A * s, 0, 0, 0, 0),
        "mov_espinilla_der": (0, rod(ph), 0, 0, 0, 0), "mov_espinilla_izq": (0, rod(ph + math.pi), 0, 0, 0, 0),
        "mov_torso": (0, .06, .07 * s, 0, 0, 0), "mov_cabeza": (0, -.04, -.06 * s, 0, 0, 0),
        "mov_brazo_izq": (0, -.32 * s, 0, 0, 0, 0), "mov_brazo_der": (0, .10 * s, 0, 0, 0, 0),
        "mov_antebrazo_izq": (0, -.12 - .10 * max(0.0, -s), 0, 0, 0, 0)})


APUNTA = suma(BASE, {"mov_torso": (0, .04, .20, 0, 0, 0), "mov_cabeza": (0, 0, -.16, 0, 0, 0),
                     "mov_brazo_der": (0, -1.24, 0, 0, 0, 0), "mov_antebrazo_der": (0, .27, 0, 0, 0, 0),
                     "mov_brazo_izq": (.14, -.50, 0, 0, 0, 0), "mov_antebrazo_izq": (0, -.90, 0, 0, 0, 0),
                     "mov_muslo_izq": (0, -.20, 0, 0, 0, 0), "mov_espinilla_izq": (0, .18, 0, 0, 0, 0),
                     "mov_muslo_der": (0, .12, 0, 0, 0, 0), "mov_espinilla_der": (0, .10, 0, 0, 0, 0), "pelvis": (0, 0, 0, 0, 0, -.03)})
RETROCESO = suma(APUNTA, {"mov_brazo_der": (0, .30, 0, 0, 0, 0), "mov_antebrazo_der": (0, -.22, 0, 0, 0, 0), "mov_torso": (0, -.10, -.04, 0, 0, 0),
                          "mov_cabeza": (0, .06, 0, 0, 0, 0), "pelvis": (0, 0, 0, -.03, 0, 0)})
GOLPE = suma(BASE, {"mov_torso": (0, -.30, -.10, 0, 0, 0), "mov_cabeza": (0, -.35, .12, 0, 0, 0), "pelvis": (0, 0, 0, -.05, 0, -.02),
                    "mov_brazo_der": (-.35, .10, 0, 0, 0, 0), "mov_brazo_izq": (.35, .12, 0, 0, 0, 0),
                    "mov_antebrazo_der": (0, -.25, 0, 0, 0, 0), "mov_antebrazo_izq": (0, -.45, 0, 0, 0, 0),
                    "mov_muslo_der": (0, -.08, 0, 0, 0, 0), "mov_muslo_izq": (0, -.08, 0, 0, 0, 0),
                    "mov_espinilla_der": (0, .14, 0, 0, 0, 0), "mov_espinilla_izq": (0, .14, 0, 0, 0, 0)})
CEDE = suma(BASE, {"pelvis": (0, 0, 0, 0, 0, -.20), "mov_muslo_der": (0, -.95, 0, 0, 0, 0), "mov_muslo_izq": (0, -.85, 0, 0, 0, 0),
                   "mov_espinilla_der": (0, 1.55, 0, 0, 0, 0), "mov_espinilla_izq": (0, 1.40, 0, 0, 0, 0),
                   "mov_torso": (0, .35, 0, 0, 0, 0), "mov_cabeza": (0, .20, 0, 0, 0, 0),
                   "mov_brazo_der": (-.25, -.10, 0, 0, 0, 0), "mov_brazo_izq": (.25, -.10, 0, 0, 0, 0)})
TENDIDO = {"pelvis": (0, -1.50, 0, 0, 0, .35),  # (boca arriba se apoya en el tambor de la espalda)
           "mov_muslo_der": (0, -.30, 0, 0, 0, 0), "mov_muslo_izq": (0, -.18, 0, 0, 0, 0),
           "mov_espinilla_der": (0, .40, 0, 0, 0, 0), "mov_espinilla_izq": (0, .25, 0, 0, 0, 0),
           "mov_torso": (0, -.10, 0, 0, 0, 0), "mov_cabeza": (0, -.25, .30, 0, 0, 0),
           "mov_brazo_der": (-.90, -.40, 0, 0, 0, 0), "mov_brazo_izq": (.90, -.40, 0, 0, 0, 0),
           "mov_antebrazo_der": (0, -.60, 0, 0, 0, 0), "mov_antebrazo_izq": (0, -.60, 0, 0, 0, 0)}
REBOTE = suma(TENDIDO, {"pelvis": (0, .05, 0, 0, 0, .03), "mov_cabeza": (0, .10, 0, 0, 0, 0)})
cae = lambda u: u * u  # noqa: E731  (gravedad: acelera)

POSES = {
    "idle": (2.4, idle),
    "andar": (1.0, andar),
    "atacar": (0.9, lambda t: tramos(t, [(0, idle(0), None), (.28, APUNTA, None), (.36, RETROCESO, lambda u: math.sqrt(max(0, u))), (.55, APUNTA, None), (.9, idle(0), None)])),
    "recibir_dano": (0.45, lambda t: tramos(t, [(0, idle(0), None), (.07, GOLPE, lambda u: 1 - (1 - u) ** 2), (.45, idle(0), None)])),
    "caer": (1.4, lambda t: tramos(t, [(0, idle(0), None), (.35, CEDE, None), (1.05, TENDIDO, cae), (1.2, REBOTE, None), (1.4, TENDIDO, None)])),
}
E.clips(POSES)
E.exportar(NOMBRE, LIMITE, POR_SEGMENTO)
