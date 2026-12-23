# Luminarias con forma real

Rama `claude/luminarias` (sale de `claude/suelos-techos`). Capturas en `docs/capturas/luminarias/`.

## Qué cambia en el juego

- **Incursión:** los paneles blancos del techo son ahora lámparas con carcasa, difusor, soporte y cable, distintas por tema: rejilla, campana de nave, losa, regleta con jaula, colgante de biblioteca o lineal. A cielo abierto hay faroles en el peto.
- **Pasillos:** no tenían ninguna lámpara; ahora hay una cada 6-8 m.
- **Paredes:** apliques, y un rótulo luminoso con número y tipo de sala (español e inglés).
- **Balizas** con cúpula y jaula en salas de jefe y de objetivo especial: giran mientras la sala está sellada.
- Algunas lámparas están fundidas o titubean. Con «Reducir destellos» todo queda fijo.
- **Complejo:** campo de tiro, oleadas, mando y puestos del vestíbulo; de noche, farolas y marcos de neón.
- **Cacería:** farolas.
- La luz pintada aclara suelo y paredes con caída calculada. Hay zonas algo más claras que antes, sobre todo en los pasillos.

## Antes → después

Semilla 11, media de los diez temas.

| | Antes | Después |
|---|---|---|
| Mallas por mapa | 984 | 990 |
| Triángulos, Media | 374 000 | 457 000 |
| Triángulos, Baja | 365 000 | 399 000 |
| Peor tema en Media (reactor) | 489 000 | 635 000 |
| Luces reales nuevas | – | 0 |

Cada lámpara: hasta unos 1 400 triángulos completa y 630 sencilla. En Media, las de techo alto usan la sencilla.

## Verificado

- Tipos limpios. `tests/luminarias.test.ts`, 25 de 25: presupuesto, sin luces reales, fuera del paso y de las puertas, sin parar balas, caída de luz y parpadeo. Pruebas vecinas en verde (raid, puertas, suelos, vestíbulo, atrezo, cacería).
- Capturas miradas: los diez temas en Media, tres en Baja, salas selladas, complejo y cacería.

## No visto en juego

- Fluidez: no medida en un equipo real, solo triángulos y mallas.
- Partida completa, calidad Alta, titubeo en movimiento y rótulos en español (las capturas salieron en inglés).
- Que ninguna luz moleste al marcador o a los enemigos: solo comprobado a ojo en las capturas.

## Límites y dudas

- En arena, azotea y nexo el cambio apenas se nota dentro de las salas.
- Sobre paredes casi negras la luz pintada se ve poco: multiplica el color que hay debajo.
- Sin tocar: ascensor; carteles y tiras de luz de la cacería.
