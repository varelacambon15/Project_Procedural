# Rango sano: el papel cumple; un residuo flotante bloqueaba el disparo del borde

Inventario: lo puro (`rangeprops.ts`: `targetScore` `:26-30`, catálogo `TARGETS` `:22-24`, `TARGET` `:25`) y el papel (`rangekit.ts`: silueta `:57-65`, impacto `:160-164`, giro/recarga `:208-216`). Los muñecos de las calles viven en `dummies.ts` (fuera de los ficheros del campo: solo lectura aquí, no medidos). Herramienta `tools/rango-sano.ts` (2000 puntos sembrados contra los anillos dibujados + catálogo/cinta + parseo citado del papel) y test con el papel real (`buildRangeKit` + DOM grabador), porque Node directo no importa `rangekit.ts` (imports internos sin extensión) —probado— y el test sí, como en temas.

| Invariante | Promete | Antes /2000 | Después /2000 |
|---|---|---|---|
| Puntuación 10/9/8/7/5/0 monótona por radio, como los anillos dibujados | `rangeprops.ts:26-30`, `rangekit.ts:62-64` | 0 | 0 |
| Cabeza (elipse dibujada) puntúa 10 antes que los anillos | `rangekit.ts:59,163` | 0 | 0 |
| Lleno/girando no puntúa, no cuenta ni agujerea | `rangekit.ts:161,163` | 0 | 0 |
| **El temporizador llega a 0 al cumplirse 1,6 s y deja puntuar** | `rangekit.ts:211` con guarda `:161` | **residuo ~1e-16: 1 disparo del borde ignorado (test)** | **0** |
| Reinicio al filo del giro: agujeros/disparos/último a inicial | `rangekit.ts:211` | 0 | 0 |
| Un blanco por calle, distancia rotulada, dentro del raíl | `rangeprops.ts:22-24,38` | 0 | 0 |
| Cinta: números ⊇ distancias rotuladas, atlas 4×3 exacto | `rangeprops.ts:32-33`, `rangekit.ts:126` | 0 | 0 |

**Arreglo (1 defecto, 1 commit):** al sumar dt que totalizan justo 1,6 s quedaba `P.turn≈1e-16 > 0`, así que la guarda seguía ignorando el primer disparo ya de frente un frame más. Ahora todo `P.turn < 1e-9` se fija a 0 en `update` (`rangekit.ts:211`). El resto ya cumplía: ningún caso nuevo en `targetScore` (NaN/infinitos puntúan 0) ni en el catálogo.

**Cumplido por el llamador:** los tiros llegan como `onShot(hit.point)` desde `gun.ts:1428` (solo lectura); `world.ts:1053` solo avanza el campo cerca del tirador —lejos el giro se congela, pero la guarda sigue bloqueando—; la pantalla por calle la pinta el propio papel (`rangekit.ts:156-157`).

**Órdenes.** `node tools/rango-sano.ts 2000 1` → sin violaciones. `npx tsc --noEmit -p .` → 0. `rango-sano + rangekit + rangeprops` → 20/20 (`--minWorkers=1 --maxWorkers=2`).

**Peticiones:** ninguna.

**No verificado.** Campo de tiro jugado: HUD real, puntería con mando/táctil y muñecos (sin navegador nuevo).
