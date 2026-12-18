# Audio procedural por superficie y ambiente del SHAFT (17-12)

Rama `sonnet/audio-superficies-17-12`, desde `ee3469e`.

## Qué había y cómo se extiende

**Lo que había:**
- `surfaces.ts` (qué superficie hay y qué muestra le toca) y `sounds.ts` (selección del pack de armas) son lógica pura y probada.
- `audio.ts` reproduce, con `playSample`.
- Los pasos de `main.ts` suenan con `stepKey(floorSurface())`: son las muestras `paso_*` del pack, 3 por suelo.

**Lo que se añade, sin infraestructura nueva:**
- `src/game/synthsurf.ts`: recetas puras con números, un renderizador a `Float32Array` (con un biquad mínimo) y las medidas `peakOf` y `audibleDur`. Usa el `mulberry32` y el `hashString` de `weapons/rng.ts`.
- `audio.ts` → `playRendered(key, render, gain, rate)`: convierte el render en un `AudioBuffer` una vez por clave y lo suena con el `playSample` de siempre.
- `surfaces.ts`: solo se exporta `SURFACES`, para comprobar la cobertura.

**Las muestras no se sustituyen.** Cada receta lleva la clave `paso_*` que ya suena hoy (`stepKey`), y la capa sintetizada va **encima**, con `layerGain`.

## (a) Tabla de pasos: medida

La duración audible se mide hasta −60 dBFS. Cada fila resume 2 pies × 12 pisadas. Se reproduce con
`node_modules/.bin/vite-node tools/medir-synthsurf.ts`.

| Suelo | Dónde | Muestra reutilizada | Banda (s) | Duración medida (s) | Pico | Aterrizaje: duración / pico |
|---|---|---|---|---|---:|---|
| baldosa | suelo del hall (`world.ts`) | paso_baldosa | 0,06–0,17 | 0,102–0,109 | 0,54 | 0,141 / 0,80 |
| metal | vigas y chapa | paso_metal | 0,18–0,40 | 0,225–0,231 | 0,59 | 0,304 / 0,82 |
| rejilla | pasarelas del hall | paso_rejilla | 0,10–0,30 | 0,138–0,147 | 0,33 | 0,178 / 0,40 |
| arena | tierra / campo de tiro | paso_hormigon | 0,10–0,26 | 0,171–0,185 | 0,44 | 0,233 / 0,52 |
| hormigon | por defecto de `surfaceOf` | paso_hormigon | 0,07–0,19 | 0,126–0,137 | 0,53 | 0,175 / 0,69 |
| madera | deducida por color | paso_madera | 0,09–0,22 | 0,171–0,177 | 0,44 | 0,230 / 0,54 |
| cristal | deducida (transparente) | paso_baldosa | 0,06–0,20 | 0,099–0,104 | 0,52 | 0,137 / 0,67 |
| plastico | deducida (liso) | paso_baldosa | 0,05–0,16 | 0,086–0,094 | 0,38 | 0,120 / 0,51 |
| carne | pisar cuerpos | paso_hormigon | 0,07–0,20 | 0,144–0,153 | 0,34 | 0,197 / 0,47 |
| **shaft** (variante) | cabina del SHAFT | paso_metal | 0,22–0,50 | 0,307–0,315 | 0,59 | 0,413 / 0,77 |

**Variación por pie.** El pie izquierdo va un 3 % más grave y oscuro y el derecho un 3 % más agudo y brillante. Cada pisada añade ±2 % según su semilla.

**Aterrizaje.** Ganancia ×1,3, tono ×0,85 y cola ×1,25. Ningún pico pasa de **0,82**: el tope del test es 0,9.

## (b) Ambiente del SHAFT: parámetros puros

| Corrupción | Zumbido Hz | Nivel | Corte Hz | Batido (cent.) | Pico | Latido BPM | Latido Hz | Latido dura / pico |
|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 0 % | 42 | 0,050 | 150 | 4 | 0,04 | — | — | — |
| 25 % | 49,5 | 0,066 | 216 | 10,5 | 0,05 | — | — | — |
| 50 % | 57 | 0,096 | 413 | 17 | 0,08 | — | — | — |
| 75 % | 64,5 | 0,134 | 741 | 23,5 | 0,12 | — | — | — |
| 90 % | 69 | 0,161 | 1.001 | 27,4 | 0,15 | 60 | 55 | 0,48 s / 0,35 |
| 95 % | 70,5 | 0,170 | 1.098 | 28,7 | 0,16 | 85 | 50,6 | 0,49 s / 0,49 |
| 99 % | 71,7 | 0,178 | 1.179 | 29,7 | 0,17 | 105 | 47 | 0,50 s / 0,59 |
| 100 % | 72 | 0,180 | 1.200 | 30 | 0,17 | — | — | — |

- **Zumbido.** `shaftHum(c)` sube de forma monótona en tono, nivel, brillo, batido, ruido y trémolo.
- **Latido.** `shaftHeartbeat(c)` solo existe en el aviso 90 % ≤ c < 100 %. Es grave (≤ 60 Hz), se acelera de 60 a 105 BPM y nunca se solapa consigo mismo: 0,50 s de latido frente a 0,57 s de periodo a 105 BPM.

## Tests

`tests/synthsurf.test.ts` tiene 29 casos y todos pasan. Comprueban:
- **Cobertura:**
  - las 9 `Surface` más la variante del SHAFT;
  - las etiquetas `userData.surface` que declara hoy `src/game/*.ts` (baldosa, rejilla y metal), que el test lee del código;
  - lo que deduce `surfaceOf`.
- **Reutilización:** cada `sample` es igual a `stepKey(s)` y existe en `assets/sonidos/manifest.json`.
- **Duración** dentro de la banda, para cada pie y 12 pisadas.
- **Pico** ≤ 0,9, en pisada normal y en aterrizaje.
- **Variantes por pie:** distintas, con el mismo nivel (±40 %) y deterministas.
- **SHAFT:** monotonía del zumbido, que no sature, el latido solo en 90–99 %, la aceleración y que no se solape.

También en verde: `tsc` 0, y `surfaces`, `sounds`, `radio` y `salas_sentido` (47 de 47 en total, con el pack de sonidos en el checkout).

## Pendiente de oído (no medido)

- Que cada suelo **suene a ese suelo**: tacón de baldosa, chapa, traqueteo de rejilla, crujido de tierra. Las notas de cada receta (`nota`) dicen qué se busca.
- El balance de la capa sintetizada frente a la muestra (`layerGain` de 0,4 a 0,6).
- Si la diferencia entre pies (±3 %) se nota sin cansar.
- El zumbido y el latido del SHAFT: si el latido da tensión o molesta, y si el zumbido al 100 % tapa los pasos.

## No visto en juego

**Nada de esto está cableado.** `main.ts` y el SHAFT no llaman todavía a `playRendered`, `shaftHum` ni `shaftHeartbeat`.

Para integrarlo:
1. Tras cada `playKey(stepKey(...))` de `moveSounds`, añadir:
   ```ts
   playRendered(`${id}|${pie}|${n % 8}`, () => renderStep(STEP_TABLE[id], pie, { step: n % 8 }), ganancia * receta.layerGain)
   ```
   Con 8 pisadas cacheadas por pie y suelo bastan.
2. En el SHAFT: un bucle del zumbido con `renderHum`, y el latido con `renderBeat` cada `60 / bpm` s.

Se deja sin cablear a propósito: sin una escucha previa, añadir una capa a cada pisada podría empeorar la sensación de juego.
