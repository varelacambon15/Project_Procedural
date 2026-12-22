---
name: importar-modelo
description: Mete en el juego un modelo 3D de fuera (Tripo, Meshy, Blender…) en GLB, sea un arma, un enemigo, un robot, un jefe o un objeto. Úsala cuando el usuario suba o mencione un .glb/.fbx/.obj, diga «importa esta arma», «he generado un modelo en Tripo» o pregunte cómo pedir un modelo.
---

# Importar un modelo

Guía completa y tabla de correcciones: `docs/TRIPO.md`. Léela antes de empezar.

1. **Localiza el archivo** que ha subido el usuario. Solo entra GLB; si es FBX u OBJ, pídele que lo exporte en GLB.
2. **Averigua tipo y nombre.** El tipo suele verse en el modelo; si no da nombre, inventa uno propio, sin marcas ni modelos reales. Solo pregunta si de verdad dudas entre dos tipos.
3. **Importa:** `node tools/importar-modelo.mjs <archivo.glb> --id <id> --tipo <tipo> --nombre "<NOMBRE>" --era <era> --accion <accion>`.
4. **Abre y mira `raw/tripo/hojas/<id>.png`** con la herramienta Read. No te fíes de los números. Comprueba: boca a la derecha y derecha; cada color cubre su pieza entera y nada más; superficie limpia; no se ha perdido detalle importante. Lee los avisos `⚠`, sobre todo «CORTE DUDOSO».
5. **Corrige y repite** (`node tools/importar-modelo.mjs <id> --corte …`) hasta que esté bien. La receta recuerda lo anterior. Si la malla viene mal de origen, dilo y explica qué pedirle a Tripo.
6. **Enseña la hoja al usuario** y descríbela con honestidad.
7. **Aprueba** (`--aprobar`) cuando el usuario lo dé por bueno o ya haya pedido que entre en el juego. Avísale de que cambia el sorteo de armas nuevas.
8. **Comprueba** con `npx tsc --noEmit -p .` y `npx vitest run tests/importar-modelo.test.ts tests/armas_pack.test.ts tests/miras_ads.test.ts`, y mira el arma montada.
9. **Commit** en tu rama con rutas concretas: `raw/tripo/<id>.json`, `raw/tripo/<id>.glb` (si pesa menos de 40 MB), el GLB de salida y `assets/weapons/manifest.json`.

No toques a mano el manifest ni los GLB de salida: se regeneran con la receta. `tools/pulir-modelos.mjs` ya se salta las armas importadas.
