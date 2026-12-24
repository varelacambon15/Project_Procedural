# Fase de materiales — informe

Medición: `tools/materiales-costes.ts` (vite-node sobre `rig()`), carril paralelo (×2). Muestra de A: temas 0/5 y secretas `rooms:6`, ×2. Fase `raid.ts:937-1062`; sonda en `:103`.

| Segmento | Tiempo | Cita | Trabajo generado |
|---|---|---|---|
| `kit` paleta/tema/cielo | 1–13 ms | `raid.ts:939-949` | 1 kit y su cielo |
| `wallCeil` muro/techo/pantallas | 0–1 ms | `raid.ts:950-966` | 11 fijos; techo ajustado en temas |
| `fixed` resto de fijos | 0 ms | `raid.ts:966-992` | 18 fijos |
| `helpers` cachés y `world` | 0 ms | `raid.ts:992-1058` | 3 cachés vacías |
| `batch` lotes luz/señales | 0 ms | `raid.ts:1058-1062` | 1 lote de luz y 1 de señales |
| Total materiales | 1–13 ms; 0,03–1,94 % de `rig()` | `raid.ts:1062` | 29 fijos + cachés bajo demanda |

## Hallazgos

- **Ruido a esta escala**: 1–13 ms no dan shares interpretables; solo destaca `kit` en secretas-con (13 ms) frente a 1–2 ms.
- **29 fijos por construcción**, una vez: 11 en `wallCeil` (pantalla `dataPanel:957`) y 18 en `fixed` (otra en `:975`, peligro dos veces en `:983`). Techo ajustado solo en temas cerrados (t0/t5: 1; arena al aire: 0).
- **Cachés bajo demanda** (durante salas/pasillos, vía `world.glow:1048`): `glow` 2–11, `body` 8–11; `accentFor:988` crea 0 por la deco muerta (43).
- **Sin duplicado**: ningún fijo se crea dos veces; las cachés reutilizan tras la primera creación.
- **Magnitud heredada**: 0,03–1,94 % de `rig()` (arena-con, denominador pequeño) frente al 0–0,6 % de `buildMap`. Dif de suma: 0 ms.

## Instrumentación

Sonda `materialesProbe` (`raid.ts:103`), apagada. Coste apagada: sin sonda 4302/4588 ms (t0) vs apagada 4408/4609 y encendida 4716/4638, en varianza. Texturas con caché caliente tras las apagadas.

## Heredado citado y cierre

`buildmap-costes` (30): 0–0,6 % de `buildMap`. **Con este turno queda cerrada la subdivisión completa de `buildMap`** (fases en el 30; interiores en 31–47: salas, pasillos, `doors`, extras, Vestido, `mergeStatic`). `decogen` (44): 0–1 ms. Pose fina (`dummies.ts:1527`).

## Peticiones

- Interiores del kit (`doorFrame`, `cover`, `wallRelief`) y `kitFor`/cielo para D.
- `lightRoom`/`lightLeg` (`raidlum.ts`), `luminaires.ts`, `lummesh.ts`; lotes `batch`.
- `coverMeshes` (`props/mesh.ts:82`) y `decalMesh` (`surfmesh.ts:39`); `props`; `buildSigns` (`signage.ts:143`) para D.
- Hojas en runtime (`gates.ts:127`); matriz temporal en `fuse`. Decisión deco archivada, sin ejecutar.

## No verificado

Tiempos con máquina parada; primer toque en frío (cachés compartidas); muestra reducida.

Pruebas: `tsc --noEmit` 0; `materiales-costes` 1/1 (apagada sin acumular; materiales distintos ×2; rig idéntico). Sin suites.
