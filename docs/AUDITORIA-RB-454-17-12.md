# Auditoría RB-454 (x-p2-rb-454) — 17-12 (corrección de silueta)

Reconstrucción procedural de la base de revólver RB-454 (raw + asset `kit39`) para corregir la silueta:
empuñadura corta/estrecha/curvada (~23–30 % del alto, ~22 mm de grosor, rake ~15°), armazón curvado tras y
bajo el tambor (escudo y cuna/grúa), tambor y cañón claramente diferenciados, biselados de 1–2 mm, manteniendo
< 6.000 tris fuente y el contrato kit39.

## Método

- Generador reutilizable: `tools/rb454_build.py` (Blender 5.3 headless, 6 piezas: `cuerpo`, `tambor`,
  `guardamanos_canon`, `empunadura`, `inserto`, `mira`) → escribe `raw/pack2/RB-454/{manifest.json, RB-454_ensamblada.glb, piezas/*.glb}`.
  Comando: `blender --background --factory-startup --python-exit-code 1 --python tools/rb454_build.py -- <carpeta raw>`.
- Asset: `node tools/build-assets.mjs x-p2-rb-454` (conversor kit39 + subdivisión AO; el GLB final lleva más tris que el manifest).
- Medida numérica (sin abrir imágenes): `node tools/measure-rb454.mjs raw|asset` lee GLB + manifest y devuelve
  largo/alto/grosor, segmentos, empuñadura (alto en Y, % del alto, grosor Z, ángulo de inclinación por vértices de cachas),
  tris por pieza, materiales y anclas.
- Variantes laterales: `npx vite-node tools/verify-rb454-variants.ts 40000 3`.
- Tests: `npx vitest run tests/generator.test.ts tests/kit.test.ts tests/pack6.test.ts tests/pistols.test.ts --minWorkers=1 --maxWorkers=2`.
- Presupuesto: se mide sobre triángulos fuente/manifest (`triangles`), no sobre el GLB tras AO (igual que antes).
- Esta pasada sustituye la reconstrucción anterior (commits `45f9ac7`/`b3792e6`, empuñadura aún de 60,26 % del alto).

## Contradicción de proporción

El encargo histórico pedía “~8–10 cm” y a la vez “23–30 % del alto”. En un arma de ~14–15 cm de alto, 23–30 %
son 3,2–4,5 cm, incompatible con 8–10 cm. En esta corrección prevalece la instrucción nueva: la pieza
`empunadura` mide 39,9 mm en Y (28,74 % del alto) y 22,2 mm de grosor en raw; el lomo metálico del armazón queda
aparte, dentro de `cuerpo`.

## Antes / después — RAW (`raw/pack2/RB-454`)

| Magnitud | Antes | Después | Δ |
|---|---|---|---|
| Tris totales (manifest/GLB) | 4.359 | 4.864 | +505 |
| Largo | 319,369 mm | 255,776 mm | −63,59 mm |
| Alto | 177,962 mm | 138,881 mm | −39,08 mm |
| Grosor (Z) | 47,3 mm | 45,472 mm | −1,83 mm |
| Empuñadura: alto Y | 125,728 mm (70,65 % del alto) | 39,913 mm (28,74 %) | −85,82 mm (−68,2 %); −41,9 pts |
| Empuñadura: grosor Z | 35,0 mm | 22,2 mm | −12,8 mm (−36,6 %) |
| Empuñadura: ángulo (rake medido) | 18,406° | 14,673° (nominal 15°) | −3,73° |
| Cañón: largo X | 168,5 mm | 112,0 mm | −56,5 mm |
| Cuerpo: largo X | 134,0 mm | 131,807 mm | −2,19 mm |
| Tambor: Ø alto × largo | 41 × 69 mm | 45,6 × 60,8 mm (cuerpo 51 mm) | +4,6 × −8,2 mm |
| Anclas | 8 nombres | 8 nombres (coordenadas recalculadas) | contrato |
| Materiales | 6 (1 por pieza) | 6 (1 por pieza) | — |

Tris por pieza (raw, antes → después): `cuerpo` 1.703→2.072; `tambor` 608→1.236; `guardamanos_canon`
1.280→668; `empunadura` 580→632; `inserto` 132→52; `mira` 56→204. `manifest_checks`:
`tris_coinciden=true`, `anclas_coinciden=true`.

Tamaño por pieza (raw, después): `cuerpo` 131,8 × 112,2 × 32,0 mm; `tambor` 60,8 × 45,6 × 45,5 mm (cuerpo del
tambor Ø45,6 × 51 mm); `guardamanos_canon` 112,0 × 54,6 × 26,8 mm; `empunadura` 49,1 × 39,9 × 22,2 mm;
`inserto` 12,2 × 23,0 × 11,6 mm; `mira` 20,0 × 11,6 × 15,2 mm.

Detalle de la nueva geometría:

- `cuerpo`: banda superior arqueada de 26,4 mm con bisel 1,6 mm; poste delantero con bisel 1,8 mm; escudo trasero
  redondeado tras el tambor con bisel 1,8 mm; cuna/grúa curva bajo el tambor con bisel 1,6 mm y eje de grúa de
  12 lados; lomo metálico de empuñadura (7 secciones superelípticas, 13,5–18,8 mm de semiancho, 13,6–20 mm de
  grosor); guardamonte barrido (curva Catmull, sección elíptica 5,6 × 8,8 mm, 10 lados); gatillo curvo (bisel
  0,8 mm); martillo con espuela curvada y 4 estrías (bisel 0,8 mm); pestillo del tambor con pulsador de 12 lados;
  placas laterales embutidas y tornillos hexagonales de 12 lados.
- `tambor`: cuerpo Ø45,6 × 51 mm, 42 segmentos, 6 flautas fresadas de 2,1 mm y bisel de 1,8 mm en las caras;
  6 recámaras de 12 lados; eje delantero y trinquete trasero de 12 lados.
- `guardamanos_canon`: cañón pesado de 16 lados (Ø26,8 mm en recámara → Ø20,4 mm en boca, ánima Ø11,6 mm);
  banda superior ventilada de 6 tramos con bisel 1,0 mm; punto de mira en rampa (bisel 1,0 mm); guarda inferior
  de 16,8 mm de ancho con bisel 1,5 mm; varilla extractora de 12 lados retranqueada 8,7 mm respecto a la boca.
- `empunadura`: 13 secciones superelípticas (14 lados, exp. 2,6); semiancho 19,6→22,6 mm con palma y talón
  desplazado atrás; grosor 19,6→20,8 mm + 4 tornillos de cacha de 12 lados (22,2 mm totales); rake 15°.
- `inserto`: tira roja de 7 secciones siguiendo el lomo curvo, resalte 1,2 mm. `mira`: alza con base biselada,
  2 orejetas y 2 tornillos de deriva de 12 lados.

## Antes / después — ASSET (`assets/weapons/kit39/x-p2-rb-454.glb` + manifest)

| Magnitud | Antes | Después | Δ |
|---|---|---|---|
| Tris GLB real (tras AO) | 8.900 | 6.618 | −2.282 (−25,6 %) |
| Tris manifest (`triangles`) | 4.359 | 4.864 | +505 |
| Largo | 276,813 mm | 276,813 mm | 0 (normalizado kit39) |
| Alto | 154,249 mm | 150,304 mm | −3,95 mm |
| Grosor Z | 40,997 mm | 49,213 mm | +8,22 mm |
| Empuñadura: alto Y | 108,975 mm (70,65 %) | 43,196 mm (28,74 %) | −65,78 mm (−60,4 %) |
| Empuñadura: grosor Z | 30,336 mm | 24,026 mm | −6,31 mm (−20,8 %) |
| Empuñadura: ángulo medido | 19,208° | 17,073° | −2,14° |
| Cañón: largo X | 146,048 mm | 121,212 mm | −24,84 mm |
| Cuerpo: largo X | 116,145 mm | 142,648 mm | +26,50 mm |
| Tambor: Ø alto × largo | 35,537 × 59,806 mm | 49,351 × 65,801 mm | +13,81 × +6,00 mm |

Nodos del asset (después, tris tras AO): `receiver` (cuerpo, 2.814; 142,6 × 121,5 × 34,6 mm), `front` (1.404;
121,2 × 59,1 × 29,0), `grip` (648; 53,1 × 43,2 × 24,0), `magazine` (tambor, 1.456; 65,8 × 49,4 × 49,2),
`receiver#2` (inserto, 52; 13,2 × 24,9 × 12,6) y `scope` (244; 21,6 × 12,6 × 16,4). Un material por nodo (el
medidor desambigua el nombre duplicado `receiver` como `receiver#2`). El manifiesto del asset conserva
sockets (`muzzle`, `magazine`, `optic`, `top`, `rail`), joints (`rear`, `front`, `grip`, `stockFace`,
`frontFace`, `gripFace`), anclas (`boca`, `linea_mira`, `raíl_frontal`, `raíl_superior`),
`approved: front,grip,magazine,scope`, `modular: true`, `noStock: true` y el total de 376 armas. Coordenadas
nuevas: `muzzle` pos [0,1384; 0,047; 0] Ø0,0221 m; `boca` [0,1384; 0,047; 0]; `raíl_superior` [-0,0651; 0,0627; 0];
`raíl_frontal` [0,1362; 0,0735; 0]; `linea_mira` [-0,0651; 0,0724; 0]; `grip` joint pos [-0,1112; -0,0248; 0] size
[0,0531; 0]; `front` joint pos [0,0215; 0,047; 0] size [0,0461; 0].

## Autocrítica numérica de la silueta (después)

- Proporción global: 255,8 × 138,9 mm raw (alto/largo 0,543); asset 276,8 × 150,3 mm (0,543). Rango de revólver
  real ~0,50–0,65. El alto bajó 39 mm por la empuñadura corta, no por recortar cañón/tambor.
- Empuñadura: 39,9 mm Y = 28,74 % del alto (rango pedido 23–30 %; queda a 1,26 pts / 1,7 mm del techo).
  Grosor 22,2 mm raw (+0,9 % sobre 22 mm; panel 20,8 mm, tornillos +1,4 mm); en asset 24,03 mm (+9,2 % por la
  normalización ×1,08; panel sin tornillos 22,5 mm, +2,3 %). Huella en X 49,1 mm (19,2 % del largo) por el rake
  de 15° y los 41–45 mm de ancho de palma. Rake medido 14,67° raw / 17,07° asset frente a 15° nominal.
- Reparto de tris: `cuerpo` 42,6 %, `tambor` 25,4 %, `guardamanos_canon` 13,7 %, `empunadura` 13,0 %, `mira`
  4,2 %, `inserto` 1,1 %. Quedan 1.136 tris de margen (18,9 %) bajo 6.000.
- Armazón: 131,8 × 112,2 × 32,0 mm. Su alto (112,2 mm = 80,8 % del total) incluye el lomo metálico de la
  empuñadura (hasta y=26,6 mm) y el martillo; el escudo y la cuna visibles tras/bajo el tambor ocupan
  y≈66,4–127,2 mm, con el tambor alojado entre x=-75,5 y -24,5 mm.
- Tambor vs cañón: tambor Ø45,6 mm (32,8 % del alto) × 51 mm de cuerpo (19,9 % del largo; 60,8 mm con eje y
  trinquete, 23,8 %); cañón 112,0 mm en X (43,8 % del largo), 54,6 mm de alto con banda y punto de mira (39,3 %),
  26,8 mm de grosor. Relación cañón/cuerpo de tambor ≈ 2,2:1: piezas diferenciadas en diámetro, longitud y detalle.
- Biselados: 1,5–1,8 mm en volúmenes principales (banda, poste, escudo, cuna, guarda inferior del cañón);
  1,0 mm en banda ventilada y punto de mira; 0,7–0,8 mm en piezas pequeñas (placas, pestillo, martillo, gatillo,
  tornillos) para no disparar el conteo. No todas las aristas pequeñas llegan a 1 mm.
- Límite honesto: la parte superior del mango (lomo metálico de `cuerpo`, ~30 mm entre el escudo y la goma) queda
  vista; la pieza `empunadura` cumple 28,74 % pero el asidero completo en silueta es más largo. Sin inspección
  visual (prohibida por el encargo), la lectura estética no está verificada.

## Checks ejecutados

- `node tools/build-assets.mjs x-p2-rb-454`: exit 0, `kit39/x-p2-rb-454.glb 4864 tris receiver,front,grip,magazine,receiver,scope`.
- `npx tsc --noEmit`: exit 0, sin errores.
- `tools/verify-rb454-variants.ts 40000 3`: `foundRb454=3`, `distinctLateralCombos=3`, `allDifferent=true`;
  semillas 41 (poco, `front` MP412 REX, `acc:comp-vent`), 48 (poco, `front` MP412 REX, óptica `iron:hi_tres_puntos`),
  67 (épica, `front` x-rev-h, óptica + `acc:comp-vent`), todas con `receiver`/`grip`/`magazine` de `x-p2-rb-454`;
  sin excepciones, deterministas, stats finitas; envolvente 247,0–317,3 × 157,1–163,5 mm (ratio 1,57–1,94);
  escalas de piezas 0,87–1,24 dentro de rango (0,68–1,42).
- `tests/generator.test.ts`, `tests/kit.test.ts`, `tests/pack6.test.ts`, `tests/pistols.test.ts` con
  `--minWorkers=1 --maxWorkers=2`: exit 0; 4 archivos y 52 tests pasados (777 s), ejecutado tras el último build.
- `node tools/measure-rb454.mjs raw` y `asset`: cifras de las tablas.

## Riesgos y notas

- El raw se reconstruyó desde cero: las 6 piezas y 8 anclas conservan nombres y contrato, pero las coordenadas
  de anclas/sockets y las formas cambian respecto al original.
- 4.864 tris fuente dejan 1.136 de margen bajo 6.000; el GLB final tras AO queda en 6.618 (2.282 menos que el
  original).
- El conversor kit39 ya generaba dos nodos llamados `receiver` (cuerpo e inserto); se mantiene igual que antes.
- El medidor mide el ángulo de empuñadura por centros de vértices externos (|z| > 8 mm), umbral fijo que tras la
  escala ×1,08 del asset da 17,07° en vez de 14,67° del raw; es una aproximación para comparar antes/después, no
  el rake nominal del generador (15°).
- El punto de mira y la varilla extractora se retranquearon de la boca para que el socket `muzzle` del conversor
  mida solo el cañón (Ø0,0221 m); antes el punto de mira entraba en la banda de 3 % y daba Ø0,052 m.
- No había `tests/armas-geo.test.ts`; se usaron los tests existentes de generador/armas.
- `raw/pack19_kermet/` quedó sin tocar y fuera de los commits.
