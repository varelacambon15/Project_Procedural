# Arena de oleadas: lo declarado — informe

Medición: `tools/arena-sana.ts 2000 1` sobre `generateArena`/`mutateArena` puros con los límites reales de partida (x ±30, z −75,5..−1,5; `main.ts:2708`) y la composición pura de oleadas (`extraWave` + diseño). Violaciones por 1.000 intentos.

| Invariante | Promete | Antes | Después |
|---|---|---:|---:|
| Misma semilla → misma arena (ids incluidos) | `arenagen.ts:3` | 1000 | 0 |
| Boca del metro despejada tras mutar | `arenagen.ts:192` | 660 | 0 |
| Pasillo de entrada libre (caja completa) | `arenagen.ts:1,47` | 32,4 | 0 |
| Cobertura sobre atrezo sólido al mutar | `arenagen.ts:88-91` | 7,4 | 0 |
| Mutación: dentro de sala, acento nuevo, etapa+1, ≤prev+2 | `arenagen.ts:184` | 1,2 | 0 |
| Oleadas: tipos en KINDS, conteos >0 | `waves.ts:47-76` | 0,6 | 0 |
| Dentro de sala, sin solapes, cuenta 22/18–22, catálogo, línea de aparición libre | `arenagen.ts:47,159,172,177` | 0 | 0 |
| Jefe: 1 warden cada 5 oleadas, ninguno fuera | `waves.ts:48-49`; `waves.json:218` | 0 | 0 |
| Mini-jefe mech par desde la 4.ª generada | `waves.ts:72` | 0 | 0 |

## Arreglos

1. **Determinismo**: los ids salían de un contador global; ahora nacen por disposición (semilla) y en mutación continúan desde el máximo vivo.
2. **Metro**: desplazamiento y relleno ignoraban la zona del evento y la repoblaban; ahora la respetan.
3. **Pasillo**: `fits()` solo miraba el centro; un muro ancho cruzaba el pasillo. Ahora exige la caja completa fuera.
4. **Mutación fuera de sala**: el desplazamiento solo comprobaba el centro en x; un muro se salía por el borde. Ahora caja completa dentro.
5. **Atrezo**: al mutar, coberturas nuevas/desplazadas podían caer sobre atrezo sólido; ahora se respeta con el mismo margen de `free()`.
6. **Oleadas**: `sentinel=0` en la generada 3 (guarda `n>=4`); sin efecto en la cola, limpieza del registro.

## Cumplido por el llamador

- Semilla nueva, cuenta 22 y tema: `main.ts:2174,2709,3342`. Mutación tras el jefe y cada 3 oleadas: `main.ts:1794-1798`.
- Modificador 40 % desde la 3.ª, nunca con jefe (`waves.ts:196-199`) y puntos de aparición (`waves.ts:205`, datos `waves.json:3-4`): usan `Math.random`; solo se verificó que la línea cae dentro de la sala.

## Peticiones

Ninguna nueva.

## No verificado

Arena jugada en partida: mallas y colisiones (`arena.ts`), animación de la mutación y aparición real de enemigos.

Pruebas: `tsc --noEmit` 0; `arena-sana` 10/10; `arenavariedad` 4/4 secuencial (arenagen tocado, fichero intacto); `e12`+`gunmen` 12/12.
