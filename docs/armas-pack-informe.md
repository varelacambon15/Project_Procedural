# Armas de pack: informe

Rama `claude/armas-pack`, sobre `claude/detalle-armas` (incluye esa rama entera). Origen: «muchas armas de pack están rotas».

## Causa
La simplificación de los modelos se pasó: bases de 10-20 mil triángulos se quedaron en 3-4 mil, con caras rotas, agujeros y piezas partidas.

## Commits
| Commit | Qué | Antes → después |
|---|---|---|
| `6a0be3fb` | 49 armas recuperan su malla original | media 3.722 → 11.964 triángulos (máx. 20.669) |
| `3766d1b2` | Trozos asignados a la pieza equivocada | 88 trozos recolocados en 45 armas; 15 restos fuera |
| `62bc99df` | Empuñaduras dobladas y mallas unidas | menos mallas por arma |
| `abc5d2c7` | 65 modelos centrados en el cañón | bocas a más de 4 mm del eje: 48 → 0 (el mensaje del commit dice 45; vale 48). Máx. 85 → 2 mm |
| `2249091a` | Accesorios sin flotar | 33 de 320 armas con algo en el aire → 1 (rifle 36, alza a 2,3 mm) |

`tools/eje-modelos.mjs` y `tools/restaurar-originales.mjs` dejan los cambios repetibles.

## Tests
Verdes: `apoyo` (nuevo), `armas_pack`, `miras_fijas`, `miras_ads`, `doblemira`, `grip`, `handhold`, `grip_cortas`, `grip89`, `grip_support`, `grip_target`, `vgrip_alcance`, `gripclear`, `arma1612`, `e15armas`, `detalle-armas`, `generator`, `variedad1712`, `armas-geo`, `armas_feas`, `silueta1612`, `workshopflow`, `kit`, `canones`. `tsc` limpio.

## Verificado
Capturas del arma suelta, antes y después, con SwiftShader.

## No verificado
- Primera persona con GPU: manos y miras solo por los tests.
- FPS y memoria en Android: hay unas tres veces más triángulos por arma de pack.

## Avisos
- 119 de 1.200 semillas dan un arma distinta que en `detalle-armas`; las guardadas conservan su ficha.
- Defectos que siguen: 38WH con el guardamonte cortado si lleva empuñadura ajena; mango de la valdern-s a 9 mm (viene así); J98 Mantis tosca; LZS-26 con una caja negra; 8RX SD con la empuñadura retrasada; AL-68 con la mira sobre un bloque alto.
