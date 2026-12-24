# Bloque gear de surf — informe

Medición: `tools/gear-costes.ts` (vite-node sobre `rig()`), con otro carril en paralelo (`rig()` ×2). Muestra de A: temas 0/5 `rooms:8` y secretas `rooms:6`, ×2. Bloque `raid.ts:1074-1084`; sonda en `:103`.

| Bloque | Tiempo y share | Cita | Trabajo generado |
|---|---|---|---|
| `hung` (`coverMeshes`) | 0–75 ms; 0–59,1 % de gear | `raid.ts:1075` | 0–1967 piezas colgantes → 0–86 mallas |
| `lift` (bucle propio) | 0 ms; 0 % | `raid.ts:1077` | Reasigna material en 0–86 mallas (cacheado) |
| `parts` (`coverMeshes`) | 12–59 ms; 39,4–92,3 % | `raid.ts:1079` | 487–1601 piezas → 24–87 mallas |
| `decal` (`decalMesh`) | 1–3 ms; 2,4–9,1 % | `raid.ts:1081` | 185–375 calcomanías → 6–11 mallas |
| `place` (propio) | 0 ms; 0 % | `raid.ts:1083` | 30–184 mallas colocadas |
| Total gear | 13–137 ms; 2,1–3,0 % de `rig()` | `raid.ts:1084` | 6–11 salas |

## Hallazgos

- **`coverMeshes` es casi todo gear**: en temas suma 98,5–99,2 % (mitad `hung`, mitad `parts`); en arena, sin piezas colgantes, `parts` vale 90,9–92,3 % y el resto es `decal`.
- **El bucle propio no cuesta**: `lift` y `place` miden 0 ms a esta resolución. `liftMat` se aplica una vez por malla colgante con caché por material: sin duplicado medido en B.
- **Magnitud heredada**: 13–137 ms frente a 13–138 ms citados. Suma de bloques: dif 0–1 ms.

## Instrumentación

Sonda `gearProbe` (`raid.ts:103`), apagada por defecto. Coste apagada: sin sonda 4265/4515 ms (t0) vs apagada 4456/4675 y encendida 4725/4713, dentro de la varianza con contención.

## Heredado citado sin recontar

`surf-costes`: gear 81,3–95,2 % de surf (total 16–145 ms). `rooms-costes`: covers 27,6–44,9 % de salas. Cadena `covers` (37–38) y cadena `mergeStatic` (32–35) cerradas. Pose fina (`dummies.ts:1527`), pendiente.

## Peticiones

- Interior de `coverMeshes` (`props/mesh.ts:82`) para su dueño: es el 91–99 % de gear por caso.
- Interior de `decalMesh` (`surfmesh.ts:39`) para su dueño (2,4–9,1 %; lámina cacheada).
- Interior de `kit.cover` por tema, de `props` y de `buildSigns` (`signage.ts:143`) para D.
- Matriz temporal en vez de `inv.clone()` por pieza en `fuse` (turno 33).

## No verificado

Tiempos con máquina parada (paralelo: ×2); primera lámina de calcomanías (cacheada tras la primera sala, no aislada); temas sin piezas colgantes; muestra reducida.

Pruebas: `tsc --noEmit` 0; `gear-costes` 1/1 (apagada sin acumular; piezas/mallas/calcomanías idénticos ×2; rig idéntico). Sin suites.
