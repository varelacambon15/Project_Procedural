# Volumen igualado: propuesta de mezcla (nada aplicado)

**Orden de medición.** 1) Mapa de buses/ganancias en código. 2) Inventario: 22 OGG de música y 376 de sonidos; picos teóricos desde `volumen_sugerido`. 3) Reutilizar medidas LUFS previas (`tools/audio/`). Detalle en `docs/volumen-igualado-datos.md`.

| Categoría | Antes (medido/código) | Propuesto |
|---|---|---|
| Música | ≈−22 LUFS; duck solo con stings (0,35=−9,1 dB, `music.ts:17`); avisos −30…−42 | −6 dB y duck −6 dB con avisos: aviso ≥ música+6 dB |
| Avisos/UI (cue) | clic mover 0,025 (−32 dBFS, `audio.ts:72`), +3 dB sobre ambiente; avisos +10 dB | melódicos +6 dB (mover→0,05; ok/back→0,063; botín→0,08) |
| Disparos | pico −2,0 (francotirador), −2,9 (escopeta), −3,9 dBFS (revólver) + grave y reverb, sin limitador | vol_sug 1,0/0,9/0,8→0,7/0,65/0,6, o bus sfx −3 dB |
| Ambiente | −36…−42 LUFS, cama −18 dB (`ambience.ts:19`); duck 12/18 dB (`mixbus.ts:26,29`) | sin cambio |
| Enemigos/pasos | pack 0,3–0,5 (`foedefs.ts:26`); duck 4/14 dB (`mixbus.ts:23`) | sin cambio |
| Radio hall | 0,8 posicional (`radio.ts:83`) | sin cambio |
| Stings e1–e5 | a nivel pleno (`music.ts:165`) | −3 dB propios |

**Confirmado con números.** La música tapa avisos (8–20 dB por encima) porque ningún aviso la aparta; el clic tiene solo 3 dB de margen; escopeta/francotirador/revólver superan −3 dBFS antes de sumar capa grave y sala (previo: −1,4 dBFS en ascensor).

**Peticiones.** A Claude (`audio/mixbus/music`): aplicar tabla y poner limitador en master (`audio.ts:12`, hoy sin tope). Al carril A: medidor OGG sin navegador para repetir LUFS por pista.

**No verificado.** **Nadie lo ha oído.** Sin LUFS nuevo: ffmpeg no existe aquí, Python no decodifica OGG y `tools/audio/` exige Chromium (34 procesos ajenos; no lancé otro). Altavoces, móvil/Android y partida completa, sin probar.
