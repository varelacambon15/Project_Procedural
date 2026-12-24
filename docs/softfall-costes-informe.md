# Coste de `SoftFall` — informe

Medición: `tools/softfall-costes.ts`, dt 1/60, daño letal tras 60 ticks vivos excluidos, 2 pasadas (contención de A ±5–10 %). `SoftFall` vive en `softfall.ts:29` (`make:42`, `update:236`) y queda intacto: caja negra cronometrada solo en sus llamadas desde `dummies.ts`. Sonda `softProbe` (`dummies.ts:252`) solo DESPUÉS.

| Fase/llamada | Tiempo | Ticks hasta asentarse | Cita | Trabajo |
|---|---|---|---|---|
| `make` (1/muerte) | 446–664 µs sonda; 71–116 repetido | 1 | `dummies.ts:2241`; `softfall.ts:46` | 19–22 puntos Verlet, enlaces, hulls |
| `update` caída | 55–190 µs/tick | 78 | `dummies.ts:2250`; `softfall.ts:207` | 7 iteraciones de enlaces/top/suelo |
| `update` asentamiento | 62–235 µs/tick | 45–50 (total 123–128) | `softfall.ts:211` | `quiet` 4 pasos → `asleep` |
| `update` dormido | <1 µs/tick | tras asentarse | `softfall.ts:237` | retorno inmediato |
| **Total muerte** | **8–21 ms** | **123–128 (2,05–2,13 s)** | suma arriba | `make` + ticks×`update` |

## Inventario y hallazgos

Fases reales por `act` (avanza `STEP` por paso, `:177`): caída `act≤1,3`, asentamiento `act>1,3` hasta `asleep` (`quiet≥4` con `vm<0,02·STEP`, `:211`) y dormido. Observable: `d.softFall.asleep`. La caída dura 78 ticks exactos en los 4 tipos.

- La diferencia `make` sonda/repetido es la **primera vez por juego de geometrías**: `computeBoundingBox` por pieza en `grow/hull` (`softfall.ts:53,95`); repetido sobre el mismo rig ya las tiene cacheadas. En partida depende de si otro Dummy ya las calculó.
- Sin duplicado optimizable aquí: dormido ya retorna sin coste (`:237`) y el resto vive en `softfall.ts` ajeno; nada de cambiar duración ni pose.
- **Sonda apagada** en varianza de la externa (59–329 µs/tick entre corridas), sin sobrecoste aislable.

## Heredado citado sin recontar

`deathbar-costes` (55): `SoftFall` 39–92 µs en bloque final 49–103 µs. `stepfeet-costes` (56): total 10–14 µs. `poselegs-costes` (57): mover 0 % repetidos. `dummytick-costes` (54): `update` 15–56 µs. `anim-costes` (53): 2–9 µs. Construcción 30–52. Pose fina: visual intacta.

## Peticiones

- Dueño de `softfall.ts`: su interior y cualquier atajo solo con invariante de pose/duración; dueño de `footwork.ts` con la evidencia del 57.
- Pose fina con capturas para el director; `bossbar.ts` para C.
- Kit/`coverMeshes` (`props/mesh.ts:82`), `decalMesh` (`surfmesh.ts:39`), luces y `buildSigns` (`signage.ts:143`) para D.
- Matriz en `fuse`; deco archivada; memoria de caché de hojas (52).

## No verificado

Máquina parada/GPU; Rapier real y navegador (`rapier=false` aquí); muertes en partida frente a forzadas; población viva vs techo (41/43/23+23); muestra reducida (4 tipos). Pruebas: `tsc` 0; test 2/2.
