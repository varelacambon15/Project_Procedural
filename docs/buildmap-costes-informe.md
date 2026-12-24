# Costes de buildMap — informe

Medición: `tools/buildmap-costes.ts` (vite-node sobre `rig()` real). Muestra de A reducida: objetivos temas 0/5 (`rooms:8`, `prep forced`; `objetivos-sala.test.ts:59`) y secretas con/sin (`rooms:6` arena), ×2 pasadas, 4 casos.

| Subfase | Share medido | Cita (esta base) | Muestra |
|---|---|---|---|
| Materiales | 0–0,6 % (1–4 ms) | `raid.ts:931-1053` (bloque 944-984) | 6–11 salas |
| Salas (incl. estados) | 13–60 % | bucle `:1054-1283`; estado `:1279` | 317–1371 mallas |
| Pasillos | 2,6–7,6 % | `:1284-1391` | 459–4061 colliders |
| Extras (`RaidExtras.build`) | 0 % sin secrets; 2,1 % (14 ms) con | `:1392` | pasillos 7–10 |
| Vestido (finish+dress+carteles) | 6–78 % | `:1395-1419` (`buildSigns:1419`) |  |
| `mergeStatic` | 7–26 % | `:1423` |  |
| Final | ~0 % | `:1425-1460` |  |

## Hallazgos

- **Vestido domina en casos de 8 salas** (65–78 %: 2383–3556 ms); en arena de 6 salas mandan salas+merge (57–60 % y 25–26 %). Totales `rig()` 539–4580 ms: misma magnitud que A (2515–4944 ms en sus casos de 8; aquí los de 6 arena bajan a ~600 ms).
- **Materiales ≈ 0**: crearlos por partida cuesta 1–4 ms. El candidato de A (compartir el bloque por tema) queda descartado por la medición; no se optimiza nada.
- **Extras**: `build` son 14 ms con secrets; el resto de su trabajo va dentro de Salas (`lanes`/`notched`/`sweep`, `:1058,1093,1110`). Sin secrets, extras = 0.

## Instrumentación

Sonda `buildMapProbe` (`raid.ts:101`), apagada por defecto. Coste apagada: mediana tema 0, 4498 vs 4517 ms sin instrumentar; ±9 % en el resto, dentro de la varianza de A (±15 %). Sin sonda en `src/` no hay cotas dentro de `buildMap` (bloques en línea).

## Heredado citado sin recontar

`a-raidstart-coste` (`a99d5b47`): `build()` = 99,7–100 % de `rig()` (2515–4944 ms, 22 llamadas, 2 pasadas). Aquí solo se compara magnitud, no se reconta su suite.

## Peticiones

- Subdividir **Vestido** (finish de luminarias `:1396` vs traverses `dress` `:1398-1415` vs `buildSigns:1419`): es el 65–78 % en casos grandes y hoy es una sola marca.
- **Pose fina articular** (`animHumanoid`, `dummies.ts:1527`): citada sin recontar.

## No verificado

Tiempos con la máquina parada (solo esta máquina, con otros carriles en paralelo); muestra reducida (16 builds frente a 22 de A).

Pruebas: `tsc --noEmit` 0; `buildmap-costes` 1/1 (apagada sin marcas; conteos idénticos encendida). Sin suites de salas.
