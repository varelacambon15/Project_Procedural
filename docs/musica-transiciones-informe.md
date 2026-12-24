# kimi/d-musica-transiciones: la matriz restante, un hueco menos

**Método.** Mismo banco que el turno anterior: potencia total, salto % por fotograma y desfase entre capas; criterios heredados (−1,5 dB, 6 %, 20 ms). amplío la matriz a lo no medido: defensa en frío, procnet5, bucles de jefe/defensa/título/mando/campo/carga, cambio de fase/oleada en la cola muda, ascensor (SHAFT), oscilación de escena (jefe y hall/campo), silencio, los cinco stings y carga en frío de 10 s. 11 casos nuevos en `tests/musica-entradas.test.ts` y 1 en `tests/music.test.ts`.

| Transición | Antes | Ahora |
|---|---|---|
| Carga en frío de 10 s (defensa) | mínimo −40 dB (potencia 0) | −0,0 dB, salto 0,0 % |
| Defensa (cargas 0,05–4 s), procnet5, SHAFT, oscilación con jefe y hall/campo | −0,0 dB, desfase ≤14 ms | igual |
| Bucles jefe, defensa, título, mando, campo, carga; fase/oleada en la cola | −0,0…−0,1 dB, salto ≤1,3 % | igual |
| Lista del hall (ambient-03→h1→ambient-03, en simulación) | 0,0 dB | igual |
| Vuelta desde silencio (1 s / 6 s) | salto 2,7 % / 1,3 %; pleno en 0,43 s / 2,52 s | igual |
| Stings levelUp/victory/defeat/legendary/levelDone (agachan a propósito) | mínimo −9,1 dB, salto 8,5 % | igual |

**El defecto.** A los 6 s sin sonar la pista nueva, la vieja se retiraba aunque solo fuera lenta: hueco mudo hasta que llegara. Ahora la vieja solo se retira si la nueva ha fallado de verdad (`error` o sin fuente); si va lenta, sigue a pleno hasta que suene. Contrapartida: una conexión colgada sin error dejará la música anterior sonando, no silencio.

**Ficheros.** `src/game/music.ts` (rama de espera en `enter()`), `tests/musica-entradas.test.ts`, `tests/music.test.ts`.

**Órdenes.** `npx tsc --noEmit -p .` → 0 errores. `npx vitest run tests/musica-entradas.test.ts tests/music.test.ts --minWorkers=1 --maxWorkers=2` → 26/26 (18+8). Con `$env:MUSICA_NUM="1"` salen los números de la tabla. `tests/tension.test.ts` → 6/6.

**Petición.** Medir con decodificador el final audible real de `ambient-03.ogg` (dura 1034,1 s y no está en `GRID`; los bytes/s no distinguen colas mudas, ni siquiera en `d1`). Si el sonido acaba antes, añadir su `end` a `GRID`.

**No verificado.** No lo he oído: son medidas en simulación, sin navegador en partida. Android y una carga real de red lenta, sin probar; tampoco el final audible citado arriba.
