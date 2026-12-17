# Auditoría SR-1216 · 17-12

Rama `sonnet/sr-1216-17-12` (base `ee3469e`). Escopeta `x-p2-sr-1216`, fuente raw `raw/pack2/SR-1216` y salida `assets/weapons/kit39/x-p2-sr-1216.glb`.

Objetivos: culata de marco abierto → esqueleto con apoyo de mejilla y cantonera; marcar las tapas de los 4 tubos del cargador; cajón con ventana de expulsión, palanca de carga, paneles hundidos, biseles 1–2 mm y tornillos hexagonales. Presupuesto < 6.000 tris y contrato kit39 intacto.

## Commits

| Commit | Tema |
|---|---|
| `9fd3bfb` | Culata esqueleto con apoyo de mejilla y cantonera (+ script `tools/sr1216-edit.mjs`) |
| `a43152a` | Tapas de los 4 tubos del cargador marcadas (bridas rehundidas 7 mm, sin cambiar tris) |
| `20a28e2` | Cajón con ventana de expulsión, palanca de carga, paneles hundidos, biseles y tornillos hexagonales |
| este commit | Documentación de auditoría |

## Medidas antes / después

Medidas sobre el GLB raw y su manifiesto (`tools/sr1216-edit.mjs --medir`) y sobre la salida de juego (`assets/weapons/kit39/x-p2-sr-1216.glb` y `assets/weapons/manifest.json`).

| Métrica | Antes (`ee3469e`) | Después |
|---|---|---|
| Largo / alto / grosor del arma (m) | 0,862 / 0,200 / 0,0706 | 0,862 / 0,200 / 0,0706 |
| BBox arma (m) | [-0,431; 0; -0,0353] → [0,431; 0,2; 0,0353] | igual |
| Triángulos totales SR-1216 (raw, manifiesto y catálogo) | 5.304 | 5.450 |
| Triángulos GLB de juego (kit39) | 13.618 | 14.256 |
| Materiales | 6 (`mat_cuerpo`, `mat_culata`, `mat_empunadura`, `mat_cargador`, `mat_guardamanos_canon`, `mat_mira`) | igual (nombres y 1 material liso por pieza) |
| Anclas del contrato | 9 en raw; 6 anclas + 6 `joints` en juego | iguales, mismos valores |
| `receiver` Z máx en `partBounds` del juego (m) | ±0,0302 | -0,0302 → +0,0268 (palanca en -Z) |

Por pieza (GLB raw):

| Pieza | Tris antes | Tris después | Componentes antes | Componentes después | BBox local antes → después |
|---|---|---|---|---|---|
| `cuerpo` | 1.920 | 1.922 | 34 | 38 | z máx 0,029 → 0,0258 (resto igual) |
| `culata` | 316 | 460 | 2 | 13 | igual: [-0,24; -0,066; -0,022] → [0; 0,046; 0,022] |
| `empunadura` | 336 | 336 | 5 | 5 | igual |
| `cargador` | 616 | 616 | 22 | 28 | igual: [0; -0,0353; -0,0353] → [0,322; 0,0353; 0,0353] |
| `guardamanos_canon` | 1.988 | 1.988 | 42 | 42 | igual |
| `mira` | 128 | 128 | 2 | 2 | igual |

Cambios geométricos:

- **Culata (316 → 460 tris):** marco en L sustituido por 5 prismas achaflanados (viga superior, apoyo de mejilla, columna trasera, puntal diagonal, abrazadera delantera) con bisel de 1,5 mm, cantonera con 3 nervios y 4 tornillos hexagonales. Se conserva la bbox local y la cara de unión.
- **Cargador (616 tris):** tapas y caras laterales de las dos bridas movidas por triángulos enteros 7 mm hacia dentro (x 0→0,007 y 0,322→0,315); los 4 tubos (r = 0,0114, centros ±0,017) sobresalen y dejan de ser coplanares con la brida. Tapa central del eje intacta.
- **Cuerpo (1.920 → 1.922 tris):** se conservan raíl, guardamonte y gatillo (1.480 tris originales); el cajón pasa a núcleo achaflanado de 8 caras con pieles laterales, paneles hundidos 4 mm, ventana de expulsión (+Z) con ceja de 1,5 mm y bloque de recámara, palanca de carga (-Z) con pomo biselado de 1,5 mm y 8 tornillos hexagonales.

## Método

`tools/sr1216-edit.mjs`:

- `--medir`: lee GLB raw, GLB de juego, manifiesto raw, catálogo y manifiesto de juego; cuenta tris, materiales, anclas, componentes conexos por pieza y bboxes locales.
- `--step culata|cargador|cuerpo` (o sin opción, los tres): reescribe `SR-1216_ensamblada.glb`, la pieza afectada en `piezas/`, `raw/pack2/SR-1216/manifest.json` y `raw/pack2/catalogo.json`. Conserva coordenadas locales, traslaciones de nodos, anclas y materiales originales; las caras nuevas llevan normales suavizadas por soldadura de posiciones (ángulo < 32°, ponderadas por área). Solo reescribe los números que cambian en los manifiestos.
- Tras cada paso: `node tools/build-assets.mjs x-p2-sr-1216` regenera el GLB de juego y `assets/weapons/manifest.json`.

## Comprobaciones ejecutadas

- `node tools/build-assets.mjs x-p2-sr-1216`: OK en cada paso y al final (kit39 con 5.450 tris, 6 nodos y 6 materiales).
- `npx tsc --noEmit`: limpio (exit 0).
- `npx vitest run tests/generator.test.ts --minWorkers=1 --maxWorkers=2`: 26/26 OK.
- `npx vitest run tests/kit.test.ts`: 6/6 OK. `tests/compat.test.ts`: 6/6 OK.
- `tests/arms.test.ts`: 14 pasan y 14 fallan por `ENOENT assets/equipo3d/brazo_v2_L.glb` / `_R.glb` (recurso ausente en el worktree, sin relación con SR-1216).
- `tests/armas-geo.test.ts` (extraído temporalmente de `sonnet/armas-geo-17-12`, no commiteado): 2/2 fallan por defectos previos de otras armas en la base (pistola kit R001 con largo relativo 1,907 > 1,45; junta de culata B004–B006). El único cambio de `assets/weapons/manifest.json` respecto a la base es la entrada `x-p2-sr-1216` (`partBounds`, `profiles`, `triangles`), por lo que no afectan a esas armas; las correcciones viven en la otra rama.
- 3 combinaciones laterales distintas con base `x-p2-sr-1216` (test temporal `tests/sr1216-combos.test.ts`, no commiteado, ejecutado con vitest y borrado después; sin imágenes):

| Caso | Origen | Piezas cambiadas | Largo lateral (m) | Ratio / escopeta (1,0 m) | Alto (m) | Escala máxima de pieza |
|---|---|---|---|---|---|---|
| C1 | semilla 41 | empuñadura `x-p2-ls-556` | 1,097 | 1,097 | 0,181 | 1,070 (1,000 culata/frente) |
| C2 | semilla 227 | empuñadura `x-p2-vk-45` | 1,139 | 1,139 | 0,169 | 1,622 (giro propio del generador) |
| C3 | explícita | culata `x-k-pioneer-4` + guardamanos `x-k-meridian` | 0,991 | 0,991 | 0,158 | 1,266 |

Todas pasan `longGunOk`, dan silueta y colocaciones finitas y escalas dentro de [0,55; 1,75]; C1 y C2 salen del generador real (`generate(seed, "shotgun")`) y C3 es la combinación de donantes que acepta la puerta de calidad con `tweaks` neutros.

## Pendientes y riesgos

- No se ha comprobado en juego ni en primera persona, ni se han abierto capturas: la valoración estética de la culata y del cajón nuevos queda pendiente de revisión visual del director.
- El GLB de juego sube a 14.256 tris por la subdivisión/color del conversor kit39 (el raw cumple el límite de 6.000).
- `assets/weapons/manifest.json` cambia `profiles` de `x-p2-sr-1216` (silueta lateral acorde a la geometría nueva); el resto de armas y el bloque `kit` no cambian.
- Sin push ni merge. `raw/pack19_kermet/` sigue sin trackear y no se ha tocado.
