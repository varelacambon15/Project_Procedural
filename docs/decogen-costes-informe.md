# Generación de room.deco — informe

Medición: `tools/decogen-costes.ts` (vite-node sobre `rig()`), con otro carril en paralelo (`rig()` ×2). Muestra de A: temas 0/5 `rooms:8` y secretas `rooms:6`, ×2. Solo medir: nada borrado, saltado ni reactivado.

| Sede | Tiempo y share | Cita | Piezas generadas |
|---|---|---|---|
| Empujes `deco*` | 0 ms; 0 % de `rig()` en los 4 casos | `roomsets.ts:97-115` | 239–455 por caso (209–391 box, 26–64 cyl, 0–10 torus, 0–5 plane) |
| `buildRoomSet` (contenedora) | 0–1 ms; 0–0,16 % de `rig()` | `roomsets.ts:434`; llamada `raidgen.ts:265` | 3–5 salas temáticas por caso; asignación `raidgen.ts:266` |
| Total generación | 0–1 ms | fase de generación del mapa, antes del bucle de salas | 239–455 specs sin construir |

## Hallazgos

- **Coste prácticamente nulo**: crear y guardar 239–455 specs cuesta 0–1 ms (≤0,16 % de `rig()`), idéntico en magnitud a lo heredado (239–455 piezas, turnos 36/43). El coste no justifica borrar la generación por rendimiento.
- **Único consumidor**: `raid.ts:1231` (`room.deco?.length && kit.allowDeco !== false`), con su bucle en `:1234`. Grep en `src/`: ningún otro lector; el tipo vive en `raidgen.ts:26` y la única escritura es `raidgen.ts:266`.
- **Puerta cerrada en los diez temas**: `allowDeco: false` en `archive.ts:89`, `arena.ts:118`, `biolab.ts:107`, `citadel.ts:92`, `datacore.ts:111`, `foundry.ts:77`, `labyrinth.ts:75`, `nexus.ts:96`, `reactor.ts:107`, `skyline.ts:74` (declarado en `kit.ts:90`).

## Instrumentación

Sonda `decogenProbe` (`roomsets.ts:14`), apagada por defecto, solo en `roomsets.ts`. Coste apagada: sin sonda 4449/4738 ms (t0) vs apagada 4381/4663 y encendida 4670/4623, dentro de la varianza con contención ×2.

## Petición de decisión (director/usuario)

Reactivar la deco en algún tema (`allowDeco:true`, coste de construcción no medido: ver `decokit-costes`) o dejar de generar `room.deco` (ahorro medido: 0–1 ms). Esta tarea no ejecuta ninguna de las dos.

## Heredado citado sin recontar

`decokit-costes` (43): construcción propia 0 ms. `rooms-costes` (36). Cadenas `covers`/`surf`/`walls`/`light` (37–42) y `mergeStatic` (32–35) cerradas. Pose fina (`dummies.ts:1527`), pendiente.

## Peticiones renovadas

Interior del kit por tema (`kit.cover`, `kit.wallRelief`, `shell`/`emblem`/`signature`); `lightRoom`/`raidlum.ts`/`luminaires.ts`/`lummesh.ts`; `coverMeshes` (`props/mesh.ts:82`); `decalMesh` (`surfmesh.ts:39`); `props`; `buildSigns` (`signage.ts:143`) para D; matriz temporal en `fuse`.

## No verificado

Tiempos con máquina parada (paralelo: ×2); temas futuros con `allowDeco:true`; muestra reducida.

Pruebas: `tsc --noEmit` 0; `decogen-costes` 1/1 (apagada sin acumular; piezas por sala idénticas ×2; rig idéntico). Sin suites.
