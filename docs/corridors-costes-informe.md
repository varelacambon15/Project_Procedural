# Fase de pasillos — informe

Medición: `tools/corridors-costes.ts` (vite-node sobre `rig()`), carril paralelo (×2). Muestra de A: temas 0/5 y secretas `rooms:6`, ×2. Fase `raid.ts:1285-1411`; sonda en `:103`.

| Bloque | Tiempo y share | Cita | Trabajo generado |
|---|---|---|---|
| `plan` (`planCorridors`) | 0–2 ms; 0–3,4 % | `raid.ts:1288` | 7–10 pasillos, 9–10 tramos |
| `prep` por tramo | 0 ms; 0 % | `raid.ts:1296-1324` | 12–16 segmentos, 0–4 con codo, 3–6 anchos |
| `seg` suelo/techo/paredes | 17–33 ms; 25,3–30,4 % | `raid.ts:1326-1360` (relieve `:1333`) | 12–16 segmentos |
| `decor` tramos rectos | 0 ms; 0 % | `raid.ts:1361-1363` | 0 mallas (ver hallazgo) |
| `chic` zona ancha | 13–31 ms; 22,8–26,5 % | `raid.ts:1366-1379` | 3–6 zonas, suelo y escalones |
| `gear` herrajes | 8–16 ms; 13,4–15,3 % | `raid.ts:1384` (`corridorgear.ts:63`) | 472–924 mallas |
| `light` (`lightLeg`, negro) | 3–10 ms; 5,3–8,5 % | `raid.ts:1391` (`raidlum.ts:44`) | 9–10 llamadas (una por tramo) |
| `pieces` de forma | 15–31 ms; 26,1–31 % | `raid.ts:1394-1408` | 47–57 piezas |
| Total pasillos | 57–119 ms; 2,5–9,5 % de `rig()` | `raid.ts:1411` | 7–10 pasillos |

## Hallazgos

- **Sin bloque dominante**: `seg`+`chic`+`pieces` ~75–82 % y `gear` ~14 %. `plan`/`prep` 0–2 ms: planificar tramos es gratis frente a construirlos.
- **`decor` no corre en la muestra**: exige `kit.plain` (`raid.ts:1362`); solo `generic.ts:45` lo activa, fuera de la muestra. Manda el relieve del kit en `seg`/`chic`.
- **Sin duplicado**: una pasada por tramo, segmentos particionados sin solapar y `lightLeg` una vez por tramo.
- **Magnitud heredada**: 57–119 ms; en arena el share de `rig()` sube por denominador pequeño. Dif de suma: 0–1 ms.

## Instrumentación

Sonda `corridorsProbe` (`raid.ts:103`), apagada. Coste apagada: sin sonda 4433/4690 ms (t0) vs apagada 4384/4765 y encendida 4702/4680, en varianza.

## Heredado citado sin recontar

`buildmap-costes` (30): pasillos 2,6–7,6 % de `buildMap`. Salas/`mergeStatic` (31–42) y Vestido cerrados. `decogen` (44): 0–1 ms, decisión archivada. Pose fina (`dummies.ts:1527`).

## Peticiones

- Interior de `kit.wallRelief` y `kit.cover` por tema (carril D); de `lightLeg`/`lightRoom` (`raidlum.ts`), `luminaires.ts`, `lummesh.ts` para su dueño.
- Interior de `coverMeshes` (`props/mesh.ts:82`) y `decalMesh` (`surfmesh.ts:39`); `props`; `buildSigns` (`signage.ts:143`) para D.
- Matriz temporal en `fuse`. Decisión deco archivada, sin ejecutar.

## No verificado

Tiempos con máquina parada (paralelo: ×2); `decor` con tema `plain`; muestra reducida.

Pruebas: `tsc --noEmit` 0; `corridors-costes` 1/1 (apagada sin acumular; conteos ×2; rig idéntico). Sin suites.
