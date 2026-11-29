"""Genera muestras de voz con Kokoro (local) para elegir voces.

Uso: tools/voces/.venv/Scripts/python tools/voces/muestras.py
Salida: tools/voces/muestras/<grupo>_<voz>.wav
"""
import os
import soundfile as sf
from kokoro_onnx import Kokoro

AQUI = os.path.dirname(os.path.abspath(__file__))
MOD = os.path.join(AQUI, "modelo")
OUT = os.path.join(AQUI, "muestras")
os.makedirs(OUT, exist_ok=True)

k = Kokoro(os.path.join(MOD, "kokoro-v1.0.onnx"), os.path.join(MOD, "voices-v1.0.bin"))

# IA del hall: calmada, cercana.
IA = "Welcome back. The range is clear, and your gear is ready whenever you are. Take your time."
# Soldados: callouts de radio con energía.
SOLDADO = "Contact! Contact, two o'clock! Flanking left, cover me!"

GRUPOS = {
    "ia": (IA, ["af_heart", "af_bella", "af_nicole", "bf_emma", "bf_isabella", "am_michael", "bm_george"], 0.92),
    "soldado": (SOLDADO, ["am_adam", "am_michael", "am_eric", "am_onyx", "bm_george", "bm_lewis", "bm_daniel"], 1.12),
}

disp = set(k.get_voices())
for grupo, (texto, voces, vel) in GRUPOS.items():
    for v in voces:
        if v not in disp:
            print("falta voz", v)
            continue
        audio, sr = k.create(texto, voice=v, speed=vel, lang="en-us" if v[0] == "a" else "en-gb")
        p = os.path.join(OUT, f"{grupo}_{v}.wav")
        sf.write(p, audio, sr)
        print("ok", p)
