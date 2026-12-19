# Informe de auditoría geométrica de armas (17-12)

## Alcance y método

- **Entrada**: 372 combinaciones / 124 bases de `bases-*.json` en `C:/Github/Misc/galeria/resultados/armas/combinaciones` (8 categorías, 3 combos por base) y `assets/weapons/manifest.json` del worktree `sonnet/armas-scan-17-12` (sha256 corto `74c5ed4260d1aa73`; 376 armas, 124 piezas de kit).
- **Sin abrir imágenes**: cada combo se regeneró en Node con `vite-node` y `WeaponGenerator` usando su `seed`, `tipo`, `rareza`, `era` y layout. Se comprobaron `type`, `layout`, `parts` y `name` contra el JSON: **0 discrepancias** en los 372 combos.
- **Geometría medida**: solo los dos layouts presentes (`modular-long` 360, `kit` 12). Se muestrean los perfiles del manifest (24 franjas, 16 en piezas de kit) aplicando offset, escala y estiramiento de `placedParts`/`kitPlacements`; se calculan silueta total `L/H`, contacto vertical entre piezas en el tramo X común, cara de la pieza en la junta (`stock/front/grip`), hueco mínimo de empuñadura/cargador contra cualquier pieza colocada, fragmentos/huecos de perfil, longitud frente a `TYPE_LENGTH`, similitud con la base y entre combos, y metadatos `qa.*` del JSON.
- **Criterios**: culata plegada (`tw.fold`) fuera de las comprobaciones de junta; tambor procedural como caja; `nostock` de kit no exige culata; piezas `donor` no cuentan como violación de exclusión; `QA_TILT_THETA` es metadato de la imagen QA, no geometría; `PROFILE_FRAGMENTS`/`PROFILE_HOLLOW` se clasifican como higiene de datos de perfil.
- **Script**: `tools/armas-scan-17-12/scan.ts` (commit `977cd1d`). Reproducción:
  ```
  node_modules/.bin/vite-node tools/armas-scan-17-12/scan.ts -- --json-dir C:/Github/Misc/galeria/resultados/armas/combinaciones --out C:/Users/varel/AppData/Local/Temp/armas-scan-17-12.json
  ```

## Resultado

- **214/372** combos tienen algún aviso, incluyendo similitud: `COMBO_TWIN` 278, `CROSS_BASE_TWIN` 186.
- **63/372** combos (33 bases) tienen avisos distintos de similitud:
  - **10 combos / 4 bases con defecto geométrico real**: `R001–R006` (pistolas kit, `LEN_EXTREME` 1,72–1,96×), `B004–B006` (bullpup `x-k-mauler-b`, junta de culata con hueco vertical 8,2–11,2 mm), `F059` (fusil `x-p2-rd-556`, empuñadura separada 8 mm del cajón).
  - **30 combos / 12 bases con perfil fragmentado o hueco** (`PROFILE_FRAGMENTS` 31 casos, `PROFILE_HOLLOW` 3): artefacto de `profileOf` sobre mallas GLB con bloques separados, no error de montaje.
  - **25 combos / 18 bases con `QA_TILT_THETA`** (`theta` 1,462–1,706 rad frente a π/2; 23 solo QA, 2 compartidos con perfil): ruido de la medición QA de imagen.
- No se detectaron `X_GAP`, `FLOAT_X`, `NO_X_UNDER_RECV`, `MAG_SOCKET_EMPTY`, `MAG_UNEXPECTED`, `PART_NOT_PLACED`, `KIT_FLOATING`, `KIT_PART_WILD`, `TWEAK_NAN`, `SIL_ERROR`, ni `MISMATCH_*`.
- Similitud: ningún combo supera `SIM_TOO_HIGH` (máximo `simBase` 0,9828) ni baja de `SIM_TOO_LOW` (mínimo 0,7449). Los avisos de gemelos son de variedad, no de montaje; el peor cruce es `R040`/`R070` (`x-p4-cz75` vs `x-zc57`, 0,9944).

## Ranking de los 63 combos con avisos no-similitud

Puntuación de gravedad usada solo para ordenar: `LEN_EXTREME` = `10·(ratio−1)+5`; `JOINT_GAP`/`FLOAT_BELOW` = `1000·hueco_m`; `PROFILE_HOLLOW` = `5·fracción`; `PROFILE_FRAGMENTS` = `3·(fragmentos−1)`; `QA_TILT_THETA` = `0,5`. Empates por número de combo.

| # | Combo | Seed | Base | Tipo | Métrica | Score | Archivo:línea |
|---:|---|---:|---|---|---|---:|---|
| 1 | R006 (pistol) | 121 | `k-platform-9-02` | GEOM | LEN_EXTREME=1.957 | 14.57 | `src/weapons/generator.ts:1118-1120, 977-984` |
| 2 | R001 (pistol) | 7 | `k-platform-9-01` | GEOM | LEN_EXTREME=1.907 | 14.07 | `src/weapons/generator.ts:1118-1120, 977-984` |
| 3 | R005 (pistol) | 79 | `k-platform-9-02` | GEOM | LEN_EXTREME=1.851 | 13.51 | `src/weapons/generator.ts:1118-1120, 977-984` |
| 4 | R003 (pistol) | 215 | `k-platform-9-01` | GEOM | LEN_EXTREME=1.815 | 13.15 | `src/weapons/generator.ts:1118-1120, 977-984` |
| 5 | R002 (pistol) | 138 | `k-platform-9-01` | GEOM | LEN_EXTREME=1.802 | 13.02 | `src/weapons/generator.ts:1118-1120, 977-984` |
| 6 | R004 (pistol) | 45 | `k-platform-9-02` | GEOM | LEN_EXTREME=1.718 | 12.18 | `src/weapons/generator.ts:1118-1120, 977-984` |
| 7 | B005 (bullpup) | 48 | `x-k-mauler-b` | GEOM | JOINT_GAP=stock:0.0112 | 11.2 | `src/weapons/generator.ts:1613-1621, 763-772` |
| 8 | B004 (bullpup) | 41 | `x-k-mauler-b` | GEOM | JOINT_GAP=stock:0.0109 | 10.9 | `src/weapons/generator.ts:1613-1621, 763-772` |
| 9 | B006 (bullpup) | 88 | `x-k-mauler-b` | GEOM | JOINT_GAP=stock:0.0082 | 8.2 | `src/weapons/generator.ts:1613-1621, 763-772` |
| 10 | F059 (rifle) | 49 | `x-p2-rd-556` | GEOM | FLOAT_BELOW=grip:0.008 | 8 | `src/weapons/generator.ts:1017-1021, 1030, 1616, 763-772` |
| 11 | T046 (sniper) | 12 | `x-p4-mosin` | PERFIL | PROFILE_FRAGMENTS=magazine:2; PROFILE_HOLLOW=magazine:0.79 | 6.95 | `tools/convert/convert.js:254-269` |
| 12 | T047 (sniper) | 60 | `x-p4-mosin` | PERFIL | PROFILE_FRAGMENTS=magazine:2; PROFILE_HOLLOW=magazine:0.79 | 6.95 | `tools/convert/convert.js:254-269` |
| 13 | T048 (sniper) | 161 | `x-p4-mosin` | PERFIL | PROFILE_FRAGMENTS=magazine:2; PROFILE_HOLLOW=magazine:0.79 | 6.95 | `tools/convert/convert.js:254-269` |
| 14 | T027 (sniper) | 179 | `x-k-tundra-7` | PERFIL | PROFILE_FRAGMENTS=receiver:2; PROFILE_FRAGMENTS=stock:2 | 6 | `tools/convert/convert.js:254-269` |
| 15 | F071 (rifle) | 702 | `x-p5-lpm1` | PERFIL | PROFILE_FRAGMENTS=receiver:2; QA_TILT_THETA=1.637 | 3.5 | `tools/convert/convert.js:254-269` |
| 16 | F072 (rifle) | 1009 | `x-p5-lpm1` | PERFIL | PROFILE_FRAGMENTS=receiver:2; QA_TILT_THETA=1.642 | 3.5 | `tools/convert/convert.js:254-269` |
| 17 | E028 (shotgun) | 31 | `x-p5-esc1` | PERFIL | PROFILE_FRAGMENTS=receiver:2 | 3 | `tools/convert/convert.js:254-269` |
| 18 | E029 (shotgun) | 34 | `x-p5-esc1` | PERFIL | PROFILE_FRAGMENTS=receiver:2 | 3 | `tools/convert/convert.js:254-269` |
| 19 | E030 (shotgun) | 80 | `x-p5-esc1` | PERFIL | PROFILE_FRAGMENTS=receiver:2 | 3 | `tools/convert/convert.js:254-269` |
| 20 | E031 (shotgun) | 64 | `x-p5-sr410` | PERFIL | PROFILE_FRAGMENTS=receiver:2 | 3 | `tools/convert/convert.js:254-269` |

### Anexo: puestos 21–63

| # | Combo | Seed | Base | Tipo | Métrica | Score | Archivo:línea |
|---:|---|---:|---|---|---|---:|---|
| 21 | E032 (shotgun) | 179 | `x-p5-sr410` | PERFIL | PROFILE_FRAGMENTS=receiver:2 | 3 | `tools/convert/convert.js:254-269` |
| 22 | E033 (shotgun) | 342 | `x-p5-sr410` | PERFIL | PROFILE_FRAGMENTS=receiver:2 | 3 | `tools/convert/convert.js:254-269` |
| 23 | F069 (rifle) | 171 | `x-p4-lvoa-c` | PERFIL | PROFILE_FRAGMENTS=stock:2 | 3 | `tools/convert/convert.js:254-269` |
| 24 | F070 (rifle) | 260 | `x-p5-lpm1` | PERFIL | PROFILE_FRAGMENTS=receiver:2 | 3 | `tools/convert/convert.js:254-269` |
| 25 | F073 (rifle) | 64 | `x-p5-lpm4` | PERFIL | PROFILE_FRAGMENTS=receiver:2 | 3 | `tools/convert/convert.js:254-269` |
| 26 | F074 (rifle) | 97 | `x-p5-lpm4` | PERFIL | PROFILE_FRAGMENTS=receiver:2 | 3 | `tools/convert/convert.js:254-269` |
| 27 | F075 (rifle) | 134 | `x-p5-lpm4` | PERFIL | PROFILE_FRAGMENTS=receiver:2 | 3 | `tools/convert/convert.js:254-269` |
| 28 | M028 (lmg) | 43 | `x-p5-rpd` | PERFIL | PROFILE_FRAGMENTS=receiver:2 | 3 | `tools/convert/convert.js:254-269` |
| 29 | M029 (lmg) | 187 | `x-p5-rpd` | PERFIL | PROFILE_FRAGMENTS=receiver:2 | 3 | `tools/convert/convert.js:254-269` |
| 30 | M030 (lmg) | 354 | `x-p5-rpd` | PERFIL | PROFILE_FRAGMENTS=receiver:2 | 3 | `tools/convert/convert.js:254-269` |
| 31 | R025 (pistol) | 227 | `x-k-titan-44` | PERFIL | PROFILE_FRAGMENTS=magazine:2 | 3 | `tools/convert/convert.js:254-269` |
| 32 | R026 (pistol) | 1137 | `x-k-titan-44` | PERFIL | PROFILE_FRAGMENTS=magazine:2 | 3 | `tools/convert/convert.js:254-269` |
| 33 | R027 (pistol) | 1772 | `x-k-titan-44` | PERFIL | PROFILE_FRAGMENTS=magazine:2 | 3 | `tools/convert/convert.js:254-269` |
| 34 | S007 (smg) | 49 | `x-k-krone-45` | PERFIL | PROFILE_FRAGMENTS=receiver:2 | 3 | `tools/convert/convert.js:254-269` |
| 35 | S008 (smg) | 1046 | `x-k-krone-45` | PERFIL | PROFILE_FRAGMENTS=receiver:2 | 3 | `tools/convert/convert.js:254-269` |
| 36 | S009 (smg) | 1191 | `x-k-krone-45` | PERFIL | PROFILE_FRAGMENTS=receiver:2 | 3 | `tools/convert/convert.js:254-269` |
| 37 | S061 (smg) | 53 | `x-subfusil-7` | PERFIL | PROFILE_FRAGMENTS=magazine:2 | 3 | `tools/convert/convert.js:254-269` |
| 38 | S066 (smg) | 126 | `x-subfusil-8` | PERFIL | PROFILE_FRAGMENTS=magazine:2 | 3 | `tools/convert/convert.js:254-269` |
| 39 | T025 (sniper) | 82 | `x-k-tundra-7` | PERFIL | PROFILE_FRAGMENTS=receiver:2 | 3 | `tools/convert/convert.js:254-269` |
| 40 | T026 (sniper) | 107 | `x-k-tundra-7` | PERFIL | PROFILE_FRAGMENTS=receiver:2 | 3 | `tools/convert/convert.js:254-269` |
| 41 | E010 (shotgun) | 1298 | `x-k-cobb-500` | QA | QA_TILT_THETA=1.646 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |
| 42 | M007 (lmg) | 362 | `x-k-krone-21` | QA | QA_TILT_THETA=1.462 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |
| 43 | M026 (lmg) | 178 | `x-p5-mg4hk` | QA | QA_TILT_THETA=1.498 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |
| 44 | R014 (pistol) | 2821 | `x-k-halden-45` | QA | QA_TILT_THETA=1.649 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |
| 45 | R016 (pistol) | 28 | `x-k-halden-59` | QA | QA_TILT_THETA=1.637 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |
| 46 | R017 (pistol) | 31 | `x-k-halden-59` | QA | QA_TILT_THETA=1.635 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |
| 47 | R020 (pistol) | 4657 | `x-k-morava-52` | QA | QA_TILT_THETA=1.64 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |
| 48 | R021 (pistol) | 5931 | `x-k-morava-52` | QA | QA_TILT_THETA=1.633 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |
| 49 | R028 (pistol) | 588 | `x-k-titan-50` | QA | QA_TILT_THETA=1.668 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |
| 50 | R029 (pistol) | 1430 | `x-k-titan-50` | QA | QA_TILT_THETA=1.642 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |
| 51 | R044 (pistol) | 153 | `x-p4-hk45` | QA | QA_TILT_THETA=1.633 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |
| 52 | R048 (pistol) | 4847 | `x-p4-m9` | QA | QA_TILT_THETA=1.639 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |
| 53 | R049 (pistol) | 127 | `x-p4-mk23` | QA | QA_TILT_THETA=1.639 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |
| 54 | R050 (pistol) | 425 | `x-p4-mk23` | QA | QA_TILT_THETA=1.644 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |
| 55 | R055 (pistol) | 25 | `x-p6-automag44` | QA | QA_TILT_THETA=1.675 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |
| 56 | R057 (pistol) | 884 | `x-p6-automag44` | QA | QA_TILT_THETA=1.685 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |
| 57 | R058 (pistol) | 38 | `x-pistol-1` | QA | QA_TILT_THETA=1.639 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |
| 58 | R059 (pistol) | 395 | `x-pistol-1` | QA | QA_TILT_THETA=1.638 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |
| 59 | R062 (pistol) | 55 | `x-pistol-2` | QA | QA_TILT_THETA=1.653 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |
| 60 | R064 (pistol) | 586 | `x-pistol-5` | QA | QA_TILT_THETA=1.631 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |
| 61 | S038 (smg) | 97 | `x-p4-vector` | QA | QA_TILT_THETA=1.679 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |
| 62 | V001 (revolver) | 30 | `x-k-judge-44` | QA | QA_TILT_THETA=1.641 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |
| 63 | V015 (revolver) | 242 | `x-p5-magnum` | QA | QA_TILT_THETA=1.706 | 0.5 | `tools/armas-scan-17-12/scan.ts:350` |

## Diagnóstico de los peores y propuestas de arreglo

### 1. Pistolas del kit con longitud extrema (R001–R006, `k-platform-9-01`/`-02`)

- Medido: `L` 0,378–0,431 m frente a `TYPE_LENGTH.pistol = 0,22` (1,72–1,96×). Los 6 combos son del layout `kit` y llevan `tweaks.pstock` (`carbine` en R001/R005/R006, `polymer` en R002/R003/R004); la silueta sobresale por detrás del cajón (`-0,235` a `0,194` m).
- Causa: `src/weapons/generator.ts:1118-1120` añade a las pistolas del kit una culata procedural de 0,14–0,19 m apoyada en `plat.bounds.min[0] + 0,01`; la puerta de longitud de `src/weapons/generator.ts:977-984` admite hasta `2,1× TYPE_LENGTH` para arma corta con `pstock`/`pfront`, y `placedParts` (`generator.ts:740-746`) suma `stockProfile(tw.pstock)` a la silueta.
- Propuesta (toca lógica central; **no aplicar sin coordinar**): no emitir `pstock` en pistolas del kit, o limitarlo a una culata/brazo corto (≤0,05–0,07 m) y bajar el techo de arma corta con culata a ~1,35–1,45× `TYPE_LENGTH`. Verificar con `silhouette` antes de aceptar.

### 2. Bullpup `x-k-mauler-b`: culata separada verticalmente (B004–B006)

- Medido: en la junta trasera (`x = -0,2533`) la cara de la culata queda en `y [0,0441, 0,0476]` (B004), `[0,0746, 0,0811]` (B005, por encima) o con hueco de 8,2 mm (B006), frente al tang del cajón `y [0,0585, 0,0634]`; hueco 10,9 / 11,2 / 8,2 mm.
- Causa: la culata es propia de la base y `pieceScale` (`generator.ts:1613-1621`) la escala en Y con `stockH` alrededor del ancla `joints.rear.pos.y = 0,0088` (centro de la sección de la culata), pero la cara de la culata en esa X sólo tiene el tang `[0,0585, 0,0634]`; `placedParts` (`generator.ts:763-772`, offset en 769) aplica ese pivote y cualquier `stockH ≠ ~1` desplaza la cara fuera del tang. `shapeOk` (`generator.ts:1629`) exime a la pieza propia y `longGunOk` (`generator.ts:1653-1681`) no comprueba solape vertical de caras.
- Propuesta (lógica central): en `placedParts`, para culata propia, escalar Y alrededor del centro del tramo de la cara de la culata en la junta (o trasladar la culata escalada para que el centro de su cara coincida con el del cajón); añadir a `longGunOk` una comprobación de solape vertical mínimo de la cara con el cajón. No se toca el manifest: el ancla `0,0088` es el centro geométrico correcto de la sección.

### 3. `x-p2-rd-556`: empuñadura despegada del cajón (F059)

- Medido: empuñadura propia escalada `grip = 0,73`; hueco mínimo de 8 mm contra el cajón (solape X 0,0272 m) y perfil superior de la empuñadura 0,0407 frente a base del cajón 0,0487 en la junta.
- Causa: `rollOps` (`generator.ts:1017-1021, 1030`) genera `tw.grip` con `away(0,9, 1,14, 0,06)` y amplitud efectiva que permite 0,73; `pieceScale` (`generator.ts:1616`) devuelve `[tw.grip, tw.grip, 1]` para empuñadura propia y `placedParts` (`generator.ts:763-772`) escala alrededor del ancla `grip.pos.y = 0,02`, bajando la parte superior de la empuñadura por debajo de la base del cajón.
- Propuesta (lógica central): para empuñadura propia, escalar desde el borde superior (junta con el cajón) en vez de desde el ancla, o acotar `tw.grip` a un mínimo que conserve contacto (≥0,88) y añadir la comprobación `FLOAT_BELOW` a `longGunOk`. El manifest no tiene un dato erróneo que corregir.

### 4. Perfiles fragmentados/huecos (T046–T048, T027, F071–F072, E028–E033 y resto del anexo)

- Causa: `profileOf` (`tools/convert/convert.js:254-269`) muestrea 24 franjas por triángulo y devuelve `null` donde no hay geometría; las mallas GLB de origen con bloques separados dejan columnas vacías (`PROFILE_FRAGMENTS`) y en Mosin ocupan 19/24 (`PROFILE_HOLLOW 0,79`). Casos comprobados: `x-p4-mosin` `cargador` con dos bloques a 14,6 cm (62 + 236 triángulos); `x-p5-rpd` `receiver` con hueco de 14,24 cm y un resto de 3 triángulos; `x-p5-lpm1` `receiver` con hueco de 4,91 cm; `x-p5-esc1`/`x-p5-sr410`/`x-k-krone-45`/`x-k-tundra-7`/`x-p5-lpm4`/`x-subfusil-7/8` y `x-k-titan-44` (`cargador` es una placa plana de 52 triángulos, altura de perfil 1,3 mm) con bloques separados. `x-k-titan-50` no tiene malla `cargador` (va embebido en la empuñadura).
- Propuesta (datos/conversión, no aplicada): en `convert.js` generar el perfil por intervalos de triángulos o rellenar cada franja vacía con el hueco real de la pieza (en vez de `null`), y marcar explícitamente piezas con bloques separados; o limpiar los GLB de origen. Editar el manifest a mano no es objetivo: los GLB de origen no están versionados en el worktree y rellenar los huecos inventaría silueta.

### 5. `QA_TILT_THETA` (25 combos del anexo)

- Medido: `qa.theta` 1,462–1,706 rad frente a π/2 (`scan.ts:350`); los 23 combos solo-QA no tienen ninguna otra violación geométrica ni de perfil.
- Diagnóstico: variación de la medición QA de la captura (perspectiva/encuadre), no del modelo. Propuesta: recalibrar el umbral QA o repetir la captura; no modificar geometría ni manifest.

## Cambios aplicados

- **Datos del repo (`assets/weapons/manifest.json`)**: ninguno. Los 10 defectos geométricos reales nacen de reglas de generación (`src/weapons/generator.ts`) o de perfiles derivados de GLB (`tools/convert/convert.js`), no de un campo de datos corregible en el manifest; los 30 avisos de perfil y los 25 de QA no son defectos de montaje.
- **Lógica central**: no se tocó `src/weapons/generator.ts` ni `src/weapons/kit.ts` (diagnóstico solo, para no colisionar con otro agente).
- **Entregado en la rama**: script de barrido `tools/armas-scan-17-12/scan.ts` y este informe.
