#!/usr/bin/env python3
"""Mezclas de sonidos a partir de GRABACIONES del pack (assets/sonidos): menús, avisos, botín, robots y sucesos de sala.

El usuario no quiere sonidos «de píxel»: aquí no hay osciladores. Cada receta apila grabaciones (cerrojos, tapas, chapa,
escombros, humo) recortadas, más lentas o más rápidas, al revés, filtradas y con un poco de sala.
  python3 tools/mezcla-sonidos.py            escribe assets/sonidos/mezcla/*.ogg y src/data/mezclas.json
Necesita numpy y ffmpeg. Determinista: la misma entrada da la misma mezcla.
"""
import json, os, subprocess, sys, zlib
import numpy as np

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PACK = os.path.join(RAIZ, "assets/sonidos"); SALIDA = os.path.join(PACK, "mezcla"); TABLA = os.path.join(RAIZ, "src/data/mezclas.json"); SR = 44100
R = "recarga/"; M6 = R + "lmg/m60/fly_m60_"; MK = R + "lmg/mk48/fly_mk48_"; PY = R + "revolver/python/fly_357_"; AR = R + "rifle/generica/fly_assault_"; SRM = R + "shotgun/cargador/fly_srm1216_"
_c = {}


def lee(f):
    if f not in _c:
        b = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(PACK, f + ".ogg"), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
        x = np.frombuffer(b, np.float32).astype(np.float64); p = np.abs(x).max(); i = np.argmax(np.abs(x) > p * 0.02); _c[f] = x[max(0, i - 40):] / p
    return _c[f]


def filtra(x, lp=None, hp=None, orden=2):
    """Butterworth por FFT con su fase (sin eco previo)."""
    n = 1 << int(np.ceil(np.log2(len(x) + SR // 4))); X = np.fft.rfft(x, n); s = 1j * np.fft.rfftfreq(n, 1 / SR)
    for f, alto in ((lp, False), (hp, True)):
        if f:
            z = s / f; H = 1 / (z * z + 1.41421 * z + 1) if orden == 2 else 1 / (z + 1); X = X * (H * (z ** orden if alto else 1))
    return np.fft.irfft(X, n)[: len(x)]


def capa(f, v=1.0, en=0.0, rate=1.0, rate2=None, lp=None, hp=None, rev=False, corta=None, desde=0.0, sube=0.0, baja=None, sat=0):
    """Una grabación: `rate`→`rate2` cambia la velocidad a lo largo (motor que coge vueltas o se para); `corta` y `desde` en s del original."""
    x = lee(f); x = x[int(desde * SR):]; x = x[: int(corta * SR)] if corta else x
    if rev: x = x[::-1]
    if rate2 is None: pos = np.arange(0, len(x) - 1, rate)
    else:
        n = int(len(x) / ((rate + rate2) / 2)); pos = np.cumsum(np.linspace(rate, rate2, n)); pos = pos[pos < len(x) - 1]
    if max(rate, rate2 or 0) > 1.05: x = filtra(x, lp=min(16000, 20000 / max(rate, rate2 or 0)))
    y = np.interp(pos, np.arange(len(x)), x); y = filtra(y, lp, hp) if lp or hp else y
    if sube: k = min(len(y), int(sube * SR)); y[:k] *= np.linspace(0, 1, k) ** 2
    k = min(len(y), int((baja if baja is not None else (0.03 if corta else 0.008)) * SR)); y[len(y) - k:] *= np.linspace(1, 0, k) ** 1.5
    if sat: y = np.tanh(y * sat) / np.tanh(sat)
    return en, y * v


def sala(x, seg, v, rng, lp=3500):
    """Cola de sala: ruido que se apaga, oscurecido."""
    n = int(seg * SR); ir = filtra(rng.standard_normal(n) * np.exp(-np.arange(n) / (n / 5.5)), lp=lp, hp=140); ir /= np.sqrt((ir ** 2).sum()); m = len(x) + n; L = 1 << int(np.ceil(np.log2(m)))
    y = np.fft.irfft(np.fft.rfft(x, L) * np.fft.rfft(ir, L), L)[:m]; y[: len(x)] += 0; o = np.zeros(m); o[: len(x)] = x; return o + y * v


def fuerte(x):
    w = SR // 10; c = np.concatenate([[0], np.cumsum(x ** 2)]); return float(np.sqrt((c[w:] - c[:-w]).max() / w)) if len(x) > w else float(np.sqrt((x ** 2).sum() / w))


def monta(capas, nivel, rng, eco=None, lp=None):
    n = int(max(en * SR + len(y) for en, y in capas)) + 1; o = np.zeros(n)
    for en, y in capas: i = int(en * SR); o[i: i + len(y)] += y
    if eco: o = sala(o, eco[0], eco[1], rng, eco[2] if len(eco) > 2 else 3500)
    o = filtra(o, lp=lp, hp=32); o *= nivel / max(1e-9, fuerte(o)); p = np.abs(o).max()
    if p > 0.85: o = np.where(np.abs(o) > 0.6, np.sign(o) * (0.6 + 0.35 * np.tanh((np.abs(o) - 0.6) / 0.35)), o)
    k = np.abs(o) > 0.0008; o = o[: len(o) - np.argmax(k[::-1])] if k.any() else o; k = min(len(o), int(0.012 * SR)); o[len(o) - k:] *= np.linspace(1, 0, k); return o


# --- recetas: id -> (nivel, tomas, función(k = número de toma, j = variación de velocidad) -> capas, sala, corte final)
Rc = {}
def receta(i, nivel, f, tomas=3, eco=None, lp=None): Rc[i] = (nivel, tomas, f, eco, lp)
e = lambda l, k: l[k % len(l)]
CARNE = ["impactos/bala_carne_%d" % i for i in range(4)]; CHAPA = ["impactos/bala_metal_%d" % i for i in (1, 2, 0)]; ROCA = ["explosion/escombros_rock_%d" % i for i in range(3)]; VIDRIO = ["impactos/bala_cristal_%d" % i for i in range(3)]
EQUIPO = ["movimiento/sprint_equipo_%d" % i for i in range(4)]; PUNO = ["melee/punos_golpe_carne_%d" % i for i in range(3)]; CULATA = ["melee/culatazo_%d" % i for i in range(3)]
GRAVE = "explosion/grave_granada"; GRAVE2 = "explosion/grave_cohete"; HUMO = "explosion/humo_inicio"; HUMO2 = "explosion/humo_0"; BOTON = R + "rifle/fal/fly_fnfal_button"; MARTILLO = "accion/martillo/fly_pistol_hammer"

giro = lambda v, en, a, b, **kw: capa(PY + "spin", v, en, a, b, **kw)

# Menús: un gatillo apagado al mover; cargador que asienta al confirmar; el que se suelta al volver
receta("uiMueve", 0.022, lambda k, j: [capa(MARTILLO, 1, 0, 0.72 * j, lp=2400), capa(e(EQUIPO, k), 0.12, 0, 1.3, lp=1800, corta=0.05)])
receta("uiOk", 0.075, lambda k, j: [capa(e([R + "pistol/generica/fly_pistol_mag_in", R + "sniper/generica/fly_sniper_mag_in", R + "rifle/m14/fly_m14_mag_in"], k), 1, 0, 0.8 * j, lp=4200, corta=0.16), capa(BOTON, 0.35, 0.05, 0.9 * j, lp=5000), capa(GRAVE, 0.18, 0, 1.6, lp=260, corta=0.1)])
receta("uiAtras", 0.05, lambda k, j: [capa(e([SRM + "mag_out", R + "rifle/fal/fly_fnfal_mag_out", R + "rifle/m14/fly_m14_mag_out"], k), 1, 0, 0.78 * j, lp=2900)])
# Mecanismos y avisos
receta("cierre", 0.13, lambda k, j: [capa(e([MK + "close", PY + "close", AR + "mag_in"], k), 1, 0, 0.9 * j, lp=6500, corta=0.32), capa("accion/cerrojo/fly_m14_bolt_release", 0.5, 0.05, 0.85 * j)])
receta("carga", 0.14, lambda k, j: [capa(e([AR + "charge", R + "rifle/m16/fly_m16_charge", R + "smg/mp5/fly_mp5_charge"], k), 1, 0, 0.95 * j)])
receta("vacio", 0.1, lambda k, j: [capa(e(["seco/rifle", "seco/lmg", "seco/sniper"], k), 1, 0, 0.95 * j)])
receta("pieza", 0.035, lambda k, j: [capa(e([R + "revolver/judge/fly_judge_load_00", R + "revolver/judge/fly_judge_load_01", M6 + "place_belt"], k), 1, 0, 0.95 * j, lp=5000)])
receta("guardia", 0.24, lambda k, j: [capa(e(CHAPA, k), 1, 0, 0.58 * j, lp=2200, corta=0.32, baja=0.2), capa(GRAVE, 0.6, 0, 1.1, lp=500), capa(M6 + "box_on", 0.4, 0.02, 0.7)])
receta("gana", 0.17, lambda k, j: [capa(HUMO, 0.5, 0, 0.9 * j, lp=1500, rev=True, corta=0.35, sube=0.12), capa(e([AR + "mag_in", R + "sniper/wa2000/fly_wa2000_mag_in", R + "smg/mp7/fly_mp7_charge"], k), 1, 0.3, 0.75 * j, lp=4500, corta=0.26), capa(GRAVE, 0.5, 0.3, 1.2, lp=300)])
receta("detecta", 0.17, lambda k, j: [capa(GRAVE2, 1, 0, 0.95 * j, lp=420), capa(e([M6 + "box_on", MK + "pull", M6 + "charge"], k), 0.4, 0.0, 0.6 * j, lp=1500)], eco=(0.7, 0.55, 1300))
receta("nucleo", 0.45, lambda k, j: [capa(GRAVE2, 1, 0, 0.55 * j, lp=600), capa("explosion/cohete_cerca", 0.7, 0, 0.6 * j, lp=700), capa(M6 + "lid_close", 0.3, 0, 0.5, lp=1200)], eco=(0.9, 0.3, 700))
receta("aviso", 0.115, lambda k, j: [capa("accion/bombeo/fly_shotgun_pump_back", 1, 0, 0.82 * j, lp=3800), capa("accion/bombeo/fly_shotgun_pump_forward", 1, 0.12, 0.82 * j, lp=3800)], tomas=2)
receta("alarma", 0.3, lambda k, j: [q for t in (0, 0.24) for q in (capa(M6 + "lid_close", 1, t, 0.62 * j, lp=2600, corta=0.3), capa(GRAVE, 0.8, t, 0.95, lp=420))], tomas=2, eco=(0.5, 0.3, 1500))
receta("fallo", 0.065, lambda k, j: [capa(e(["seco/shotgun", "seco/lmg"], k), 1, 0, 0.62 * j, lp=1500), capa(MARTILLO, 0.5, 0.09, 0.55, lp=1400)], tomas=2)
receta("acierto", 0.2, lambda k, j: [capa(e(CULATA, k), 1, 0, 1.15 * j, corta=0.16), capa(R + "smg/mp5/fly_mp5_mag_in", 0.6, 0, 1.1 * j, corta=0.12)])
# Impactos en el cuerpo del enemigo, encima de la grabación que ya suena
receta("casco", 0.14, lambda k, j: [capa(e(CHAPA, k), 0.8, 0, 1.15 * j, hp=500, corta=0.09, baja=0.06), capa(e(CARNE, k), 0.8, 0, 1.1 * j, corta=0.14), capa(R + "sniper/wa2000/fly_wa2000_mag_in", 0.35, 0.004, 1.1, corta=0.1)])
receta("chapa", 0.25, lambda k, j: [capa(e(CHAPA, k), 1, 0, 0.85 * j, corta=0.22, baja=0.15), capa(GRAVE, 0.4, 0, 1.5, lp=600, corta=0.12)])
receta("cuerpo", 0.24, lambda k, j: [capa(e(CARNE, k), 1, 0, 0.82 * j, lp=4200, corta=0.2), capa(e(PUNO, k), 0.8, 0, 0.95 * j, lp=3000, corta=0.16)])
receta("baja", 0.32, lambda k, j: [capa(e(CARNE, k + 1), 1, 0, 0.66 * j, lp=3600, corta=0.26), capa(e(PUNO, k), 1, 0, 0.62 * j, lp=2200, corta=0.26), capa(GRAVE, 0.7, 0, 1.0, lp=300), capa(e(EQUIPO, k), 0.5, 0.06, 0.8, lp=4000)])
# Botín: una caja de munición que cae y se abre; cuanto mejor, más hierro y más sala
for n in range(5):
    receta("botin%d" % n, [0.1, 0.13, 0.17, 0.22, 0.27][n], lambda k, j, n=n: [capa(e([M6 + "box_on", M6 + "place_belt", M6 + "charge"], k), 1, 0, (0.98 - 0.05 * n) * j, lp=5200 - 300 * n)]
        + ([capa(e([R + "sniper/generica/fly_sniper_bf", "accion/cerrojo/fly_sniper_bd"], k), 0.8, 0.1, 0.95 - 0.05 * n)] if n > 0 else []) + ([capa(MK + "close", 0.8, 0.17, 0.95 - 0.06 * n, lp=5000)] if n > 1 else [])
        + ([capa(M6 + "lid_close", 0.9, 0.24, 0.72, lp=3600, corta=0.6), capa(GRAVE, 0.8, 0.24, 0.85, lp=380)] if n > 2 else []) + ([capa(HUMO, 0.5, 0.05, 0.8, lp=2200, rev=True, corta=0.42, sube=0.2), capa(GRAVE2, 1.1, 0.5, 0.55, lp=420), capa(M6 + "lid_close", 0.7, 0.5, 0.5, lp=2200)] if n > 3 else []),
        eco=(0.35 + 0.25 * n, 0.12 + 0.09 * n, 2600), tomas=3 if n < 3 else 2)
# Puertas de los niveles
receta("puertaCierra", 0.4, lambda k, j: [capa(M6 + "lid_close", 1, 0, 0.5 * j, lp=2600, corta=0.4, baja=0.25), capa(GRAVE2, 1, 0, 0.7, lp=500), capa("melee/hacha_golpe_0", 0.4, 0, 0.6, lp=2000), capa(MK + "close", 0.6, 0.2, 0.6, lp=3000)], tomas=2, eco=(0.8, 0.35, 1800))
receta("puertaCerrojo", 0.24, lambda k, j: [capa("accion/cerrojo/fly_sniper_bf", 1, 0, 0.6 * j, lp=4000), capa(M6 + "box_on", 0.8, 0.1, 0.6 * j, lp=3000), capa(GRAVE, 0.4, 0.1, 1.2, lp=400)], tomas=2, eco=(0.4, 0.2))
receta("puertaAbre", 0.22, lambda k, j: [capa("accion/cerrojo/fly_sniper_bb", 1, 0, 0.6 * j, lp=4000), capa(HUMO, 0.7, 0.08, 1.1, hp=500, lp=5200, corta=0.7, baja=0.4), capa("explosion/escombros_dirt_0", 0.6, 0.2, 0.45, lp=420, corta=0.6, sube=0.1, baja=0.3)], tomas=2, eco=(0.4, 0.2))

receta("secreto.knock", 0.2, lambda k, j: [q for i, t in enumerate((0, 0.19, 0.5)) for q in (capa("efectos/rebote_wood_%d" % ((i + k) % 3), 1, t, 0.55 * j, lp=900, corta=0.16), capa(GRAVE, 0.4, t, 1.3, lp=300, corta=0.12))], tomas=2, eco=(0.4, 0.25, 800))
receta("secreto.trigger", 0.24, lambda k, j: [capa(M6 + "box_on", 1, 0, 0.62 * j, lp=3000), capa(BOTON, 0.5, 0.14, 0.8), capa(BOTON, 0.5, 0.23, 0.75), capa(MK + "close", 1, 0.34, 0.6 * j, lp=3000)], tomas=1, eco=(0.5, 0.25))
receta("secreto.groan", 0.26, lambda k, j: [capa("explosion/escombros_dirt_1", 1, 0, 0.4 * j, lp=480, corta=0.25, sube=0.06, baja=0.2), capa(M6 + "open", 0.6, 0.02, 0.4, lp=1100, corta=0.2, baja=0.1)], tomas=1, eco=(0.6, 0.3, 900))
receta("secreto.move", 0.24, lambda k, j: [capa("explosion/escombros_rock_1", 0.6, 0, 0.6, lp=1500, corta=1.1, sube=0.1, baja=0.5), capa("explosion/escombros_dirt_2", 1, 0, 0.5, lp=420, corta=0.92, sube=0.1, baja=0.4), giro(0.3, 0.1, 0.4, 0.5, lp=1200)], tomas=1, eco=(0.6, 0.25, 900))
receta("secreto.stop", 0.36, lambda k, j: [capa(M6 + "lid_close", 1, 0, 0.42, lp=1700, corta=0.4), capa(GRAVE2, 1, 0, 0.65, lp=420)], tomas=1, eco=(0.8, 0.35, 1200))
receta("secreto.dull", 0.2, lambda k, j: [capa("efectos/rebote_wood_1", 1, 0, 0.5, lp=700, corta=0.2), capa(PUNO[0], 0.7, 0, 0.7, lp=700, corta=0.2)], tomas=1)
# Inyector: émbolo y siseo corto
receta("inyecta", 0.17, lambda k, j: [capa(SRM + "mag_out", 1, 0, 1.1 * j), capa(HUMO, 0.7, 0.05, 1.9, hp=900, corta=0.5, baja=0.3), capa(BOTON, 0.6, 0.3, 0.9)], tomas=2)

# Granada de tiempo en el aire: escape de reloj (la grabación del pack era un pitido a 5,6 kHz)
receta("cuentaTiempo", 0.12, lambda k, j: [q for i in range(16) for q in (capa(MARTILLO, 1 if i % 2 else 0.75, 0.25 * i, 0.9 if i % 2 else 0.78, lp=3200), capa(GRAVE, 0.12, 0.25 * i, 1.8, lp=300, corta=0.05))], tomas=1, eco=(0.25, 0.25, 2600))

# Avisos de ataque: el golpe llega AL FINAL. Largos: el juego usa solo los últimos segundos que necesite.
def pasos_que_se_juntan(f, dur, d0, d1, v, **kw):
    o, t, d = [], 0.0, d0
    while t < dur - 0.02: o.append(capa(f, v * (0.35 + 0.65 * t / dur), t, **kw)); u = t / dur; t += d0 * (d1 / d0) ** u
    return o
receta("aviso.melee", 0.3, lambda k, j: [capa("melee/cuchillo_swing_1", 0.5, 1.2, 0.55, lp=2600, corta=0.3), capa(HUMO, 1, 0.2, 0.68, rev=True, lp=900, sube=0.6), capa(EQUIPO[0], 0.5, 1.05, 0.8, lp=3000)], tomas=1)
receta("aviso.shot", 0.3, lambda k, j: [capa("efectos/apuntar_rifle", 0.9, 1.05, 1.15, lp=6000), capa("accion/cerrojo/fly_sniper_bf", 1, 1.26, 1.05), capa(HUMO, 0.35, 0.7, 1.35, rev=True, lp=1400, sube=0.4)], tomas=1)
receta("aviso.charge", 0.3, lambda k, j: [capa(PY + "spin", 0.35, 0.0, 0.32, 1.5, lp=4200, sube=0.4), capa(PY + "spin", 0.7, 0.78, 0.6, 2.2, lp=5000), capa("explosion/cohete_cerca", 0.9, 0.05, 1.05, rev=True, lp=1100, sube=0.8)], tomas=1)
receta("aviso.beam", 0.3, lambda k, j: pasos_que_se_juntan(MARTILLO, 1.6, 0.26, 0.06, 0.4, rate=0.75, lp=1900) + [capa("explosion/cohete_cerca", 0.9, 0.0, 1.06, rev=True, hp=700, lp=3200, sube=1.0)], tomas=1)
receta("aviso.fall", 0.3, lambda k, j: [capa("explosion/cohete_0", 1, 0, 1.55, rev=True, corta=2.48, hp=260, lp=3600, sube=1.1), capa("explosion/escombros_dirt_1", 0.3, 0.6, 1.0, rev=True, corta=1.0, lp=1800, sube=0.6)], tomas=1)
receta("aviso.beep", 0.3, lambda k, j: [capa("seco/smg", 1, 0, 1.0, corta=0.085, lp=5200), capa(GRAVE, 0.5, 0, 1.7, lp=420, corta=0.08)], tomas=1)

# Enemigos. Soldados: equipo, golpe sobre el blindaje y la radio que se abre o se corta (nada de gargantas calculadas).
radio = lambda en, seg, v=0.5, d=0.1: [capa(BOTON, 0.7, en, 1.2, hp=700, lp=4200), capa(HUMO, v, en + 0.012, 1.9, desde=d, corta=seg * 1.9, hp=700, lp=3200, baja=0.02, sat=2.5), capa(BOTON, 0.5, en + 0.012 + seg, 1.35, hp=700, lp=4200)]
N = 0.1
receta("voz.raso", N, lambda k, j: radio(0, 0.12, 0.5, 0.05 + 0.1 * k) + [capa("efectos/apuntar_pistola", 1, 0.06, 1.05 * j)])
receta("voz.soldado", N, lambda k, j: radio(0, 0.16, 0.5, 0.05 + 0.1 * k) + [capa("efectos/apuntar_rifle", 1, 0.08, 0.98 * j), capa(e(EQUIPO, k), 0.6, 0.1, 0.9)])
receta("voz.raso_ay", N, lambda k, j: [capa(e(PUNO, k), 1, 0, 1.05 * j, corta=0.24), capa(e(EQUIPO, k), 0.7, 0.03, 1.1 * j)])
receta("voz.soldado_ay", N, lambda k, j: [capa(e(PUNO, k), 1, 0, 0.85 * j, corta=0.28), capa(e(EQUIPO, k + 1), 0.8, 0.03, 0.9 * j), capa(e(CHAPA, k), 0.25, 0, 0.8, corta=0.08, lp=3000)])
caida = lambda k, j, r, p: [capa(e(PUNO, k), 1, 0, r * j, corta=0.4), capa(e(EQUIPO, k), 0.7, 0.05, r), capa("melee/patada_%d" % (k % 3), p, 0.34, r * 0.8, lp=1800, corta=0.4), capa("objetos/arma_fly_weapon_pickup_0%d" % (k % 2), 0.7, 0.42, 0.85 * r, lp=5000)]
receta("voz.raso_muere", N, lambda k, j: caida(k, j, 1.05, 0.9) + radio(0.12, 0.2, 0.35, 0.1 + 0.1 * k)[1:])
receta("voz.soldado_muere", N, lambda k, j: caida(k, j, 0.88, 1.0) + radio(0.12, 0.26, 0.35, 0.1 + 0.1 * k)[1:])
receta("voz.casco_corte", N, lambda k, j: [capa(e(CHAPA, k), 1, 0, 1.0 * j, corta=0.1, baja=0.07), capa(e(CARNE, k), 0.7, 0, 1.0 * j, corta=0.18)] + radio(0.07, 0.24, 0.6, 0.1 + 0.1 * k)[1:])
# Lanzador de energía: aire que se aspira y cristal que cruje
receta("voz.eter", N, lambda k, j: [capa(e(VIDRIO, k), 0.5, 0, 0.6 * j, rev=True, lp=4200, sube=0.5, corta=0.6), capa(HUMO, 1, 0, 0.95 * j, rev=True, hp=220, lp=2400, sube=0.4)], eco=(0.8, 0.5, 3000))
receta("voz.eter_ay", N, lambda k, j: [capa(e(VIDRIO, k), 1, 0, 0.85 * j, corta=0.3, baja=0.2, hp=300, lp=6000), capa(HUMO, 0.7, 0, 1.3, corta=0.3, hp=400, lp=3000)], eco=(0.4, 0.35))
receta("voz.eter_muere", N, lambda k, j: [capa(e(VIDRIO, k), 1, 0, 0.62 * j, lp=6000), capa(e(VIDRIO, k + 1), 0.6, 0.18, 0.5 * j, lp=4000), capa(HUMO, 1, 0.02, 0.8, lp=2600), capa(GRAVE2, 0.7, 0, 0.8, lp=400)], eco=(0.9, 0.4, 2600))
# Fallo de código: interferencia cortada a tijera, sin bajar la resolución
def tijera(k, trozos, fuente=(HUMO, HUMO2, ROCA[0])):
    rng = np.random.default_rng(40 + k); o, t = [], 0.0
    for i in range(trozos): L = 0.025 + rng.random() * 0.06; o.append(capa(e(fuente, i + k), 0.5 + rng.random() * 0.5, t, 0.8 + rng.random() * 0.9, desde=0.03 + rng.random() * 0.35, corta=L, hp=250 + rng.random() * 600, lp=2600 + rng.random() * 3200, baja=0.002, rev=rng.random() < 0.4, sat=2)); t += L * (0.7 + rng.random() * 0.8)
    return o
receta("voz.fallo", N, lambda k, j: tijera(k, 7) + [capa(GRAVE, 0.8, 0, 0.9, lp=350)])
receta("voz.fallo_ay", N, lambda k, j: tijera(k + 5, 5) + [capa(e(PUNO, k), 0.8, 0, 0.9, corta=0.2)])
receta("voz.fallo_salto", N, lambda k, j: [capa(HUMO, 1, 0, 1.9 * j, rev=True, hp=300, lp=5000, corta=0.5, sube=0.15)] + [(t + 0.24, y) for t, y in tijera(k + 9, 3)] + [capa(GRAVE, 0.9, 0.25, 1.3, lp=500)])
receta("voz.fallo_muere", N, lambda k, j: tijera(k + 12, 16) + [capa(GRAVE2, 1, 0, 0.7, lp=420), capa(e(ROCA, k), 0.4, 0.2, 0.9, hp=400, corta=0.8)])
# Robots: trinquetes, engranajes, tapas y aire a presión
receta("voz.dron", N, lambda k, j: [giro(1, 0, 1.0 * j, 1.9 * j, corta=0.5, hp=250), capa(R + "smg/kiparis/fly_kiparis_charge", 0.7, 0.2, 1.25 * j, corta=0.25)])
receta("voz.enjambre", N, lambda k, j: [giro(1, 0, 1.9 * j, 2.6 * j, corta=0.34, desde=0.1 * k, hp=400), capa(BOTON, 0.7, 0.1, 1.5 * j)])
receta("voz.arana", N, lambda k, j: [giro(1, 0, 1.3 * j, 2.2 * j, corta=0.55, desde=0.05 * k, hp=300), capa(HUMO2, 0.5, 0.08, 1.6, hp=900, lp=6000, corta=0.5)])
receta("voz.torreta", N, lambda k, j: [giro(0.8, 0, 0.7 * j, 1.5 * j, corta=0.5), capa(M6 + "charge", 1, 0.3, 0.85 * j)])
receta("voz.centinela", N, lambda k, j: [giro(0.7, 0, 0.42 * j, 0.8 * j, lp=2600), capa(M6 + "lid_close", 1, 0.55, 0.6 * j, lp=2600, corta=0.5), capa(GRAVE2, 0.8, 0.55, 0.7, lp=380)], eco=(0.5, 0.25))
receta("voz.rodante", N, lambda k, j: [giro(1, 0, 0.6 * j, 1.8 * j, lp=4200), capa(e(["accion/cerrojo/fly_sniper_bf", M6 + "box_on"], k), 0.9, 0.42, 0.85)])
receta("voz.bombardero", N, lambda k, j: [capa(M6 + "open", 1, 0, 0.72 * j, lp=3600, corta=0.6), capa(HUMO, 0.6, 0.12, 0.9, hp=300, lp=2400, corta=0.5)])
receta("voz.reparador", N, lambda k, j: [capa(SRM + "twist", 1, 0, 1.05 * j), capa(R + "rifle/galil/fly_galil_futz", 0.6, 0.18, 1.1 * j)])
receta("voz.sabueso", N, lambda k, j: [capa("explosion/escombros_dirt_%d" % (k % 3), 1, 0, 0.42 * j, lp=700, corta=0.26, sube=0.05, baja=0.2, sat=3), giro(0.6, 0.05, 0.5 * j, 0.9 * j, lp=2400, corta=0.4), capa(R + "crossbow/ballesta/fly_crossbow_latch", 0.8, 0.42, 0.9 * j)])
for q, f, r in (("dron", 0, 1.2), ("arana", 1, 1.3), ("enjambre", 2, 1.5), ("torreta", 0, 0.8), ("centinela", 1, 0.62), ("rodante", 2, 0.95), ("bombardero", 0, 0.72), ("reparador", 1, 1.1), ("bola", 2, 1.05), ("mech", 0, 0.48), ("sabueso", 1, 0.9)):
    receta("voz.%s_ay" % q, N, lambda k, j, f=f, r=r: [capa(e(CHAPA, k + f), 1, 0, r * j, corta=0.2, baja=0.14, lp=7000), capa(M6 + "box_on", 0.5, 0.004, r * 0.95, lp=4500), capa(HUMO2, 0.45, 0.02, 1.5, hp=1800, corta=0.3, desde=0.1 * k, baja=0.15)])
def apaga(r, peso):
    return lambda k, j: [capa(e(CHAPA, k), 0.9, 0, r * j, corta=0.25, baja=0.18), capa("explosion/aturdidora_%d" % (k % 3), 0.5 * peso, 0, 0.9, lp=2400, corta=0.4, baja=0.3), giro(0.8, 0.12, 1.5 * r, 0.22 * r, lp=4000), capa(e(ROCA, k), 0.4, 0.2, r, hp=300, corta=0.9), capa(M6 + "lid_close", 0.6 * peso, 0.62 / max(0.6, r), 0.7 * r, lp=2600, corta=0.5)]
receta("voz.dron_muere", N, apaga(1.15, 0.8)); receta("voz.robot_muere", N, apaga(0.85, 1)); receta("voz.patas_muere", N, apaga(1.3, 0.6)); receta("voz.centinela_muere", N, apaga(0.6, 1.4), eco=(0.6, 0.25)); receta("voz.sabueso_muere", N, apaga(0.95, 1))
receta("voz.mech_canones", N, lambda k, j: [giro(1, 0, 0.35 * j, 1.9 * j, lp=4500), giro(0.5, 0.25, 0.5 * j, 2.2 * j, lp=3000, desde=0.1), capa("accion/cerrojo/fly_sniper_bf", 0.9, 0.9, 0.6 * j), capa(GRAVE, 0.7, 0.9, 1, lp=420)])
receta("voz.mech_alarma", N, lambda k, j: [q for t in (0, 0.44, 0.88) for q in (capa(M6 + "lid_close", 1, t, 0.42 * j, lp=2000, corta=0.2, baja=0.1), capa(GRAVE2, 1, t, 0.8, lp=360), capa(HUMO2, 0.35, t + 0.05, 0.9, hp=300, lp=1800, corta=0.25))], eco=(0.6, 0.35, 1600))

# Sucesos de sala: lo que sonaba a campana, sirena o pitido
receta("suceso.datos", N, lambda k, j: [giro(1, 0, 1.4 * j, 1.1 * j, hp=500, corta=0.4, desde=0.1 * k)] + [capa(BOTON, 0.6, 0.35 + 0.07 * i + 0.02 * ((i * 7 + k) % 3), 1.2 + 0.05 * ((i + k) % 3), hp=300) for i in range(4 + k)], eco=(0.4, 0.2))
receta("suceso.alarma", N, lambda k, j: [capa(M6 + "lid_close", 1, 0, 0.4 * j, lp=1200), capa(M6 + "lid_close", 0.7, 0.7, 0.38 * j, lp=1000), capa(GRAVE2, 1, 0, 0.6, lp=300)], eco=(1.8, 0.9, 900))
receta("suceso.sirena", N, lambda k, j: [capa("explosion/cohete_%d" % (k % 2), 1, 0, 0.6 * j, rev=k == 1, corta=2.3, lp=420, sube=1.0, baja=1.6)], eco=(1.2, 0.7, 500))
receta("suceso.lata", N, lambda k, j: [capa(e([M6 + "box_on", M6 + "place_belt", MK + "pull"], k), 1, 0, 0.8 * j, hp=300), capa(BOTON, 0.5, 0.22, 0.8), capa(BOTON, 0.3, 0.33, 0.85)], eco=(0.7, 0.35))
receta("suceso.vidrio", N, lambda k, j: [capa(e(VIDRIO, k), 1, 0, 0.8 * j, desde=0.06, corta=0.9, hp=500, lp=6500)], eco=(0.5, 0.35))
receta("suceso.martillo", N, lambda k, j: [q for i, t in enumerate((0, 0.5, 1.02)[: 2 + k % 2]) for q in (capa(e(CHAPA, i), 1 - 0.2 * i, t, 0.5 * j, lp=3000, corta=0.3, baja=0.24), capa("melee/hacha_golpe_%d" % i, 0.7 - 0.1 * i, t, 0.6, lp=2200))], eco=(1.0, 0.5, 2200))
receta("suceso.tuberia", N, lambda k, j: [capa("efectos/rebote_wood_%d" % ((k + i) % 3), 0.9 - 0.25 * i, 0.27 * i, 0.42 * j, lp=1500) for i in range(2 + k % 2)] + [capa(M6 + "box_on", 0.5, 0, 0.45, lp=1800)], eco=(1.3, 0.8, 1500))
receta("suceso.golpe", N, lambda k, j: [capa(M6 + "lid_close", 1, 0, 0.45 * j, lp=1800, corta=0.4, baja=0.2), capa(GRAVE, 1, 0, 0.75, lp=350)], eco=(1.0, 0.6, 1400))
receta("suceso.neon", N, lambda k, j: [q for i in range(5) for q in (capa(HUMO2, 0.7, 0.05 + 0.17 * i + 0.03 * ((i * 5 + k) % 4), 1.4, desde=0.05 + 0.08 * i, corta=0.06 + 0.02 * ((i + k) % 3), hp=900, lp=5200, baja=0.004), capa(MARTILLO, 0.35, 0.05 + 0.17 * i + 0.03 * ((i * 5 + k) % 4), 1.3))])
receta("suceso.piedras", N, lambda k, j: [capa(e(ROCA, k), 1, 0, 0.9 * j, desde=0.25, corta=1.2, baja=0.4)], eco=(0.6, 0.3))
receta("suceso.cascotes", N, lambda k, j: [capa(e(ROCA, k), 1, 0, 0.78 * j), capa("explosion/escombros_dirt_%d" % (k % 3), 0.7, 0.05, 0.8)], eco=(0.7, 0.3))
receta("suceso.maquina", N, lambda k, j: [capa(M6 + "box_on", 0.7, 0, 0.7), giro(0.8, 0.08, 0.35 * j, 0.9 * j, lp=1800), giro(0.7, 1.15, 0.9 * j, 0.3 * j, lp=1500), capa(MK + "close", 0.8, 2.1, 0.6, lp=2200)], eco=(0.8, 0.5, 1400))
receta("suceso.eco", N, lambda k, j: [capa(e([M6 + "lid_close", MK + "close"], k), 1, 0, 0.4 * j, lp=1300, corta=0.35, baja=0.15), capa(GRAVE2, 0.8, 0, 0.6, lp=300)], eco=(2.0, 1.1, 1000))
receta("suceso.bocina", N, lambda k, j: [capa(M6 + "open", 1, 0, 0.4 * j, lp=900), capa(GRAVE2, 1, 0.1, 0.5, lp=260)], eco=(1.8, 0.9, 700))

# Brutos, coloso y mech: masa que se mueve, hierro y aire a presión
MASA = lambda k, r, v=1.0, en=0.0, **kw: capa("explosion/escombros_dirt_%d" % (k % 3), v, en, r, **{"lp": 520, "corta": 0.4, "sube": 0.05, "baja": 0.3, "sat": 3, **kw})
receta("voz.bruto", N, lambda k, j: [MASA(k, 0.45 * j, 0.8), capa(M6 + "box_on", 1, 0.05, 0.62 * j, lp=2600), capa(e(EQUIPO, k), 0.8, 0.12, 0.62, lp=3000), capa(HUMO, 0.4, 0.2, 0.8, lp=1500, corta=0.4)], eco=(0.3, 0.2, 1600))
receta("voz.bruto_ay", N, lambda k, j: [capa(e(PUNO, k), 1, 0, 0.6 * j, lp=2600, corta=0.3), capa(e(CHAPA, k), 0.6, 0, 0.62 * j, lp=2600, corta=0.14, baja=0.1), MASA(k, 0.55, 0.5, 0.03)])
receta("voz.bruto_muere", N, lambda k, j: [capa(e(PUNO, k), 1, 0, 0.58 * j, lp=2600), capa(e(EQUIPO, k), 0.8, 0.1, 0.6), capa(GRAVE2, 1.2, 0.5, 0.8, lp=420), capa(M6 + "lid_close", 0.9, 0.5, 0.55 * j, lp=2400, corta=0.6), capa(e(ROCA, k), 0.35, 0.52, 0.8, corta=0.7)], eco=(0.4, 0.2, 1500))
receta("voz.coloso", N, lambda k, j: [MASA(k, 0.32 * j, 1.2), capa(M6 + "open", 0.9, 0.05, 0.42 * j, lp=1500, corta=0.6), capa("explosion/cohete_0", 0.8, 0.1, 0.6, lp=380, corta=0.9, sube=0.25, baja=0.5), capa(HUMO, 0.7, 0.45, 0.6, lp=1700)], eco=(0.8, 0.35, 1100))
receta("voz.coloso_ay", N, lambda k, j: [capa(e(CHAPA, k), 1, 0, 0.42 * j, lp=2000, corta=0.2, baja=0.15), capa(GRAVE2, 1, 0, 0.7, lp=420), MASA(k, 0.4, 0.6, 0.04)], eco=(0.5, 0.25, 1300))
receta("voz.coloso_muere", N, lambda k, j: [capa(e(CHAPA, k), 0.9, 0, 0.4 * j, lp=2200, corta=0.3, baja=0.2), capa("explosion/aturdidora_%d" % k, 0.7, 0, 0.7, lp=1500, corta=0.5), MASA(k, 0.3, 1, 0.1), capa(HUMO, 0.8, 0.15, 0.6, lp=2200), capa(GRAVE2, 1.4, 0.85, 0.55, lp=360), capa(M6 + "lid_close", 1, 0.85, 0.42 * j, lp=1900), capa(e(ROCA, k), 0.4, 0.9, 0.7)], eco=(0.8, 0.3, 1200))
receta("voz.mech", N, lambda k, j: [giro(0.9, 0, 0.25 * j, 1.1 * j, lp=2000), capa("explosion/cohete_1", 0.9, 0.05, 0.6, rev=True, corta=0.7, lp=520, sube=0.6), capa(M6 + "lid_close", 1.1, 1.12, 0.42 * j, lp=2000), capa(GRAVE2, 1.3, 1.12, 0.6, lp=380), capa(HUMO, 0.7, 1.25, 0.8, hp=300, lp=2600)], eco=(0.9, 0.4, 1200))
receta("voz.mech_vapor", N, lambda k, j: [capa(M6 + "box_on", 0.7, 0, 0.7 * j), capa(HUMO, 1, 0.03, 0.85 * j, hp=350, lp=6500), capa(HUMO2, 0.8, 0.1, 0.55, hp=300, lp=4200), capa(e(CHAPA, k), 0.15, 0.9, 1.3, corta=0.08)], eco=(0.5, 0.2))
receta("voz.mech_muere", N, lambda k, j: [capa("explosion/granada_cerca", 0.9, 0, 0.8 * j, lp=2600, corta=0.9, baja=0.6), capa(e(CHAPA, k), 0.8, 0, 0.45, lp=2400), giro(0.7, 0.15, 1.2, 0.14, lp=2200), capa(e(ROCA, k), 0.6, 0.25, 0.7), capa(M6 + "lid_close", 0.9, 1.05, 0.38 * j, lp=1900), capa(GRAVE2, 1.1, 1.05, 0.55, lp=360)], eco=(0.8, 0.25, 1500))
# Puertas, barreras y maquinaria de las salas
receta("suceso.rele", N, lambda k, j: [capa(e([BOTON, MARTILLO], i), 1 - 0.15 * i, 0.1 * i + 0.03 * ((i * 3 + k) % 4), (0.95 + 0.07 * ((i + k) % 3)) * j) for i in range(2 + k)], eco=(0.4, 0.25))
receta("suceso.chispas", N, lambda k, j: [capa(HUMO2, 1.0 - 0.09 * i, 0.055 * i + 0.02 * ((i * 5 + k) % 4), 1.7 + 0.12 * ((i + k) % 4), desde=0.03 + 0.055 * i, corta=0.03 + 0.012 * ((i * 3 + k) % 3), hp=1500, baja=0.004) for i in range(9)] + [capa(BOTON, 0.7, 0, 1.4)], eco=(0.4, 0.2, 5000))
receta("suceso.cierre", N, lambda k, j: [capa(HUMO, 0.6, 0, 1.0, rev=True, lp=1600, corta=0.33, sube=0.15), capa(M6 + "lid_close", 1, 0.33, 0.5 * j, lp=2800), capa(GRAVE2, 1, 0.33, 0.7, lp=460), capa("accion/cerrojo/fly_sniper_bf", 0.6, 0.5, 0.6)], eco=(0.7, 0.35, 1800))
receta("suceso.apertura", N, lambda k, j: [capa("accion/cerrojo/fly_sniper_bb", 0.9, 0, 0.6 * j), capa(M6 + "open", 0.8, 0.08, 0.6 * j, lp=2600, corta=0.7, baja=0.3), capa(HUMO, 0.7, 0.1, 0.95, hp=350, lp=4200)], eco=(0.6, 0.3))
receta("suceso.apagado", N, lambda k, j: [giro(0.9, 0, 1.0 * j, 0.12, lp=1500), giro(0.6, 0.4, 0.7 * j, 0.1, lp=1000), capa(HUMO, 0.5, 0.9, 0.55, lp=1500), capa(MK + "close", 0.8, 1.7, 0.5, lp=1700), capa(GRAVE2, 0.8, 1.7, 0.6, lp=300)], eco=(1.1, 0.5, 1200))
receta("suceso.porton", N, lambda k, j: [capa(M6 + "open", 0.7, 0, 0.4 * j, lp=1600), capa("explosion/escombros_dirt_0", 0.7, 0.1, 0.4, lp=500, corta=0.5, sube=0.2, baja=0.2), capa(M6 + "lid_close", 1.2, 1.35, 0.36 * j, lp=1900), capa(GRAVE2, 1.4, 1.35, 0.5, lp=340)], eco=(1.3, 0.5, 1100))
receta("suceso.compuerta", N, lambda k, j: [capa(HUMO, 0.7, 0, 1.4, hp=350, lp=5000, corta=0.7), giro(0.5, 0.08, 0.5 * j, 0.62 * j, lp=2200), capa(M6 + "lid_close", 1, 0.86, 0.58 * j, lp=2600), capa(GRAVE, 1, 0.86, 0.8, lp=400)], eco=(0.4, 0.2))
receta("suceso.frenada", N, lambda k, j: [giro(1, 0, 0.8 * j, 0.14, lp=1900), capa("explosion/escombros_dirt_1", 0.8, 0, 0.5, lp=700, corta=0.55, baja=0.3), capa(M6 + "lid_close", 1.1, 1.15, 0.45 * j, lp=2000), capa(GRAVE2, 1.1, 1.15, 0.6, lp=360)], eco=(0.8, 0.35, 1400))


def nota(x):
    """Fracción de la energía que va en picos finos que duran, por encima de 300 Hz: 0 = golpe o ruido, 1 = nota pura."""
    N = 2048; x = filtra(x, lp=14000); x = np.interp(np.arange(0, len(x) - 1, SR / 32000), np.arange(len(x)), x); x = np.append(x, np.zeros(N)); w = 0.5 - 0.5 * np.cos(2 * np.pi * np.arange(N) / N); E = T = 0.0; ant = None
    for o in range(0, max(1, len(x) - N - N // 2), 512):
        P = np.abs(np.fft.rfft(x[o: o + N] * w))[: N // 2] ** 2; E += P.sum(); hoy = []
        for i in range(20, N // 2 - 12):
            if P[i] > P[i - 1] and P[i] >= P[i + 1]:
                m = np.sort(P[[i - 6, i - 8, i - 10, i + 6, i + 8, i + 10]])
                if P[i] > 20 * (m[2] + m[3]):
                    hoy.append(i)
                    if ant is None or any(abs(q - i) <= max(2, i * 0.04) for q in ant): T += P[i - 2: i + 3].sum()
        ant = hoy
    return T / E if E else 0.0


def main():
    os.makedirs(SALIDA, exist_ok=True); solo = set(sys.argv[1:]); cat = json.load(open(TABLA)) if solo else {}; med = {}; peso = 0
    for i, (nivel, tomas, f, eco, lp) in Rc.items():
        for k in range(tomas):
            dst = os.path.join(SALIDA, "%s_%d.ogg" % (i, k))
            if not solo or i in solo:
                rng = np.random.default_rng(zlib.crc32(("%s#%d" % (i, k)).encode())); j = 1 + (rng.random() - 0.5) * 0.08; x = monta(f(k, j), nivel, rng, eco, lp); a, b = (np.sqrt((x[int(p * len(x)): int(q * len(x))] ** 2).mean()) for p, q in ((0.05, 0.3), (0.7, 0.95)))
                med.setdefault(i, []).append((len(x) / SR, nota(x), b / max(1e-9, a)))
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", "1", "-ar", str(SR), "-i", "-", "-map_metadata", "-1", "-c:a", "libvorbis", "-q:a", "3", "-ar", "24000" if i.startswith(("voz", "suceso")) else "44100", dst], input=x.astype(np.float32).tobytes(), check=True)
            peso += os.path.getsize(dst)
    for i, m in med.items(): cat[i] = {"n": len(m), "seg": round(max(q[0] for q in m), 2), "nota": round(max(q[1] for q in m), 3), "sube": round(min(q[2] for q in m), 2)}
    with open(TABLA, "w") as h: h.write("{\n" + ",\n".join(json.dumps(k) + ": " + json.dumps(cat[k]) for k in sorted(cat)) + "\n}\n")
    print(sorted(((v["nota"], k) for k, v in cat.items()), reverse=True)[:12]); print(len(cat), "sonidos,", sum(v["n"] for v in cat.values()), "tomas,", round(sum(v["n"] * v["seg"] for v in cat.values())), "s,", round(peso / 1024), "KB")


if __name__ == "__main__": main()
