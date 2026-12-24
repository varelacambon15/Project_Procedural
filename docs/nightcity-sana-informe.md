# Nightcity sana: el atrezo fijo cumple lo declarado, sin tocar datos

`nightcity.ts` no es tema elegible (informe de temas-completos, `821cefd7`): atrezo fijo fuera del inventario de temas, medido aquí solo en datos. Único consumidor: `world.ts:950` (dims), `:974` (visible de noche), `:992` (recoloca luces), `:1052` (`update`). Herramienta `tools/nightcity-sana.mjs`: parseo citado, ANTES de tocar nada. Test: construcción real con stub DOM.

| Invariante | Promete (cita) | Antes | Después |
|---|---|---|---|
| Ids únicos | Grupo `nightcity` (`38`) | 1 nombre en fuente; 3 en árbol, únicos | 0 violaciones |
| Campos obligatorios | Interfaz `11-20`, retorno `362-363`, pushes `142,244,278,308` | 23 spots con pos/color/poder válidos | 0 |
| Cotas de spots | Muros `149,244`; `z≥FRONT` en `156-157` | `\|x\|≤24`, `0≤y≤7.5`, `z≥-82` en 23/23 | 0 |
| Luces clave | 8 a `>9 m` (`17,352-357`) | 8, separación mínima 10 m, relleno `359` dormido | 0 |
| Determinismo | Semilla fija (`22,37`) | Sin `Math.random` en construcción; 2 builds idénticos | 0 |
| Titileo | Nunca `<0.6` (`366-367`) | Baja a 0.6 sin ajuste; 1 con `reduceFlash` | 0 |

Cotas puntuales sanas: muro superior llega a `TOP=15` (`312,321`) y la luna (213 m, `87`) cae dentro de la esfera de cielo r=240 (`74`).

**Arreglos: ninguno.** Sano sin tocar; `nightcity.ts` queda intacto.

**Límites de medición.** Sin cotas «visuales» inventadas: cielo, luna y pilares salen de la caja de la sala a propósito. 5 spots con `z>BACK=4.5` (en 6, 9, 10, 14, 16) son rótulos y farolas del hall (`world.ts:175,179`); el `BACK` de `950` es el borde del recinto de tiro (`world.ts:342-344`). Los edificios de la cabecera (`2`) están anulados a propósito (`114-115`). La selección es de 8 luces clave, pero el consumidor recoloca 4 (`world.ts:992`, por diseño en `990`): el uso real queda fuera de este carril.

**Órdenes.** `node tools/nightcity-sana.mjs` → sin violaciones (3 avisos). `npx tsc --noEmit -p .` → 0. `npx vitest run tests/nightcity-sana.test.ts --minWorkers=1 --maxWorkers=2` → 9/9.

**No verificado.** Nightcity vista en partida/galería, sin captura: render, fusión estática del consumidor y aspecto real.
