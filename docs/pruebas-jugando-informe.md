# Bot que juega partidas enteras (tarea 28)

Rama `claude/pruebas-jugando`. Se lanza con `node tools/bot/jugar.mjs --modos hack --semillas 0-19`.

El bot anda, apunta, dispara y usa las máquinas como un jugador, pero no muere: apunta los golpes que matarían. Son 20 semillas en cada uno de los 7 modos.

## Resultado

| Modo | Primera tanda | Con las perdidas repetidas tras los arreglos |
|---|---|---|
| Incursión | 19 | 20 |
| Cacería | 20 | – |
| Supervivencia | 19 | 20 |
| Defensa | 19 | 20 |
| Ascensor | 17 | 20 |
| Hackeo | 14 | 20 |
| Campaña | 15 | 16; las otras 4 fallan por objetivos ya arreglados en `claude/objetivos` |

No es otra tanda completa: solo he repetido las que se perdieron, algunas una sola vez.

## Arreglado

| Fallo | Antes | Después |
|---|---|---|
| Pilares y estantes que se atraviesan | 289 de 296 | 0 |
| Enemigos atrapados en la pared o fuera de la sala | 4.096 de 18.382 puntos | 18 |
| Hackeo 15, bloqueado por eso | 2 de 3 partidas | 0 de 4 |
| Enemigos que saltan el muro (Arena, azotea) | sala sin terminar | vuelven a los 2 s |
| Ascensor: cabina que choca con la pieza central | 9 de 60 plantas | 0 |
| Escalera dentro de la cabina o tapando su puerta | 29–36 % | 0 |
| Drones metidos en balcones, sin recibir balas | sí | los esquivan |
| Campaña: «recuperar» y «eliminar» que no terminaban | sí | terminan |

## Verificado
- `tsc` limpio, tests nuevos y vecinos en verde.

## Queda
- Hackeo 4: antes del último arreglo se acabó el tiempo una vez con un granadero vivo; después, 2 de 2 ganadas.
- Pasar el bot sobre todas las ramas juntas, para la campaña.
- En defensa el bot sale alguna vez del borde del mapa andando, sin caerse. No lo he investigado.
- Las partidas no salen idénticas con la misma semilla: un fallo raro puede no repetirse.

## No visto
- Una partida jugada por una persona, ni FPS en gráfica real.
- Si el bot puede, un jugador puede; al revés no siempre.
