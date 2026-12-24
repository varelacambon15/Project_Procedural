# Spawn de oleada cableado a la aparición justa — informe

Medición: `tools/spawn-oleada.ts 2000 1` (criterio puro y `Waves.spawn` ejecutados; consumo por parseo citado). Cierra la petición «`waves.ts:205` spawn wiring to aparicion-justa».

| Invariante | Promete (cita) | Antes | Después |
|---|---|---:|---:|
| Cadena citada: criterio → import → `spawn` | `spawnpoint.ts` `pickSpawnOnLine`; `waves.ts:11,206-211` | 4/6 | 0/6 |
| Punto en la línea a ≥6 m del jugador (2000 semillas) | `spawnpoint.ts` (mínimo 6 o extremo más lejano) | 2000/2000 | 0/2000 |
| Dummy real nace a ≥6 m, en segmento (50 spawns) | `waves.ts:206-211` → `spawnAt:213` | 5/50 (mín. 0,49 m) | 0/50 (mín. 19,49 m) |
| Conteos y despacho de oleada intactos | `next()`/`queue`; `waves.json` [6,8,7,8,6] | 0/5 | 0/5 |

## Cableado

- **Criterio** (`src/game/spawnpoint.ts`, verbatim de `aparicion-justa` `cd47175d`, hash `549cf97a` idéntico en esta rama): entre 12 muestras al azar en la línea, la más lejana del jugador; si ninguna cumple 6 m, el extremo más lejano. No estaba en esta base (`49e9068d`): se trae tal cual, sin re-derivar.
- **Punto de consumo** (`src/game/waves.ts:206-211`): `Waves.spawn` deja el `x` al azar sin mirar al jugador y pide el punto a `pickSpawnOnLine(-spawnWidth/2, …, spawnZ, jugador, Math.random, 6)`. Mismo cable que hizo `aparicion-justa` (`332d52ca`) en su rama.
- **Sin tocar**: `spawnAt` (punto dado, lo usan las incursiones), la cola y el modificador de `next()`, el ritmo `spawnInterval` y el despacho `spawn(queue.shift()!)` en `update()`. Los conteos de `olas-sanas` se citan intactos: aquí solo se verifica por parseo y totales de `waves.json`, sin recontar su lógica.

## Peticiones renovadas (exactas)

- **Pose fina articular** de `telegrafos-rol` (`dummies.ts:1527`): citada sin recontar; sigue exigiendo revisión visual.
- Apariciones fuera de la línea de oleada (defensa en `main.ts`, sala SHAFT) ya quedaron como peticiones de `aparicion-justa`; no son de este carril.

## No verificado

Oleadas apareciendo en partida: que ningún enemigo nazca pegado al jugador sobre la línea y que la distribución a lo largo de ella se lea bien en juego.

Pruebas: `tsc --noEmit` 0; `spawn-oleada` 5/5; `waves` 1/1 + `waveobjectives` 5/5 de esta base, secuencial. Sin suites de oleadas (dicho expresamente).
