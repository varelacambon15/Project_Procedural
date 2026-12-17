# Auditoría SR410 (`x-p5-sr410`) — 17/12

Rama `sonnet/sr410-17-12`, base `ee3469e`. Fuente: `raw/pack5/SR410` (GLB ensamblado, piezas y `manifest.json`) y `raw/pack5/catalogo.json`.

## Método reproducible

- `tools/sr410-rework.mjs [ref=ee3469e]`: rehace el raw desde el commit base (idempotente). Saca del `cuerpo` solo lo que está entero por delante de `x=0,07` (el tubo/cañón, 48 tris, x 0,1148..0,4065) y lo pasa a `guardamanos_canon`; engrosa la culata en Z alrededor de su centro; añade el detalle low-poly; reescribe los GLB (`SR410_ensamblada.glb` y las piezas modificadas) y parchea `manifest.json` y `catalogo.json` sin reformatear el resto.
- `tools/medir-kit39.mjs <glb> <manifest.json>` o `--juego <id>`: mide cotas, tris y materiales por pieza del GLB y los anclas, y los compara con el manifest (raw o del juego).
- `npx vite-node tools/sr410-variantes.ts`: genera 3 combinaciones laterales distintas de SR410 y las monta con el ensamblador real.
- Regeneración del juego: `node tools/build-assets.mjs x-p5-sr410`.

## Medidas antes / después

Cotas en metros, en coordenadas de arma (X = largo, +X boca; Y = alto; Z = grosor).

| Magnitud | ANTES | DESPUÉS |
|---|---|---|
| Largo total (X) | 0,9000 (`-0,45..0,45`) | 0,9000 (sin cambio) |
| Alto total (Y) | 0,2095 (`0..0,2095`) | 0,2095 (sin cambio) |
| Grosor total (Z) | 0,0717 (`-0,0358..0,0358`) | 0,0717 (sin cambio) |
| `cuerpo` tris | 2253 | 2339 (+134 detalle) |
| `cuerpo` extensión X | `-0,19..0,4065` (0,5965; incluía el cañón) | `-0,19..0,07` (0,26; cortado en `cara_guardamanos`) |
| `cuerpo` Y / Z | `0,0331..0,2095` / `±0,0358` | `0,028..0,2095` / `±0,0358` |
| `guardamanos_canon` tris | 1568 | 1676 (+48 cañón movido, +60 raíl) |
| `guardamanos_canon` extensión X | `0,07..0,45` (0,38) | `0,07..0,45` (0,38; ahora incluye el cañón) |
| `guardamanos_canon` Y / Z | `0,0707..0,1907` / `-0,0357..0,0358` | `0,0613..0,1907` / `-0,0357..0,0358` |
| `culata` tris | 441 | 545 (+44 cantonera, +60 estrías) |
| `culata` extensión X | `-0,45..-0,19` (0,26) | `-0,45..-0,19` (0,26) |
| `culata` Y / Z | `0..0,1764` / `-0,0147..0,0117` (2,65 cm) | `0..0,1784` / `-0,0235..0,0205` (4,4 cm con cantonera; madera 4,0 cm) |
| `tambor` tris | 1419 | 1419 (sin tocar) |
| Total tris | 5681 | 5979 (< 6000) |
| Materiales | 1 liso por pieza (4 en total) | 1 liso por pieza (4 en total, sin cambios) |
| `largo_m` / `alto_m` manifest | 0,90 / 0,2095 | 0,90 / 0,2095 |

### Detalle low-poly añadido (+292 tris)

- `cuerpo` (+134): ventana de expulsión hundida con marco biselado en la cara +Z (26 tris), 4 tornillos hexagonales de 6 lados (64), guardamonte en U bajo el relieve inferior del cajón (44).
- `guardamanos_canon` (+60): raíl inferior con base y 5 dientes / 4 ranuras (60).
- `culata` (+104): cantonera de goma como funda octogonal de 2 mm por lado con bisel trasero (44), 3 estrías por lado (60).

### Anclas

Nombres y resto de posiciones intactos. Único cambio: `raíl_inferior` baja de `(0,379; 0,0746; 0,0001)` a `(0,379; 0,0635; 0,0001)` para quedar en la cara inferior del nuevo raíl (antes quedaba dentro de él).

## Empuñadura

No hay geometría de empuñadura separable: la culata tradicional incluye la muñeca y el tambor ocupa la zona tras el guardamonte; separarla exigiría esculpir una culata nueva, crear el ancla `cara_empunadura` y abrir intercambios incompatibles con el contrato. Decisión de mínimo cambio: base marcada como **«sin cambio de empuñadura»** en `src/weapons/generator.ts` (`SIN_CAMBIO_EMPUNADURA` con `x-p5-sr410` y helper `sinCambioEmpunadura`, usado en `jointOk`, `mixLong` y las operaciones de culata), con test en `tests/generator.test.ts` que comprueba que ninguna variante de la base lleva pieza `grip`. `raw/pack5/SR410/manifest.json` lo refleja en `piezas_ausentes_nota`.

## E031

En el repo base (`ee3469e`) no existe ninguna referencia a `E031`/`E-031` (`git grep` vacío), así que no se ha podido reproducir un error con ese código. La causa estructural que se le atribuye (cañón dentro de `cuerpo` y culata de 2,65 cm) queda corregida y medida arriba.

## Comprobaciones

| Check | Resultado |
|---|---|
| `node tools/build-assets.mjs x-p5-sr410` | OK: `kit39/x-p5-sr410.glb 5979 tris receiver,stock,front,magazine`; manifest del juego actualizado (`triangles: 5979`, `stock` Z = 0,0458 m con escala ×1,04, `front` Y min −0,0452; `receiver` x 0,0728) |
| `npx tsc --noEmit` | OK (exit 0, sin errores) |
| `npx vitest run tests/generator.test.ts tests/kit.test.ts --minWorkers=1 --maxWorkers=2` | OK: 2 ficheros, 33 tests pasados (incluye el test nuevo de «sin cambio de empuñadura»); 1405 s por el coste de generar ~10 000 armas del resto de tests |
| `npx vitest run tests/pack6.test.ts --minWorkers=1 --maxWorkers=1` | OK: 12 tests pasados (anclas raw, `triangulos_total < 6000`, anclas del juego) |
| `npx vitest run tests/contracts.test.ts --minWorkers=1 --maxWorkers=1` | OK: 3 tests pasados |
| `npx vite-node tools/sr410-variantes.ts` | OK: 3 combinaciones laterales distintas montadas sin errores y con escalas 0,74–1,20: semilla 64 `EV-20 Mk II` (front `x-k-krone-21`, largo 1,073 m, alto 0,2391), semilla 162 `LET-22X` (front `x-k-mauler-b`, 0,855 m, 0,2293), semilla 179 `RHLM-92` (front `x-shotgun-1`, 0,996 m, 0,2146); `longGunOk=true`, sin pieza `grip` propia y con apoyo en `front` |

## Riesgos y pendientes

- No se ha visto en juego ni en capturas: la evidencia es numérica (GLB, manifest, tests y montaje con el ensamblador).
- El tambor no se ha tocado (1419 tris): reducir su cilindro a 12–16 lados queda fuera de este encargo y requeriría liberar presupuesto.
- La ventana de expulsión es un relieve con hueco simulado sobre la cara +Z (no hay corte booleano del cuerpo); el guardamonte es una U añadida bajo el relieve inferior existente y la cantonera una funda de 2 mm que no alarga el arma. Conviene revisión visual.
- El raíl inferior mueve el ancla `raíl_inferior` 11,1 mm hacia abajo (queda en la cara inferior del raíl).
- Al sacar el cañón de `cuerpo`, el manifest del juego deriva distinto el bbox del `receiver` (x máx 0,0728) y reubica sus sockets `top`/`rail` (`rail`: longitud 0,1893 en vez de 0,4342). Es la consecuencia esperada del corte; `pack6.test.ts` y el montaje de las 3 variantes pasan, pero conviene revisar en el taller la colocación de accesorios sobre el cajón.
- Para regenerar el raw hay que ejecutar `node tools/sr410-rework.mjs ee3469e` desde el worktree (usa `git show ee3469e:<ruta>` como fuente y escribe GLB, manifest y catálogo).
