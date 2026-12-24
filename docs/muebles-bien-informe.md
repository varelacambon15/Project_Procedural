# Muebles bien: la colocación puro cumple; `sanitizePlaced` pisaba los fijos

Inventario: reglas en `furnplace.ts` (puro, sin Three): `GRID` 0,25 (`:10`), `ROT_STEP` 15° (`:11`), `WALL_MARGIN` 0,3 (`:12`), `HALL_BOUNDS` −24..24 × 0..28 (`:13`), `FOOTPRINT` de 13 muebles de suelo ancho×fondo sin alto (`:21-27`), pared/fijos no colocables (`:15-18`), `HALL_BLOCKERS` (`:30-55`). Herramienta `tools/muebles-bien.ts` (funciones reales, oráculos independientes de área/AABB), 2000 intentos, semilla 1, ANTES de tocar nada.

| Regla | Promete | Antes /2000 | Después /2000 |
|---|---|---|---|
| Centro en rejilla 0,25 | `furnplace.ts:10,63-66` | 0 | 0 |
| Giro múltiplo de 15° en [0,360) | `furnplace.ts:11,63-66` | 0 | 0 |
| Huella dentro de la zona + margen | `furnplace.ts:12-13,101` | 0 | 0 |
| Sin solape entre colocados | `furnplace.ts:102` | 0 | 0 |
| Sin solape con bloqueadores fijos al colocar | `furnplace.ts:103` vía `furnmode.ts:179` | 0 | 0 |
| **Sin solape con fijos al cargar (`sanitizePlaced`)** | `furnplace.ts:97-103` (vía `save.ts:272`) | **285** | **0** |
| Suelo sí; pared/fijos/desconocido no | `furnplace.ts:15-18,99` | 0 | 0 |
| `pickAt`: último que contiene el punto | `furnplace.ts:106-116` | 0 | 0 |

**Arreglo (1 defecto, 1 commit):** `sanitizePlaced` comprobaba la pose con `fits(..., [], bounds)`: la lista vacía dejaba pasar muebles sobre estaciones, pilares o entreplanta al cargar una partida guardada (ej.: roomba en (18.75, 14.5, 315°) sobre el bloqueador de operaciones). Ahora el tercer parámetro `blockers` vale `HALL_BLOCKERS` por defecto y se pasa a `fits`. Semilla 7: 307 → 0. La secuencia de juego ya cumplía porque `furnmode.tick` valida con `HALL_BLOCKERS` (`furnmode.ts:179`) y `place()` solo coloca si es válido (`:205`).

**Cumplido por el llamador (sin defecto en puro):** con rejilla, `aim()` ajusta con `snap()` (`furnmode.ts:151`); sin rejilla la posición es libre por diseño declarado (`:143`, tecla T en `:92`), pero el giro sigue a pasos de 15° (`rotate()`, `:141`). El guardado sanea al cargar vía `save.ts:272`.

**Órdenes.** `node tools/muebles-bien.ts 2000 1` → antes 285, después sin violaciones. `npx tsc --noEmit -p .` → 0. `vitest muebles-bien + furnplace` → 12/12 (`--minWorkers=1 --maxWorkers=2`).

**Peticiones:** ninguna.

**No verificado.** Colocación en juego con UI/mando/táctil (carril C, sin navegador nuevo): solo lógica pura y su herramienta sembrada.
