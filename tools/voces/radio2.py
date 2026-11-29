"""Segunda prueba: voces más tensas (más rápidas, más agudas, frases más cortas) + radio entre «medio» y «fuerte».

Uso: tools/voces/.venv/Scripts/python tools/voces/radio2.py
Salida: tools/voces/muestras/urgente_<voz>.wav
"""
import os
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro
from radio import banda  # noqa: E402  (mismo directorio)

AQUI = os.path.dirname(os.path.abspath(__file__))
MOD = os.path.join(AQUI, "modelo")
OUT = os.path.join(AQUI, "muestras")
k = Kokoro(os.path.join(MOD, "kokoro-v1.0.onnx"), os.path.join(MOD, "voices-v1.0.bin"))

# Frases cortas y entrecortadas: la puntuación hace que Kokoro corte y apriete.
FRASES = [
    "Contact! Contact! Two o'clock!",
    "Flanking left! Cover me! NOW!",
    "Man down! Man down!",
    "Grenade! MOVE! MOVE!",
    "Reloading! Cover me!",
    "Where is he?! Find him!",
]
VOCES = ["am_onyx", "am_fenrir", "am_puck", "am_adam", "bm_george", "bm_lewis"]


def subir_tono(x, semitonos):
    """Sube el tono remuestreando (también acelera, como al gritar)."""
    f = 2 ** (semitonos / 12)
    idx = np.arange(0, len(x) - 1, f)
    return np.interp(idx, np.arange(len(x)), x)


def presencia(x, sr):
    """Realce de 1,5-3 kHz (voz «gritada» que corta)."""
    return x + 0.8 * banda(x, sr, 1500, 3000)


def compresor(x, umbral=0.25, ratio=4.0):
    env = np.convolve(np.abs(x), np.ones(240) / 240, mode="same")
    g = np.where(env > umbral, (umbral + (env - umbral) / ratio) / (env + 1e-9), 1.0)
    return x * g


def radio(x, sr, rng):
    y = banda(x, sr, 600, 3700)          # banda de la referencia
    y = presencia(y, sr)
    y = compresor(y / (np.max(np.abs(y)) + 1e-9))
    y = np.tanh(y / (np.max(np.abs(y)) + 1e-9) * 6.5)  # entre medio (4,5) y fuerte (9)
    q = 2 ** 7
    y = np.round(y * q) / q
    y = y + rng.normal(0, 0.014, len(y)) * (0.4 + 0.6 * (np.abs(y) > 0.05))
    y = banda(y, sr, 600, 3700)
    n = int(0.05 * sr)
    click = banda(rng.normal(0, 0.5, n) * np.exp(-np.linspace(0, 8, n)), sr, 800, 4000)
    cola = banda(rng.normal(0, 0.08, int(0.15 * sr)) * np.linspace(1, 0, int(0.15 * sr)), sr, 500, 3500)
    y = np.concatenate([click, np.zeros(int(0.03 * sr)), y, cola, click * 0.7])
    return (y / (np.max(np.abs(y)) + 1e-9) * 0.9).astype(np.float32)


disp = set(k.get_voices())
for v in (VOCES if __name__ == "__main__" else []):
    if v not in disp:
        print("falta voz", v)
        continue
    rng = np.random.default_rng(2)
    partes = []
    for t in FRASES:
        # Más grave que la 1.ª versión (+2 → -1,5 semitonos); la velocidad compensa la ralentización del remuestreo.
        a, sr = k.create(t, voice=v, speed=1.35, lang="en-us" if v[0] == "a" else "en-gb")
        a = subir_tono(a, -1.5)
        partes += [radio(a, sr, rng), np.zeros(int(0.45 * sr), np.float32)]
    p = os.path.join(OUT, f"urgente_{v}.wav")
    sf.write(p, np.concatenate(partes), sr)
    print("ok", p)
