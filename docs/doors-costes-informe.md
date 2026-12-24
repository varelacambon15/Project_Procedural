# Bloque doors — informe

Medición: `tools/doors-costes.ts` (vite-node sobre `rig()`), carril paralelo (×2). Muestra de A: temas 0/5 y secretas `rooms:6`, ×2. Bloque `raid.ts:1144-1175`; sonda en `:103`. Shares por pasada, luego mediana.

| Subbloque | Tiempo y share | Cita | Trabajo generado |
|---|---|---|---|
| `thresh` (umbrales) | 1 ms; 20–25 % | `raid.ts:1147-1156` | 14–20 puertas, 2 cajas por puerta |
| `frame` (marcos) | 1–2 ms; 25–50 % | `raid.ts:1160` (negro de tema) | 14–20 llamadas `kit.doorFrame` |
| `gate` (compuertas) | 2–3 ms; 50–66,7 % | `raid.ts:1169`; `gates.ts:118` | 14–20 `Gate`, 84–120 piezas de grupo |
| `dress` (solo `plain`) | 0 ms; 0 % | `raid.ts:1174` | 0 llamadas en la muestra |
| Total doors | 4–6 ms; 0,13–0,67 % de `rig()` | `raid.ts:1175` | 6–11 salas por caso |

## Hallazgos

- **`gate` manda con poco**: el constructor (`gates.ts:118-125`) solo monta marco fijo, letrero y tira de luz (6 piezas de grupo por `Gate`); las hojas se crean después, al cerrar (`prepare()` en `gates.ts:127`), fuera de `buildMap`.
- **Marcos siempre del tema**: los diez temas traen `doorFrame` (`kit.ts:97`); el repliegue propio (jambas y dintel en `raid.ts:1161-1162`) no corre en la muestra (0 casos).
- **`dress` a 0**: exige `kit.plain`, ausente en los temas de la muestra.
- **Sin duplicado**: un umbral, un marco y una compuerta por puerta; el mapa `gates` por sala coincide con el conteo de puertas.
- **Magnitud heredada**: 4–6 ms frente a 5–9 ms citados y 0,13–0,67 % de `rig()` dentro del 0,1–1,4 %. Dif de suma: 0–1 ms.

## Instrumentación

Sonda `doorsProbe` (`raid.ts:103`), apagada. Coste apagada: sin sonda 4288/4581 ms (t0) vs apagada 4408/4679 y encendida 4614/4571, en varianza.

## Heredado citado sin recontar

`rooms-costes` (36): doors 0,7–2,3 % de salas. Resto de bloques de salas (37–44) y pasillos (45) cerrados. Cadena `mergeStatic` (32–35). Pose fina (`dummies.ts:1527`), pendiente.

## Peticiones

- Interior de `kit.doorFrame` por tema, más `kit.cover` y `kit.wallRelief` (carril D).
- Interior de `lightRoom`/`lightLeg` (`raidlum.ts`), `luminaires.ts` y `lummesh.ts` para su dueño.
- Interior de `coverMeshes` (`props/mesh.ts:82`) y `decalMesh` (`surfmesh.ts:39`); `props`; `buildSigns` (`signage.ts:143`) para D.
- Matriz temporal en `fuse`. Decisión deco archivada, sin ejecutar.

## No verificado

Tiempos con máquina parada (paralelo: ×2); repliegue sin tema y `dress` con `plain`; hojas en runtime; muestra reducida.

Pruebas: `tsc --noEmit` 0; `doors-costes` 1/1 (apagada sin acumular; puertas/gates ×2; rig idéntico). Sin suites.
