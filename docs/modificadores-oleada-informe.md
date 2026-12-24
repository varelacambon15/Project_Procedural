# Modificadores de oleada: lo declarado — informe

Medición: `tools/modificadores-oleada.ts 2000 1` sobre el catálogo puro, los textos y la selección pura (raid/campaña). La aplicación en partida vive en `waves.ts`/`main.ts` (Three + `Math.random`): se mide por parseo citado de sus reglas.

| Modificador | Promete (efecto) | Aplica en | Antes | Después |
|---|---|---|---:|---:|
| `fast` ×1,5 velocidad, recompensa 1,3 | `wavemods.ts:8`; texto +50 % | `waves.ts:216` | 0 | 0 |
| `tough` ×1,8 vida, recompensa 1,5 | `wavemods.ts:9`; texto 80 % más | `waves.ts:212` | 0 | 0 |
| `swarm` +10 cyberpistol, recompensa 1,3 | `wavemods.ts:10`; texto 10 extra | `waves.ts:200` | 0 | 0 |
| `noregen` sin regeneración, recompensa 1,4 | `wavemods.ts:11`; `waves.ts:952-957` | `main.ts:1790,2216,2569` pone la bandera | 0 | 0 |
| `lethal` ×1,7 daño, recompensa 1,4 | `wavemods.ts:12`; texto 70 % más | `waves.ts:216` | 0* | 0 |
| Todos: recompensa >1 al cerrar la oleada | `wavemods.ts:3-4` | `waves.ts:632` | 0 | 0 |
| Selección: nunca con jefe; azar 40 % desde la 3.ª | `waves.ts:196-199` (índice ≥2) | llamador (`Math.random`) | 0 | 0 |
| Forzado del día desde la 2.ª; campaña nunca en el jefe | `waves.ts:198`; `campaign.ts:326-327` | llamador / puro | 0 | 0 |
| Raid: sin repetir; créditos = base × producto de rewards | `raidmissions.ts:70-75` | puro (2000 semillas) | 0 | 0 |

*Antes: el daño ignoraba la guarda de jefe (`!k.boss`) que sí llevan vida y velocidad; el mech (jefe, en oleadas generadas desde la 4.ª) recibía el ×1,7 de `lethal`.

## Arreglo

- **Guarda de jefe en el daño** (`waves.ts:216`): `M.dmg` pasa a `(M && !k.boss ? M.dmg : 1)`, igual que `M.hp` y `M.speed`. Un punto de aplicación de nueve medidos.

## Cumplido solo por el llamador (citado, no ejecutado)

- Sorteo por oleada con `Math.random` y barajado de la cola (`waves.ts:195-199`).
- `noregen`: `main.ts` pone `php.noRegen` al empezar oleada/campaña/hack y al acabar lo apaga; la guarda vive en `PlayerHealth.update` (`waves.ts:957`).
- Textos `wm.*`/`wm.d.*` en inglés y español: el número de cada descripción coincide con la tabla.

## No verificado

Oleadas con modificador en partida real: sorteo, avisos en pantalla y daño efectivamente recibido.

Pruebas: `tsc --noEmit` 0; `modificadores-oleada` 8/8; `waves` 1/1 secuencial.
