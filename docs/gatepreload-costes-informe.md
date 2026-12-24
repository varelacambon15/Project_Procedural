# Precarga de hojas de compuerta — informe

Medición: `tools/gatepreload-costes.ts` + `gatepreload-child.ts`, hijos frescos secuenciales (×2 rondas, paralelo con A); arranque fuera del cronómetro. Cada hijo hace un `rig()` real y cronometra el primer `prepare()` por ancho presente.

| Ancho | ANTES (mediana) | DESPUÉS (mediana) | Hojas |
|---|---|---|---|
| 5 | ≈9,9 ms | 0,6 ms | 20 |
| 6 | ≈11,2 ms | 0,3–0,6 ms | 20 |
| 7 | ≈11,9 ms | 0,6 ms | 20 |
| 8 | ≈10,7 ms | 0,4 ms | 20 |
| 9 | ≈11,9 ms | 0,3 ms | 20 |
| **Global (n=22)** | **11,63 ms** | **0,44 ms** | 20/compuerta |

## Veredicto y cambio

La mediana global ANTES (11,63 ms) supera el umbral cerrado de 2 ms: **se implementa**. `preloadGateLeaves` (`gates.ts:108`) llena la caché `shared` (`gates.ts:101-105`) con `shared("hoja", w)` —el mismo camino de `prepare()` (`gates.ts:127-140`, hojas vía `:132`)— y `raid.ts:931` la llama al final de `build()` (tras `applyPbr`, `:926`) solo con los anchos de las compuertas del mapa. Idempotente: si el ancho ya está en caché, no crea nada. No cambia qué hojas se crean ni sus conteos (20/compuerta antes y después, verificado).

Anchos por caso (recuento): t0 {5,6} 20 compuertas; t5 {6,7,8} 18; secretas {7,8,9} 14+14. El coste (~10 ms/ancho) se paga una vez al construir (≈21–35 ms en carga, dentro de la varianza del `rig()`) en vez de en el primer cierre de cada sala. La caché retiene las geometrías de hoja de los anchos vistos (5 en la muestra); sin precarga se retenían igual tras el primer cierre.

Comando secuencial: `npx vite-node tools/gatepreload-child.ts <caso>`.

## Heredado citado sin recontar

`gateprep` (49): caliente 0,15 ms, repetición ~0. `gatecold` (50): frío aislado 66–72 ms. `matcold` (51): cachés 0,9–1,6 ms. Cierre de `buildMap`: 30–48. Pose fina (`dummies.ts:1527`), pendiente.

## Peticiones

- Interior de `coverMeshes`/`gateLeaf` para D (`props/mesh.ts:82`): ahí nacen los ~10 ms precargados.
- Kit por tema; luces y `batch`; `decalMesh` (`surfmesh.ts:39`); `props`; `buildSigns` (`signage.ts:143`) para D.
- Matriz temporal en `fuse`; decisión deco archivada, sin ejecutar.

## No verificado

Tiempos con máquina parada; cierres en partida real con navegador; memoria retenida por la caché precargada; muestra reducida.

Pruebas: `tsc --noEmit` 0; `gatepreload-costes` 2/2 (mismas hojas con/sin precarga; repetida sin duplicar). Sin suites.
