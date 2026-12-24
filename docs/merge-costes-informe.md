# mergeStatic — informe

Medición: `tools/merge-costes.ts` (vite-node sobre `rig()`). Muestra de A/`buildmap-costes`: objetivos temas 0/5 (`rooms:8`, `prep forced`) y secretas con/sin (`rooms:6` arena), ×2. `mergeStatic`: `merge.ts:51`, llamada en `raid.ts:1414`.

| Fase | Share de mergeStatic | Share de `rig()` (=`buildMap`) | Cita (esta base) | Trabajo generado |
|---|---|---|---|---|
| `matrix` | 0,7–1,3 % | 0,0–0,3 % (1–2 ms) | `merge.ts:53` | `updateMatrixWorld` del grupo |
| `walk` | 1,3–2,6 % | 0,2–0,7 % (1–4 ms) | `merge.ts:56-66` | Agrupa 155–226 grupos por material/sombra/orden |
| `prep` (en `fuse`) | 58,4–75,4 % | 5,1–22,3 % (45–127 ms) | `merge.ts:19-34` | Clona/`toNonIndexed`, limpia atributos y aplica matriz por pieza |
| `mergeGeometries` | 15,6–24,7 % | 1,1–6,4 % (17–45 ms) | `merge.ts:35` | Una geometría por grupo |
| `mesh` | 6,5–14,7 % | 0,4–3,7 % (10–25 ms) | `merge.ts:39-47` | Crea 105–154 mallas fusionadas y retira 3927–7444 piezas |
| Total | 100 % | 6,8–30,6 % (77–202 ms) | `raid.ts:1414` | 317–1371 mallas finales |

## Hallazgos

- **`prep` domina** (58–75 %): trabajo inherente por pieza (`merge.ts:24-32`), no duplicado medido — cada malla va a un grupo y `fuse` corre una vez por grupo ≥2. Optimizarlo exige reescribir `fuse`; no se toca.
- **Total en magnitud heredada**: 6,8–30,6 % de `rig()` frente al 7–26 % citado (secretas-sin va sobre ~300 ms). Suma de fases: dif −1…+1 ms.
- `walk`+`matrix` ≈ 2–4 %.

## Instrumentación

Sonda `mergeProbe` (`merge.ts:9-15`), apagada por defecto, armada solo en `raid.ts:1413-1415`. Coste apagada: sin sonda 1852/1772 ms (t5) vs apagada 1865/1760 y encendida 1817/1708, dentro de la varianza. Sin sonda no hay cotas por fase.

## Heredado citado sin recontar

`buildmap-costes`: `mergeStatic` 7–26 %. `buildmap-vestido`: `buildSigns` 76–99 % de Vestido; su interior (`signage.ts:143`) es petición a D. A (`a-raidstart-coste`): `rig()` 2515–4944 ms, `build()` 99,7–100 %. Pose fina (`dummies.ts:1527`).

## Peticiones

- Interior de `prep` en `fuse` (`merge.ts:24-32`): reescribirlo excede esta medición.
- Interior de `buildSigns` para D (`signage.ts:143`), ya anotada.

## No verificado

Tiempos con la máquina parada (solo esta máquina, otros carriles en paralelo); muestra reducida (4 casos ×2).

Pruebas: `tsc --noEmit` 0; `merge-costes` 1/1 (apagada sin acumular; salas/pasillos/colliders/mallas/estados idénticos encendida; 1 sola llamada medida). Sin suites enteras.
