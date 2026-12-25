# PLAN B (DATOS) — Materiales PBR M01–M12 oscuros

- **Fecha:** 2026-12-16 · **Repo:** `[ruta local quitada]` (rama `master`)
- **Alcance:** plan B en los **datos** (albedo), independiente del arreglo del shader (otro agente sobre `src/game/pbrmaterials.ts`; no leído ni tocado).
- **Método:** decodificación ETC1S→RGBA32 **por código** (sin abrir imágenes) del KTX2 publicado
  (`public/materials/Mxx/Mxx_albedo.ktx2`, mip 0) con el `basis_transcoder` que trae three en `node_modules`.
  Luminancia media L = 0.2126R+0.7152G+0.0722B sobre códigos sRGB 0–255 (misma fórmula que `stylize.mjs`).
  Umbral de oscuridad: L < 55. Herramienta: `tools/materials/tint-plan.mjs` → `tools/materials/TINT-PLAN.json`.

## Tabla M01–M12 (medida sobre el KTX2 publicado)

| Mat | Uso | L media (0–255) | <55 | k = 70/L | L proyectada | Clip 255 (frac canales) | Pico sRGB (lineal) |
|-----|-----|----------------:|:---:|---------:|-------------:|------------------------:|-------------------:|
| M01 | suelo (hormigón hangar) | 48.0 | **sí** | **1.459** | 70.1 | ~0 (pico recorta) | 188 (0.50) |
| M02 | pared hormigón | 132.8 | no | — | — | — | 169 (0.40) |
| M03 | techo panel metálico | 50.3 | **sí** | **1.391** | 70.0 | 0 | 136 (0.25) |
| M04 | metalPintado | 102.3 | no | — | — | — | 213 (0.67) |
| M05 | chapa corrugada | 143.4 | no | — | — | — | 190 (0.51) |
| M06 | hormigón liso | 171.4 | no | — | — | — | 191 (0.52) |
| M07 | óxido | 63.8 | no | — | — | — | 221 (0.72) |
| M08 | rejilla | 90.3 | no | — | — | — | 236 (0.84) |
| M09 | goma | 27.1 | **sí** | **2.588** | 69.1 | 0.018 | 203 (0.60) |
| M10 | madera | 67.5 | no | — | — | — | 156 (0.33) |
| M11 | metalCepillado | 148.4 | no | — | — | — | 173 (0.42) |
| M12 | plástico | 23.5 | **sí** | **2.984** | 70.2 | 0.002 | 124 (0.20) |

**4 de 12 bajan del umbral:** M01, M03, M09, M12 (dos de ellos son suelos del síntoma reportado; M12/M09 son plásticos/goma oscuros de origen).

### Picos que podrían pasar de 1,0 en lineal

- Hoy **ningún albedo toca 255** (máx. M08=236 → lineal 0,84): con tinte ≤1 en carga nada desborda 1,0 en lineal.
- **Tras aplicar k** los clips suben a 255 exacto (lineal 1,0): M01, M09 (~1,8 % de canales) y M12. Si además el
  tinte del material en carga es >1 (compensación de oscuridad), albedo·tinte **supera 1,0 en lineal** → riesgo
  directo sobre el umbral de bloom/postproceso. El valor del tinte actual no se ha podido medir (edición en curso).
- **Hallazgo en relieve (2026-12-16, RECTIFICADO el mismo día):** se afirmó que en los 12 `*_normal.ktx2` el RGBA
  decodificado daba **R=G=B píxel a píxel** con 20–71 % de (128,128,128)±2 y que los ficheros estaban corruptos.
  **Error de medición**: la lectura naive del transcodificador Basis combina las dos slices ETC1S como RGB+Alpha
  (slice0=X se replica en R=G=B, slice1=Y va al canal alfa). Con la herramienta oficial KTX-Software v4.4.2:
  `ktx2check` 36/36 OK; `ktx info` muestra DFD estándar `ETC1S_RRR`+`ETC1S_GGG` (`--normal_mode`: solo se almacenan
  X e Y, Z se reconstruye); `ktx extract --transcode rgba8` da X e Y reales (medias ~127, stdev 0,9–54,4) y
  **0,00 %** de píxeles (128,128,128). Los ficheros están bien y NO hace falta re-exportar por integridad.
  **El problema subsistente es de consumidor**: three r160 (`KTX2Loader` + `normal_fragment_maps`) no mapea el DFD
  RRR/GGG; el juego recibe RGB=(X,X,X) con Y en alfa → en píxeles planos `mapN=(0,0,0)` → `normalize()` → NaN.
  La decisión de formato (`--normal_mode` vs RGB de una slice) pasa al dueño del pipeline: ver evidencia en
  `PP-materiales/tools/materials/VERIF-NORMALES.json` y `check-three-path.mjs`.
- ORM de control (M01): R=AO 228, G=rough 196, B=metal 1,3 → coherente con hormigón; no se toca.

## Por qué k se aplica en sRGB y no en lineal

`k = 70/L` se aplica **multiplicando R,G,B en códigos sRGB (0–255), clamp a 255**:

1. Umbral, objetivo y banda (55/70/60–85) están definidos en códigos sRGB: en sRGB la media resultante cae en
   ~70 por construcción (solo el clip la baja; M09: 69,1). El factor lineal equivalente para el mismo objetivo
   sRGB (~L⁻¹·γ) sería ≈2,6×–8× y sacaría la media de banda.
2. Multiplicar uniforme de canales conserva la proporción R:G:B píxel a píxel → **respeta el tono** y la
   saturación.
3. Es coherente con las recetas existentes (`oscurecer`, `gris` de `stylize.mjs` trabajan sobre códigos sRGB).

Consecuencia medida y aceptada: clip en 255 (informado como `frac_canales_recortados`).

## Riesgos: cambiar datos de origen vs tintar en tiempo de carga

**A) Cambiar datos de origen (aplicar k en `stylize.mjs` → re-empaquetar KTX2)**

- Pros: un único dato canónico por material (lo que ves es lo que se publica); coste cero en runtime y sin
  recompilación de shaders por variedad de tintes; el clip queda **controlado y validado** (banda 60–85 en el
  JSON); no interfiere con el arreglo del shader ni con el tinte de carga, que puede volver a su valor neutro.
- Contras: el pipeline hoy **no es ejecutable tal cual** (`stylize.mjs`/`pack-orm.mjs` importan `sharp`/`pngjs`
  que no están en `package.json` ni `node_modules`; falta la caché `work/`); re-codificar ETC1S sobre el JPG
  fuente es pérdida de generación si se hiciera desde el KTX2 en vez de la fuente; cambia bytes publicados
  (objetivos de tamaño del manifiesto) y afecta a todo lo que ya use estos archivos; `oscurecer: 0.85` de
  M05/M06 apuntan en dirección contraria y hay que reconciliar recetas.

**B) Cambiar el color del material en tiempo de carga (`material.color` > 1)**

- Pros: iteración inmediata sin tocar pipeline ni re-emitir 5,1 MB de KTX2; reversible y ajustable por zona/escena;
  útil como sonda temporal mientras el shader se arregla.
- Contras: el tinte multiplica **en lineal** tras el sRGB→linear: aclarar goma/plástico (k≈2,6–3 en sRGB) exige
  factores lineales ~8–14× que empujan los picos (ya a 1,0 tras clip) muy por encima de 1,0 → quema specular/bloom
  y **reproduce el mismo síntoma de postproceso** que se quiere evitar; oscurece/shadow-clipping de forma no
  uniforme (sombras de M12≈21 siguen siendo casi negras); crea dos fuentes de verdad (dato + código) difícil de
  auditar tras el paso; enmascara que la causa raíz puede estar en el formato de las normales frente al loader
  (ver hallazgo rectificado arriba).

## Recomendación

1. **Aprobar Plan B en datos** solo para M01, M03, M09 y M12 con la tabla `k` de arriba, aplicado como receta
   `aclarar: k` **en `stylize.mjs` sobre la fuente antes de toktx** (no sobre el KTX2): añadir el clamp
   `Math.min(255, ...)` obligatorio (hoy `applyOscurecer` asigna a Buffer sin clamp y con factor >1 los valores
   envuelven módulo 256 → píxeles negros) e instalar `sharp`/`pngjs` como devDependencies del repo de tools.
2. **Re-ejecutar** `node tools/materials/tint-plan.mjs` tras re-empaquetar: valida banda 60–85 sobre el KTX2
   final y es la evidencia del «hecho». Si se tiente también en carga, restar de la banda (riesgo de doble aclarado).
3. **No usar tinte >1 en carga como arreglo permanente** de estos cuatro: tratará los pics ≥1,0 en lineal justo
   donde el postproceso ya se sospecha frágil.
4. **Normales: no re-exportar por ficheros «corruptos» (eran válidos)**. Abrir en su lugar la decisión de
   compatibilidad three r160: re-emitir los 12 normales como RGB de una slice (sin `--normal_mode`,
   guardando Z) o actualizar el loader/shader para reconstruir Z desde las slices RRR/GGG. El NaN del juego es
   real y viene de aquí; no se cura aclarando albedo. **Resuelto 2026-12-16: re-export UASTC 1-slice con Z
   almacenado (`--uastc_rdo_l 3.0 --zcmp 10`), verificado por la ruta exacta del loader r160 (NaN 0 en los 12);
   tabla antes→después en NOTAS.md.**

## Licencias

Los 12 materiales declaran **CC0-1.0** en `tools/materials/manifest.json` (Poly Haven y ambientCG, URLs de
licencia en `conventions.licenses`). No se ha inventado nada: **no hay ningún material sin licencia declarada**.
(Nota: es licencia *declarada* en el manifiesto; no se ha revalidado contra la web del proveedor.)

## Qué NO se pudo medir

- Brillo «spawn 14 vs 77» en runtime: prohibido lanzar Chrome/vite/servidor (otro agente en `src/`).
- Valor del tinte en carga (`pbrmaterials.ts` en edición; no leído).
- Si `stylize.mjs` llegó a ejecutarse antes de publicar (falta caché `work/` y sus dependencias); M06 mide 171,4
  pese a la receta `oscurecer: 0.85`, lo que **sugiere** que las recetas no se aplicaron al lote publicado.
  En ese caso, la tabla `k` debe recalcularse tras aplicar estilizado (el script es re-ejecutable).
- Fuentes originales JPG/PNG del pipeline: no existe la caché `work/mat-src/` que declara el manifiesto, así que
  toda la tabla se midió sobre los KTX2 publicados (que es, en realidad, lo que carga el motor).

*Artefactos: `[ruta local quitada]` · `[ruta local quitada]` · commit `4786438` (master)*
