# Auditoría LEV-12 — 17-12

Rama `sonnet/lev-12-17-12` (base `ee3469e`). Base `x-lev-12`, fuente raw `raw/pack3/TOZ-106` (culata donante) y salida `assets/weapons/kit39/x-p3-toz-106.glb`.

Problema: en instancias con base `x-lev-12` salía una «culata de varilla» (dos barras con aire entre ellas). Objetivo: rellenarla con volumen real o quitarla de las culatas posibles, con el mínimo cambio.

## Causa raíz (medida)

- No hay literales `E014`/`E015` en el repo ni en todo el historial git.
- La culata de LEV-12 **no** es la varilla: es maciza (sección mínima 1.816 mm², mediana 3.811 mm²).
- La varilla es la culata de **`x-p3-toz-106`**, donante alcanzable desde `x-lev-12` por la puerta `sameEra` rústica (candidatas `x-p3-toz-106`, `x-p5-vsv`, `x-p5-duplet`; en 12.000 semillas solo aparece `x-p3-toz-106`).
- Culata de TOZ-106 **antes** (GLB suelto): 645 tris, 11 componentes, sección mínima 128 mm², mediana 155,1 mm², `union_min` 131,3 mm², relleno 0,18 (mín. 0,16), **varillas 2**, abiertas 0, largo 0,33 m. Dos barras de 64 mm² (17,6 × 3,6 mm) con ~39 mm de aire entre ellas.
- Reproducción **antes** (culata montada, `tools/lev12-variantes.ts`): semilla 48 → min 144,6 / med 175,3 mm² = VARILLA; semilla 95 → min 131,9 / med 159,9 mm² = VARILLA; semilla 36 (culata propia) → med 3.158,9 mm² = ok.

## Rama «quitar» descartada

Añadir `"x-p3-toz-106:stock"` a `PART_OUT` dejó **1 sola** combinación lateral en 12.000 semillas (todas las semillas → `stock=x-lev-12` con el mismo resto) y **no** arreglaba la varilla en el propio arma TOZ-106. Cambio revertido (`git checkout -- src/weapons/generator.ts`).

## Commits

| Commit | Tema |
|---|---|
| `4fdb296` | Culata de TOZ-106 rellenada (+ script `tools/toz106-culata.mjs` y medidores) |
| `16758ec` | Assets regenerados (`x-p3-toz-106`, 5.131 tris) |
| este commit | Documentación de auditoría |

## Medidas antes / después

Medidas con `tools/lev12-culata.mjs --archivo` (secciones perpendiculares al eje X, raster 0,5 mm) sobre el GLB raw y su manifiesto, y con `tools/lev12-variantes.ts` sobre la culata montada.

| Métrica | Antes (`ee3469e`) | Después |
|---|---|---|
| Triángulos de la culata (raw, manifiesto y catálogo) | 645 | 673 (+28) |
| Triángulos totales TOZ-106 (raw, manifiesto y catálogo) | 5.103 | 5.131 |
| Triángulos GLB de juego (kit39) | 12.250 (stock 1.339) | 12.708 (stock 1.797) |
| Componentes de la culata | 11 | 12 (+1: el relleno) |
| Sección mínima / mediana (mm²) | 128 / 155,1 | 1.843,4 / 3.001,5 |
| `union_min` (mm²) | 131,3 | 1.833,8 |
| Relleno mediano / mínimo | 0,18 / 0,16 | 0,86 / 0,85 |
| Varillas detectadas | 2 | 0 |
| Secciones abiertas | 0 | 0 |
| Largo de la pieza (m) | 0,33 | 0,33 (igual) |
| BBox local de la culata (m) | [-0,33; -0,1127; -0,0249] → [0; 0,019; 0,0249] | igual |
| Materiales / nodos del GLB raw | 5 / 14 (5 mallas + 9 anclas) | igual |
| Tamaños (B) | raw 434.740, pieza 55.384, juego 1.327.988 | raw 436.408, pieza 57.604, juego 1.377.452 |

Culata montada con base `x-lev-12` (semillas 48 y 95, ambas con `stock=x-p3-toz-106`):

| Semilla | Antes (min / med mm²) | Después (min / med mm²) | Escala | Veredicto |
|---|---|---|---|---|
| 48 | 144,6 / 175,3 → VARILLA | 1.973,9 / 3.076,2 | 1,14 × 1,27 × 0,75 | ok |
| 95 | 131,9 / 159,9 → VARILLA | 1.671,5 / 2.597,6 | 1,14 × 1,07 × 0,75 | ok |
| 36 (culata propia) | 3.158,9 → ok | 3.158,9 → ok | 1 × 1 × 1 | ok |

## Cambio geométrico

Prisma macizo de 28 tris (8 caras laterales = 16 + 2 tapas octogonales = 12) añadido a la malla de la culata, con bisel de 2 mm en las 4 aristas largas:

- **Cara delantera** (x = 0, cara de unión con el cajón): y −19..19 mm (la pestaña existente) × z ±19,7 mm; coincide con `seccion_union_m` 0,038 × 0,0388.
- **Cara trasera** (x = −0,308): la sección **exacta** de la cantonera ahí (y −110,4..−8,1 mm × z ±19,7 mm), así el cuerpo empalma sin escalón y su tapa queda enterrada en la parte maciza de la cantonera.
- **Línea superior** (apoyo de mejilla) 19 → −8,1 mm (pendiente 5°) y **línea inferior** (vientre) −19 → −110,4 mm (16,6°, paralela al eje de la culata): silueta lateral monótona, sin muescas, y la puntera (−112,7 mm) sigue sobresalindo 1,6 mm por debajo.
- z semiancho 19,7 mm constante: suelda con las barras existentes (19,6) y queda a ras de la cantonera (19,7), sin rendija.
- Misma pieza, mismo material `mat_culata`, normales planas con suavizado solo entre caras < 32°, sin tocar la bbox ni las anclas.

## Método

`tools/toz106-culata.mjs`:

- `--check`: solo informa (645 pendiente / 673 aplicado); sin opción aplica el relleno si falta (idempotente).
- Reescribe `TOZ-106_ensamblada.glb`, `piezas/culata.glb`, `raw/pack3/TOZ-106/manifest.json` (`triangulos` 645→673, `triangulos_total` 5103→5131) y `raw/pack3/catalogo.json` (mismos números). Conserva coordenadas locales, traslaciones de nodos, las 9 anclas y los 5 materiales; solo reescribe los números que cambian en los manifiestos.
- Validación interna: volumen firmado positivo del relleno y de la pieza, sin triángulos degenerados y normales de las caras nuevas con producto > 0,5.
- Tras el cambio: `node tools/build-assets.mjs x-p3-toz-106` regenera el GLB de juego.

## Comprobaciones ejecutadas

- `node tools/build-assets.mjs x-p3-toz-106`: OK (`kit39/x-p3-toz-106.glb`, 5.131 tris). `node tools/build-assets.mjs x-lev-12`: OK y **sin cambios** en el árbol.
- `npx tsc --noEmit`: limpio (exit 0).
- `npx vitest run tests/generator.test.ts --minWorkers=1 --maxWorkers=2`: 26/26 OK (726 s).
- `npx vitest run tests/kit.test.ts --minWorkers=1 --maxWorkers=2`: 6/6 OK. `tests/compat.test.ts`: 6/6 OK.
- `npx vite-node tools/lev12-variantes.ts` (12.000 semillas): 3 combinaciones distintas con base `x-lev-12`, fuentes de culata `x-lev-12` (62) y `x-p3-toz-106` (137), **sin varillas**, 3/3 montadas `OK` y exit 0 (`OK: 3 combinaciones laterales de LEV-12 montadas sin errores y sin culatas de varilla`).
- A/B del barrido (12.000 semillas, `tools/_ab.ts` temporal, borrado): **0 errores de `generate`** con el manifiesto viejo y con el nuevo. Con el manifiesto nuevo bajan de 289 a 199 las semillas que caen en base `x-lev-12` (90 se reparten entre otro layout y otra base): el perfil del stock ahora incluye el vientre real, así que la puerta de calidad del generador rechaza antes esas combinaciones. Ninguna de las dos versiones produce errores ni culatas de varilla.
- Sin imágenes abiertas: toda la evidencia es numérica.

## Pendientes y riesgos

- No se ha comprobado en juego ni en primera persona, ni se han abierto capturas: la valoración estética de la culata nueva queda pendiente de revisión visual del director.
- El GLB de juego sube de 12.250 a 12.708 tris por el conversor kit39 (el raw cumple el límite de 6.000 con 5.131).
- `assets/weapons/manifest.json` cambia **solo** la entrada `x-p3-toz-106`: `triangles` y el perfil `stock` (`top`/`bot`), que ahora recoge el vientre; `partBounds` y el resto de armas no cambian.
- Entorno de build (no versionado): en este worktree hizo falta añadir `raw/pack2` al sparse-checkout y completar `raw/pack19_kermet/juego/` con los manifiestos del checkout principal, porque `tools/weapon-jobs.mjs` lee ambos catálogos al cargar y sin ellos `build-assets` no arranca. `raw/pack19_kermet/` sigue sin trackear y no se ha modificado.
- Sin push ni merge.
