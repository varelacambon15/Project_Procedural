# Auditoría MAULER-B (`x-k-mauler-b`) — 17-12

Rama `sonnet/mauler-b-17-12` (worktree aislado). Sustituye la geometría de la fuente
`raw/pack19_kermet/juego/mauler-b/mauler-b_ensamblada.glb` por una reconstruida con
`tools/mauler-b/build.mjs` (Node puro, sin dependencias) y regenera el GLB del juego y su
entrada de manifest con `node tools/build-assets.mjs x-k-mauler-b`.

## Qué se ha cambiado

| Pieza | Antes | Después |
|---|---|---|
| `cargador` (tambor) | Caja facetada de 7,08 × 12,01 × 11,90 cm (fuente), 578 tris | Cilindro real de **16 lados** en el plano XY: Ø 8,84 cm con banda central (8,58 cm en los anillos), **grosor 5,00 cm**; bisel en cantos, banda central resaltada, cubo y tornillo hexagonal en ambas caras, 8 nervios radiales por cara; 568 tris |
| `guardamanos_canon` | Bloque de 25,5 × 10,57 × 4,23 cm (fuente) con cañón y alza incluidos; 2.740 tris | Cañón cilíndrico de **14 lados** (Ø 2,0–2,6 cm) con escalones y freno de boca, boca hueca (ánulo + ánima + fondo); guardamanos fino de 5 anillos octogonales de 4,3 × 3,5 cm con ranuras de ventilación (se ve el cañón), raíl superior con 12 dientes, raíl inferior con 5 dientes, tornillos, tomas QD, bloque de gases y punto de mira con orejeras y poste; 888 tris |
| `cuerpo` | Cajón de 2.825 tris | Cuerpo achaflanado con ventana de expulsión lateral (+Z rebajado) con cerrojo visible, labio y deflector; bloque inferior; raíl superior con 9 dientes; mira trasera con orejeras, puente y poste; paneles laterales con marco y 4 tornillos hexagonales por lado; palanca de carga, pasadores, selector, retenida de cargador y nervios; 802 tris |
| `culata` | 348 tris | Cuerpo achaflanado, apoyo de mejilla, cantonera con 4 tacos de goma, paneles con marco y 2 tornillos por lado, anillas de correa; 364 tris |
| `empunadura` | 940 tris | Agarre octogonal inclinado de 6 anillos con estrías delanteras y traseras, tornillos, guardamonte (barra + columna), gatillo curvo y pasador; 332 tris |

Se mantiene el contrato kit39: nodos con malla `cuerpo`, `culata`, `guardamanos_canon`,
`empunadura`, `cargador` (un material liso `m` en la fuente; el convertidor lo renombra a un
material por pieza), anclas `boca`, `cara_culata`, `cara_empunadura`, `cara_guardamanos`,
`pozo_cargador`, `raíl_superior` (sin `raíl_inferior`/`raíl_frontal`, que no aplican), escala
real en metros, y cada pieza contiene solo lo suyo (cañón y punto de mira en
`guardamanos_canon`, tambor en `cargador`). Biseles de 1–2 mm en aristas principales.

`raw/pack19_kermet/juego/mauler-b/manifest.json` mantiene `largo_m` 0,5601 y actualiza las
secciones de unión (`cargador` 0,0858 × 0,05; `empunadura` 0,1021 × 0,0316;
`guardamanos_canon` 0,043 × 0,035; `culata` sin cambios 0,0938 × 0,032).

## Tabla antes / después

Medido con `node tools/mauler-b/measure.mjs` (fuente, manifest del juego y GLB convertido).

### Fuente (`raw/pack19_kermet/juego/mauler-b/mauler-b_ensamblada.glb`)

| Métrica | Antes | Después |
|---|---:|---:|
| Triángulos totales | 7.431 | **2.954** |
| `cuerpo` tris | 2.825 | 802 |
| `culata` tris | 348 | 364 |
| `guardamanos_canon` tris | 2.740 | 888 |
| `empunadura` tris | 940 | 332 |
| `cargador` tris | 578 | 568 |
| Largo X (m) | 0,5601 | 0,5600 |
| Alto Y (m) | 0,1699 | 0,1699 |
| Grosor Z (m) | 0,1190 | **0,0500** |
| Tambor Ø X × Y (m) | 0,0708 × 0,1201 | **0,0884 × 0,0884** (anillos 0,0858) |
| Tambor grosor Z (m) / lados | 0,1190 / 1 lado dominante | **0,0500 / 16** |
| `guardamanos_canon` alto Y × grosor Z (m) | 0,1057 × 0,0423 | **0,0740 × 0,0394** |
| Materiales | 1 (`m`) | 1 (`m`) |
| Anclas | 6 | mismas 6 (posiciones actualizadas) |

Anclas fuente después: `boca` [0,2877; 0,1037; 0], `cara_culata` [-0,2097; 0,088; 0],
`cara_empunadura` [-0,118; 0,0976; 0], `cara_guardamanos` [0,0327; 0,1036; 0],
`pozo_cargador` [-0,1655; 0,0996; 0], `raíl_superior` [-0,0874; 0,147; 0].

### Juego (`assets/weapons/manifest.json` y `assets/weapons/kit39/x-k-mauler-b.glb`)

| Métrica | Antes | Después |
|---|---:|---:|
| `triangles` (manifest) | 7.431 | **2.954** |
| GLB convertido, tris (tras AO/subdivisión) | 18.105 | 7.078 |
| Largo × alto × grosor (m) | 0,6524 × 0,1980 × 0,1386 | 0,6524 × 0,1980 × **0,0582** |
| `partBounds.receiver` (m) | 0,2851 × 0,1169 × 0,0372 | 0,2824 × 0,1169 × 0,0502 |
| `partBounds.stock` (m) | 0,0729 × 0,1093 × 0,0372 | 0,0729 × 0,1169 × 0,0490 |
| `partBounds.front` (m) | 0,2971 × 0,1232 × 0,0492 | 0,2971 × 0,0863 × 0,0460 |
| `partBounds.grip` (m) | 0,1470 × 0,1190 × 0,0266 | 0,1229 × 0,1190 × 0,0368 |
| `partBounds.magazine` (m) | 0,0825 × 0,1398 × 0,1386 | **0,1030 × 0,1030 × 0,0582** |
| Piezas / materiales | receiver, stock, front, grip, magazine | iguales (`cuerpo`, `culata`, `guardamanos_canon`, `empunadura`, `cargador`) |
| `era` / `approved` | `modern` / stock, front, grip, magazine | sin cambios |
| Joints (posición; tamaño) | rear [-0,2533; 0,0088] 0,1093; front [0,0291; 0,0269] 0,0897; grip [-0,1008; 0,02] 0,1469 | rear [-0,2533; 0,0088] 0,1093; front [0,0291; 0,027] **0,0501**; grip [-0,113; 0,02] 0,1229 |
| Sockets | muzzle Ø 0,064; magazine 0,0825 × 0,1399; rail largo 0,1995 | muzzle Ø 0,0282; magazine 0,1030 × 0,1030; rail largo 0,1977 |
| Anclas | boca [0,3262; 0,0271; 0]; pozo [-0,2152; 0,0585; 0]; raíl_superior [-0,1107; 0,0634; 0] | boca [0,3263; 0,0271; 0]; pozo [-0,2018; 0,0223; 0]; raíl_superior [-0,1108; 0,0775; 0] |

Notas:

- El campo `triangles` del manifest es el recuento previo al horneado de AO; el GLB
  convertido añade subdivisión AO (antes 18.105 tris, ahora 7.078) y el `subdivideLarge` de
  `convert.js`.
- El socket de boca se limita en el ensamblador a `BORE_MAX.bullpup = 0,017` (diámetro real
  del ánima), así que el escalado de bocachas no cambia respecto al comportamiento previo.
- El joint `front` baja a 0,0501 (sección real del guardamanos fino) frente a 0,0897; el
  generador aplica `JOINT_RANGE.front` = 0,78–1,30, por lo que sigue admitiendo piezas
  delanteras del pack dentro de rango y descarta las que quedarían desproporcionadas.
- Los ratios de `pieceScale` para culata y empuñadura cambian poco (rear 0,1093 igual; grip
  0,1229 frente a 0,1469), dentro de `JOINT_RANGE` (0,72–1,35).

## Verificación ejecutada

Todo en el worktree `C:\Github\PP-mauler-b-17-12` (rama `sonnet/mauler-b-17-12`), 17-12:

| Comprobación | Resultado |
|---|---|
| `node tools/mauler-b/build.mjs` (regenera la fuente) | OK, 2.954 tris, GLB determinista (SHA-256 `D9F81939…1EB8F`, idéntico en local y en el worktree) |
| `node tools/build-assets.mjs x-k-mauler-b` | OK (exit 0), `kit39/x-k-mauler-b.glb` y `assets/weapons/manifest.json` regenerados; sin Chromium residual propio |
| `node tools/mauler-b/measure.mjs …` (fuente, convertido, manifest) | valores de las tablas de arriba |
| `node_modules/.bin/tsc --noEmit` | OK (exit 0, sin salida; 54,8 s) |
| `vitest run tests/canones.test.ts --minWorkers=1 --maxWorkers=2` | 5/5 tests OK (22,9 s) |
| `vitest run tests/kit.test.ts --minWorkers=1 --maxWorkers=2` | 6/6 tests OK (252,4 s) |
| `vitest run tests/generator.test.ts` | NO COMPLETADO en tiempo: el fichero genera ~10.000 armas (pools `many(…)`) y en este PC, con carga de otros worktrees, iba a ~5 armas/s (>30 min). Se paró el proceso a los ~7,5 min sin fallos (solo había terminado `canones.test.ts`). No se ha modificado el generador ni los tests. |
| `vite-node tools/mauler-b/check-generator.ts 300` | OK (exit 0): 300 semillas de tipo `bullpup`, 8 armas con base `x-k-mauler-b`, 8 combinaciones laterales distintas, 0 errores, 0 avisos de escala. Ejemplos: semilla 41 (front `x-lib5-gm-kit-1`, grip propia, L 0,740 H 0,243 T 0,058); semilla 48 (front `x-p4-lvoa-c`, grip `x-k-negev-b`, L 0,720 H 0,178 T 0,058); semilla 109 (front `x-p4-lvoa-c`, grip propia, L 0,720 H 0,243 T 0,053) |
| `git diff` de `assets/weapons/manifest.json` | solo cambia la entrada `x-k-mauler-b` (líneas 115703–116220; CRLF del repo restaurado tras `build-assets`) |

Notas de las pruebas:

- `tests/armas-geo.test.ts` no existe en el worktree; los tests de armas disponibles y relacionados son
  `kit.test.ts`, `generator.test.ts` y `canones.test.ts`.
- `check-generator.ts` llama a `WeaponGenerator.generate(s, "bullpup")` para 300 semillas, filtra las que
  usan `x-k-mauler-b` como base y calcula los bounds ensamblados con `pieceScale` y los `joints` de la base;
  comprueba que todas las piezas existen en manifest/kit, que las stats son finitas y que L/H/T quedan en
  rangos razonables (0,55–0,90 m; 0,10–0,32 m; 0,02–0,10 m).
- Sin REFUSAL en ninguna fase.

## Pendiente / riesgos

- No se ha visto en juego (sin captura); la verificación es geométrica (GLB, bounds, anclas, manifest).
- `generator.test.ts` completo queda pendiente de ejecutar en una máquina con menos carga.
- `build-assets` escribe `assets/weapons/manifest.json` con LF; se restauró el CRLF del repo para no ensuciar
  el diff (conviene corregirlo en `tools/build-assets.mjs` si se repite en otros encargos).
- El socket de boca baja de 0,064 a 0,0282 m (área 5× menor): en el ensamblador se limita a `BORE_MAX`
  (0,017 m), por lo que el tamaño final de bocachas no cambia, pero cualquier consumidor que leyera el
  socket directamente vería un diámetro menor.
