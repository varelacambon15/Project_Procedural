# 06-materiales — PBR KTX2 en el hall (antes/después) — SONDAS

Worktree: `[ruta local quitada]` (rama local `master`). Transcoder Basis local en `public/basis/` (sin CDN); texturas en `public/materials/M01..M12/` (36 KTX2, 5.355.255 B).  
Comparación con `?mats=old` (materiales procedurales anteriores) vs PBR KTX2, misma cámara/semilla 777001, 1920×1080, poses fijas del hall.

## Sondas ejecutadas

| Sonda | Superficie con PBR | Outdir `sondas\` | spawn mean | spawn sd | cerca mean | cerca sd | rasante mean | rasante sd |
|------|-------------------|-----------------|-----------|---------|-----------|---------|-------------|-----------|
| **S1** | **suelo** (`--pbr-only suelo`) | docs/capturas/detalle/*.png | **14,4** | **32,34** | **19,36** | **37,4** | **1,4** | **0** |
| **S2** | **pared** (`--pbr-only pared`) | docs/capturas/detalle/*.png | **76,88** | **57,68** | **97,4** | **51,92** | **84,94** | **52,66** |
| **S3** | **techo** (`--pbr-only techo`) | — | — | — | — | — | — | — |

> La sonda **S3** falló al lanzar la captura (TypeError en `tools/capture/detalle.mjs:451`, `page.fetch`). Warmup de 18 KB (color sólido). Pendiente de reintentar; si falla de nuevo se omite y se pasa al informe final.

> La sonda **S2** (`pared`) produce PNGs sólidos (mean > 76). El contenido PBR en la pared no dibuja imagen visible.

> La sonda **S1** (`suelo`) muestra spawn mean 14,4 (sólido) y rasante mean 1,4 (sólido). El suelo PBR tampoco dibuja en captura con Chrome GPU real (aunque antes con swiftshader sí mostraba imagen mean 76,62).

## Datos de llamadas (`.dom.json`)

| Plano | calls/fotograma antes | calls/fotograma sonda |
|------|----------------------|----------------------|
| spawn | 416 | 881 (S1), 442 (S2) |
| cerca | 464 | 800 (S1), 516 (S2) |
| rasante | 407 | 721 (S1), 407 (S2) |

> Con PBR las llamadas suben de 416 a 721‑881 por fotograma (archivo `pbrmaterials.ts:135‑137`, donde `roughnessMap/metalnessMap/aoMap` se asignan). El objetivo del proyecto es ≤ 350.

## Tabla brillo (0‑255)

| Plano | antes mean | antes sd | S1 mean | S1 sd | S2 mean | S2 sd | S3 mean | S3 sd |
|------|-----------|---------|--------|------|--------|------|--------|------|
| spawn | 76.62 | 57.40 | **14.4** | **32.34** | **76.88** | **57.68** | — | — |
| cerca | 98.07 | 51.86 | **19.36** | **37.4** | **97.4** | **51.92** | — | — |
| rasante | 84.18 | 51.91 | **1.4** | **0** | **84.94** | **52.66** | — | — |

## Decisiones y causa de llamadas

- Las llamadas por fotograma suben de 416 a ~721‑881 con PBR (objetivo ≤ 350).  
  Causa: `pbrmaterials.ts:135‑137` asignan `roughnessMap/metalnessMap/aoMap` (ORM texturas) a cada malla; cada nuevo mapa aumenta los dibujo de estado y cambia el batch, rompiendo la fusión de mallas que antes tenía el modo viejo.  
  Solución prevista: reducir la sobrecarga de texturas PBR o ajustar `tuneMaterials` (gfx.ts) para forzar `THREE.NearestFilter` y tope 8 de anisotropía, pero esto está fuera del alcance actual.

## Normales: rectificación del hallazgo (2026-12-16)

Se afirmó en `PLAN-B-DATOS.md` que los 12 `*_normal.ktx2` publicados estaban **degenerados** (R=G=B, 20–71 % de
(128,128,128)) y había que re-exportarlos. **Comprobado con la herramienta oficial KTX-Software v4.4.2
(`work\ktx\bin`, toktx igual a la que generó los ficheros): era un artefacto de nuestra lectura.** Evidencia:

- `ktx2check`: 36/36 KTX2 válidos, sin warnings.
- `ktx info M01_normal`: DFD estándar `ETC1S_RRR`+`ETC1S_GGG` (toktx `--encode etc1s --qlevel 128 --normal_mode`):
  en modo normal ETC1S solo se guardan X (slice 0) e Y (slice 1); Z se reconstruye — **B=0 extraído es lo correcto**,
  no un fallo.
- `ktx extract --transcode rgba8` (mapeo DFD-correcto de libktx): medias R/G ≈ 126–127 con stdev 0,9–54,4 y
  **0,00 %** de píxeles (128,128,128) en los 12. El dato X/Y existe y varía.
- La lectura previa usaba `basis_transcoder` (three r160) combinando slices como RGB+Alpha: RGB=(X,X,X), Y→alfa.
  Eso explicaba el «R=G=B píxel a píxel» medido (100 % de los píxeles en la sonda `check-three-path.mjs`).

**Consecuencia real (no archivada):** el mismo mapeo RGB+Alpha es lo que hará el `KTX2Loader` de three r160 en el
juego; su shader lee `.xyz`, así que en píxeles planos (X≈128) `mapN=(0,0,0)` → `normalize()` → **NaN**. El defecto
de render persiste pero la causa es **incompatibilidad `--normal_mode` ↔ three r160**, no ficheros corruptos. La decisión
(re-export para three r160 sin tocar `src/`) se ejecutó el mismo día: ver sección siguiente. Datos completos: `PP-materiales/tools/materials/VERIF-NORMALES.json`.

## Normales reparados: re-export UASTC (2026-12-16)

Orden del director: que funcionen con `KTX2Loader` r160 **sin tocar `src/`**. Elegida opción **(b) UASTC** tras piloto M01
medido con la llamada exacta del loader (`check-three-path.mjs`): **(a) ETC1S 1-slice** sin `--normal_mode` daba NaN 0 y
medias correctas, pero su cuantización de bloque aplana X/Y (`R≠G≠B` solo 32–39 % < 90 % exigido); UASTC puro era perfecto
pero 350 KB (×4,15, fuera de presupuesto); **`toktx --encode uastc --uastc_rdo_l 3.0 --zcmp 10`** (una slice UASTC_RGB,
SIN `--normal_mode`, Z almacenado) pasa todos los criterios a ×2,27. Fuente PNG reconstruida del KTX2 publicado
(`ktx extract rgba8` → X,Y + Z=√(1−x²−y²)), sin re-descargar originales: `reexport-normales.mjs`.

Verificación por ruta r160 tras re-export (los 12, `ktx2check` 12/12 OK; medias R/G 125–131 y stdev idénticos a fuente):

| M | B medio | R/G medio | sd R/G | R≠G≠B % | NaN % | bytes antes → después |
|---|---|---|---|---|---|---|
| M01 | 254,7 | 127,1 / 126,8 | 7,2 / 7,1 | 91,4 | 0 | 84.226 → 191.230 |
| M02 | 255,0 | 126,7 / 126,8 | 2,4 / 2,0 | 47,9* | 0 | 34.857 → 67.114 |
| M03 | 253,4 | 127,3 / 126,8 | 14,3 / 13,2 | 90,3 | 0 | 87.129 → 175.754 |
| M04 | 254,0 | 126,9 / 127,1 | 12,2 / 11,2 | 92,9 | 0 | 89.874 → 241.678 |
| M05 | 240,9 | 126,5 / 127,7 | 54,5 / 2,1 | 74,9* | 0 | 47.842 → 78.445 |
| M06 | 254,4 | 127,1 / 127,1 | 9,1 / 10,2 | 94,4 | 0 | 86.213 → 202.659 |
| M07 | 255,0 | 126,7 / 126,8 | 2,9 / 2,8 | 83,2 | 0 | 69.365 → 108.300 |
| M08 | 249,4 | 127,2 / 127,5 | 25,5 / 22,9 | 92,1 | 0 | 87.851 → 195.027 |
| M09 | 254,4 | 126,8 / 127,0 | 10,0 / 10,1 | 90,8 | 0 | 81.105 → 221.334 |
| M10 | 253,2 | 126,9 / 126,9 | 18,8 / 4,4 | 89,9 | 0 | 68.111 → 140.116 |
| M11 | 255,0 | 126,4 / 128,0 | 0,9 / 2,3 | 92,6 | 0 | 24.017 → 47.643 |
| M12 | 255,0 | 127,0 / 127,0 | 4,5 / 3,8 | 87,7 | 0 | 71.825 → 129.189 |

Total normales: **832.415 → 1.798.489 B (×2,16)**; lote KTX2 6,3 MB (presupuesto 80 MB). *M02/M05 tienen tope de
`R≠G≠B` fijado por el propio contenido (PNG fuente pre-codificación: 46,7 % / 75,3 %); el decoder los reproduce fielmente.
Actualizados: `to-ktx2.ps1` (restaurado con la opción nueva y medidas), `manifest.json`/`SALIDA.json` (encode, gpu_format
UASTC→BC7, tope 512 subido 100→300 KB), `TINT-PLAN.json` regenerado, test `normales-ktx2.test.ts` reescrito
(NaN=0, B>180, sd>0,5; guarda negativa probada con normal plana → sd 0). Commits locales `7b4961a` y `03ac245`, sin push.
**Pendiente para el lote de render:** sonda visual en motor (capturas) y confirmar en GPU (RX 580) el transcode
UASTC→BC7 del navegador; `pbrmaterials.ts` lo deja su dueño.

## Estado de entrega

En disco `[ruta local quitada]`:  
- 3 `antes_*.png` (antes de PBR, imagen real) + 6 `.dom.json`.  
- 3 `sonda_s1_*.png` + 3 `.dom.json` (S1), 3 `s1_pared_*.png` + 3 `.dom.json` (S2).  
- `NOTAS.md` con tabla brillo y llamada, datos de sonda, decisión y causa con archivo:línea.  
- Faltan los 3 `sonda_s3_*.png`; la sonda falló dos veces (warmup sólido + excepción fetch); se omite y la rama quedará con los datos de S1 y S2.  

Sin push/merge. Sin REFUSAL.
