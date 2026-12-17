# Auditoría fusil_7 (x-fusil-7) — 17/12

Rama `sonnet/fusil-7-17-12`, base `ee3469e`. Revisión de la crítica de diseño del
arma y regeneración de raw + manifest + catálogo + asset de juego.

## Crítica original y respuesta

| Crítica | Corrección aplicada |
| --- | --- |
| Guardamanos tan alto como el cajón (~15 cm) | Escalado en Y con ancla en el eje del cañón (k = 0,35 hasta x = 0,350, rampa a 1,0 en 0,350-0,360; el tramo del cañón se protege) → 14,73 cm → **5,37 cm** (−64 %) |
| Grosor 7,4-8,3 cm | Remapeo de Z (biselado por tramos) → **6,20 cm** en cajón y guardamanos, **6,01 cm** en culata |
| Culata ~6 cm | Mismo remapeo → **6,00 cm** |
| Cajón pegado al armazón inferior | Inset del armazón por debajo de la costura → **2,5 mm de vuelo por lado** (5 mm en total) |
| Sin biseles | Bisel de 1,6 mm en los paneles ±Z de cuerpo, guardamanos y culata (extremos de junta intactos) |
| Sin ventana de expulsión | Marco de 2,2 mm en relieve de 1,5 mm con fondo a 2,5 mm bajo el panel, x ∈ [-0,110; -0,055] |
| Sin cantonera de goma | Trasero cortado a x = −0,513 y prisma biselado de 2 mm con perfil +1 mm (largo total intacto) |
| Raíl sin ranuras | 7 troneras de 8 mm con hueco de 10 mm sobre el raíl superior del guardamanos |

## Método

`tools/fusil-7-rework.mjs` es reproducible: lee el estado del commit base con
`git show ee3469e:…`, aplica las transformaciones sobre vértices indexados por
posición (normales planas recalculadas por triángulo al final) y reescribe el
GLB ensamblado, el manifest y el catálogo por parcheo de texto (conserva
formato y notación originales). `tools/medir-kit39.mjs` mide antes/después.

## Mediciones (raw → juego, escala ×0,72505)

| Pieza | tris antes → después | Grosor Z antes → después | Alto Y antes → después |
| --- | --- | --- | --- |
| cuerpo | 1544 → 1570 | 0,1022 → 0,0855 (7,41 → **6,20 cm**) | 0,2271 → 0,2271 |
| guardamanos_canon | 1628 → 1698 | 0,1022 → 0,0855 (7,41 → **6,20 cm**) | 0,2031 → 0,0741 (14,73 → **5,37 cm**) |
| culata | 280 → 330 | 0,1140 → 0,0828 (8,27 → **6,01 cm**) | 0,1510 → 0,1527 |
| empunadura | 271 → 271 | 0,0815 → 0,0717 (5,91 → **5,20 cm**) | 0,1306 → 0,1306 |
| cargador / mira | 620 / 271 (sin cambios) | — | — |
| **total** | **4614 → 4760** (< 6000) | — | — |

- Largo global 1,0345 m y `alto_m` 0,3118 **sin cambio** (lo define la mira, intacta).
- `boca_diametro_m` queda en 0,0174: el método original no se reproduce ni con
  el eje Y (0,0281) ni con el Z remapeado (0,0308 / 0,0324 original), así que no
  se parchea. **El cañón sí se estrecha 4,9 % en Z** por el remapeo.
- Secciones de unión recalculadas desde la cara real: guardamanos
  {alto 0,0653, ancho 0,0854} (era 0,1872/0,1022), culata {alto 0,1092,
  ancho 0,0781} (0,1092/0,0824), empunadura {largo 0,1049, ancho 0,0715}
  (0,1049/0,0815).

## Contrato

- Piezas idénticas (cuerpo, culata, guardamanos_canon, empunadura, cargador, mira), sin ausentes.
- Las 6 anclas de contrato **byte a byte idénticas**: cara_culata, cara_guardamanos,
  cara_empunadura, pozo_cargador, raíl_superior, boca.
- `raíl_frontal` se actualiza a la nueva altura del raíl: [0,2421; 0,2693; 0,0023] →
  [0,2421; 0,2186; 0,002188] (medida: el raíl queda en y = 0,2205, el ancla dentro).
- Un material liso por pieza, conservando el material original de cada GLB.
- Cañón solo en guardamanos_canon; 4760 tris en raw y en el manifest.
- Juntas comprobadas: culata/cuerpo en x = −0,4104 → 0,0391 vs 0,0390 (coincide);
  cara delantera del cuerpo y cara trasera del guardamanos en x = 0,0621 → |z| = 0,0428 en ambas.

## Verificaciones ejecutadas

| Comando | Resultado |
| --- | --- |
| `node tools/fusil-7-rework.mjs` | OK, validaciones internas en verde |
| `node tools/medir-kit39.mjs …` (antes/después) | tabla anterior |
| `node tools/build-assets.mjs x-fusil-7` | ✓ `kit39/x-fusil-7.glb`, 4760 tris |
| diff del manifest de juego | **solo cambia `x-fusil-7`** (376 armas, 0 altas, 0 bajas) |
| `npx tsc --noEmit` | exit 0 |
| `npx vitest run tests/kit.test.ts` | **6/6** |
| `npx vitest run tests/contracts.test.ts tests/doblemira.test.ts tests/compat.test.ts` | **13/13** |
| `npx vite-node tools/fusil-7-variantes.ts` | ver «Combinaciones laterales» |

## Combinaciones laterales

`npx vite-node tools/fusil-7-variantes.ts` → exit 0, 3 combinaciones distintas
(semillas escaneadas: 10125), todas con base `x-fusil-7`, `longGunOk=true`,
escala de piezas dentro de 0,70-1,40 y montaje sin errores:

| # | semilla | guardamanos (front) | cargador | largo | alto | ancho |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 2305 | `x-lib-gm-mlok-largo` | `x-k-mauler-b` | 0,8614 | 0,2754 | 0,1054 |
| 2 | 4183 | `x-lib5-gm-kit-3` | `x-k-mauler-b` | 0,8528 | 0,2754 | 0,1054 |
| 3 | 10124 | `x-lib5-gm-kit-2` | `x-k-mauler-b` | 0,9859 | 0,3238 | 0,1054 |

Las tres difieren en la pieza lateral del guardamanos; culata y empuñadura son las
del propio arma (el cajón de bullpup no admite culata ajena de otra familia) y el
cargador cae siempre en el mismo donante de su calibre.

## Commits

1. `086cdf5` — script de rework + medidor + raw (GLB, manifest, catálogo).
2. `e4cb3e7` — asset de juego regenerado (`assets/weapons/kit39/x-fusil-7.glb` + manifest).
3. `docs/AUDITORIA-FUSIL-7-17-12.md` + `tools/fusil-7-variantes.ts`.

## Riesgos y lo que no se ha visto

- **No se ha abierto ninguna imagen ni ejecutado el juego**: toda la evidencia es numérica.
- El marco de la ventana de expulsión va en relieve sobre el panel original (el panel
  no se recorta); sin textura el efecto es de puerto biselado, no de hueco hundido.
- Los troneras del raíl, el marco de la ventana y la cantonera son geometría añadida
  superpuesta a la original (no soldada): pueden mostrar intersección a muy corta distancia.
- La sección de unión del guardamanos baja de 0,1872 a 0,0653: la junta del juego
  pasa a mediarse por esa cara más estrecha. Los tests de montaje pasan, pero el
  encaje visual en el juego no se ha verificado.
- `boca_diametro_m` queda con el valor antiguo (0,0174) pese al estrechamiento real
  del cañón en Z (4,9 %); no se parchea porque el método de medida original no se reproduce.
- Sin REFUSAL: ningún modelo se negó en ningún paso.
