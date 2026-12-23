# Cartelería (tarea 5)

Antes no había ninguna señal en las salas. Ahora cada una dice dónde estás, qué hay tras cada puerta y por dónde se va al final.

## Qué hay
- **Placa en cada puerta**: flecha, número y nombre de la sala a la que lleva, y si es la **ruta principal** (azul, con el color del tema), una **sección lateral** o **hacia la entrada** (grises).
- **Flecha y número pintados en el suelo** delante de cada puerta: amarillos en la ruta principal, blancos en el resto.
- **Número de sector** grande, pintado en la pared, con el nombre de la sala.
- **Plano «Estás aquí»**, girado según miras la pantalla.
- **Avisos de seguridad** y **pantalla de datos** propios de cada tema.
- Todo en español e inglés; se repinta al cambiar de idioma.

## Números (semilla 4242, 9 salas)

| | Antes | Después |
|---|---|---|
| Señales por mapa cerrado | 0 | 71-73 |
| Señales por mapa abierto (Azoteas, Arena, Nexo) | 0 | 33-35 |
| Mallas del mapa | 966 (Datacore) | 971 |
| Triángulos del mapa | 89.310 (Datacore) | 90.176 |

- El aumento es de 3 a 5 mallas y unos 1.000 triángulos en los siete temas medidos. Una sola textura por mapa (2048×2048).
- Montar el mapa puede tardar hasta 1 s más en este equipo.

## Verificado
- 13 tests nuevos y 14 vecinos en verde; `tsc` limpio.
- Siguiendo «ruta principal» se llega siempre al sector final (60 mapas), y cada placa lleva a la sala de verdad.
- Ningún cartel invade el paso. No frenan balas.
- Cada cartel se apoya en una pared lisa comprobada; si no la hay, usa un poste.
- Placa en más del 90 % de las puertas de cada tema. En la Arena, el 86 %: las gradas no dejan sitio.
- Capturas a 960×470 y 1280×720 en `docs/capturas/carteleria/`.

## No visto en juego
- Una partida a mano, ni el efecto en FPS con una gráfica real.
- Junto a las puertas nuevas de `claude/puertas` (su cartel va sobre el dintel; no deberían chocar).

## A saber
- Los postes no tienen colisión.
- Un mueble puede tapar parte de una placa desde ciertos ángulos.
- Campaña y hackeo usan los mismos mapas y también las llevan. Ascensor y defensa (una sola sala), cacería y supervivencia no.
