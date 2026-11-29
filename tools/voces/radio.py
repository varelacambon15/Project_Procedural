"""Prueba del filtro de radio estilo táctico (para escuchar antes de hacerlo en el juego con Web Audio).

Uso: tools/voces/.venv/Scripts/python tools/voces/radio.py
Salida: tools/voces/muestras/radio_onyx_<n>.wav (suave, medio, fuerte)
"""
import os
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

AQUI = os.path.dirname(os.path.abspath(__file__))
MOD = os.path.join(AQUI, "modelo")
OUT = os.path.join(AQUI, "muestras")
k = Kokoro(os.path.join(MOD, "kokoro-v1.0.onnx"), os.path.join(MOD, "voices-v1.0.bin"))

FRASES = [
    "Contact! Two o'clock!",
    "He's flanking left, cover me!",
    "Man down! Man down!",
    "Grenade! Move, move!",
    "Reloading!",
    "Lost visual. Fan out and find him.",
]


def banda(x, sr, lo, hi):
    f = np.fft.rfft(x)
    fr = np.fft.rfftfreq(len(x), 1 / sr)
    m = np.clip((fr - lo * 0.7) / (lo * 0.3), 0, 1) * np.clip((hi * 1.3 - fr) / (hi * 0.3), 0, 1)
    return np.fft.irfft(f * m, len(x))


def radio(x, sr, nivel):
    lo, hi, drive, bits, ruido = {
        "suave": (300, 3400, 2.0, 12, 0.004),
        "medio": (450, 2800, 4.5, 9, 0.010),
        "fuerte": (600, 2400, 9.0, 7, 0.018),
    }[nivel]
    rng = np.random.default_rng(1)
    y = banda(x, sr, lo, hi)
    y = np.tanh(y / (np.max(np.abs(y)) + 1e-9) * drive)  # saturación
    q = 2 ** (bits - 1)
    y = np.round(y * q) / q  # bitcrush
    y = y + rng.normal(0, ruido, len(y)) * (0.4 + 0.6 * (np.abs(y) > 0.05))  # soplido que sube con la voz
    y = banda(y, sr, lo, hi)
    # chasquidos de inicio y fin de transmisión + cola de estática
    n = int(0.05 * sr)
    click = banda(rng.normal(0, 0.5, n) * np.exp(-np.linspace(0, 8, n)), sr, 800, 4000)
    cola = banda(rng.normal(0, 0.08, int(0.18 * sr)) * np.linspace(1, 0, int(0.18 * sr)), sr, 500, 3500)
    y = np.concatenate([click, np.zeros(int(0.04 * sr)), y, cola, click * 0.7])
    return (y / (np.max(np.abs(y)) + 1e-9) * 0.9).astype(np.float32)


for nivel in (["suave", "medio", "fuerte"] if __name__ == "__main__" else []):
    partes = []
    for t in FRASES:
        a, sr = k.create(t, voice="am_onyx", speed=1.15, lang="en-us")
        partes += [radio(a, sr, nivel), np.zeros(int(0.5 * sr), np.float32)]
    p = os.path.join(OUT, f"radio_onyx_{nivel}.wav")
    sf.write(p, np.concatenate(partes), sr)
    print("ok", p)
