# Agarres: fichas AST-012, AST-013 y AST-014

Rama `claude/agarre-astra`, desde `claude/armas-efectos`. **Toca la primera persona**: `gun.ts`, `arms.ts` y los guantes.

## Cambios

| Ficha | Causa | Arreglo |
|---|---|---|
| AST-012, Raven 7 (`sniper:12`), guante delante de la mira | En cajones sin empuñadura propia la mano se ponía al 38 % del largo, por delante del gatillo | Muñeca de la culata medida en `x-p4-mosin` (24 armas de la muestra) y `x-shotgun-1` (7) |
| AST-013, revólveres, índice separado del gatillo | Se suponía el gatillo a 24 mm de la empuñadura; en los revólveres está a 35–60 mm | `triggerFront` mide el gatillo en la silueta de cada arma |
| AST-014, `pistol:1`, el agarre tarda en corregirse | El ajuste empezaba al acabar de sacar el arma | Se calcula mientras se saca |

Además, los dedos del guante estaban soldados en la malla y se estiraban en puntas al separar el índice. Ahora cada dedo va suelto pasada la membrana (mismos triángulos: 3.990 y 3.988).

## Números

- **Agarre asentado:** la mano derecha 1,3 s y la izquierda 2,4 s después de sacar → durante el gesto o 0,1–0,2 s después.
- **Salto de la izquierda al acabar de sacar:** 84–103 mm → 2 mm como mucho. Con el equipo muy cargado, una corrección suave de 12 mm.
- **Índice y gatillo:** 15–25 mm por detrás → en el gatillo.

## Visto en capturas

- 18 revólveres y 9 pistolas de cerca, en reposo y al disparar.
- `sniper:12`, `sniper:60` y `shotgun:73` a la cadera; las dos primeras y la escopeta, también con la mira, antes del último ajuste de altura.
- `pistol:1` conserva su postura.

## Defectos que quedan

- `revolver:1`: el índice toca el gatillo por detrás; el hueco de delante es más estrecho que el dedo.
- `pistol:20`: el índice queda a la altura del gatillo, no por delante.
- `revolver:3` y `revolver:91` (`x-rev-h`): la pieza casi no tiene gatillo y el índice va por el costado.

## Sin comprobar

- Partida real, móvil y brazos en movimiento durante recargas y golpes.
- Los tiempos se midieron en un contenedor lento, sin tarjeta gráfica.

## Pruebas

Suite completa en partes: 1.579 pruebas en verde y 2 omitidas. Dentro de la suite falló por tiempo una sola (`tests/arma1612.test.ts`, «PASO 3», tope de 5 s con la máquina cargada: 5,7 s); repetida sola con `--testTimeout 30000` pasan las 3 del fichero. El tope no se ha tocado: el chat de mundo ya la partió en `claude/integra-mundo`.
