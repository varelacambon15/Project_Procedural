"""Tercera prueba: más urgencia y estrés sobre radio2 (mismo tono grave).

- Más rápido y sin pausas largas (recorta silencios internos).
- Voz temblorosa: vibrato irregular de 5-8 Hz (±35 cents) y temblor de volumen.
- Respiración agitada (jadeo sintético) antes de cada frase.
- Texto más roto: repeticiones y cortes.
- Radio un poco más saturada.
Uso: tools/voces/.venv/Scripts/python tools/voces/radio3.py  →  tools/voces/muestras/estres_<voz>.wav
"""
import os
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro
from radio import banda
from radio2 import presencia, compresor

AQUI = os.path.dirname(os.path.abspath(__file__))
MOD = os.path.join(AQUI, "modelo")
OUT = os.path.join(AQUI, "muestras")
k = Kokoro(os.path.join(MOD, "kokoro-v1.0.onnx"), os.path.join(MOD, "voices-v1.0.bin"))

FRASES = [
    "Contact! Contact! He's right there!",
    "Flank him, flank him! Go! Go!",
    "Man down! Man down! Medic!",
    "Grenade! Get down! Get down!",
    "I'm reloading! Cover me, cover me!",
    "Where'd he go?! Find him! Find him!",
]
VOCES = ["am_onyx", "am_fenrir", "am_puck", "am_adam", "bm_george", "bm_lewis"]


def recortar_silencios(x, sr, max_ms=45):
    env = np.convolve(np.abs(x), np.ones(int(0.01 * sr)) / int(0.01 * sr), mode="same")
    voz = env > 0.02 * np.max(env)
    out, i, n, lim = [], 0, len(x), int(max_ms / 1000 * sr)
    while i < n:
        j = i
        while j < n and voz[j] == voz[i]:
            j += 1
        seg = x[i:j]
        out.append(seg if voz[i] else seg[:lim])
        i = j
    return np.concatenate(out)


def tono_tembloroso(x, sr, semitonos, rng):
    """Tono base + vibrato irregular (voz con estrés), por remuestreo variable."""
    t = np.arange(len(x)) / sr
    f_vib = 6.0 + 1.5 * np.sin(2 * np.pi * 0.7 * t + rng.uniform(0, 6))
    cents = 35 * np.sin(2 * np.pi * np.cumsum(f_vib) / sr) + 15 * np.convolve(rng.normal(0, 1, len(x)), np.ones(400) / 400, "same") * 20
    subida = np.linspace(-100, 150, len(x))  # cents: la frase sube ~2,5 st, como al gritar con pánico
    ratio = 2 ** ((semitonos * 100 + cents + subida) / 1200)
    pos = np.cumsum(ratio)
    pos = pos[pos < len(x) - 1]
    y = np.interp(pos, np.arange(len(x)), x)
    trem = 1 + 0.12 * np.sin(2 * np.pi * 9 * np.arange(len(y)) / sr)
    return y * trem


def jadeo(sr, rng):
    n = int(0.22 * sr)
    env = np.sin(np.linspace(0, np.pi, n)) ** 2
    return banda(rng.normal(0, 0.25, n) * env, sr, 900, 3200)


def radio(x, sr, rng):
    y = banda(x, sr, 600, 3700)
    y = presencia(y, sr) + 0.6 * banda(y, sr, 2000, 3500)  # esfuerzo vocal: más brillo «gritado»
    y = compresor(y / (np.max(np.abs(y)) + 1e-9), 0.15, 8.0)
    y = np.tanh(y / (np.max(np.abs(y)) + 1e-9) * 11.0)
    q = 2 ** 7
    y = np.round(y * q) / q
    y = y + rng.normal(0, 0.016, len(y)) * (0.4 + 0.6 * (np.abs(y) > 0.05))
    y = banda(y, sr, 600, 3700)
    n = int(0.05 * sr)
    click = banda(rng.normal(0, 0.5, n) * np.exp(-np.linspace(0, 8, n)), sr, 800, 4000)
    cola = banda(rng.normal(0, 0.08, int(0.12 * sr)) * np.linspace(1, 0, int(0.12 * sr)), sr, 500, 3500)
    y = np.concatenate([click, np.zeros(int(0.02 * sr)), y, cola, click * 0.7])
    return (y / (np.max(np.abs(y)) + 1e-9) * 0.9).astype(np.float32)


if __name__ == "__main__":
    disp = set(k.get_voices())
    for v in VOCES:
        if v not in disp:
            print("falta voz", v)
            continue
        rng = np.random.default_rng(3)
        partes = []
        for t in FRASES:
            # Velocidad intermedia (radio2: 1,35 sin recorte; 1.ª radio3: 1,5 + recorte a 45 ms = demasiado rápido).
            a, sr = k.create(t, voice=v, speed=1.22, lang="en-us" if v[0] == "a" else "en-gb")
            a = recortar_silencios(a, sr, 160)
            a = tono_tembloroso(a, sr, -1.5, rng)
            a = np.concatenate([jadeo(sr, rng) * np.max(np.abs(a)) * 0.6, np.zeros(int(0.03 * sr)), a])
            partes += [radio(a, sr, rng), np.zeros(int(0.4 * sr), np.float32)]
        p = os.path.join(OUT, f"estres_{v}.wav")
        sf.write(p, np.concatenate(partes), sr)
        print("ok", p)
