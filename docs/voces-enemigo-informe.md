# Voces de enemigo por estado: lo declarado — informe

Medición: `tools/voces-enemigo.ts 2000 1` sobre `FOE_VOICES`/`foesynth` y el manifiesto del pack (solo lectura). Las voces de enemigo son síntesis (`renderFoe`), no WAV: las 140 WAV de `assets/sonidos/voces/` son de escuadra (140/140 por `radio-completa`, carril D; no se reabren). Heredado sin recontar: «voz por kind» de `enemigos-catalogo` (0/41).

Estados que emite `foesound.ts`: paso (149-152), alerta `call` al verte (159), `jump` al saltar (160), `hurt` al dolerse (165), motor `loop` (166) y disparo `fire()` (96-100; synth por receta o pack por muestra vía `main.ts:3176`).

| Invariante (kind × estado) | Promete | Antes | Después |
|---|---|---:|---:|
| Paso: tamaño en `STEP_DB` y receta en los 3 suelos | `foedefs.ts:8,17`; `foesynth.ts:14-16` | 0/225 | 0/225 |
| Motor: bucle en `FOE_LOOPS` | `foedefs.ts:9-10`; `foesynth.ts:141,167` | 0 | 0 |
| Alerta/daño/salto: llamada en `FOE_CALLS` | `foedefs.ts:11`; `foesynth.ts:82-91` | 0 | 0 |
| Daño presente en los 35 kinds con voz | `foesound.ts:165`; `audio-enemigos:61` | 0/95 | 0/95 |
| Paso o motor en todos; paso en humanoides | `tests/audio-enemigos.test.ts:61` | 0 | 0 |
| Disparo synth en `FOE_SHOTS`; pack con tipo e muestras | `foedefs.ts:12-13`; `assets/sonidos/manifest.json` | 0 | 0 |
| Sin voz = {condenser, core, coremod, nodule, overcharge, pylon} | `foedefs.ts:22` (guarda `foesound.ts:135`) | 0 | 0 |
| Variante sembrada de `pick()` suena (2000 semillas) | `foesound.ts:53`; `foesynth.ts:183-187` | 0/6343 | 0/6343 |
| Manifiesto pack: sin duplicados que ponderen, ficheros >0 | `assets/sonidos/manifest.json` (`tipos.*.disparo`) | 0/82 | 0/82 |
| Sin claves duplicadas en el literal; sin recetas huérfanas | `foedefs.ts:23-42`; `foesynth.ts:91,138,167` | 0 | 0 |

## Arreglos

Ninguno: todo medido a 0 sin tocar datos.

## Declarado mudo en un estado

- `roller` no tiene voz de alerta: `call` es opcional (`foedefs.ts:11`), el emisor lo guarda (`foesound.ts:159`), no existe receta `bola` en la unión (`foesynth.ts:82-85`, solo `bola_ay`) y `audio-enemigos:61` exige daño, no alerta. Silencio declarado, no hueco.
- `jump` solo lo pide el glitch al hacerse intangible (`dummies.ts:2171`); el resto queda mudo en ese estado por la misma guarda.
- Los 6 kinds sin voz total callan por la guarda de `foesound.ts:135` (piezas fijas y generadores, `foedefs.ts:22`).

## No verificado

Voces oídas en partida: mezcla, sitio y reparto con el pool lleno.

Pruebas: `tsc --noEmit` 0; `voces-enemigo` 7/7; `audio-enemigos` 19/19 secuencial.
