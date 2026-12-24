# Fase mesh de mergeStatic — informe

Medición: `tools/mesh-costes.ts` (vite-node sobre `rig()`), con otro carril en paralelo (`rig()` ×2 frente a turnos sin contención). Muestra de A: temas 0/5 `rooms:8` y secretas `rooms:6`, ×2. La fase `mesh` cierra `fuse` por grupo en `merge.ts:36-44`.

| Bloque | Tiempo y share | Cita | Trabajo generado |
|---|---|---|---|
| `create` | 1–2 ms; 4,4–12,5 % de mesh | `merge.ts:36-38` | Crea 105–154 mallas con material/sombras del grupo y las alta en `root` |
| `detach` | 8–43 ms; 90–100 % de mesh | `merge.ts:43` | Retira 3927–7444 piezas, descompone su matriz y la actualiza |
| Total mesh | 9–45 ms; 5,3–12,8 % de mergeStatic; 0,5–1,6 % de `rig()` | `merge.ts:44` | 155–226 grupos; 317–1371 mallas finales |

## Hallazgos

- **`detach` es la fase** (90–100 %): su trabajo es por pieza retirada y tiene consumidor —la pieza suelta sigue en `shootables` y necesita su matriz en local (`merge.ts:41-42`)—. No es duplicado eliminable sin cambiar ese contrato.
- **`create` es trivial** (1–2 ms en 105–154 mallas): una malla por grupo, creada y dada de alta una sola vez.
- **Magnitud heredada en shares internos**: 5,3–12,8 % de mergeStatic frente al 6,5–14,7 % citado; el share de `rig()` baja (0,5–1,6 %) porque el denominador va ×2 por contención. Suma create+detach: dif 0–1 ms.

## Instrumentación

Sonda `mergeProbe` (`merge.ts:9-15`), apagada por defecto, armada solo en `raid.ts:1413-1415`, con crono por grupo solo si está armada. Coste apagada: sin sonda 4450/4683 ms (t0) vs apagada 4410/4637 y encendida 4639/4624, dentro de la varianza con contención.

## Heredado citado sin recontar

`merge-costes`: mesh 6,5–14,7 % de mergeStatic (10–25 ms sin contención). `merge-prep-costes`: prep con apply 55,8–66,7 % y clone 31,1–46,5 %. `mergegeom-costes`: llamada a THREE 11,8–21,7 % de mergeStatic en su turno, grupos ≥10 geos 95–97 % del tiempo. Pose fina articular (`dummies.ts:1527`), pendiente.

## Peticiones

- Matriz temporal en vez de `inv.clone()` por pieza en `fuse` (`merge.ts:28` en esta base): exige reescribir `fuse`; no es de esta fase.
- Interior de `buildSigns` para el carril D (`signage.ts:143`), ya anotada.

## No verificado

Tiempos con la máquina parada (medido en paralelo: totales ×2); muestra reducida (4 casos ×2).

Pruebas: `tsc --noEmit` 0; `mesh-costes` 1/1 (apagada sin acumular; mallas/grupos/piezas idénticos ×2 encendida; rig idéntico). Sin suites enteras.
