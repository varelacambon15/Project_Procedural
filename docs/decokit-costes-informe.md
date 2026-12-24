# Bloque decoKit — informe

Medición: `tools/decokit-costes.ts` (vite-node sobre `rig()`), carril paralelo (`rig()` ×2). Muestra de A: temas 0/5 y secretas `rooms:6`, ×2. Bloque `raid.ts:1239-1275`; sonda en `:103`.

| Parte | Tiempo y share | Cita | Trabajo generado |
|---|---|---|---|
| `decoPrep`+`decoBuild` (propio) | 0 ms; 0 % | `raid.ts:1241` | 0 piezas construidas (ver hallazgo) |
| `shell` (kit, negro) | 2–60 ms; 20–95,2 % | `raid.ts:1261` | 6–11 llamadas, 75–1555 mallas |
| `emblem` (kit, negro) | 1–9 ms; 1,6–75 % | `raid.ts:1267` | 6–11 llamadas, 20–249 mallas |
| `signature` (kit, negro) | 1–5 ms; 3,2–20 % | `raid.ts:1270` | 6–11 llamadas, 8–48 mallas |
| `sweep` (`extras.sweep`) | 0–1 ms; 0–1,7 % | `raid.ts:1274` | 0–6 llamadas, neto −4 mallas |
| Total decoKit | 12–63 ms; 0,3–10,7 % de `rig()` | `raid.ts:1275` | 6–11 salas |

## Hallazgos

- **La deco propia no corre nunca**: el bucle de `raid.ts:1241` exige `allowDeco !== false` y los diez temas fijan `allowDeco: false` (`themes/*.ts`). `room.deco` se genera (239–455 piezas contadas en el turno 36) pero no se construye: prep y bucle miden 0 exacto.
- **Todo lo demás son llamadas negras al kit**, una de cada por sala: `shell` domina en arena (57–60 ms, ~1553 mallas) y `emblem` en t0 (9 ms, 75 %).
- **Sin duplicado en B**: `sweep` solo corre con `extras` (secretas-con: 6 llamadas, neto −4 mallas quitadas de la franja, `raidextras.ts:69`).
- **Magnitud heredada**: 12–63 ms frente a 15–63 ms citados y 0,3–10,7 % de `rig()` frente a 0,3–10,8 %. Dif de suma: 0 ms.

## Instrumentación

Sonda `decoProbe` (`raid.ts:103`), apagada. Coste apagada: sin sonda 4501/4746 ms (t0) vs apagada 4343/4620 y encendida 4622/4598, en varianza.

## Heredado citado sin recontar

`rooms-costes`: decoKit 2,5–18,6 % de salas. Cadenas `covers`, `surf`/`gear`, `walls` y `light` (37–42) cerradas. Cadena `mergeStatic` (32–35). Pose fina (`dummies.ts:1527`), pendiente.

## Peticiones

- Interior del kit por tema en este bloque (`shell`/`emblem`/`signature`), más `kit.cover` y `kit.wallRelief` (carril D).
- Decisión sobre reactivar la deco (`allowDeco`): su coste no está medido.
- Interior de `lightRoom`/`raidlum.ts`/`luminaires.ts`/`lummesh.ts`, `coverMeshes` (`props/mesh.ts:82`) y `decalMesh` (`surfmesh.ts:39`) para sus dueños.
- Interior de `props` y `buildSigns` (`signage.ts:143`) para D; matriz temporal en `fuse`.

## No verificado

Tiempos con máquina parada (paralelo: ×2); bucle deco activo (ningún tema); muestra reducida.

Pruebas: `tsc --noEmit` 0; `decokit-costes` 1/1 (apagada sin acumular; conteos idénticos ×2; rig idéntico). Sin suites.
