# Volumen igualado: datos (Claude aplica; nada aplicado)

## Mapa de mezcla (fichero:línea)
- Master: `audio.ts:12` ganancia = `settings.volume` (def. 1), sin limitador. Buses en `mixbus.ts:97-100`, todos a 1 (0 dB).
- Duck ambiente: `mixbus.ts:24-30` sfx −12 dB (sucesos igual), cue −18 dB (sucesos −34 dB); tau 0,15 s (`:21`). Enemigos: `FOE_DUCK {sfx:4, cue:14}` (`:23`).
- Música (`music.ts`): nivel = volumen×música (`:171,173`); ducking solo con stings: DUCK 0,35 = −9,1 dB (`:17,145,163-166`). **Ningún duck de música por avisos/UI.**
- Ambiente: `LEVELS {bed:-18, event:-6}` (`ambience.ts:19`); trim por sitio −7,5…0 dB (`ambdefs.ts:38-103`); voces por rol/mood (`ambdefs.ts:110-115`).
- Radio hall: ganancia 0,8 posicional (`radio.ts:83`). Enemigos: disparo pack 0,3–0,5 (`foedefs.ts:26,35,37`). Avisos ataque: 0,24–0,42 (`warnsfx.ts:13`).

## Medidas ejecutadas en este turno
- Inventario: 22 OGG en `assets/music/` (120,02 s bucles d/h/i/j/p; stings e1–e5 de 7,0–9,8 s, `musica.json`), 376 OGG en `assets/sonidos/`.
- Manifiesto (`manifest.json.nota`): disparos normalizados a pico −2 dBFS (foley −8); el peso entre tipos va en `volumen_sugerido` (`sounds.ts:62`). Pico teórico por familia = −2+20·log10(vol_sug): sniper 1,0→**−2,0 dBFS**; shotgun 0,9→−2,9; revólver 0,8→−3,9; lmg 0,75→−4,5; rifle 0,65→−5,7; pistol 0,55→−7,2; smg 0,5→−8,0; crossbow 0,45→−8,9. A eso se suma capa grave + reverb de sala, sin limitador: confirma el «saturaban algo» del informe previo para escopeta/francotirador/revólver.
- Sintéticos (pico de oscilador = ganancia): clic mover 0,025 = −32,0 dBFS (`audio.ts:72`); ok/back 0,04 = −28,0; loot 0,05/nota = −26,0 (`:47`), barrido legendaria 0,04; armadura 0,03–0,12 (`:102-112`); impacto 0,04–0,06 (`:148-150`); daño 0,055–0,085 (`:349`); soplo armadura 0,12 = −18,4.
- Previas reutilizadas (`docs/audio-ambiente-informe.md:14-41,53-54`, medidas con `tools/audio/`): ambiente −36…−42 LUFS calma; fusil +24 dB, pistola silenciada +15, avisos +10, clic menú +3 sobre ambiente; pico disparo ascensor −1,4 dBFS tras reverb; música por defecto ≈ −22 LUFS; avisos −30…−42 LUFS (por tanto música 8–20 dB por encima del aviso).

## Bloqueo de medida LUFS nueva (dos caminos)
1. `tools/audio/ambiente-niveles.mjs`, `ambiente-margenes.mjs`, `enemigos-niveles.mjs` exigen Chromium (Playwright) + Vite: había 34 procesos navegador ajenos; no lancé otro (máquina compartida).
2. `ffmpeg/ffprobe` no existe en esta máquina y Python no tiene decodificador OGG (sin soundfile/librosa): no pude medir LUFS de los 398 OGG. Queda como no verificado.

## Tabla de propuestas (Claude, dueño de audio/mixbus)
| Bus/fuente | Hoy | Propuesta | Objetivo |
|---|---|---|---|
| Música | ≈−22 LUFS, sin duck por cue | −6 dB en `music.ts` level() y duck −6 dB con cue (como bed) | aviso ≥ música+6 dB |
| cue melódico (loot/ui move-ok/armor) | 0,025–0,05 (−32…−26 dBFS pico) | +6 dB (move 0,025→0,05; ok/back 0,04→0,063; loot 0,05→0,08) | clic ≥ +9 dB sobre ambiente; aviso ≥ +12 |
| SFX disparo sniper/shotgun/revolver | vol_sug 1,0/0,9/0,8 (pico −2,0/−2,9/−3,9 + grave + wet) | vol_sug →0,7/0,65/0,6 (−3,1/−2,8/−2,5 dB) o bus sfx −3 dB | pico ≤ −3 dBFS antes de wet; sin saturar |
| Ambiente cama | −36…−42 LUFS, bed −18 | sin cambio | — |
| Sucesos (event −6) | pueden tapar cue (margen 1–10 dB peor pareja) | mantener duck cue→events −34 dB; bajar event a −9 si persiste | cue nunca < ambiente atenuado |
| Enemigos (foe) | duck sfx 4/cue 14 dB; pack 0,3–0,5 | sin cambio | pasos/voces bajo tiro |
| Stings e1–e5 | a nivel música pleno, duck −9,1 dB al resto | −3 dB propios | sin salto al entrar |

## Peticiones
- A Claude (audio/mixbus/music): aplicar tabla, limitador/compresor suave en master, y medir LUFS real por pista antes/después.
- Al carril A: si `tools/audio/` puede correr sin navegador (decodificador OGG en Node), repetir `ambiente-margenes` y medir los 22 OGG de música.
