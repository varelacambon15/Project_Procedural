# Bloque walls — informe

Medición: `tools/walls-costes.ts` (vite-node sobre `rig()`), carril paralelo (`rig()` ×2). Muestra de A: temas 0/5 y secretas `rooms:6`, ×2. `side()` en `raid.ts:1088-1122`; sonda en `:103`. Shares: mediana por pasada.

| Subbloque | Tiempo y share | Cita | Trabajo generado |
|---|---|---|---|
| `setup` | 0 ms; 0 % | `raid.ts:1102` | 24–44 lados, 14–20 con puerta |
| `seg` (segmentos `put`) | 3–13 ms; 21,4–61,9 % | `raid.ts:1092-1105` | 52–84 segmentos de muro con huecos |
| `stripe` (franja) | 1–10 ms; 5–19,6 % | `raid.ts:1107-1112` | 38–64 franjas de color |
| `relief` (`kit.wallRelief`) | 8–33 ms; 40–78,6 % | `raid.ts:1116-1117` | 395–548 mallas del tema |
| `sweep` (`extras.sweep`) | 0 ms; 0 % | `raid.ts:1119-1120` | 0–1 llamadas (franja secreta) |
| Total walls | 14–51 ms; 0,4–3,6 % de `rig()` | `raid.ts:1120` | 6–11 salas |

## Hallazgos

- **`relief` manda en temas** (69–79 %, 11–33 ms): es la llamada negra al tema (`kit.wallRelief`), medida desde B. En arena dominan los segmentos propios (11–13 ms) con el relieve cerca (8–10 ms).
- **`setup`/`sweep` a 0**: hueco/ancho por lado gratis; `sweep` solo con puerta secreta (1 llamada, 0 ms; `raidextras.ts:69`).
- **Sin duplicado**: segmentos particionados por huecos sin solapar, un relieve por lado.
- **Magnitud heredada**: 14–51 ms frente a 15–34 ms citados (t0 en 51 por contención), y 0,4–3,6 % de `rig()` dentro del 0,4–4,1 % citado. Dif de suma: 0–1 ms.

## Instrumentación

Sonda `wallsProbe` (`raid.ts:103`), apagada por defecto. Coste apagada: sin sonda 4507/4658 ms (t0) vs apagada 4378/4640 y encendida 4646/4678, dentro de la varianza con contención.

## Heredado citado sin recontar

`rooms-costes`: walls 2,2–6,7 % de salas. Cadenas `covers`, `surf`/`gear` y `mergeStatic` cerradas. Pose fina (`dummies.ts:1527`).

## Peticiones

- Interior de `kit.wallRelief` por tema (carril D): es el 40–79 % medido aquí como bloque negro.
- Interiores de `coverMeshes` (`props/mesh.ts:82`) y `decalMesh` (`surfmesh.ts:39`) para sus dueños.
- Interior de `kit.cover`, de `props` y de `buildSigns` (`signage.ts:143`) para D.
- Matriz temporal en vez de `inv.clone()` por pieza en `fuse` (turno 33).

## No verificado

Tiempos con máquina parada (paralelo: ×2); `sweep` con más de un hueco (1 llamada en la muestra); muestra reducida.

Pruebas: `tsc --noEmit` 0; `walls-costes` 1/1 (apagada sin acumular; segmentos/franjas/relieves idénticos ×2; rig idéntico). Sin suites.
