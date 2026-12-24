# Bloque surf — informe

Medición: `tools/surf-costes.ts` (vite-node sobre `rig()`), carril paralelo (`rig()` ×2). Muestra de A: temas 0/5 y secretas `rooms:6`, ×2. Bloque `raid.ts:1067-1092`; sonda en `:103`.

| Subbloque | Tiempo y share | Cita | Trabajo generado |
|---|---|---|---|
| `plan` (`surfPlan`) | 1–4 ms; 2,8–11,8 % de surf | `raid.ts:1070` | 77–128 paños suelo, 0–124 techo, 487–1967 piezas |
| `floor` (suelo por variante) | 1–2 ms; 1,5–11,8 % | `raid.ts:1078` | 16–29 mallas de suelo (`patchGeometry` por variante) |
| `gear` | 13–138 ms; 81,3–95,2 % | `raid.ts:1080-1085` | 30–184 mallas desde 487–3568 piezas y 185–375 calcomanías |
| `ceil` (techo) | 0–1 ms; 0–0,9 % | `raid.ts:1086-1092` | 0–11 salas con techo (arena: cielo abierto, 0) |
| Total surf | 16–145 ms; 2,5–3,1 % de `rig()` | `raid.ts:1092` | 6–11 salas |

## Hallazgos

- **`gear` manda** (81–95 %): `coverMeshes` (`props/mesh.ts:82`, carril D) agrupa por rol las piezas del plan (487–3568) y `decalMesh` (`surfmesh.ts:39`) funde 185–375 calcomanías en una malla por sala. Generar el plan es casi gratis (1–4 ms de vectores).
- **Sin duplicado**: `surfPlan` se llama una vez por sala; suelo y techo particionan los paños por variante sin solapar; `gear` pasa una vez por pieza. El filtro por variante del suelo (1–2 ms) no merece optimización.
- **Magnitud heredada**: 16–145 ms frente a 16–150 ms citados, y 2,5–3,1 % de `rig()` dentro del 0,6–3,4 % citado. Suma de subbloques: dif 0 ms.

## Instrumentación

Sonda `surfProbe` (`raid.ts:103`), apagada por defecto. Coste apagada: sin sonda 4331/4511 ms (t0) vs apagada 4386/4662 y encendida 4651/4642, dentro de la varianza con contención.

## Heredado citado sin recontar

`rooms-costes`: surf 4,8–25,5 % de salas. Cadena `covers` (37–38): rama kit 99–100 % y llamada `kit.cover` 99,4–100 % del lote. Cadena `mergeStatic` (32–35) cerrada. Pose fina articular (`dummies.ts:1527`), pendiente.

## Peticiones

- Interior de `coverMeshes`/`kit.cover` y de `coverGear` (carril D): es el grueso de `gear`.
- Interior de `props` y de `buildSigns` (`signage.ts:143`) para D.
- Matriz temporal en vez de `inv.clone()` por pieza en `fuse` (turno 33).
- Marca propia para `decalMesh` separada de `coverMeshes` dentro de `gear` (en arena `gear` vale 13–14 ms sin piezas colgantes).

## No verificado

Tiempos con máquina parada (paralelo: ×2); techo en temas abiertos (0); muestra reducida.

Pruebas: `tsc --noEmit` 0; `surf-costes` 1/1 (apagada sin acumular; paños/piezas/mallas idénticos ×2 encendida; rig idéntico). Sin suites.
