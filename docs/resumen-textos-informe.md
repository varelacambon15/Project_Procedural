# Resumen de partida: textos

Base `49e9068d`. Inventario: `node tools/resumen-inventario.mjs`. Pantalla real única: `showRunSummary` (`main.ts:2008-2040`, hook `main.ts:3577`). Modos/resultados del tipo `Run` (`main.ts:1995`): raid, hack, campaign, hunt; won, lost, extracted, left. Barrido de 294 `.ts` de `src/**` + `index.html`.

| Pantalla/modo | Claves | Antes | Después |
|---|---|---|---|
| Título por resultado (`sum.${res}`, `main.ts:2038`) | `sum.won/lost/extracted/left` (4) | completa/usada | completa/usada |
| Fila campaign (`main.ts:2027`) | `cp.sum.level/challenge` (2) | completa/usada | completa/usada |
| Fila raid (`main.ts:2028`) | `sum.rooms` (1) | completa/usada | completa/usada |
| Fila hack (`main.ts:2029`) | `sum.depth` (1) | completa/usada | completa/usada |
| Hunt | sin fila propia; solo comunes | — | — |
| Filas comunes (`main.ts:2030`) | `sum.time/kills/heads/credits` (4) | completa/usada | completa/usada |
| Filas de pérdida (`main.ts:2031-2032`) | `tension.lostCredits/lostItems` (2) | completa/usada | completa/usada |
| Nivel/XP (`main.ts:2033,2037`) | `sum.level` (1) | completa/usada | completa/usada |
| Botín y cierre (`main.ts:2036-2040`) | `sum.loot/skip/ok` (3) | completa/usada | completa/usada |

Claves de la pantalla en diccionarios: 18 (`sum.*` en `i18n-menus.ts`; `cp.sum.*` y `tension.lost*` en `i18n.ts`). Falta de par 0→0, vacías 0→0, huecos descuadrados 0→0, sin uso 0→0, clave sin pantalla 0→0. Sin huecos en las etiquetas: los valores van en `txt`/`num` por fila (`main.ts:2027-2033`) y `tension.lostCredits` suma `unit.cr` (`main.ts:2031`). El valor de `cp.sum.level` usa `cp.st.e${}`/`cp.lvN` (`main.ts:2007`), familia `cp.*` fuera de alcance aquí.

## Arreglos

Ninguno: el antes ya estaba completo. Sin cambios en diccionarios ni en el cableado de datos.

## Peticiones

Ninguna. `tests/tension.test.ts:73-75` fuerza `tension.lostCredits/lostItems` en ES y EN; el inventario lo confirma sin tocarlo.

## Pruebas

Inventario: 18/18 completas/usadas (todo 0). Tests `resumen_css`+`tension`+`i18n`: 9/9. `npx tsc --noEmit -p .` = 0.

## No verificado

Los resúmenes vistos en partida al terminar cada modo.
