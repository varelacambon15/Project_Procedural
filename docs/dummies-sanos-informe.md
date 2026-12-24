# Muñecos del campo de tiro: lo declarado — informe

Medición: `tools/dummies-sanos.ts 2000 1` sobre datos puros importados. Límite: `spawnDummies` crea muñecos Three (`dummies.ts:2350`); la colocación se midió parseando su literal citado, sin ejecutar la clase `Dummy`.

| Invariante | Promete | Antes | Después |
|---|---|---:|---:|
| 15 colocaciones; cada tipo existe en `KINDS` | `dummies.ts:2350-2365` | 0/15 | 0/15 |
| Fichas de los 6 tipos de calle completas y en rango | `dummies.ts:46-57,71-81` | 0/6 | 0/6 |
| Colocación en la sala: z, calles 0–5, rutas y entrenamiento dentro | `rangeprops.ts:5-9`; `dummies.ts:2357-2365` | 0 | 0 |
| Armados salvo apoyo declarado; con modelo y tinta asignados | `dummies.ts:159-185,222-228`; `enemymodels.ts:27-35` | 0/6 | 0/6 |
| Constantes puras: escala de vida, `IMPACT`, tope de quemadura, frontera | `dummies.ts:58-69,133-135` | 0 | 0 |
| `impactKnock`: fijo → 0, daño 0 → 0, nunca pasa del tope | `dummies.ts:66-70` | 0/1000 | 0/1000 |
| Aspecto al azar dentro de bulto y accesorios declarados | `dummies.ts:196-203` | 0/1000 | 0/1000 |
| Colores de elemento = los cuatro del tipo `Element` | `dummies.ts:37,132` | 0 | 0 |
| Los kinds que consume `waves.ts` existen en el catálogo | `waves.ts:47-76` | 0/1000 | 0/1000 |

## Arreglos

Ninguno: todo medido a 0 sin tocar datos.

## Cumplido por el llamador

- Calles pasadas al spawner: `world.lanes` copia `RANGE_LANES` (`world.ts:89`), entregadas en `main.ts:373`.
- La escala de vida no toca jefes (constructor, `dummies.ts:879`) y los muñecos de práctica no reciben persecución («solo con vida», `dummies.ts:2356`): la cumple la construcción, no los datos.
- Orientación a la línea de tiro y rutas reales: Three (`dummies.ts:2354-2355,2360-2361`).

## Peticiones

- Amagos de `meleeWind` (`dummies.ts:1490-1491`): sigue abierta en el carril `ia-reaccion`; aquí no se toca.
- Si se quiere medir la colocación ejecutada (no parseada), hace falta un arnés de `Dummy` bajo DOM falso más pesado; hoy basta el literal.

## No verificado

Muñecos en partida real: mallas, rutas y daño de práctica en el campo.

Pruebas: `tsc --noEmit` 0; `dummies-sanos` 9/9; `rangeprops` 7/7 secuencial (consumidor citado).
