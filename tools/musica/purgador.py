#!/usr/bin/env python3
"""Música y voces del Purgador del Shaft, hechas SOLO con grabaciones y pistas que ya están en assets/.

Pista u1 (urgencia): 176 pulsos por minuto. Debajo, la del jefe (j2) acelerada, más grave y machacada; encima, golpes de
portón a cada tiempo, galope de tambor de metal, un latido, una sirena que sube cada ocho compases y rugidos.
Uso: python3 tools/musica/purgador.py   (necesita numpy y ffmpeg con rubberband)
"""
import subprocess, sys
from pathlib import Path
import numpy as np

R = Path(__file__).resolve().parents[2] / "assets"; SON, MUS = R / "sonidos", R / "music"; SR = 44100
rng = np.random.default_rng(45)

def lee(f, filtro="", canales=1):
    c = ["ffmpeg", "-v", "error", "-i", str(f)] + (["-af", filtro] if filtro else []) + ["-f", "f32le", "-ac", str(canales), "-ar", str(SR), "-"]
    a = np.frombuffer(subprocess.run(c, check=True, capture_output=True).stdout, np.float32).copy(); return a.reshape(-1, canales) if canales > 1 else a
def escribe(f, a, q=4, sr=SR):
    a = np.clip(a, -1, 1).astype(np.float32); subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", str(1 if a.ndim == 1 else 2), "-ar", str(SR), "-i", "-", "-ar", str(sr), "-c:a", "libvorbis", "-q:a", str(q), "-map_metadata", "-1", str(f)], input=a.tobytes(), check=True); print(f.name, round(len(a) / SR, 2), "s", f.stat().st_size // 1024, "KB")
def tono(k, t=1.0): return f"rubberband=pitch={k}:tempo={t}"
def pico(a, p=1.0): return a * (p / max(1e-6, np.abs(a).max()))
def banda(a, lo, hi):
    F = np.fft.rfft(a, axis=0); f = np.fft.rfftfreq(len(a), 1 / SR); g = 1 / (1 + (np.maximum(lo, 1e-3) / np.maximum(f, 1e-3)) ** 4) / (1 + (f / hi) ** 4); return np.fft.irfft(F * (g if a.ndim == 1 else g[:, None]), len(a), axis=0).astype(np.float32)
def sala(a, s=1.8, k=0.35, hi=3500):
    """Cola de hangar: convolución con ruido que se apaga."""
    n = int(s * SR); ir = rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 5.5 / s); ir = banda(ir, 60, hi); ir /= np.sqrt((ir ** 2).sum()); L = len(a) + n; N = 1 << int(np.ceil(np.log2(L)))
    w = np.fft.irfft(np.fft.rfft(a, N) * np.fft.rfft(ir, N), N)[:L]; o = np.zeros(L, np.float32); o[: len(a)] = a; return o + (w * k).astype(np.float32)
def suma(dst, a, t, g=1.0):
    i = int(t * SR); n = min(len(a), len(dst) - i)
    if n > 0: dst[i : i + n] += a[:n] * g
def capas(*L):
    n = max(int(t * SR) + len(a) for a, t, _ in L); o = np.zeros(n, np.float32)
    for a, t, g in L: suma(o, a, t, g)
    return o
def dura(a, s, sal=0.15):
    a = a[: int(s * SR)].copy(); n = min(len(a), int(sal * SR)); a[-n:] *= np.linspace(1, 0, n) ** 1.5; return a
def sat(a, k): return np.tanh(a * k) / np.tanh(k)

M = SON / "mezcla"
def rugido(v):
    # tres gargantas: el coloso y el bruto muy abajo, y metal arrastrado por encima
    a = pico(lee(M / f"voz.coloso_{v}.ogg", tono(0.5, 0.5))); b = pico(lee(M / f"voz.bruto_muere_{v}.ogg", tono(0.42, 0.42))); c = pico(lee(M / f"suceso.frenada_{v}.ogg", tono(0.45, 0.55))); d = pico(lee(M / "secreto.groan_0.ogg", tono(0.5, 0.5)))
    o = capas((a, 0, 0.9), (b, 0.06, 0.8), (c, 0.12, 0.35), (d, 0, 0.5)); n = len(o); t = np.arange(n) / SR; o *= 0.72 + 0.28 * np.abs(((t * 27) % 1) * 2 - 1) ** 2  # (gorgoteo: la garganta se abre y se cierra 27 veces por segundo)
    return pico(sala(sat(banda(o, 45, 5200), 3.2), 2.2, 0.4), 0.95)

def voces():
    for v in range(3): escribe(M / f"purga_rugido_{v}.ogg", dura(rugido(v), 3.4, 0.9))
    for v in range(3):  # pisada: portón muy grave, metal que cede y polvo
        a = pico(lee(M / f"suceso.golpe_{v}.ogg", tono(0.5))); b = pico(lee(SON / "explosion/grave_cohete.ogg", tono(0.6))); c = pico(lee(M / f"chapa_{v}.ogg", tono(0.45))); d = pico(lee(M / f"suceso.cascotes_{v}.ogg", tono(0.8)))
        escribe(M / f"purga_paso_{v}.ogg", dura(pico(sala(sat(capas((b, 0, 1), (a, 0, 0.8), (c, 0.02, 0.35), (d, 0.06, 0.16)), 1.8), 0.9, 0.22), 0.95), 1.3, 0.5))
    for v in range(2):  # zarpazo: hoja lenta y pesada, con el metal de las garras
        a = pico(lee(SON / f"melee/{['espada', 'cuchillo'][0]}_swing_{v}.ogg" if (SON / f"melee/espada_swing_{v}.ogg").exists() else M / f"suceso.frenada_{v}.ogg", tono(0.55, 0.8))); b = pico(lee(M / f"suceso.lata_{v}.ogg", tono(0.6)))
        escribe(M / f"purga_garra_{v}.ogg", dura(pico(sala(capas((a, 0, 1), (b, 0.12, 0.3)), 0.7, 0.2), 0.9), 1.1, 0.4))
    a = pico(lee(M / "suceso.apagado_0.ogg", tono(0.55, 0.6) + ",areverse")); b = pico(lee(SON / "scifi/storm_carga.ogg", tono(0.4, 0.25))); escribe(M / "purga_carga_0.ogg", dura(pico(sat(capas((a, 0, 1), (b, 0.1, 0.6)), 2), 0.9), 1.4, 0.1))
    a = pico(lee(SON / "explosion/cohete_cerca.ogg", tono(0.62, 0.8))); b = pico(lee(M / "suceso.apagado_1.ogg", tono(0.5, 0.7))); escribe(M / "purga_orbe_0.ogg", dura(pico(sala(sat(capas((a, 0, 1), (b, 0.03, 0.6)), 2), 1.4, 0.3), 0.95), 2.2, 0.7))

def musica(bpm=176, compases=64):
    T = 60 / bpm; bar = 4 * T; dur = compases * bar; N = int((dur + 4) * SR); C = [np.zeros(N, np.float32), np.zeros(N, np.float32)]
    def pon(a, t, g=1.0, p=0.0): suma(C[0], a, t, g * (1 - max(0, p))); suma(C[1], a, t, g * (1 + min(0, p)))
    # Cama: la pista del jefe, un 10 % más rápida, tres semitonos abajo y comprimida
    j = lee(MUS / "j2.ogg", tono(2 ** (-3 / 12), bpm / 160), 2); n = min(len(j), N); bajo = banda(j, 35, 170); alto = sat(banda(j, 170, 9000), 1.6)
    # se quita la mitad de la cama en los dos primeros compases de cada bloque de 16, para que los golpes respiren
    for c in range(2): C[c][:n] += (bajo[:n, c] * 0.75 + alto[:n, c] * 0.5)
    porton = [dura(pico(sat(sala(capas((pico(lee(M / f"suceso.porton_{v}.ogg", tono(0.6))), 0, 0.7), (pico(lee(SON / "explosion/grave_cohete.ogg", tono(0.7))), 0, 1)), 0.8, 0.2), 2)), 0.9, 0.4) for v in range(3)]
    tambor = [dura(pico(banda(lee(M / f"suceso.martillo_{v}.ogg", tono(0.5)), 70, 4000)), 0.3, 0.15) for v in range(3)]; yunque = [dura(pico(sala(pico(lee(M / f"suceso.golpe_{v}.ogg", tono(0.75))), 1.2, 0.3)), 1.1, 0.5) for v in range(3)]
    caja = [dura(pico(sat(capas((pico(lee(SON / "grave/shotgun.ogg")), 0, 0.8), (pico(lee(M / f"chapa_{v}.ogg", tono(0.7))), 0, 0.7)), 2)), 0.35, 0.2) for v in range(3)]
    rug = [dura(rugido(v), 3.0, 1.0) for v in range(3)]; sirena = pico(lee(M / "suceso.sirena_0.ogg", tono(0.55, 0.5))); arr = pico(lee(M / "suceso.frenada_1.ogg", tono(0.5, 0.35)))
    k = 0
    for c in range(compases):
        t0 = c * bar; b16 = c % 16; intenso = b16 >= 8
        for q in range(4):
            k += 1; pon(porton[k % 3], t0 + q * T, 0.62 if q == 0 else 0.44)
            if q % 2: pon(caja[k % 3], t0 + q * T, 0.5, 0.1)
            for s, g in ((0.5, 0.2), (0.75, 0.3)) if not intenso else ((0.25, 0.2), (0.5, 0.3), (0.75, 0.34)): pon(tambor[(k + int(s * 4)) % 3], t0 + (q + s) * T, g, -0.4 if s < 0.6 else 0.4)
        if c % 2 == 0: pon(yunque[c // 2 % 3], t0, 0.5, 0.25 if c % 4 else -0.25)
        if c % 4 == 3:  # redoble que empuja al compás siguiente
            for i in range(8): pon(tambor[i % 3], t0 + (2 + i / 4) * T, 0.22 + 0.05 * i, (i % 2) * 0.8 - 0.4)
        if b16 == 0: pon(rug[c // 16 % 3], t0, 0.5)
    # Sirena que sube: el mismo trozo leído cada vez más deprisa durante ocho compases
    for c in range(8, compases, 16):
        L = int(8 * bar * SR); u = np.linspace(0, 1, L); v = 0.7 + 0.75 * u ** 1.6 + 0.05 * np.abs(((u * 32) % 1) * 2 - 1); idx = np.cumsum(v)
        for src, g, p in ((sirena, 0.26, -0.3), (arr, 0.3, 0.3)): w = src[idx.astype(int) % len(src)]; pon(banda(w * (0.15 + 0.85 * u ** 1.5), 180, 3600) * np.minimum(1, (1 - u) * 60).astype(np.float32), c * bar, g, p)
    o = np.stack(C, 1); m = int(dur * SR); o = o[: m + int(0.02 * SR)]; o = banda(o, 28, 15000)
    env = np.sqrt(np.convolve((o ** 2).mean(1), np.ones(4410) / 4410, "same") + 1e-6); o *= (np.minimum(1, (0.2 / env) ** 0.45))[:, None]; ref = np.sqrt((lee(MUS / "j2.ogg", "", 2) ** 2).mean()); o *= ref * 1.12 / np.sqrt((o ** 2).mean()); o = np.tanh(o * 1.05); print("rms", round(float(np.sqrt((o ** 2).mean())), 3), "referencia", round(float(ref), 3), "pico", round(float(np.abs(o).max()), 2), "segundos por compás", bar)
    escribe(MUS / "u1.ogg", o, 4.5, 44100)

if __name__ == "__main__": voces(); musica()
