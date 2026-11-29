# Encargo 71b — Soldados partidos: bajar a 4.000 triángulos las tres variantes de pack11

Sigue el encargo 71 (`.delegaciones/encargos/71_soldados_segmentar.md`, script `.delegaciones/blender/soldado/segmentar.py`).
Blender headless por línea de comandos (NO MCP). NO commit. No toques `src/` ni `assets/`.

`raw/pack18_soldados_seg/soldado_comandante.glb` (5.932), `soldado_francotirador.glb` (5.825) y `soldado_pesado.glb`
(5.824) superan el tope del proyecto para soldados: **≤ 4.000 triángulos por montado** (regla dura de CLAUDE.md; el
6.000 es solo para jefes). Redúcelos a ≤ 4.000 como hiciste con los humanoides: recorta primero el cuerpo base y las
caras ocultas, conserva las piezas que identifican a cada variante (silueta: hombreras/capa del comandante, mira/capucha
del francotirador, blindaje del pesado) y las tapas de codo y rodilla. Mismos nodos, pivotes y materiales;
actualiza `pivotes.json` si cambia algo y `LEEME.md` con los triángulos nuevos.

## Verificación (mira tú las imágenes)
Regenera `hoja.png` y una hoja `hoja_71b.png` con las tres variantes antes/después lado a lado, en la misma pose de
prueba y más grandes (que cada figura ocupe ≥ 300 px de alto). Que sigan leyéndose igual de detalladas. Informe breve
con triángulos finales. Tope 45 min.
