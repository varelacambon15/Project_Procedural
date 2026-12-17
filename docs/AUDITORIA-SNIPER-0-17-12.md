# Auditoría sniper_0 (17/12) — base x-sniper-0

Rama `sonnet/sniper-0-17-12` (base ee3469e). Objetivo: la base del kit39 `sniper_0`
(`raw/kit39/sniper_0`) pasaba de un bloque de 22–28 cm de grosor con calados pasantes a un
fusil de francotirador de 7–8 cm, calados hundidos con marco, 1,18 m en juego (1,2 m
convertido), silueta de fusil de cerrojo y script reproducible en `tools/`.

Contrato kit39 respetado: mismas 6 piezas (`guardamanos_canon`, `cuerpo`, `culata`,
`empunadura`, `mira`, `cargador`), mismas anclas de junta (`cara_culata`, `cara_guardamanos`,
`cara_empunadura`, `pozo_cargador`), escala real, un material liso por pieza, cañón solo en
`guardamanos_canon`, 2.340 tris (límite 6.000) y biseles de 1,5 mm.

## Medición antes / después (`node tools/medir-sniper-0.mjs`)

| Métrica | Antes | Después |
|---|---|---|
| Largo (raw) | 1,2875 m | 1,18 m |
| Alto | 0,3404 m | 0,33 m |
| Grosor total | hasta 0,379 m (culata 0,273 / cuerpo 0,2154 / guardamanos 0,2148 / empuñadura 0,3792) | 0,0751 m (z −0,037 … 0,0381) |
| Triángulos (total) | 3.545 | 2.340 |
| · guardamanos / cuerpo / culata | 831 / 1.437 / 662 | 640 / 600 / 440 |
| · empuñadura / mira / cargador | 287 / 291 / 37 | 220 / 292 / 148 |
| Calados interiores (celdas sin rayo rodeadas) | guardamanos 940, cuerpo 207, culata 387 | 0 en las 6 piezas |
| Grosor de la mira (Z) | 0,107 m | 0,057 m |
| Manifest de juego: `bounds.largo` | 1,3094 m | 1,2 m |
| Manifest de juego: `bounds.grosor` | 0,2778 m | 0,0764 m |
| Junta rear (sección culata·k) | 0,096 | 0,096 (idéntica) |
| Junta grip (caja X empuñadura·k) | 0,1402 | 0,1403 (idéntica) |
| Junta front (sección guardamanos·k) | 0,2504 | 0,0885 (nueva sección, ver Riesgos) |

## Qué cambia en el diseño

- **Cajón (cuerpo)**: caja de 10,4 cm de alto con bloque inferior del gatillo; ventana de
  expulsión hundida con marco en el flanco derecho, placa y rueda de cerrojo asomando dentro,
  maneta con pomo, y raíl superior con 15 dientes ranurados. Paneles hundidos con marco en
  ambos flancos (sin agujeros: la malla no tiene CSG, la hondura es geometría en relieve).
- **Culata**: bastidor de 5 cm con carrillera, cantonera de goma, cuello hasta el cajón,
  paneles hundidos con marco y lengüeta de junta de 0,0944 m de alto (la sección declarada).
- **Guardamanos y cañón**: falda octogonal, paneles, raíl inferior; cañón octogonal estriado
  con collarín, moderador y boca con corona hundida (anillo, no taladro pasante).
- **Empuñadura**: silueta original intacta (0,1379 × 0,1532 m) con guardamonte en banda, placa
  hundida que cierra el hueco, gatillo y paneles.
- **Cargador**: caja extraíble con placa base, nervios y botón de retención; sección de unión
  honesta (0,1305 × 0,072).
- **Mira**: visor de serie con tubo de 46 mm, campana, oculare con sombrero, torretas,
  saddle que llena el hueco con el raíl y anillas; conserva `tipo_mira: visor`, `aumento: 6`,
  `apertura_m` y `centro_lente_local` (lente ocular en [−0,13, 0,03, 0] respecto del raíl).
- **Anclas nuevas de accesorio**: `raíl_frontal` y `boca` (0,59; 0,215), `raíl_superior`
  (−0,2961; 0,264), `raíl_inferior` (0,3; 0,153), `centro_lente`; las cuatro anclas de junta
  y `pozo_cargador` conservan exactamente sus coordenadas originales.
- El factor de conversión sigue siendo k = 1,2/1,18 ≈ 1,0169 con `largo_m` = 1,18 →
  `lengthMul` = 1,0: ninguna coordenada de juego se desplaza por reescala.

## Checks ejecutados (resultado)

1. `node tools/redisenar-sniper-0.mjs` → 2.340 tris, 1,18 × 0,33 m, grosor 0,0751 m.
2. `node tools/medir-sniper-0.mjs` → calados interiores 0 en las 6 piezas; anclas del GLB =
   anclas del manifest.
3. `node tools/build-assets.mjs x-sniper-0` → `✓ kit39/x-sniper-0.glb 2340 tris
   receiver,stock,front,grip,magazine,scope`; manifest de juego con `largo` 1,2 m.
4. `npx tsc --noEmit` → sin errores.
5. `npx vitest run tests/kit.test.ts --minWorkers=1 --maxWorkers=2` → **6/6** (113 s).
6. `npx vite-node tools/verificar-sniper-0.ts` → **OK**: 14 semillas con base `x-sniper-0`,
   3 combinaciones laterales distintas (stock `x-p5-lpm1`/`x-p2-sr-1216`, grip propia o
   `x-p5-mg338`), escalas 0,579–1,837, `gripAngle` −0,054/0,085/−0,017, stats finitas.
   Las 3 combos son las mismas que el baseline previo.

**REFUSAL: sin REFUSAL.**

## Riesgos y notas

- **Junta delantera** `front.size` 0,2504 → 0,0885 (la sección declarada del guardamanos
  pasa a medir la cara real del octógono). Cambia el reparto de frentes donados hacia/desde
  `x-sniper-0`; el baseline no usaba frentes ajenos y el verificador (300 semillas) confirma
  ≥10 bases y 3 combos. Si apareciera un combo inválido, se revisa `seccion_union_m` del
  guardamanos en `raw/kit39/catalogo.json`.
- Planos coplanares de caras opuestas (culata/cuerpo en x −0,3605, dientes del raíl contra
  las anillas de la mira): seguros por *backface culling*; sin ellos habría *z-fighting*.
- Represados para que `build-assets` pueda correr en el worktree: `raw/pack2` está en
  *sparse-checkout* (se restauró con `git checkout HEAD -- raw/pack2` manteniendo
  *skip-worktree*, el árbol de git queda limpio) y `raw/pack19_kermet/juego` (untracked)
  estaba incompleto: se copió desde la copia principal de trabajo (catálogo con el mismo MD5).
  Ambos quedan en disco sin ensuciar `git status`.
- Un aviso `404` de recurso de navegador aparece en la salida de `build-assets` (ruido
  preexistente; el asset se construye `✓`).
- Reproducción: `node tools/redisenar-sniper-0.mjs` → `node tools/build-assets.mjs
  x-sniper-0` → `node tools/medir-sniper-0.mjs` → `npx vite-node tools/verificar-sniper-0.ts`.
