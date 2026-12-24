# Luces hall: el alumbrado declarado existe una vez, en su caja y en su número

Sistema medido: las 8 `PointLight` de `world.ts:938-943` y las pintadas `LumBatch` del hall (`hueLamp` `world.ts:526-532`, barras `:942`), con declaraciones de `luminaires.ts`/`lummesh.ts`. Heredado sin recontar: `nightcity-sana` ya midió los 23 spots de neón/sodio y las 8 `keyLights` de `nightcity.ts`.

| Invariante | Promete (cita) | Antes | Después |
|---|---|---|---|
| Total de luces reales | 8, siempre (`world.ts:938,943`) | 8: 2 hall, 4 campo, 2 oleadas; sin duplicar posición | 0 violaciones |
| Caja del hall | `x∈[−24,24]`, `z∈[0,28]`, `y≤7.5` (`world.ts:83-85`) | 2 reales + 7 pintadas dentro, con su extensión; 0 duplicadas exactas | 0 |
| Fixture completo | 17 kinds (`luminaires.ts:11`), campos (`:12-17`) | 17/17 válidos en 3 opts; `box` sin lente por diseño (`:132`) | 0 |
| Estilos y salas | Campos (`:139`); `dead+flick<1` (`:163`); `uOn[16]` (`lummesh.ts:51,141`) | 10/10 temas completos; sala topada a 15 (`:150,207`) | 0 |
| Lote y caídas | 3 mallas `lum_*` (`lummesh.ts:196-200`); `hangDrop` (`luminaires.ts:159-162`); amps (`:228-229`); flicker ≥0.5 (`:232-234`) | Conteos por put; nombres únicos; caídas, topes y alturas en rango | 0 |

**Arreglos: ninguno.** Sano sin tocar; `luminaires.ts` y `lummesh.ts` intactos.

**Petición (fuera del hall, fichero del consumidor):** la última fila de tubos del campo de día queda tras el muro del fondo: el bucle `world.ts:350-352` genera tubos en `z=−84`, pero el muro interior está en `FRONT=−82` (`:345`) y el techo llega a `−83` (`:349`). Son 5 tubos invisibles de los 55. Corrección sugerida sin aplicar: no emitir el `put` cuando `z−4<FRONT`.

**Órdenes.** `node tools/luces-hall.mjs` → sin violaciones (1 aviso, el de arriba); parseo citado en la herramienta, construcción real en el test. `npx tsc --noEmit -p .` → 0. `npx vitest run tests/luces-hall.test.ts --minWorkers=1 --maxWorkers=2` → 7/7.

**No verificado.** Hall iluminado en juego, sin captura: render fusionado, shaders en GPU y aspecto real día/noche.
