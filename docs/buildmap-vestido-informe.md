# Vestido de buildMap — informe

Medición: `tools/buildmap-vestido.ts` (vite-node sobre `rig()`). Muestra de A/`buildmap-costes`: objetivos temas 0/5 (`rooms:8`, `prep forced`) y secretas con/sin (`rooms:6` arena), ×2, 4 casos. Corrida 1 descartada por contención (totales ×3); `difSuma` 0–1 ms.

| Subparte | Share de Vestido | Share de `rig()` | Cita (esta base) | Trabajo generado |
|---|---|---|---|---|
| `finish` | 0,6–14,3 % | 0,5–1,0 % (2–10 ms) | `raid.ts:1393-1395` | `lum.finish()` + `SignSheet.finish()` al grupo |
| `traverses` | 0,5–14,3 % | 0,4–1,0 % (3–9 ms) | `raid.ts:1396-1414` | `dress` por material, `projectUV` y `dressObject` |
| `buildSigns` | 76,2–99,2 % | 5,2–78,8 % (16–1778 ms) | `raid.ts:1417-1418` | Cartelería sobre el grupo, antes de `mergeStatic` |
| Vestido total | 100 % | 6,8–79,4 % | `raid.ts:1391-1418` | 22–1792 ms por caso |

## Hallazgos

- **`buildSigns` es Vestido en 8 salas**: 99,2 % (t0) y 98,7 % (t5); 78,8 % y 67,8 % de `rig()` (1778 y 1153 ms). En arena de 6 baja a 76–77 % de 21–22 ms.
- **`finish` y `traverses` despreciables en absoluto** (2–10 y 3–9 ms); su 9–14 % en arena va sobre un total mínimo.
- Sin trabajo duplicado medido: la suma cierra Vestido con error 0–1 ms. No se optimiza nada.

## Instrumentación

Sonda `buildMapProbe` (`raid.ts:103`, marcas `:1395,1414,1418`), apagada por defecto. Coste: apagada vs encendida en la misma corrida dentro de la varianza (t0 2124/2214 vs 2257/2226 ms; resto −232…+33). Sin-sonda vs con-sonda no comparable: la sin sonda dio ×2 por máquina contenida.

## Heredado citado sin recontar

`buildmap-costes`: Vestido 6–78 % (65–78 % en 8 salas) y materiales 0–0,6 % descartado. A (`a-raidstart-coste`, `a99d5b47`): `build()` 99,7–100 % de `rig()` (2515–4944 ms); B: 539–4580 ms. Pose fina articular (`dummies.ts:1527`).

## Peticiones

- Subdividir el interior de `buildSigns` (`signage.ts:143`): es el 99 % de Vestido en casos grandes y optimizarlo excede esta medición.
- Nada para `finish`/`traverses`: 2–10 ms no justifican tarea.

## No verificado

Tiempos con la máquina parada (otros carriles en paralelo; varianza ya vista ×2–3 entre corridas); muestra reducida (4 casos ×2).

Pruebas: `tsc --noEmit` 0; `buildmap-vestido` 1/1 (apagada sin marcas; salas/pasillos/colliders/mallas/carteles/estados idénticos encendida). Sin suites de salas.
