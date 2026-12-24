# Oleadas sanas: lo declarado — informe

Medición: `tools/olas-sanas.ts 2000 1` sobre la composición pura real: supervivencia = diseño de `waves.json` + `extraWave` encadenado como en `Waves.next` (oleadas 1–60); defensa = `coreWave` con `rng` sembrado en flujo continuo (oleadas 1–40). Sin presupuesto máximo declarado en ningún sitio: los conteos crecen lineales sin tope.

| Invariante | Promete | Antes | Después |
|---|---|---:|---:|
| Cada entrada de oleada cuenta >0 | `waves.ts:47-76,194` | 1,0 | 0 |
| Tipos en KINDS, sin maniquíes ni tirador | `waves.ts:53` | 0 | 0 |
| Ninguna oleada vacía | `waves.ts:50-72` | 0 | 0 |
| Jefe: 1 warden cada 5 oleadas, ninguno fuera | `waves.ts:48-49,105`; `waves.json:218` | 0 | 0 |
| Escolta del jefe corta (total menor que vecinas) | `waves.ts:48` | 0 | 0 |
| Escalado generado no decreciente (total y por tipo) | `waves.ts:46,167-168` | 0 | 0 |
| Mech: 1 solo en pares desde la 4.ª generada | `waves.ts:72` | 0 | 0 |
| Defensa: warden cada 5, longitud 8+3w (+1 jefe), sin vacías | `defense.ts:82-89` | 0 | 0 |
| Defensa: tipos en KINDS, sin maniquíes | `defense.ts:85` | 0 | 0 |
| Línea de aparición (datos) dentro de la sala | `waves.json:3-4`; `world.ts:1021` | 0 | 0 |

Antes por 1.000 entradas de oleada (2.016.000); el resto, por oleada o por partida según categoría. Ejemplo: oleada 8 (generada 3) con `sentinel=0` en las 2.000 partidas.

## Arreglos

1. **Sentinel a cero** (`waves.ts:68`): la guarda `n>=3` daba `floor((n-1)/3)=0` en n=3. Ahora `n>=4`; sin efecto en la cola (empuja 0), limpieza del registro de composición.

## Cumplido por el llamador

- Barajado de la cola y modificador: 40 % desde la 3.ª, nunca con jefe; el fijo diario cede ante el jefe (`waves.ts:195-200`).
- Vida +8 % por oleada generada al aparecer (`waves.ts:212`); posiciones de aparición con `Math.random` (`waves.ts:205`; defensa en `main.ts:2507-2509`, solo lectura). No puros: no medidos.

## Peticiones

- Spawn de oleadas: cablear `waves.ts:205` (y la aparición de defensa) a la selección de puntos de `kimi/b-aparicion-justa` cuando se integre. En esta base no existe `spawnpoint.ts`; no se reimplementa. Aquí solo consta que la línea de datos cae en la sala.

## No verificado

Oleadas en partida real: barajado, modificador sorteado, vida escalada y aparición efectivo.

Pruebas: `tsc --noEmit` 0; `olas-sanas` 8/8 + `waves` 1/1; `e12`+`gunmen` 12/12 (consumen `extraWave`).
