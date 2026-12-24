# Fases de jefes: lo declarado — informe

Medición: `tools/jefes-fases.ts 2000 1` sobre las máquinas puras con escenarios sembrados. Mech y warden no tienen fases en puro (son `Dummy` Three): fuera de medición.

| Invariante | Promete | Antes/1000 | Después/1000 |
|---|---|---:|---:|
| Jefes de etapa cambian en el 66 % y el 33 % exactos | `stageboss.ts:2,24-25,231` | 0 | 0 |
| El núcleo cambia en el 66 % (`openAt`) y el 33 % exactos | `coreboss.ts:28,189` | 0 | 0 |
| Fases monótonas, sin repetir evento | `stageboss.ts:232-233`; `coreboss.ts:190` | 0 | 0 |
| Un golpe que cruza ambos umbrales pasa por fase 2 y 3 | `stageboss.ts:2`; `coreboss.ts:5` | 1000 | 0 |
| A vida 0 la fase final se alcanza antes de morir | `stageboss.ts:2`; `coreboss.ts:5` | 1000 | 0 |
| Contenido de fase: partes al 70 %/50 %, formas 1/2, módulos del núcleo | `stageboss.ts:236-252`; `coreboss.ts:193-201` | 0 | 0 |
| Todo ataque avisa ≥ `STAGE.warn` (0,9 s) / `CORE.warn` (1 s) | `stageboss.ts:23,312`; `coreboss.ts:30,217` | 0 | 0 |
| Fase 3 del núcleo: alterna láser doble y onda; fase 2 invoca | `coreboss.ts:33-36,235-246` | 0 | 0 |
| `roleTelegraph`: pose y sonido a los 0,5 s en los 7 papeles | `squadai.ts:24-25,223-233` | 0 | 0 |
| Cues de sonido de jefe: 4 tonos base y 7 cues con duración | `bossfx.ts:9-18` | 0 | 0 |

Por escenario sembrado (2000 semillas; avisos/alternancia en subconjunto).

## Arreglos

1. **Transiciones secuenciales** (`stageboss.ts:233-234`, `coreboss.ts:190-191`): un golpe de 100 % al 20 % saltaba a fase 3 con un solo evento; el llamador anuncia por evento (`bossfight.ts:224`), así que la fase 2 quedaba sin anunciar. Ahora cada fase intermedia se aplica con su evento.
2. **La muerte no corta las fases** (`stageboss.ts:258`, `coreboss.ts:202`): el golpe letal devolvía `dead` antes de `phaseCheck` y a vida 0 la fase era 1 o 2. Ahora las fases se aplican antes.

## Límites y peticiones

- `roleTelegraph` cumple en puro, pero `squad.ts:141` solo lee `cue`: pose y retardo son de la capa Three (petición de `ia-reaccion`, sigue abierta).
- Mallas, poses y daño al jugador: `bossfight.ts`/`waves.ts` (Three), citados no medidos.

## No verificado

Jefes en partida real: anuncios, poses, módulos y daño de láser/onda/franjas sobre el jugador.

Pruebas: `tsc --noEmit` 0; `jefes-fases` 17/17; `stageboss` 14/14; `coreboss` 5/5 (secuencial, ligero).
