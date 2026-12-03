# Modo Ascensor (81a): diseño final para aprobar — 03/12/2026

Se toma solo el formato de los modos de ascensor: una cabina que para en plantas y, al abrirse las puertas, pasa algo
distinto. El contenido, la estética y los eventos son nuestros, con la temática SIM//ProcNet.
Ya decidido el 29/11:
- tono de acción con tensión, no humor;
- sin fin y con récord de planta;
- botón de vuelta al hall cada 5 plantas;
- Zona de tensión;
- jefe cada 10 plantas;
- un solo jugador.

## Ficción
**SHAFT//** es un pozo de servicio de la simulación que baja por capas de memoria corrupta. Cada planta es un trozo
de un nivel «olvidado» del ProcNet. Cuanto más bajas, más rota está la simulación:
- más fallos visuales;
- enemigos más duros;
- mejor botín.

La IA del hall acompaña por radio con avisos cortos y calmados, en inglés.

## Bucle de una planta (máquina de estados)
`viaje (6–10 s) → llegada → puertas abiertas → evento (20–60 s) → aviso de cierre (5 s) → puertas cerradas → viaje`

- **Viaje:**
  - suena la música de viaje y la cabina vibra;
  - el indicador muestra la planta (−1, −2…);
  - la IA comenta por radio cada pocas plantas;
  - se recarga la vida y se reponen las granadas: es el respiro.
- **Evento:** sale de un mazo con pesos y semilla (la misma semilla da las mismas plantas, útil para un desafío diario
  en el futuro). No se repite el mismo evento en 3 plantas seguidas.
- **Cierre:** el evento termina por objetivo (todos muertos, botín cogido) o por tiempo. Si estás fuera cuando cierran
  las puertas:
  - en plantas de botín, te quedas encerrado y aparece una oleada;
  - pasados 20 s, la puerta se reabre.
- **Planta 5, 10, 15…:** aparece el botón **Volver al hall** en la cabina. Al pulsarlo te vas con todo.
- **Planta 10, 20…:** jefe. Planta 10: jefe de ProcNet nivel 1–2; luego, jefes con modificadores.

## Recompensas y riesgo (Zona de tensión, encargo 82)
- **Al subir de planta:** créditos y XP por planta superada, crecientes (×1,08 por planta).
- **Al morir:** pierdes los créditos ganados en la partida y los objetos no equipados que hayas recogido. Lo equipado se queda.
- **Bonus de salida en las plantas 5, 10, 15…:** cofre con 1 objeto garantizado de rareza mínima según la planta (5 rara, 10 épica, 20 legendaria).
- **Récord:** la planta más profunda, guardada y visible en el puesto del modo. Como las partidas son desechables, sin migración: el campo es aditivo.
- **Dificultad:**
  - nivel de enemigos = nivel del jugador + ⌊planta/4⌋;
  - tamaño de oleada: +1 cada 3 plantas;
  - desde la planta 15, modificadores (blindados, rápidos, vampíricos).

## Mazo de eventos (18)

| # | ES | EN | Tipo | Peso | Desde planta |
|---|---|---|---|---|---|
| 1 | Pelotón en el rellano | Landing Squad | combate | 10 | 1 |
| 2 | Asalto a la cabina | Cabin Breach | combate: entran por las puertas y por la trampilla del techo | 8 | 2 |
| 3 | Francotiradores al fondo | Long Hall | combate: pasillo largo, tiradores al fondo, coberturas | 6 | 3 |
| 4 | Enjambre | Swarm | combate: drones y rodantes kamikaze | 6 | 4 |
| 5 | Torretas despiertas | Sentry Wake | combate: torretas que se activan por fases; se pueden hackear | 5 | 5 |
| 6 | Arsenal olvidado | Lost Armory | botín: armero con 3 armas, coges una; 25 s | 7 | 1 |
| 7 | Cofre en llamas | Burning Cache | botín: cofre al fondo, el suelo se incendia por tramos | 5 | 3 |
| 8 | Cápsula de suministros | Supply Pod | botín: munición, granadas y vida; tranquilo | 6 | 1 |
| 9 | Fuga de gas | Gas Leak | peligro: gas que avanza; dentro de la cabina se filtra | 4 | 4 |
| 10 | Rejilla láser | Laser Grid | peligro: láseres móviles entre tú y un premio | 4 | 5 |
| 11 | Apagón | Blackout | peligro: oscuridad total, enemigos con visor; linterna y láser valen | 4 | 6 |
| 12 | Caída libre | Freefall | peligro: el cable falla y la cabina cae 3 plantas (saltas el récord, pero sin recompensa de esas 3); viaje con tirones | 2 | 8 |
| 13 | Eco de la simulación | Sim Echo | raro: sala vacía con fallos visuales y voces lejanas; un objeto raro si lo encuentras | 3 | 2 |
| 14 | Tu propio hall | Mirror Hall | raro: una copia rota del hall; tus armas en el armero, deformadas | 2 | 7 |
| 15 | Dos puertas | Two Doors | elección: izquierda segura con poco botín, derecha con élite y mucho botín | 5 | 3 |
| 16 | Trato del proxy | Proxy Deal | elección: pagas créditos por una ventaja hasta la siguiente salida (+20 % daño, regeneración…) | 3 | 4 |
| 17 | Contrato relámpago | Flash Contract | elección: objetivo cronometrado (matar a 15 en 30 s) a cambio de un premio | 4 | 5 |
| 18 | Guardián | Warden | jefe: solo en las plantas 10, 20… (no entra en el mazo) | — | 10 |

## Reutilización de lo que ya hay
- **Plantas:**
  - piezas de `arenagen` y `raidgen` con una puerta fija enfrentada a la cabina;
  - salas pequeñas (12 × 12 a 20 × 30 m), así que cargan rápido;
  - la cabina no se descarga nunca.
- **Enemigos:** `dummies`, la IA de escuadra, granadas telegrafiadas y avisos por radio.
- **Jefes:** los de ProcNet.
- **Pantalla de carga:** no hay; el viaje del ascensor tapa la generación de la siguiente planta.
- **Música:** `MusicDirector`, con escena nueva `shaft` (calma en el viaje, combate en los eventos).
- **Entrada:** puesto nuevo en la sala de mando.

## Piezas de trabajo (cuando lo apruebes)
- **81b (Blender):**
  - cabina de 4 × 4 × 3,2 m;
  - puertas dobles con pivotes `mov_puerta_L`/`mov_puerta_R`, trampilla `mov_trampilla` y botonera con pantalla;
  - marco de puerta de planta;
  - ≤3.000 triángulos por pieza.
- **81c (código):**
  - máquina de estados y mazo con semilla (`src/game/shaft.ts`, lógica pura con tests);
  - generador de plantas;
  - entrada desde la sala de mando;
  - récord en el guardado;
  - textos ES/EN.
- **81d:** los primeros 8 eventos: 1, 2, 6, 8, 9, 13, 15 y 17. Después el resto, en tandas.

## Preguntas para ti
1. ¿Te vale el nombre **SHAFT//**, o prefieres otro (Elevator//, Descenso, Pozo)?
2. **Caída libre** salta plantas sin recompensa: ¿te gusta, o mejor que solo dé un susto sin saltar?
3. **Tu propio hall** usa tus armas reales deformadas: ¿te parece bien?
