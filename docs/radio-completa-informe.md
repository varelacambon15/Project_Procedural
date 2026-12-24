# Radio completa: inventario medido de la radio de escuadra

Aclaración de alcance: `src/game/radio.ts` (87 líneas) no es la radio musical del hall — son los avisos de escuadra. Declara 4 voces y 13 situaciones (`radio.ts:5-9`), carga el manifiesto `assets/sonidos/voces/indice.json` (`radio.ts:43`) y reproduce posicional con anti-repetición (`say()`, `:73-86`; lo usan `waves`/`mobs` vía `main.ts:1923`). La radio musical (`hallprops.ts:83`, estaciones ambient/neon/pulse/off) se genera en `audio.ts` sin ficheros: fuera de esta medición, sin tocar nada allí.

**Herramienta:** `tools/radio-completa.mjs` (Node, sin deps; parsea `VOICES`/`SITUATIONS` de la fuente porque no se exportan). Ejecutada antes de tocar nada: **sin FAIL**. Mide existencia y tamaño, unicidad de clave y de archivo, `n` entero > 0 y continuo, y `duracion_s` declarada contra la cabecera WAV (tolerancia 0,2 s).

| Voz («estación») | Pistas declaradas | Ficheros presentes | Duraciones |
|---|---|---|---|
| am_onyx | 35 (spot 4; lost/suppress/man_down/kill/charge/taunt/healing 3 c/u; order_* y last 2 c/u) | 35/35 | declarado = cabecera, 1,07–2,71 s en el conjunto |
| am_adam | 35 (mismo reparto) | 35/35 | idem |
| bm_george | 35 (mismo reparto) | 35/35 | idem |
| bm_lewis | 35 (mismo reparto) | 35/35 | idem |
| **Total** | **140 líneas, 52 combinaciones voz×situación** | **140/140, 0 huérfanos en disco** | **140/140 válidas** |

**Arreglos: ninguno.** Medido correcto sin tocar código del juego: sin duplicados, sin huecos voz×situación, sin rutas rotas, sin duraciones falsas. Solo se añaden la herramienta y el test.

**Órdenes.** `node tools/radio-completa.mjs` → sin FAIL (exit 0). `npx tsc --noEmit -p .` → 0. `vitest run tests/radio-completa.test.ts` → 4/4 (`--minWorkers=1 --maxWorkers=2`).

**Peticiones:** ninguna. Nota menor: `VOICES`/`SITUATIONS` no se exportan de `radio.ts`; la herramienta y el test los citan de `radio.ts:5-9`.

**No verificado.** Escucha real en navegador (que las frases suenen posicionales y la puerta de avisos las dose) no comprobada; solo datos y disco.
