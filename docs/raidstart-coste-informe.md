# Coste de raid.start — informe (carril A, raidstart-coste)

## Heredado (sin recontar)

`suite-rapida` (director, `kimi/suite-rapida`) ya optimizó `ubgl`/`loadouts`; en `objetivos-sala`/
`salas-secretas` dejó el coste dominado por `raid.start` en `src/`, sin atribuir. Esto solo mide.

## Muestra y método

`tools/raidstart-coste.ts` (vite-node, sobre el `rig()` real de `tests/salabot.ts:36-42`): 11 casos
citados ×2 pasadas — objetivos (temas 0 y 5, rooms 8, `prep forced`, `tests/objetivos-sala.test.ts:59-60`)
y secretas (tema 0, misma semilla con/sin `secrets`, `tests/salas-secretas.test.ts:124`). Se cronometran
`generateRaid`, `planExtras`, `prep` y `raid.end()` aislados y el `rig()` completo
(`new Raid` + `start`, `src/game/raid.ts:276-288`); `build` sale por resta. Datos en
`docs/raidstart-coste-resultado.json`.

## Desglose medido

| fase | share de rig() | mediana | cita | estado |
|---|---|---|---|---|
| `generateRaid` | 0,0 % | 1 ms (1–9) | `raid.ts:278` | observable aislado |
| `prep` del test | 0,0 % | 0 ms | `raid.ts:280`, `salabot.ts:40` | observable |
| `planExtras` | 0,2 % (con secrets) | 6 ms (2–12) | `raid.ts:281` | observable aislado |
| `raid.end()` | ≤0,3 % | 3–14 ms | `raid.ts:277` | medido; re-start ≈ fresco |
| `build()` (por resta) | **99,7–100 %** | **2 515–4 944 ms** | `raid.ts:282,919-927` → `buildMap` `928+` | **petición B** (abajo) |

Total por llamada (mediana, rango): objetivos 4 945 ms (3 485–6 928, n=10); secretas con secrets
2 522 ms (2 302–3 521), sin secrets 2 303 ms (1 793–3 628). Por arranque: 7–13 salas, 6–15 pasillos,
634–4 061 colliders, 739–1 688 mallas. Los spawns no ocurren en `start` (cola al entrar en la sala,
`raid.ts:633`). Varianza entre pasadas: ±15 % aprox. (`raidstart-coste-resultado.json`).

Conclusión: en los tests pesados el tiempo de `raid.start` es `buildMap` casi entero, no la
generación. Los tests no duplican trabajo evitable sin cambiar casos (el doble `rig()` con/sin
`secrets` de `salas-secretas.test.ts:124` compara ambos mapas por diseño): sin arreglo en tests,
total antes = después.

## Petición exacta al carril B (`src/game/raid.ts`, solo lectura aquí)

Instrumentar `buildMap` (`raid.ts:928+`) con tiempos acumulados por subfase tras una opción sin
coste por defecto (p. ej. hook opcional), para repartir ese 99,7–100 % entre:

1. materiales/texturas por partida: ~20 `surfaceMat`/`dataPanel` nuevos por build (`941-979`);
2. geometría por sala: bucle de salas (`1048+`) con `box()` (`981-991`: `propBevel` +
   `mergeVertices` + `Box3.setFromObject` por caja con colisión);
3. estados y colas de sala (`1152+`) y `mergeStatic` (`1293+`);
4. construcción de `RaidExtras` cuando hay `secrets` (`281`): con/sin secrets apenas difiere el
   total (2 522 vs 2 303 ms), así que su coste está dentro de `build`, no en `planExtras` (6 ms).

Candidato medido a compartir entre builds del mismo tema/paleta: el bloque de materiales (`941-979`).

## No verificado

Subfases dentro de `buildMap` (sin instrumentación en `src/` no son observables); tiempos con la
máquina cargada por otros carriles (no en reposo); muestra reducida (22 `rig()` frente a la suite
entera, que además juega las salas). Sin cambios en `src/` ni en tests existentes.
