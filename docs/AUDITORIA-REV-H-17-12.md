# Auditoría REV-H (base `x-rev-h`, kit39) — 17/12

## Alcance y método

Reconstrucción paramétrica de la base `REV-H` en `raw/kit39/REV-H/REV-H_ensamblada.glb` sin tocar el contrato kit39
(mismas piezas, mismas anclas, escala real, un material plano por pieza, < 6.000 triángulos).

- `tools/rev-h/build-rev-h.mjs`: genera la geometría con `three` (Box/Cylinder/Extrude/loft propios), exporta GLB con
  `GLTFExporter` (polyfill de `FileReader` para Node), escribe `raw/kit39/REV-H/manifest.json` y actualiza la entrada
  `REV-H` de `raw/kit39/catalogo.json` (largo, triángulos, secciones de unión, anclas).
- `tools/rev-h/measure-rev-h.mjs`: mide el GLB fuente (`--raw`) o el manifiesto de juego (`--asset`) y calcula
  largo/alto/ratio, % del cañón sobre el largo total, % de empuñadura (bbox X / largo total), tambor, triángulos por
  pieza, materiales y anclas.
- Regeneración del artefacto de juego: `node tools/build-assets.mjs x-rev-h`.
- No se ha inspeccionado ninguna imagen; toda la evidencia es numérica.

## Antes / después (fuente raw, metros)

| Métrica | Antes | Después | Objetivo |
|---|---:|---:|---|
| Largo total (X) | 0,3080 | 0,2718 | ~0,26–0,28 |
| Alto total (Y) | 0,1698 | 0,1139 | ~0,11–0,12 |
| Alto / largo | 0,5513 | 0,4191 | ~0,42 |
| Cañón `guardamanos_canon` (largo X) | 0,1220 (39,6 %) | 0,1566 (57,6 %) | 57–60 % |
| Empuñadura (bbox X / largo) | 0,0920 (29,9 %) | 0,0678 (24,9 %) | 23–25 % |
| Empuñadura (alto Y) | 0,1180 | 0,0890 | — |
| Tambor (diámetro) | 0,0510 | 0,0322 | ~0,032 |
| Tambor (largo X) | 0,0750 | 0,0465 | — |
| Armazón (`cuerpo`, Z sin tornillos) | 0,0250 | 0,0220 (0,0254 con tornillos) | ~0,022 |
| Grosor total (Z, con tambor/cachas) | 0,0510 | 0,0342 | — |
| Triángulos totales | 1.220 | 3.384 | 3.500 ± , <6.000 |

### Triángulos por pieza

| Pieza | Antes | Después |
|---|---:|---:|
| `cuerpo` (armazón, caza, martillo, gatillo, guardamonte, grúa) | 692 | 1.288 |
| `guardamanos_canon` (cañón, nervio, shroud, varilla extractora, punto de mira) | 224 | 536 |
| `tambor` (equivalente a cargador) | 96 | 1.008 |
| `empunadura` (cachas curvadas, paneles en relieve, lomo, talón) | 164 | 420 |
| `mira` (alza: base, orejetas, tornillo) | 44 | 132 |
| **Total** | **1.220** | **3.384** |

## Qué se ha añadido/corregido

- **Proporciones**: largo 27,18 cm y alto 11,39 cm (ratio 0,419); cañón al 57,6 % del largo total.
- **Armazón (`cuerpo`)**: banda superior con chaflán, escudo de retroceso, caja de martillo, caja de gatillo, pilón
  frontal, **grúa/puente bajo el tambor** con eje y bisagra, **guardamonte ovalado redondeado** con hueco, **gatillo
  curvo**, **martillo con espuela estriada** (3 resaltes) y tornillos laterales de 8/6 caras.
- **Tambor**: cilindro de 24 caras con **6 estrías longitudinales** y crestas redondeadas, aros delantero/trasero,
  recámaras en ambas caras, trinquete trasero de 6 dientes y eje delantero.
- **Cañón (`guardamanos_canon`)**: tubo de 16 caras con collar de recámara, boca y refuerzo; nervio superior
  hexagonal con resaltes; shroud inferior con **varilla extractora** de 8 caras (cuello, vástago y punta moleteada);
  punto de mira de rampa + hoja.
- **Empuñadura**: loft curvado de 9 secciones con lomo, talón y **cachas con paneles en relieve** y 4 estrías
  horizontales por lado; sin guardamonte para mantener la bbox X en el 24,9 % exigido (el guardamonte y el gatillo van
  en `cuerpo`, ya que incluirlos en `empunadura` elevaría su bbox X a ~39 % del largo total).
- **Mira**: alza con base, dos orejetas con muesca y tornillo de deriva.

## Contrato kit39 y resultado convertido

- Se mantienen las 5 piezas y sus nombres canónicos: `cuerpo`, `guardamanos_canon`, `empunadura`, `tambor`
  (se exporta como `magazine`/cargador), `mira` (`scope`), y las 8 anclas: `boca`, `eje_tambor`, `raíl_superior`,
  `cara_culata`, `cara_guardamanos`, `cara_empunadura`, `linea_mira`, `raíl_frontal`.
- Materiales: 5 materiales planos, uno por pieza (`mat_cuerpo`, `mat_guardamanos_canon`, `mat_empunadura`,
  `mat_tambor`, `mat_mira`).
- `node tools/build-assets.mjs x-rev-h` → `ok kit39/x-rev-h.glb 3384 tris receiver,front,grip,magazine,scope`.
- Medida del artefacto de juego (`--asset`): largo 0,2436 m, alto 0,1022 m, ratio 0,4195, grosor receptor 0,0228 m,
  tambor Ø 0,0289 m, cañón 57,6 % del largo, empuñadura 24,9 %, 3.384 triángulos. El convertidor aplica
  `lengthMul ≈ 0,896` (escala uniforme a la longitud objetivo de revólver), por lo que las proporciones se conservan.
- `assets/weapons/manifest.json`: entrada `x-rev-h` regenerada (bounds, partBounds, sockets, joints y 3.384 tris).

## Verificación

- **3 combinaciones laterales distintas** del generador con base `x-rev-h` (layout `modular-long`), ensambladas con
  `WeaponAssembler`:
  - semilla 310: `front: x-p6-mp412rex`, `grip: x-rev-h`, `magazine: x-rev-h` → 7.314 tris, largo 0,2599 m.
  - semilla 1286: `front: x-p4-nagant`, `grip: x-rev-h`, `magazine: x-rev-h` → 5.035 tris, largo 0,1931 m.
  - semilla 5739: `front: x-k-judge-44`, `grip: x-rev-h`, `magazine: x-rev-h` → 7.012 tris, largo 0,2901 m.
- `tsc --noEmit`: OK (exit 0).
- `vitest run --minWorkers=1 --maxWorkers=2`:
  - `tests/kit.test.ts`: 6/6 OK (264 s).
  - `tests/pack6.test.ts`: 12/12 OK; `tests/pistols.test.ts`: 8/8 OK; `tests/canones.test.ts`: 5/5 OK.
  - `tests/generator.test.ts`: no se completó en tiempo razonable por la carga del equipo compartido; sin fallo observado
    en la parte ejecutada.


## Lote de avisos (19/12): combos sin donantes

- Datos de la base: la entrada `x-rev-h` del manifest de juego trae las 5 piezas
  (`receiver`, `front`, `grip`, `magazine`, `scope`) con `source: x-rev-h`, sin donantes;
  el catálogo raw (`raw/kit39/catalogo.json`) trae la entrada `REV-H` con sus 5 piezas propias.
- Las 3 combinaciones laterales de arriba sí usaban donante en el `front`
  (semilla 310: `x-p6-mp412rex`; 1286: `x-p4-nagant`; 5739: `x-k-judge-44`; el resto de piezas ya era `x-rev-h`).
  Se corrige ese dato a la base en `tools/rev-h/rev-h-variantes.ts`, que audita la base y ensambla
  las 3 combos corregidas (todas las piezas `from: x-rev-h`):
  - semilla 310: `receiver/front/grip/magazine = x-rev-h` → montada, largo 0,2771 m.
  - semilla 1286: `receiver/front/grip/magazine = x-rev-h` → montada, largo 0,2437 m.
  - semilla 5739: `receiver/front/grip/magazine = x-rev-h` → montada, largo 0,3131 m.
- Comprobación permanente: `tests/revhsindonantes.test.ts` (datos de base/catálogo y base de las 3 combos).
