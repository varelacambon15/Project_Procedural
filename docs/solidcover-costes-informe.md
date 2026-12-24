# Lote kit.cover+solidCover — informe

Medición: `tools/solidcover-costes.ts` (vite-node sobre `rig()`), carril paralelo (`rig()` ×2). Muestra de A: temas 0/5 `rooms:8` y secretas `rooms:6`, ×2. Llamada en `raid.ts:1191-1195`, `solidCover` en `:306-316`, sonda en `:103`.

| Bloque | Tiempo y share | Cita | Trabajo generado |
|---|---|---|---|
| Llamada `kit.cover` (negro D) | 51–174 ms; 99,4–100 % del lote; 52,2–59,2 % de covers | `raid.ts:1191` | 67–126 llamadas; 67–3269 boxes añadidos por el tema |
| `solidCover` | 0–1 ms; 0–1,1 % del lote | `raid.ts:306` | Guard + escaneo + rescate por cobertura |
| └ `scan` | 0 ms (a redondeo) | `raid.ts:308-312` | Omitidas/cubiertas detectadas sin caja nueva |
| └ `create` | 0 ms (a redondeo) | `raid.ts:313-315` | 0–17 cajas invisibles de rescate |
| Total lote | 51–175 ms; 2,0–8,9 % de `rig()` | `raid.ts:1195` | Desgloses: 34–73 cubiertas, 16–36 omitidas |

## Hallazgos

- **Todo el lote es la llamada**: `solidCover` vale 0–1 ms (escaneo y creación a 0 tras redondeo; difSolid −1–0 ms). Su escaneo evita cajas redundantes (cubiertas 34–73 frente a rescate 0–17) y no recalcula nada del tema; sin duplicado medido y sin optimización que merezca la pena.
- **Magnitud heredada**: lote 51–175 ms y 52,2–59,2 % del bucle covers frente a 54–173 ms y 50–57 % citados de `covers-costes`. Suma llamada+`solidCover`: difLot 0–1 ms.

## Instrumentación

Sonda `solidProbe` (`raid.ts:103`), apagada por defecto, con crono por cobertura solo si está armada. Coste apagada: sin sonda 4341/4589 ms (t0) vs apagada 4159/4553 y encendida 4619/4525, en varianza por contención.

## Heredado citado sin recontar

`covers-costes`: engranaje `coverGear` 44–49 % y covers total 99–328 ms. `rooms-costes`: covers 27,6–44,9 % de salas. Cadena `mergeStatic` (turnos 32–35) cerrada. Pose fina articular (`dummies.ts:1527`), pendiente.

## Peticiones

- Interior de `kit.cover` por tema (carril D): es el 99,4–100 % medido aquí como bloque negro.
- Interior de `coverGear` (`props/covergear.ts`), de `props` y de `buildSigns` (`signage.ts:143`) para D.
- Matriz temporal en vez de `inv.clone()` por pieza en `fuse` (turno 33).

## No verificado

Tiempos con máquina parada (paralelo: ×2); temas sin `kit.cover` (sin lote que medir); muestra reducida.

Pruebas: `tsc --noEmit` 0; `solidcover-costes` 1/1 (apagada sin acumular; boxes/coberturas/colliders idénticos ×2 encendida; rig idéntico). Sin suites.
