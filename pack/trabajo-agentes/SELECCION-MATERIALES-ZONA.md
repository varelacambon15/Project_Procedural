# Selección de materiales — zona industrial/técnica sci-fi (lote 01)

Documento operativo derivado de `PIPELINE-MATERIALES.md`. Convierte el informe en un lote implementable de 12 materiales.
**Estado: [PROPUESTA] de selección TÉCNICA provisional; actualización 15/12: veredicto del director en §9** (11 aceptados como base, M04 rechazado y pendiente de elegir entre 3 alternativas, §8). No se ha abierto ninguna imagen ni descargado ningún asset:
los candidatos están elegidos por ID, etiquetas de catálogo, mapas disponibles, tamaño de escaneo y licencia. El aspecto
visual de todos ellos queda pendiente de hoja de contactos y A/B en motor.

Leyenda: **[V]** leído en fuente (API o página, HTTP 200); **[NV]** no verificado; **[PROPUESTA]** decisión de este documento.
Fuentes: API de Poly Haven (`api.polyhaven.com/assets`, `/info/<id>`, `/files/<id>`) y de ambientCG (`/api/v2/full_json`), fichas
`polyhaven.com/a/<id>` y `ambientcg.com/a/<id>` (ambas 200 [V] salvo donde se indique).

---

## 1. Lote de 12 materiales

Convención de mapas: **albedo** (BC7, sRGB) + **normal** (BC5, lineal, convención OpenGL Y+; se usa `nor_gl`/`NormalGL`) + **orm** (BC7, lineal: R=AO, G=Roughness, B=Metalness).
En Poly Haven el mapa `arm` ya viene empaquetado como AO/Rough/Metal [V: nombre y existencia por API]; en ambientCG se empaqueta al vuelo (ver §3 y §4).
Densidad = resolución ÷ `tile_m`; el tamaño de escaneo viene de `dimensions` del API de Poly Haven (mm→m) y del texto «Dimensions» de la ficha ambientCG cuando existe.

| ID | Uso en la zona | Candidato (fuente · ID · ficha) | Mapas origen → 3 mapas | Res | Tiling provisional / densidad [PROPUESTA] | Licencia [V] |
|---|---|---|---|---|---|---|
| `M01_suelo_hormigon` | Suelo principal de naves, pasillos y rampas | Poly Haven `hangar_concrete_floor` — <https://polyhaven.com/a/hangar_concrete_floor> | `diff` + `arm` + `nor_gl` (2K JPG) → directo | **2048** | `tile_m` 4,0 (escaneo 2,0 m, ×2×2) → **512 px/m** | CC0 · [PH](https://polyhaven.com/license) |
| `M02_pared_hormigon` | Paredes estructurales, pilares, muros de sala técnica | Poly Haven `concrete_wall_008` — <https://polyhaven.com/a/concrete_wall_008> | `diff` + `arm` + `nor_gl` (1K JPG) → directo | 1024 | 2,0 m (escaneo 2,71 m) → 512 px/m | CC0 · [PH](https://polyhaven.com/license) |
| `M03_techo_panel_metal` | Techo de paneles metálicos, registros, tapas | Poly Haven `metal_plate` — <https://polyhaven.com/a/metal_plate> | `diff` + `arm` + `nor_gl` (1K JPG) → directo | 1024 | 1,0 m (escaneo 0,5 m, ×2×2) → 1024 px/m | CC0 · [PH](https://polyhaven.com/license) |
| `M04_metal_pintado` | Paneles, puertas, taquillas, tuberías pintadas (neutro) | **Rechazado en hoja de contactos, pendiente de elegir entre 3 alternativas (§8)**. Antiguo candidato: ambientCG `PaintedMetal004` — <https://ambientcg.com/a/PaintedMetal004> (rojo intenso) | ZIP 1K-JPG: color, normal, roughness, metalness (+ opacity/disp. ignorados) → ORM con AO=255 | 1024 | 2,0 m → 512 px/m (físico [NV]) | CC0 · [aCG](https://docs.ambientcg.com/license/) |
| `M05_chapa_corrugada` | Cerramientos, contenedores, conductos, fondo de pared | ambientCG `CorrugatedSteel005` — <https://ambientcg.com/a/CorrugatedSteel005> | ZIP 1K-JPG: color, normal, roughness, ambient-occlusion, metalness → ORM completo | 1024 | 1,0 m → 1024 px/m (físico [NV]; calibrar paso de corrugación) | CC0 · [aCG](https://docs.ambientcg.com/license/) |
| `M06_hormigon_liso` | Salas técnicas, forjados, zócalos, bancadas | ambientCG `Concrete034` — <https://ambientcg.com/a/Concrete034> | ZIP 1K-JPG: color, normal, roughness → ORM con AO=255, metal=0 | 1024 | 2,0 × 1,0 m (aspecto real 1,1 × 0,55 m) → 512 px/m | CC0 · [aCG](https://docs.ambientcg.com/license/) |
| `M07_oxido` | Bordes de chapa, tuberías viejas, marcos, rejillas de ventilación | Poly Haven `rust_coarse_01` — <https://polyhaven.com/a/rust_coarse_01> | `diff` + `arm` + `nor_gl` (1K JPG) → directo | 1024 | 2,0 m (escaneo 2,2 m) → 512 px/m | CC0 · [PH](https://polyhaven.com/license) |
| `M08_rejilla` | Rejillas de suelo/ventilación, pasarelas, trampillas | Poly Haven `metal_grate_rusty` — <https://polyhaven.com/a/metal_grate_rusty> | `diff` + `arm` + `nor_gl` (1K JPG) → directo | 1024 | 1,0 m (escaneo 0,5 m, ×2×2) → 1024 px/m | CC0 · [PH](https://polyhaven.com/license) |
| `M09_goma` | Cables y fundas (sobre geometría de tubo), juntas, topes, suelos de goma | ambientCG `Rubber001` — <https://ambientcg.com/a/Rubber001> | ZIP 1K-JPG: color, normal, roughness → ORM con AO=255, metal=0 | 1024 | 0,75 m (tamaño real 0,75 × 0,75 m) → 1365 px/m | CC0 · [aCG](https://docs.ambientcg.com/license/) |
| `M10_madera` | Cajas, palés, tableros, bancos de trabajo, puertas de almacén | Poly Haven `wood_planks` — <https://polyhaven.com/a/wood_planks> | `diff` + `arm` + `nor_gl` (1K JPG) → directo | 1024 | 1,5 m (escaneo 1,5 m) → 683 px/m | CC0 · [PH](https://polyhaven.com/license) |
| `M11_prop_metal_cepillado` | Carcasas de máquinas, paneles de control, barandillas | ambientCG `Metal009` — <https://ambientcg.com/a/Metal009> | ZIP 1K-JPG: color, normal, roughness, metalness → ORM con AO=255 | 1024 | 1,0 m → 1024 px/m (físico [NV]) | CC0 · [aCG](https://docs.ambientcg.com/license/) |
| `M12_prop_plastico` | Carcasas, cajas de herramientas, botoneras, contenedores | ambientCG `Plastic001` — <https://ambientcg.com/a/Plastic001> | ZIP 1K-JPG: color, normal, roughness → ORM con AO=255, metal=0 | 1024 | 1,0 m → 1024 px/m (físico [NV]) | CC0 · [aCG](https://docs.ambientcg.com/license/) |

Notas de la tabla:

- **Cable**: no hay material de cable en ambientCG (`q=cable` → 0 resultados [V]) y el informe ya lo descartó; el cable es **geometría de tubo + `M09_goma`** [PROPUESTA]. No se añade un 13.º material.
- **Licencias**: Poly Haven `license` (200 [V]) y ambientCG FAQ (`ambientcg.com/view?type=Info`, 200 [V], «All assets are released under the Creative Commons CC0 license… even in commercial circumstances») y `https://docs.ambientcg.com/license/` (200 [V]: «All ambientCG assets are provided under the Creative Commons CC0 1.0 Universal License»). Los 12 candidatos son CC0; **ninguno con licencia dudosa**. No se usan en este lote Share Textures, CG Bookcase, FreePBR ni 3DTextures (en 3DTextures no se verificó ningún ID concreto; queda como recambio opcional de óxido/grunge).
- **Tamaño de escaneo**: Poly Haven lo da por API [V]; de ambientCG solo lo publican en ficha `Rubber001` (0,75 × 0,75 m) y `Concrete034` (1,1 m × 55 cm) [V]; para `PaintedMetal004`, `CorrugatedSteel005`, `Metal009` y `Plastic001` la ficha no muestra dimensiones accesibles → **[NV]** y `tile_m` es provisional.
- **M01 a 2048 es un desvío consciente** respecto al Paso 3 del informe (12 × 1024 = 48 MiB): +12 MiB para que el suelo, que se mira de cerca y en ángulo rasante, cubra 4 m a 512 px/m con menos repetición. Si el director prefiere ceñirse a 48 MiB, M01 baja a 1024 con `tile_m` 2,0 m (misma densidad, 4 MiB).
- **Mapas sintéticos**: `M04`, `M06`, `M09`, `M11`, `M12` usan ZIP de ambientCG sin mapa AO (y `M06`, `M09`, `M12` sin metalness), así que el ORM se completa con AO=255 y/o metal=0 [V: lista `maps` del API]. Para `M06`, si se quiere AO, puede derivarse de `Displacement` en la receta [PROPUESTA].
- **Alternativas en catálogo** (ID existente confirmado por API; ficha no abierta → [NV]): M01 `smooth_concrete_floor`, `concrete_floor_worn_001`; M02 `concrete_wall_003`; M03 `metal_plate_02`, `MetalPlates006`; M04 `painted_metal_shutter`, `blue_metal_plate`; M05 `corrugated_iron_02`; M06 `precast_concrete_wall`; M07 `Rust004`, `rusty_metal_02`; M08 `MetalWalkway014`; M09 `rubber_tiles`, `Rubber004`; M10 `weathered_planks`; M11 `Metal032`. Todas son también CC0.

### 1.1 Hoja de contactos pendiente (no hecha: no se abren imágenes)

Al pasar a revisión visual, orden recomendado de mirada (y motivo): M01 (repetición del suelo), M05 (paso de corrugación),
M08 (tamaño de celda), M04 (si el rojo encaja como acento o cansa), M09 (si el patrón de loseta de gimnasio se nota en cables),
M02/M06 (que no se parezcan entre sí), M10 (madera clara frente a paleta industrial), M03 (escala de remaches), M07, M11, M12.

---

## 2. Presupuesto de memoria (mapas empaquetados, mipmaps incluidos)

Aritmética: BC7 y BC5 = 16 B por bloque 4×4 = 1 B/px; mips completos ×4/3. Un mapa a 1024 = 1,33 MiB; a 2048 = 5,33 MiB.
Material a 1024 con 3 mapas = **4,0 MiB**; a 2048 = **16,0 MiB**.

| ID | Res | Mapas | Formato GPU (albedo / normal / orm) | MiB |
|---|---|---|---|---:|
| M01_suelo_hormigon | 2048 | 3 | BC7 / BC5 / BC7 | 16,00 |
| M02_pared_hormigon | 1024 | 3 | BC7 / BC5 / BC7 | 4,00 |
| M03_techo_panel_metal | 1024 | 3 | BC7 / BC5 / BC7 | 4,00 |
| M04_metal_pintado | 1024 | 3 | BC7 / BC5 / BC7 | 4,00 |
| M05_chapa_corrugada | 1024 | 3 | BC7 / BC5 / BC7 | 4,00 |
| M06_hormigon_liso | 1024 | 3 | BC7 / BC5 / BC7 | 4,00 |
| M07_oxido | 1024 | 3 | BC7 / BC5 / BC7 | 4,00 |
| M08_rejilla | 1024 | 3 | BC7 / BC5 / BC7 | 4,00 |
| M09_goma | 1024 | 3 | BC7 / BC5 / BC7 | 4,00 |
| M10_madera | 1024 | 3 | BC7 / BC5 / BC7 | 4,00 |
| M11_prop_metal_cepillado | 1024 | 3 | BC7 / BC5 / BC7 | 4,00 |
| M12_prop_plastico | 1024 | 3 | BC7 / BC5 / BC7 | 4,00 |
| **TOTAL** | | **36 mapas** | | **60,00 MiB** |

- Objetivo 384 MiB: **324 MiB libres** (lote = 15,6 % del objetivo). Tope 512 MiB: **452 MiB libres** (11,7 %).
- Queda margen de sobra para trim sheets, calcomanías, HDRI y resto (bloques del informe: 150–220 MB totales con holgura).
- **Orden de bajada a 512 si hiciera falta** (cada material 1024→512 ahorra 3 MiB; M01 2048→1024 ahorra 12 MiB, 2048→512 ahorra 15 MiB):
  1. M12_prop_plastico · 2. M11_prop_metal_cepillado · 3. M09_goma · 4. M10_madera · 5. M08_rejilla · 6. M04_metal_pintado · 7. M03_techo_panel_metal · 8. M07_oxido · 9. M05_chapa_corrugada · 10. M06_hormigon_liso · 11. M02_pared_hormigon · 12. M01 (último: es el héroe).
  Con los 11 de 1024 a 512 el lote queda en 27 MiB; todo a 512 (M01 incluido), 12 MiB. Hoy no hace falta: la restricción real es no pasar de 12 materiales distintos.
- Coste de descarga inicial del lote (solo fuentes): ≈ 8,7 MB (M01 2K JPG ×3) + ≈ 11,1 MB (5 sets PH 1K JPG) + ≈ 37,9 MB (6 ZIP ambientCG 1K-JPG: 8,5 + 5,9 + 8,4 + 4,8 + 6,6 + 3,7) → **≈ 57,7 MB** de fuentes [V: tamaños de `/files` y campo `size` del API]. Los KTX2 finales son los que cuentan para el límite de descarga del informe (≤80 MB); el pipeline puede borrar fuentes tras convertir.

---

## 3. Receta offline de realismo estilizado (operaciones automatizables)

Un solo script determinista (misma entrada + versión + semilla derivada del ID → mismo hash), parámetros por material en un JSON
aparte. Los valores numéricos son **[PROPUESTA] puntos de partida a barrer**, no parámetros visuales probados: ninguno se ha visto aplicado.

| # | Operación | Cómo (automatizable) | Revisión humana |
|---|---|---|---|
| R0 | Entrada | Descargar solo 1K (M01 2K). Descomprimir. Convertir a PNG 8 bit: `albedo` en sRGB; `normal`, `roughness`, `metalness`, `ao` en lineal. Comprobar dimensiones y que `normal` es OpenGL (Y+): si el set trae GL y DX, usar GL. | — |
| R1 | Reescalado | Lanczos a 1024 (M01 a 2048). Normal: renormalizar tras reescalar (`v = 2c−1; v/‖v‖; c = v/2+0,5`). Descartar displacement y opacity salvo AO derivado. | — |
| R2 | Reducir ruido | Albedo: bilateral suave o `lerp(gauss(σ=1,5 px), albedo, k)` con `k≈0,65–0,8` (empezar en 0,8 en hormigón para no borrar grano; 0,65 en metal). Normal: sin desenfoque; opcional mediana 3×3 solo si hay píxeles aislados. Roughness: mediana 3×3. | Grano del hormigón y del óxido: que no quede «plástico». |
| R3 | Desgaste y suciedad por curvatura | Curvatura falsa: `c = normal − blur(normal, σ≈6 px)`. `wear = clamp(c − u, 0, 1) · ruido_baja_frec(4–6 celdas, semilla=ID)`. Suciedad: `d = (1 − AO) · ruido_baja_frec(σ≈8 celdas)` (si no hay AO, `d = 0`). Aplicar: `albedo' = albedo·(1 − 0,35·d) + wear·0,35·(color_desgaste − albedo)`; `rough' = lerp(rough, 0,25, 0,7·wear)` y luego `lerp(rough', 0,95, 0,5·d)`; `ao' = ao·(1 − 0,3·d)`. `color_desgaste`: acero desnudo ≈ #8A8F96 en chapa/metal/rejilla, blanco hueso en hormigón liso, claro en pintado. El metalness no se toca (no hay máscara de metal desnudo). | Que el desgaste se lea en bordes/juntas y no como manchas; que el óxido no se coma M05/M04 enteros. |
| R4 | Paleta de zona | Tres familias: gris industrial frío (base), acento cálido (rojo/óxido), acento frío (cian). Operación sobre albedo: saturación ×0,85; S-curve suave de contraste alrededor de la luminancia media (pendiente ≈1,08); tinte por material como matriz 3×3 hacia el swatch de su familia conservando luminancia. Opcional: LUT 3D 16³/32³ (`.cube`) para aplicar el mismo mapeo a todo el lote. No tocar normal ni ORM. | Aprobación del director: armonía de los 12 juntos y que M02/M06 y M04/M05/M07 se distingan. |
| R5 | Simplificar detalle fino | Separar banda alta y atenuarla: `albedo ← blur(albedo, σ≈2 px) + 0,6·(albedo − blur)`; `normal ← normalize(blur(n, σ≈2 px) + 0,7·(n − blur))` (mantiene formas grandes: remaches, juntas, arañazos grandes; reduce grano de 1–2 px). | Comparar A/B a 1080p a 1–2 m: sin aspecto lavado; si se pierde relieve, subir a 0,8–0,9. |
| R6 | Empaquetar ORM y validar | `R=AO` (255 si no hay), `G=Roughness`, `B=Metalness` (0 si no hay). Comprobar: 1024²/2048², rango 0–255, normal con B>0,5 y módulo ≈1, luminancia media del albedo dentro de ±20 % del original. Generar hoja de contactos PNG 4×3 (original | estilizado, con vista 2×2 tiles). | La hoja la mira una persona; el script solo la produce. |
| R7 | KTX2 | `ktx create` por mapa: albedo sRGB → UASTC → BC7; ORM lineal → UASTC → BC7; normal lineal en **2 canales (RG)** → UASTC → BC5, con mips. Verificar con `ktx info` y `KTX2Loader.detectSupport` en la RX 580. Flags exactos (`--zcmp`, `--genmipmap`, selección de canales) **no verificados en esta pasada → [NV]**: leer `ktx create --help` antes de fijar el comando. | — |

Qué **no** es automatizable: la aprobación del style look. Tras la primera pasada se ajustan solo parámetros (`k`, `0,35/0,7/0,95`,
pendiente de contraste, `0,6/0,7`), no se rehacen materiales. Si dos materiales convergen en el mismo aspecto, separar primero por
`k` y color de desgaste, no por receta distinta.

---

## 4. Manifiesto propuesto (JSON para el agente de descarga/conversión)

Rutas relativas a la raíz del proyecto. `src` = descarga directa; `orm_rule` dice al conversor cómo construir el ORM cuando no viene empaquetado.

```json
{
  "manifest_version": "1.0",
  "batch": "zona-industrial-01",
  "date": "2026-12-15",
  "status": "[PROPUESTA] seleccion tecnica provisional; pendiente hoja de contactos visual",
  "conventions": {
    "dst_root": "assets/textures/mat",
    "file_pattern": "{id}/{id}_{map}.ktx2",
    "maps": ["albedo", "normal", "orm"],
    "src_cache": "work/mat-src/{provider}/{asset}/",
    "work_dir": "work/mat-work/{id}/",
    "color_space": {"albedo": "srgb", "normal": "linear", "orm": "linear"},
    "gpu_format": {"albedo": "BC7", "normal": "BC5", "orm": "BC7"},
    "ktx2_encode": "UASTC; normal en 2 canales RG para transcodificar a BC5; confirmar flags con ktx create --help [NV]",
    "normal_convention": "OpenGL (Y+)",
    "orm": "R=AO, G=Roughness, B=Metalness (1.0 = 255)",
    "licenses": {"polyhaven": "CC0-1.0 https://polyhaven.com/license", "ambientcg": "CC0-1.0 https://docs.ambientcg.com/license/"}
  },
  "materials": [
    {"id": "M01_suelo_hormigon", "use": "suelo principal de naves, pasillos y rampas", "provider": "polyhaven", "asset": "hangar_concrete_floor", "page": "https://polyhaven.com/a/hangar_concrete_floor", "license": "CC0-1.0", "src_res": "2k", "out_res": 2048, "tile_m": [4.0, 4.0], "px_per_m": 512,
     "src": {"albedo": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/hangar_concrete_floor/hangar_concrete_floor_diff_2k.jpg", "normal": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/hangar_concrete_floor/hangar_concrete_floor_nor_gl_2k.jpg", "orm": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/hangar_concrete_floor/hangar_concrete_floor_arm_2k.jpg"}, "orm_rule": "directo (arm)"},
    {"id": "M02_pared_hormigon", "use": "paredes estructurales, pilares, muros de sala tecnica", "provider": "polyhaven", "asset": "concrete_wall_008", "page": "https://polyhaven.com/a/concrete_wall_008", "license": "CC0-1.0", "src_res": "1k", "out_res": 1024, "tile_m": [2.0, 2.0], "px_per_m": 512,
     "src": {"albedo": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_wall_008/concrete_wall_008_diff_1k.jpg", "normal": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_wall_008/concrete_wall_008_nor_gl_1k.jpg", "orm": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_wall_008/concrete_wall_008_arm_1k.jpg"}, "orm_rule": "directo (arm)"},
    {"id": "M03_techo_panel_metal", "use": "techo de paneles metalicos, registros, tapas", "provider": "polyhaven", "asset": "metal_plate", "page": "https://polyhaven.com/a/metal_plate", "license": "CC0-1.0", "src_res": "1k", "out_res": 1024, "tile_m": [1.0, 1.0], "px_per_m": 1024,
     "src": {"albedo": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_plate/metal_plate_diff_1k.jpg", "normal": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_plate/metal_plate_nor_gl_1k.jpg", "orm": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_plate/metal_plate_arm_1k.jpg"}, "orm_rule": "directo (arm)"},
    {"id": "M04_metal_pintado", "use": "paneles, puertas, taquillas, tuberias pintadas (neutro)", "status": "RECHAZADO en hoja de contactos (rojo intenso); pendiente de elegir entre alternativas de la seccion 8 (PaintedMetal014 / PaintedMetal012 / PaintedMetal006); descarga deshabilitada hasta veredicto", "provider": "ambientcg", "asset": "PaintedMetal004", "page": "https://ambientcg.com/a/PaintedMetal004", "license": "CC0-1.0", "src_res": "1K-JPG", "out_res": 1024, "tile_m": [2.0, 2.0], "px_per_m": 512,
     "src": {"zip": "https://ambientcg.com/get?file=PaintedMetal004_1K-JPG.zip"}, "src_maps": {"albedo": "*_Color.jpg", "normal": "*_NormalGL.jpg", "roughness": "*_Roughness.jpg", "metalness": "*_Metalness.jpg", "ao": null}, "orm_rule": "R=255; G=Roughness; B=Metalness"},
    {"id": "M05_chapa_corrugada", "use": "cerramientos, contenedores, conductos, fondo de pared", "provider": "ambientcg", "asset": "CorrugatedSteel005", "page": "https://ambientcg.com/a/CorrugatedSteel005", "license": "CC0-1.0", "src_res": "1K-JPG", "out_res": 1024, "tile_m": [1.0, 1.0], "px_per_m": 1024,
     "src": {"zip": "https://ambientcg.com/get?file=CorrugatedSteel005_1K-JPG.zip"}, "src_maps": {"albedo": "*_Color.jpg", "normal": "*_NormalGL.jpg", "roughness": "*_Roughness.jpg", "metalness": "*_Metalness.jpg", "ao": "*_AmbientOcclusion.jpg"}, "orm_rule": "R=AO; G=Roughness; B=Metalness"},
    {"id": "M06_hormigon_liso", "use": "salas tecnicas, forjados, zocalos, bancadas", "provider": "ambientcg", "asset": "Concrete034", "page": "https://ambientcg.com/a/Concrete034", "license": "CC0-1.0", "src_res": "1K-JPG", "out_res": 1024, "tile_m": [2.0, 1.0], "px_per_m": 512,
     "src": {"zip": "https://ambientcg.com/get?file=Concrete034_1K-JPG.zip"}, "src_maps": {"albedo": "*_Color.jpg", "normal": "*_NormalGL.jpg", "roughness": "*_Roughness.jpg", "metalness": null, "ao": null, "displacement": "*_Displacement.jpg"}, "orm_rule": "R=255 (o AO derivado de Displacement); G=Roughness; B=0"},
    {"id": "M07_oxido", "use": "bordes de chapa, tuberias viejas, marcos, rejillas de ventilacion", "provider": "polyhaven", "asset": "rust_coarse_01", "page": "https://polyhaven.com/a/rust_coarse_01", "license": "CC0-1.0", "src_res": "1k", "out_res": 1024, "tile_m": [2.0, 2.0], "px_per_m": 512,
     "src": {"albedo": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rust_coarse_01/rust_coarse_01_diff_1k.jpg", "normal": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rust_coarse_01/rust_coarse_01_nor_gl_1k.jpg", "orm": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rust_coarse_01/rust_coarse_01_arm_1k.jpg"}, "orm_rule": "directo (arm)"},
    {"id": "M08_rejilla", "use": "rejillas de suelo y ventilacion, pasarelas, trampillas", "provider": "polyhaven", "asset": "metal_grate_rusty", "page": "https://polyhaven.com/a/metal_grate_rusty", "license": "CC0-1.0", "src_res": "1k", "out_res": 1024, "tile_m": [1.0, 1.0], "px_per_m": 1024,
     "src": {"albedo": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_grate_rusty/metal_grate_rusty_diff_1k.jpg", "normal": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_grate_rusty/metal_grate_rusty_nor_gl_1k.jpg", "orm": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_grate_rusty/metal_grate_rusty_arm_1k.jpg"}, "orm_rule": "directo (arm)"},
    {"id": "M09_goma", "use": "cables y fundas sobre geometria de tubo, juntas, topes, suelos de goma", "provider": "ambientcg", "asset": "Rubber001", "page": "https://ambientcg.com/a/Rubber001", "license": "CC0-1.0", "src_res": "1K-JPG", "out_res": 1024, "tile_m": [0.75, 0.75], "px_per_m": 1365,
     "src": {"zip": "https://ambientcg.com/get?file=Rubber001_1K-JPG.zip"}, "src_maps": {"albedo": "*_Color.jpg", "normal": "*_NormalGL.jpg", "roughness": "*_Roughness.jpg", "metalness": null, "ao": null}, "orm_rule": "R=255; G=Roughness; B=0"},
    {"id": "M10_madera", "use": "cajas, pales, tableros, bancos de trabajo, puertas de almacen", "provider": "polyhaven", "asset": "wood_planks", "page": "https://polyhaven.com/a/wood_planks", "license": "CC0-1.0", "src_res": "1k", "out_res": 1024, "tile_m": [1.5, 1.5], "px_per_m": 683,
     "src": {"albedo": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/wood_planks/wood_planks_diff_1k.jpg", "normal": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/wood_planks/wood_planks_nor_gl_1k.jpg", "orm": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/wood_planks/wood_planks_arm_1k.jpg"}, "orm_rule": "directo (arm)"},
    {"id": "M11_prop_metal_cepillado", "use": "carcasas de maquinas, paneles de control, barandillas", "provider": "ambientcg", "asset": "Metal009", "page": "https://ambientcg.com/a/Metal009", "license": "CC0-1.0", "src_res": "1K-JPG", "out_res": 1024, "tile_m": [1.0, 1.0], "px_per_m": 1024,
     "src": {"zip": "https://ambientcg.com/get?file=Metal009_1K-JPG.zip"}, "src_maps": {"albedo": "*_Color.jpg", "normal": "*_NormalGL.jpg", "roughness": "*_Roughness.jpg", "metalness": "*_Metalness.jpg", "ao": null}, "orm_rule": "R=255; G=Roughness; B=Metalness"},
    {"id": "M12_prop_plastico", "use": "carcasas, cajas de herramientas, botoneras, contenedores", "provider": "ambientcg", "asset": "Plastic001", "page": "https://ambientcg.com/a/Plastic001", "license": "CC0-1.0", "src_res": "1K-JPG", "out_res": 1024, "tile_m": [1.0, 1.0], "px_per_m": 1024,
     "src": {"zip": "https://ambientcg.com/get?file=Plastic001_1K-JPG.zip"}, "src_maps": {"albedo": "*_Color.jpg", "normal": "*_NormalGL.jpg", "roughness": "*_Roughness.jpg", "metalness": null, "ao": null}, "orm_rule": "R=255; G=Roughness; B=0"}
  ]
}
```

Notas para el agente conversor: (a) los nombres internos de los ZIP de ambientCG (`*_Color.jpg`, `*_NormalGL.jpg`, etc.) siguen la convención de la casa pero **no se ha abierto ningún ZIP → [NV]**; resolver por patrón y fallar ruidosamente si no aparece un mapa obligatorio; (b) las URLs de Poly Haven son las devueltas por `api.polyhaven.com/files/<id>` (ruta directa `dl.polyhaven.org`, sin firmar) [V]; (c) si un `src` no responde, no sustituir por otro asset sin actualizar el manifiesto.

---

## 5. Plan de aceptación

**Escena comparativa (misma cámara).** Caja de pruebas común con los 12 materiales en una sola vista (suelo, paredes, techo, rejilla, chapa, props) más los 3 planos de referencia del Paso 1 del informe (pasillo, sala técnica, exterior) con cámara, FOV, iluminación y exposición idénticos entre variantes. Tres variantes: (A) baseline actual del Paso 1, (B) lote CC0 sin estilizar, (C) lote estilizado. Capturas a 1080p en calidad media en la RX 580.

**Métricas (60 s de recorrido con cámara scriptada; overlay F7 visible).**

| Métrica | Criterio de aceptación |
|---|---|
| Frame time p95 | ≤ 16,6 ms (60 fps p95); y respecto a (A): subida ≤ 0,5 ms |
| `renderer.info.render.calls` | ≤ 350 (objetivo 200); los 12 materiales no añaden > 12 draw calls en la escena de prueba |
| `renderer.info.render.triangles` | ≤ 1,2 M visibles; sin cambio por texturas |
| `renderer.info.programs` | ≤ 40 |
| Memoria de texturas | Suma del cargador = 60,00 MiB para este lote (test que falla si no cuadra con el manifiesto); objetivo global ≤ 384 MiB, tope duro 512 MiB (`renderer.info.memory.textures` como contraste) |
| VRAM total del contexto | ≤ 1,5 GB (estimación + observación en GPU-Z [NV]) |
| F7 | Muestra fps, p95, calls, tris y MB de texturas de este lote sin romper la tecla ni el HUD actual |

**Legibilidad (revisión humana sobre capturas 1080p, no solo en visor de texturas).**

1. A 2 m no se ve repetición de patrón ni ruido fotográfico; el desgaste se lee en bordes, juntas y zonas bajas.
2. Los 12 materiales se distinguen entre sí (pintado vs chapa vs óxido vs hormigón vs acero cepillado) sin mirar el nombre.
3. Contraste de rugosidad visible (zonas mates junto a brillos) y bordes/juntas más oscuros o claros que el plano.
4. Sin artefactos de bloque en normales BC5, sin bandas de color en albedo BC7, sin aspecto cel shading ni pixelado.
5. La zona parece «un mismo juego» que los otros dos planos del Paso 1; A/B contra el CC0 original muestra la estilización sin lavar el relieve ni el color.

**Qué NO debe cambiar con este lote.** Geometría de colisión y navegación; lógica de gameplay; spawns y oleadas; armas, daño y habilidades;
HUD; entrada; física; audio; tickrate; número y tipo de luces dinámicas; presupuesto de draw calls del nivel. Cambiar texturas no justifica
tocar nada de lo anterior ni añadir post-proceso. La única adición funcional permitida es mostrar los campos de F7 si faltan.

**Dudas realmente bloqueantes (no se reabren decisiones ya tomadas).**

- **B1 — Tiling de M04, M05, M11 y M12.** ambientCG no publica dimensiones accesibles de esas 4 fichas [NV]; `tile_m` debe fijarse en la revisión visual (paso de corrugación, escala de rayado del metal, tamaño de botonera) antes de hornear UVs o colocadores.
- **B2 — Escena y captura baseline del Paso 1.** Para que la aceptación A/B sea medible hace falta la escena comparativa y la captura de referencia; si no existen, el lote se puede descargar y hojear, pero no se puede aprobar con métricas.

**Red de seguridad (ya no es bloqueante).** La RX 580 (GCN 4) tiene decodificación por hardware de BC7 y BC5, así que el formato del manifiesto no está en duda. Al arrancar, `KTX2Loader.detectSupport(renderer)` debe comprobar `EXT_texture_compression_bptc` y `EXT_texture_compression_rgtc` como red de seguridad y dejar un error claro en consola si faltara alguna en el navegador o equipo concretos.

---

## 6. Riesgos y pendientes

- **Aspecto no visto (riesgo principal).** Ningún candidato está aprobado visualmente: las etiquetas del catálogo pueden no coincidir con el look deseado (`PaintedMetal004` está etiquetado «red»; `Rubber001` como suelo de gimnasio con losetas; `Plastic001` como «black/blue scratched»; `concrete_wall_008` como «outdoor»; `wood_planks` como madera cruda clara). La hoja de contactos puede descartar cualquiera; las alternativas de §1 son el primer recambio.
- **ORM sintético.** Cinco materiales llevan AO=255 y tres metal=0; el relieve depende del normal map. Aceptable para una primera zona; si se nota plano, derivar AO de displacement o buscar sets con AO.
- **Mapas ausentes o de más.** `PaintedMetal004` trae opacity (ignorar), `Concrete034`/`Rubber001`/`Metal009`/`Plastic001` traen displacement (opcional). Riesgo de que el conversor incluya un mapa no pedido: el manifiesto manda.
- **M01 a 2048.** Ahorra repetición pero rompe la cifra de 48 MiB del Paso 3; si se prefiere disciplina de presupuesto, bajar a 1024 (4 MiB) sin tocar nada más.
- **Repetición y escala.** Los escaneos de 0,5 m (M03, M08) tileados a 1 m pueden mostrar motivo repetido; los de 2–3 m con `tile_m` menor que el escaneo quedan algo comprimidos. Se decide en la revisión visual.
- **Sin candidatos con licencia dudosa.** 12/12 CC0 verificado. Riesgo de licencia solo si alguien sustituye un asset sin actualizar el manifiesto (los ZIP de ambientCG y los JPG de Poly Haven no llevan la licencia dentro; conservar este documento y los enlaces).

---

## 7. Hoja de contactos

- **PNG compuesto:** `C:\Github\Misc\galeria\materiales\contactos-zona-1.png` — 1768 × 1580 px, rejilla 4 × 3, celdas de 420 px con recorte cuadrado centrado, etiqueta con código, nombre y origen. Cada celda lleva la miniatura pública **de catálogo, sin estilizar**; no sustituye al A/B en motor.
- **Miniaturas sueltas:** `C:\Github\Misc\galeria\materiales\mini\<ID>_<nombre>.png` (12 PNG, 512 × 512 o 511 × 512, descargados con HTTP 200). Montaje con PowerShell 5.1 + System.Drawing; el PNG se comprobó por script (dimensiones y píxeles de muestra), sin abrirlo en visor.
- **Fallos:** ninguno; 12/12 miniaturas obtenidas. No se descargó ningún ZIP de material.

| Material | Miniatura (URL descargada) | Fichero en `mini/` |
|---|---|---|
| M01 | `https://cdn.polyhaven.com/asset_img/thumbs/hangar_concrete_floor.png?width=512&height=512` | `M01_suelo_hormigon.png` |
| M02 | `https://cdn.polyhaven.com/asset_img/thumbs/concrete_wall_008.png?width=512&height=512` | `M02_pared_hormigon.png` |
| M03 | `https://cdn.polyhaven.com/asset_img/thumbs/metal_plate.png?width=512&height=512` | `M03_techo_panel_metal.png` |
| M04 | `https://acg-media.struffelproductions.com/file/ambientCG-Web/media/thumbnail/512-PNG/PaintedMetal004.png` | `M04_metal_pintado.png` |
| M05 | `https://acg-media.struffelproductions.com/file/ambientCG-Web/media/thumbnail/512-PNG/CorrugatedSteel005.png` | `M05_chapa_corrugada.png` |
| M06 | `https://acg-media.struffelproductions.com/file/ambientCG-Web/media/thumbnail/512-PNG/Concrete034.png` | `M06_hormigon_liso.png` |
| M07 | `https://cdn.polyhaven.com/asset_img/thumbs/rust_coarse_01.png?width=512&height=512` | `M07_oxido.png` |
| M08 | `https://cdn.polyhaven.com/asset_img/thumbs/metal_grate_rusty.png?width=512&height=512` | `M08_rejilla.png` |
| M09 | `https://acg-media.struffelproductions.com/file/ambientCG-Web/media/thumbnail/512-PNG/Rubber001.png` | `M09_goma.png` |
| M10 | `https://cdn.polyhaven.com/asset_img/thumbs/wood_planks.png?width=512&height=512` | `M10_madera.png` |
| M11 | `https://acg-media.struffelproductions.com/file/ambientCG-Web/media/thumbnail/512-PNG/Metal009.png` | `M11_prop_metal_cepillado.png` |
| M12 | `https://acg-media.struffelproductions.com/file/ambientCG-Web/media/thumbnail/512-PNG/Plastic001.png` | `M12_prop_plastico.png` |

Las miniaturas de ambientCG salen de `previewImage["512-PNG"]` del API (`full_json?id=<ID>&include=imageData`), en el CDN público del catálogo; las de Poly Haven, de la ruta `asset_img/thumbs/<id>.png` indicada. Todas son imágenes públicas de catálogo bajo CC0 (§1).

---

## 8. Alternativas para M04 (metal pintado neutro) y alternativa B para M10

Hoja pequeña: `C:\Github\Misc\galeria\materiales\contactos-m04-alternativas.png` (1332 × 594 px, 3 celdas de 420 px).
Miniaturas sueltas en `mini\M04_altA_PaintedMetal014.png`, `M04_altB_PaintedMetal012.png`, `M04_altC_PaintedMetal006.png` (512 × 512, del CDN `acg-media.struffelproductions.com/.../thumbnail/512-PNG/<ID>.png`).
Las tres: ficha HTTP 200 [V], CC0 1.0 [V: `docs.ambientcg.com/license/`], mapas color, normal, roughness, AO, metalness y displacement → **ORM completo** [V: `maps` del API]. La «media RGB» está medida por script sobre la miniatura (no es inspección visual).

| Opción | ID (catálogo) | Ficha | Color [V: etiquetas + media RGB] | Desgaste [V: etiquetas] | Máx. mapa | Uso propuesto |
|---|---|---|---|---|---|---|
| A | ambientCG `PaintedMetal014` | <https://ambientcg.com/a/PaintedMetal014> | gris (83, 81, 72) | `painted`, `rust` | **8K** | Primera opción para paneles, puertas y tuberías |
| B | ambientCG `PaintedMetal012` | <https://ambientcg.com/a/PaintedMetal012> | blanco roto / gris claro (118, 117, 115) | `painted`, `rust` | **8K** | Si A queda demasiado oscuro; válido para taquillas |
| C | ambientCG `PaintedMetal006` | <https://ambientcg.com/a/PaintedMetal006> | verde militar oscuro (44, 74, 57) | `painted`, `rust` | **8K** | Si se quiere verde de contenedor/máquina |

- **Extras si ninguno convence:** Poly Haven `painted_metal_shutter` (<https://polyhaven.com/a/painted_metal_shutter>, 200 [V], CC0, máx. 8K, media RGB 73, 74, 74; ficha: «painted corrugated metal shutter, weathered and worn with scratches, dirt, stains», relieve corrugado como M05 [V]) y ambientCG `PaintedMetal010` (gris claro, 8K, http 200 [V]).
- **Coste:** cualquiera de las 3 entra en el mismo hueco de M04 (1024 → 4 MiB, `tile_m` 2,0 m provisional); el total del lote sigue en **60,00 MiB**.
- **M10 — alternativa B (madera más oscura/desgastada):** Poly Haven `weathered_planks` (<https://polyhaven.com/a/weathered_planks>, 200 [V], CC0, escaneo 2,0 m, máx. 8K, mapas `diff` + `arm` + `nor_gl` [V]). Ficha: «Dark brown, cracked and chipped boards with nail holes, stains, worn grain and a rough, matte surface» [V]. Segunda opción: `dark_wooden_planks` (2,0 m, máx. 8K, «dark, weathered wooden planks… chipping… worn dusty sheen» [V]). Sustituye a `wood_planks` solo si el director lo pide (mismo coste: 4 MiB a 1024; `tile_m` 2,0 → 512 px/m o 1,5 → 683 px/m). No descargado ni incluido en la hoja.

---

## 9. Veredicto del director (15/12)

Revisada la hoja `contactos-zona-1.png`:

- **Aceptados como base (11):** M01, M02, M03, M05, M06, M07, M08, M09, M10, M11, M12.
- **Rechazado:** M04 (ambientCG `PaintedMetal004`, rojo intenso). Estado: «rechazado en hoja de contactos, pendiente de elegir entre 3 alternativas» (§8); en el manifiesto de §4 su descarga queda deshabilitada hasta el veredicto.
- **Notas de estilización obligatorias** (son parámetros de la receta §3 —R3 desgaste/suciedad y R4 paleta—, no cambios de candidato; deben comprobarse en la hoja estilizada y en el A/B):
  - **M05 chapa corrugada:** sale demasiado claro → oscurecer.
  - **M06 hormigón liso:** sale demasiado claro → oscurecer y tintar hacia gris.
  - **M11 prop metal cepillado:** tira a verde → neutralizar (quitar dominante verde).
  - **M10 madera:** demasiado limpia → suciar y oscurecer para cajas/props.
  - **M07 óxido y M08 rejilla:** solo como acentos, no como superficie extensa.

### 9.1 Elección final de M04 y M10 (director, 15/12, sobre `contactos-m04-alternativas.png`)

- **M04 = alternativa A, ambientCG `PaintedMetal014`** (gris con óxido, máx. 8K). Requiere estilización: bajar la densidad de óxido para no repetir patrón en superficies extensas (R3); en puertas/taquillas/tuberías puede quedar más crudo. Sustituye definitivamente a `PaintedMetal004`.
- **B `PaintedMetal012`** (blanco roto descascarillado) queda apuntado como **M13 opcional de acento** (señales, armarios, pasos de cebra), solo si sobra presupuesto; no entra en el lote inicial.
- **C `PaintedMetal006`** (verde militar) descartado de momento.
- **M10 madera = Poly Haven `weathered_planks`** (oscura y agrietada), en sustitución de `wood_planks`; ya cumple la nota de oscurecer, solo falta ensuciar.
- Pendiente para el lote de materiales: actualizar el manifiesto de §4 (asset, página y tamaño de ZIP de M04 y M10, reactivar la descarga de M04) y el presupuesto de §2 si cambia el tamaño de mapa.
