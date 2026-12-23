# avisos-ataque

Rama sobre `claude/enemigos-animacion`. Peor caso simulado: apareces de golpe a su alcance.

## Aviso por ataque (ms, antes → después)

| Enemigo | Ataque | Antes | Después |
|---|---|---|---|
| Pequeño, *glitch* | golpe | 150 | 350 |
| Básico | golpe | 300 | 367 |
| Élite, comandante | golpe | 250 | 350 |
| Guardián (`guardian`) | golpe | 367 | 417 |
| Grande, robusto | golpe | 500 | 500 |
| Jefe `warden` | golpe / ráfaga | 500 / **0** | 500 / 533 |
| Araña, sabueso, enjambre | golpe | **0** | 350 |
| Dron, torreta | disparo | **0** | 400 |
| Centinela | primer disparo | **0** | 733 |
| Rodante artillero | primer disparo | **0** | 500 |
| Mech | disparo / misiles | **0** / 1400 | 500 / 1400 |
| Soldados con arma, lanzador | disparo | 367 | 367 |
| Escuadra | granada | 1383 | 1383 |
| Francotirador | láser | 1183 | 1183 |
| Bombardero | bomba | 1183 | 1183 |

Corregidos 14 tipos. Sin medir, según el código: jefes de etapa 900, núcleo 1000, módulos 450 y minas 600.

## Cambios

- **Imagen:** brillo en la boca del arma (o delante del cuerpo) y un aro que se cierra hasta el golpe; rojo si hace 12 o más de daño, naranja si no. Sin luces.
- **Sonido:** antes, ninguno. Seis avisos procedurales con posición (golpe, disparo, carga, láser, caída, pitido) que suben hacia el impacto. Máximo cinco a la vez y prioridad al más cercano.
- **Kamikaze:** comportamiento y aspecto intactos; ahora pita más deprisa al acercarse.
- **Error corregido:** el centinela y el rodante de reserva (salen si falla su modelo) daban error al crearse.

La cadencia y el daño no cambian: la espera corre durante el aviso.

## Verificado

- Dos tests nuevos: uno falla si un ataque baja de 350 ms o no suena; otro revisa ondas y voces.
- 63 tests vecinos en verde sin cambiar valores esperados; `tsc` limpio.
- Capturas a 960×470 y 1280×720 en `docs/capturas/avisos-ataque`, con el aviso colocado a mano.

## No visto en juego

- El volumen frente a disparos y música no se ha escuchado con altavoces.
- Si 350 ms bastan jugando de verdad en las dificultades altas.
- El rendimiento con muchos avisos a la vez en una gráfica real.
