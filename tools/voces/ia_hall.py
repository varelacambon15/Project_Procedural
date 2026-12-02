"""Voz de la IA del hall (holograma): calmada, inglés nativo, sin cadena de radio.

Lee las frases inglesas `bot.*` de src/i18n-menus.ts (diccionario MENUS_EN) y genera un WAV por clave con Kokoro.
Las que llevan {n} (nombre del jugador) se graban con la palabra genérica de `bot.friend`; `bot.furn` se graba una
vez por mueble (`bot.furn.<id>`), con su nombre en inglés.

Uso: tools/voces/.venv/Scripts/python tools/voces/ia_hall.py
Salida: assets/sonidos/ia/<clave>.wav (mono, 22 050 Hz) + assets/sonidos/ia/indice.json ({ clave: duracion_s })
"""
import json
import os
import re

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.normpath(os.path.join(AQUI, "..", ".."))
MOD = os.path.join(AQUI, "modelo")
SAL = os.path.join(RAIZ, "assets", "sonidos", "ia")
VOZ, VEL, SR = "af_heart", 0.94, 22050

src = open(os.path.join(RAIZ, "src", "i18n-menus.ts"), encoding="utf-8").read()
en = src[src.index("MENUS_EN"):src.index("MENUS_ES")]
pares = dict(re.findall(r'"((?:bot|fs\.n)\.[\w.]+)": "([^"]*)"', en))
amigo = pares.get("bot.friend", "friend")
frases = {}
for clave, texto in pares.items():
    if not clave.startswith("bot.") or clave == "bot.friend":
        continue
    if clave == "bot.furn":
        for c2, nombre in pares.items():
            if c2.startswith("fs.n."):
                frases[f"bot.furn.{c2[5:]}"] = texto.replace("{n}", nombre.lower())
        continue
    frases[clave] = texto.replace("{n}", amigo)

k = Kokoro(os.path.join(MOD, "kokoro-v1.0.onnx"), os.path.join(MOD, "voices-v1.0.bin"))
os.makedirs(SAL, exist_ok=True)
indice = {}
for clave, texto in sorted(frases.items()):
    texto = texto.replace("\'", "'").replace("…", "...")
    a, sr = k.create(texto, voice=VOZ, speed=VEL, lang="en-us")
    a = np.asarray(a, dtype=np.float32)
    n = int(len(a) * SR / sr)
    a = np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a).astype(np.float32)
    pico = float(np.max(np.abs(a))) or 1.0
    a = a / pico * 0.85
    sf.write(os.path.join(SAL, f"{clave}.wav"), a, SR, subtype="PCM_16")
    indice[clave] = round(len(a) / SR, 2)
    print(clave, indice[clave], texto)
json.dump(indice, open(os.path.join(SAL, "indice.json"), "w", encoding="utf-8"), indent=0)
print(len(indice), "frases")
