# `prepare()` de compuertas en runtime — informe

Medición: `tools/gateprep-costes.ts` (vite-node, `rig()` sin navegador), carril paralelo (×2). Muestra de A ×2; cierres forzados con ticks fijos. Sonda `gateProbe` en `gates.ts:113`.

| Bloque | Tiempo | Cita | Trabajo generado |
|---|---|---|---|
| 1ª `prepare()` en caliente | 0,15–0,16 ms/compuerta; 2,3–4,1 ms todas (14–20) | `gates.ts:137-151` | 20 mallas/compuerta (280–400) |
| 1ª por ancho nuevo (frío) | ≈3–9 ms una vez por ancho | `gates.ts:103` (`shared`) | `coverMeshes` de hoja (negro D), luego caché |
| Repetición idempotente | 0,01–0,03 ms (todas ×2 llamadas) | `gates.ts:138` | 0 mallas nuevas |
| Cierre animado (40 ticks × 0,05) | 0,21–0,36 ms todas | `gates.ts:159-161`; `raid.ts:1861` | `pose()` por tick; sin crear |

## Patrón de llamadas

- `raid.ts:250` (`populate`, primer tick `:1636`): prepara las de salas con `lockdown`.
- `raid.ts:1769` (`begin`, al entrar): `set("closed")` → `prepare()` (`gates.ts:159`) si no prepoblada.
- `updateGates` (`raid.ts:1861`) solo `pose()` por tick; no crea.
- **Idempotente**: guarda `leaves.length` (`gates.ts:138`), una vez por compuerta. La del atajo se prepara en construcción (`raidextras.ts:147`), fuera de `raid.gates` (0 ya preparadas).

## Hallazgos

- **Sin duplicado**: la guarda corta las repeticiones a ~0 y `shared("hoja",w)` (`gates.ts:101-105`) reutiliza geometrías/materiales por ancho; solo las `Mesh` son nuevas.
- **El frío es de D**: la primera hoja de cada ancho paga `coverMeshes(gateLeaf(w))` (`gates.ts:65`): ANTES, 11,3–21,2 ms la 1ª pasada frente a 2,3–3,2 ms la 2ª.
- Referencia: constructor 2–3 ms por caso (`doors-costes`, 46; constructor ≠ runtime).

## Instrumentación

Sonda `gateProbe` (`gates.ts:113`), apagada. Coste apagada: sin sonda 4388/4709 ms (t0) vs apagada 4436/4741, en varianza con contención ×2.

## Heredado citado sin recontar

Cadena `buildMap` completa en los turnos 30–48 (fases e interiores cerrados, sin duplicado medido). `doors-costes` (46): constructor 2–3 ms. Pose fina (`dummies.ts:1527`), pendiente.

## Peticiones

- Interiores del kit por tema (`doorFrame`, `cover`, `wallRelief`); `kitFor`/cielo para D.
- `lightRoom`/`lightLeg` (`raidlum.ts`), `luminaires.ts`, `lummesh.ts`.
- `coverMeshes` (`props/mesh.ts:82`, en el frío por ancho) y `decalMesh` (`surfmesh.ts:39`); `props`; `buildSigns` (`signage.ts:143`) para D.
- Hojas en runtime: cubiertas aquí. Matriz temporal en `fuse`; decisión deco archivada, sin ejecutar. Frío de cachés de materiales (48).

## No verificado

Tiempos con máquina parada (paralelo: ×2); cierres en partida real con navegador; frío exacto por ancho (pasadas comparten proceso); muestra reducida.

Pruebas: `tsc --noEmit` 0; `gateprep-costes` 2/2 (apagada sin acumular ni efecto; idempotencia ×2). Sin suites.
