# Bloque covers — informe

Medición: `tools/covers-costes.ts` (vite-node sobre `rig()`), carril paralelo (`rig()` ×2). Muestra de A: temas 0/5 y secretas `rooms:6`, ×2. Bloque `raid.ts:1167-1255`; sonda en `:103`.

| Subbloque | Tiempo y share | Cita | Trabajo generado |
|---|---|---|---|
| `dress` | 0 ms; 0 % de covers | `raid.ts:1168` | Omitido: ningún tema de la muestra es `plain` |
| `lightCols` | 0 ms; 0 % | `raid.ts:1183` | Omitido por la misma condición (no `plain`) |
| Rama `kit` (llamada+`solidCover`) | 54–173 ms; 50–57 % del bucle | `raid.ts:1192-1195` | 67–126 coberturas vía `kit.cover` del tema |
| Rama `kit` (resto: estilo/engranaje) | 44–153 ms; 44–49 % | `raid.ts:1196-1198` | Mallas de `coverGear` en barrier/crate elegibles |
| Tipos propios (`pad`/`hazard`) | 0–1 ms; <1 % | `raid.ts:1212-1232` | 1–2 pads y 1 hazard por caso |
| Tipos propios (resto) | 0 ms; 0 % (n=0) | `raid.ts:1199-1253` | deck/block/pillar/rack/platform/wall/barrier/other sin casos |
| Total covers | 99–328 ms; 4,1–16,4 % de `rig()` | `raid.ts:1255` | 69–129 coberturas/caso |

## Hallazgos

- **Todo el bloque es la rama `kit`** (99–100 %): esos temas definen `kit.cover`, que consume todo excepto `pad`/`hazard`.
- **Dentro de `kit`, mitad y mitad**: llamada al tema (+`solidCover`) y engranaje (`coverGear` en barrier/crate), una vez por cobertura: sin duplicado.
- **Magnitud heredada**: 99–328 ms y 4,1–16,4 % de `rig()` frente a 92–317 ms y 3,5–17,4 % citados. Dif de suma: 0 ms.

## Instrumentación

Sonda `coversProbe` (`raid.ts:103`), apagada por defecto. Coste apagada: sin sonda 4549/4658 ms (t0) vs apagada 4392/4611 y encendida 4716/4605, en varianza.

## Heredado citado sin recontar

`rooms-costes`: covers 27,6–44,9 % de salas; props 27,1–39,9 % (interior = petición a D). `buildmap-costes`: salas 13–60 %. Cadena `mergeStatic` (32–35) y `buildSigns` 76–99 % (interior `signage.ts:143` = petición a D). Pose fina (`dummies.ts:1527`).

## Peticiones

- Interior de `kit.cover`/`coverGear` por tema: vive en los kits, no en este bucle.
- Matriz temporal en `fuse` (turno 33).
- Interior de `props` y de `buildSigns` (`signage.ts:143`) para D.

## No verificado

Tiempos con máquina parada (paralelo: ×2); temas sin `kit.cover` ni `plain` (las ramas propias no tienen casos en esta muestra); muestra reducida.

Pruebas: `tsc --noEmit` 0; `covers-costes` 1/1 (apagada sin acumular; piezas por tipo idénticas ×2 encendida; rig idéntico). Sin suites.
