"""Banco de voces de soldados: un WAV por frase y voz con la cadena de radio ya aprobada.

Reutiliza la cadena de radio3 tal cual (velocidad 1,22 → recorte 160 ms → tono -1,5 st con temblor → jadeo delante
→ radio), frase a frase, con una semilla fija por archivo para que la generación sea reproducible.

Uso: tools/voces/.venv/Scripts/python tools/voces/banco.py
Salida: assets/sonidos/voces/<voz>/<situacion>_<n>.wav
        assets/sonidos/voces/indice.json  ({ voz, situacion, n, texto, archivo, duracion_s } por frase)
        tools/voces/muestras/banco_<voz>.wav  (hoja de escucha: todas las frases de la voz, con 0,4 s entre medias)
"""
import json
import os
import zlib

import numpy as np
import soundfile as sf

from radio3 import jadeo, k, radio, recortar_silencios, tono_tembloroso

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.abspath(os.path.join(AQUI, "..", ".."))
OUT = os.path.join(RAIZ, "assets", "sonidos", "voces")
MUESTRAS = os.path.join(AQUI, "muestras")

# Una voz por soldado (reparto aprobado en .delegaciones/PLAN_VOCES.md).
VOCES = ["am_onyx", "am_adam", "bm_george", "bm_lewis"]

# Texto exacto del encargo 76. El orden de las situaciones es el de la hoja de escucha.
FRASES = {
    "spot": [
        "Contact! Contact! He's right there!",
        "Eyes on target! Light him up!",
        "Hostile spotted! Over there!",
        "There he is! Move, move!",
    ],
    "lost": [
        "Lost visual! Where'd he go?!",
        "I can't see him! Spread out!",
        "He's gone dark! Find him!",
    ],
    "suppress": [
        "Suppressing fire! Keep his head down!",
        "Pinning him! Go, go!",
        "Covering fire!",
    ],
    "man_down": [
        "Man down! Man down!",
        "We lost one! Damn it!",
        "He's down! Somebody help him!",
    ],
    "kill": [
        "Target down. Target down.",
        "He's done. Confirmed.",
        "Got him! He's out!",
    ],
    "charge": [
        "Get him!",
        "Rush him! Now!",
        "Coming for you!",
    ],
    "taunt": [
        "Is that all you got?!",
        "Come out and fight!",
        "You can't hide forever!",
    ],
    "healing": [
        "Hang in there, I've got you!",
        "Patching you up, stay down!",
        "Hold still! Almost there!",
    ],
    "order_advance": [
        "Push forward! All units, push!",
        "Advance! Don't give him room!",
    ],
    "order_flank": [
        "Flank him! Left side, go!",
        "Go around! Cut him off!",
    ],
    "order_suppress": [
        "Pin him down! Suppress!",
        "Keep firing! Don't let up!",
    ],
    "order_retreat": [
        "Fall back! Regroup on me!",
        "Pull back! Pull back now!",
    ],
    "last": [
        "I'm alone here! I need backup!",
        "Everyone's down! Send help!",
    ],
}


def semilla(voz, situacion, n):
    """Semilla fija y estable (crc32, no hash() que cambia entre ejecuciones) por archivo."""
    return zlib.crc32(f"{voz}/{situacion}_{n}".encode("utf-8"))


def frase(texto, voz, rng):
    """Exactamente los mismos pasos que el bucle de radio3, para una sola frase."""
    a, sr = k.create(texto, voice=voz, speed=1.22, lang="en-us" if voz[0] == "a" else "en-gb")
    a = recortar_silencios(a, sr, 160)
    a = tono_tembloroso(a, sr, -1.5, rng)
    a = np.concatenate([jadeo(sr, rng) * np.max(np.abs(a)) * 0.6, np.zeros(int(0.03 * sr)), a])
    return radio(a, sr, rng), sr


def main():
    disp = set(k.get_voices())
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(MUESTRAS, exist_ok=True)
    indice, duraciones, problemas = [], [], []

    for voz in VOCES:
        if voz not in disp:
            print("falta voz", voz)
            continue
        carpeta = os.path.join(OUT, voz)
        os.makedirs(carpeta, exist_ok=True)
        partes = []
        for situacion, frases in FRASES.items():
            for n, texto in enumerate(frases, 1):
                rng = np.random.default_rng(semilla(voz, situacion, n))
                y, sr = frase(texto, voz, rng)
                rel = f"{voz}/{situacion}_{n}.wav"
                p = os.path.join(carpeta, f"{situacion}_{n}.wav")
                sf.write(p, y, sr)
                dur = len(y) / sr
                indice.append({
                    "voz": voz,
                    "situacion": situacion,
                    "n": n,
                    "texto": texto,
                    "archivo": rel,
                    "duracion_s": round(dur, 3),
                })
                duraciones.append(dur)
                if dur < 0.2 or dur > 3.0:
                    problemas.append((rel, round(dur, 3)))
                partes += [y, np.zeros(int(0.4 * sr), np.float32)]
                print(f"ok {rel}  {dur:.2f} s")
        hoja = os.path.join(MUESTRAS, f"banco_{voz}.wav")
        sf.write(hoja, np.concatenate(partes), sr)
        print("ok", hoja)

    with open(os.path.join(OUT, "indice.json"), "w", encoding="utf-8") as f:
        json.dump(indice, f, ensure_ascii=False, indent=1)
        f.write("\n")

    print(f"\n{len(indice)} archivos · {len(VOCES)} voces × {sum(len(v) for v in FRASES.values())} frases")
    if duraciones:
        print(f"duración mín {min(duraciones):.2f} s · media {np.mean(duraciones):.2f} s · máx {max(duraciones):.2f} s")
    if problemas:
        print("revisar (vacías o >3 s):")
        for rel, dur in problemas:
            print(f"  {rel}  {dur:.2f} s")
    else:
        print("ninguna frase vacía ni >3 s")


if __name__ == "__main__":
    main()
