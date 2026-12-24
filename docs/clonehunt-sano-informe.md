# Cacería del clon en datos puros — informe

Medición: `tools/clonehunt-sano.ts 2000 1`. Puros ejecutados (`cloneai`, `huntterm`, `districtgen`); escena Three y victoria/derrota por parseo citado (`clonehunt.ts`, `main.ts` solo lectura).

| Invariante | Promete | Antes | Después |
|---|---|---:|---:|
| Ficha de «clone» en el catálogo estático, sin cast en runtime | `dummies.ts:71`; `clonehunt.ts:371-372` | 2/49 | 2/49* |
| Campos del literal válidos para `Kind`; humanoide válido | `dummies.ts:46-53`; `enemymodels.ts:23,37` | 0 | 0 |
| Un solo clon: un spawn, un cerebro, sin persecución propia | `clonehunt.ts:134,375-378` | 0/6 | 0/6 |
| Vida = DPS×(8+7·diff) en 700-1800; arma topada (2000 semillas) | `cloneai.ts:161-174` | 0/16000 | 0/16000 |
| Dificultad, única perilla, monótona en todo | `cloneai.ts:10-25,149-154` | 0/251 | 0/251 |
| Cerebro: órdenes válidas, no dispara con el gancho | `cloneai.ts:94-127` | 0/4000 | 0/4000 |
| Distrito: conteos, spawns y extracción apartados, grafo alcanzable | `districtgen.ts:11-17,142-156` | 0/8000 | 0/8000 |
| Terminal acotado a 0..hold (1,5 s; revelado 8 s; extracción 3 s) | `huntterm.ts:21`; `clonehunt.ts:31-32` | 1/42 | 0/42 |
| Victoria al morir, extracción al completar, derrota en `main` | `clonehunt.ts:436,447`; `main.ts:1903` | 0/4 | 0/4 |

## Arreglo

- **Fuga del terminal** (`src/game/huntterm.ts:26`): al soltar con progreso por encima de `hold` devolvía 1,95 con `hold` 1,5, contra la cota 0..hold de su doc. Una línea: `Math.min(hold, …)`. Terminales 1/42 → 0/42.

## *Destino de la ficha: petición renovada (no movida)

La ficha vive en runtime (`clonehunt.ts:372`, con cast a `Record<string, unknown>`), no en `KINDS`. Moverla rompe cosas medibles, así que no se fuerza:

1. `tests/audio-enemigos.test.ts:60` exige el conjunto sin voz exacto de 6; «clone» no está en `FOE_VOICES` (`src/game/foedefs.ts:22-42`): al entrar en `KINDS` ese test cae. Hace falta decidir antes si el clon tiene voz o es mudo declarado en `foedefs.ts`.
2. `src/game/main.ts:1689` enumera `Object.keys(KINDS)` para calentar shaders: aparecería un `warm-clone` en cada arranque.

Petición exacta: añadir `clone` en `src/game/dummies.ts:71` y `clone: "soldado_base"` en `src/game/enemymodels.ts:27-35`; quitar el registro de `clonehunt.ts:371-372` (y su import de `:15` si queda huérfano); resolver voz/mudez en `foedefs.ts:22` y ajustar `audio-enemigos.test.ts:60`; aceptar el calentamiento de `main.ts:1689`. El literal actual ya cumple el tipo `Kind` (medido a 0).

## No verificado

Clonehunt jugado en partida: cazar y matar al clon, subir a tejados, extraer, y su silencio en pasos/daño (sin entrada en `FOE_VOICES`).

Pruebas: `tsc --noEmit` 0; `clonehunt-sano` 12/12; `cloneai` 9/9; `huntterm` 9/9, secuencial.
