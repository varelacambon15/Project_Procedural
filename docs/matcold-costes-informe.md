# Primer toque en frío de las cachés de materiales — informe

Medición: `tools/matcold-costes.ts` + `matcold-child.ts`, hijos frescos secuenciales (×2 rondas, paralelo con A). Sonda `matcoldProbe` (`raid.ts:103`), solo en fallos de caché.

| Caché / caso | Frío (nº / tiempo) | Tibio mismo hijo (nº / tiempo) |
|---|---|---|
| `glow` t0 / t5 / secretas | 8·0,13 / 2·0,09 / 11·0,3 ms | 8·0,06 / 2·0,07 / 11·0,2 ms |
| `body` t0 / t5 / secretas | 8·0,7–1,4 / 11·0,9–1,0 / 9·1,1 ms | 8·0,3 / 11·0,5 / 9·0,2 ms |
| `accentFor` (4 casos) | 0 / 0 ms | 0 / 0 ms |
| **Llenado total por caso** | **0,9–1,6 ms** | **0,4–0,8 ms** |

## Inventario y método

Tres cachés locales a cada `buildMap` (se rellenan en cada mapa): `accentFor` (`raid.ts:984`, clave color), `bodyMat` (`:1009`, clave color; al fallar crea vía `surfaceMat:1015`), `glow` (`:1038`, clave color×16+intensidad). Las tocan kit y coberturas de tema en salas/pasillos (`world.glow:1041` vía `bodyMat:1039`, `coverWorld:1051`).

Hijos secuenciales: `npx vite-node tools/matcold-child.ts <caso>` ×2. Cada hijo importa (arranque fuera, `wall` 9–16 s), construye frío y tibio cronometrando solo los fallos, y emite JSON.

## Hallazgos

- **Llenado en frío <1,6 ms/mapa** en proceso vacío: `body` manda (pasa por `surfaceMat`), `glow` ~0,1–0,3 ms, `accentFor` 0 en los 4 casos (deco muerta, 43).
- **Conteos idénticos frío/tibio** (cachés locales): t0 8+8, t5 2+11, secretas 11+9; como lo heredado (48).
- El frío–tibio del total del hijo (secretas ≈1310 vs ≈700 ms) es de todos los caminos al primer toque, **no** de estas cachés. Ni como techo hace falta precargar.
- Sonda apagada: totales sin/con sonda en varianza (t0 4417→4441 ms). Un `body` tibio de 2,5 ms (sin, ronda 2) es contención.

## Heredado citado sin recontar

`materiales-costes` (48): fase 1–13 ms, conteos `glow` 2–11, `body` 8–11. Patrón `gatecold` (50): frío aislado vs tras `buildMap`. Cierre de `buildMap`: turnos 30–48. Pose fina (`dummies.ts:1527`), pendiente.

## Peticiones

- Kit (interiores, `kitFor`/cielo) y luces/`batch` para D (`raidlum.ts`, `luminaires.ts`, `lummesh.ts`).
- `coverMeshes` (`props/mesh.ts:82`), `decalMesh` (`surfmesh.ts:39`), hojas (`gates.ts:127`), `props`, `buildSigns` (`signage.ts:143`) para D.
- Matriz en `fuse`; deco archivada, sin ejecutar.

## No verificado

Tiempos con máquina parada (paralelo: ×2); frío en el proceso de juego ya cargado con otros mapas; muestra reducida.

Pruebas: `tsc --noEmit` 0; `matcold-costes` 1/1 (apagada sin acumular; creaciones ×2 idénticas). Sin suites.
