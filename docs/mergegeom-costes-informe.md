# mergeGeometries — informe

Medición: `tools/mergegeom-costes.ts` (vite-node sobre `rig()`), con otro carril en paralelo (`rig()` ×2). Muestra de A: temas 0/5 `rooms:8` y secretas `rooms:6`, ×2. Llamada de THREE (`merge.ts:5`), una por grupo ≥2 en `fuse`, sobre `geos` preparadas (`merge.ts:23-31`) en `:33`.

| Caso/bucket | Tiempo y share | Cita | Trabajo generado |
|---|---|---|---|
| Total llamada | 20–55 ms; 11,8–21,7 % de mergeStatic; 0,8–5,7 % de `rig()` | `merge.ts:33` | 105–154 llamadas, 3927–7444 geos, 0,8–1,4 M vértices |
| 2–9 geos | 1–2 ms; 2,9–5 % de la llamada | `merge.ts:34` | 56–85 llamadas/caso, 222–342 geos, 26–54 k vértices |
| 10–32 geos | 8–34 ms; 37–74 % | `merge.ts:34` | 29–42 llamadas, 516–803 geos, 311–604 k vértices |
| 33+ geos | 8–23 ms; 23–66 % | `merge.ts:34` | 19–27 llamadas, 3091–6299 geos, 469–810 k vértices |

## Hallazgos

- **El coste está en los grupos grandes**: ≥10 geos suman el 95–97 % del tiempo aunque son minoría de llamadas; los de 2–9 geos son la mitad de llamadas y ~1–2 ms.
- **Magnitud heredada**: 11,8–21,7 % de mergeStatic frente al 15,6–24,7 % citado (y 20–55 ms frente a 17–45 ms); los conteos (geos/vértices) coinciden exactos con `merge-prep-costes`.
- **Sin duplicado**: una llamada por grupo fusionado; ninguna fusión se repite sin consumidor. Interior opaco en THREE: no hay subfases de este repo que subdividir.
- Los shares absolutos por bucket oscilan entre pasadas por contención de la máquina; los conteos no.

## Instrumentación

Sonda `mergeProbe` (`merge.ts:9-15`), apagada por defecto, armada solo en `raid.ts:1413-1415`, con crono solo alrededor de la llamada. Coste apagada: sin sonda 4421/4641 ms (t0) vs apagada 4357/4621 y encendida 4628/4591, dentro de la varianza con contención.

## Heredado citado sin recontar

`merge-costes`: mergeGeometries 15,6–24,7 % de mergeStatic y prep 58,4–75,4 %. `merge-prep-costes`: apply 55,8–66,7 % y clone 31,1–46,5 % de prep. `buildmap-costes`/`buildmap-vestido`: mergeStatic 7–26 % y buildSigns 76–99 % de Vestido. Pose fina articular (`dummies.ts:1527`), pendiente.

## Peticiones

- Matriz temporal en vez de `inv.clone()` por pieza (`merge.ts:28`, antes `:33` en la rama de prep): exige reescribir `fuse`.
- Interior de `buildSigns` para el carril D (`signage.ts:143`), ya anotada.

## No verificado

Tiempos con la máquina parada (medido en paralelo: totales ×2); muestra reducida (4 casos ×2).

Pruebas: `tsc --noEmit` 0; `mergegeom-costes` 1/1 (apagada sin acumular; grupos/geometrías/vértices por bucket idénticos ×2 encendida; rig idéntico). Sin suites enteras.
