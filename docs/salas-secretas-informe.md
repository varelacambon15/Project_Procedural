# Salas secretas, atajos y retos opcionales

## Qué cambia al jugar
- **Sala secreta** (una como mucho por mapa, 55 %): una puerta disimulada distinta en cada tema. Unas se usan (un libro, un volante) y otras se abren a tiros (una válvula, un candado). La delatan la luz de las juntas, un cable o tubo, un ruido y, de cerca, un aviso. Tarda unos 3 s en abrirse. Dentro hay un cofre normal.
- **Atajo**: una puerta entre dos salas vecinas que se abre desde la más avanzada. Nunca salta al jefe ni a la salida.
- **Reto** (45 %): un poste en una sala despejada propone puntería, carrera o memoria. Sin castigo ni límite de intentos.
- Campaña también los lleva. Los cuatro niveles a mano que ya anunciaban una secreta la tienen siempre. Hack, ascensor y defensa no.

## Antes → después

| Salas del mapa | Premios grandes en cofres | Con secreta y reto | Mapas con atajo |
|---|---|---|---|
| 6 | 9,1 | 10,6 (+16 %) | 0 → 18 % |
| 9 | 16,7 | 18,2 (+9 %) | 0 → 35 % |
| 12 | 19,4 | 20,9 (+8 %) | 0 → 36 % |

Media si lo coges todo, sin contar lo que sueltan los enemigos. Precios y valores, intactos.

| Coste mirando la puerta (fundición) | Antes | Después |
|---|---|---|
| Llamadas de dibujo, cerrada | 61 | 83 |
| Llamadas de dibujo, abierta | – | 140 |

Ninguna pieza nueva pasa de 2.948 triángulos.

## Verificado
- 24 tests nuevos en verde: 420 mapas, los diez temas y las 30 etapas de campaña. Todo lo obligatorio se alcanza sin tocar nada opcional, nada se solapa y ningún enemigo sale dentro.
- Tests vecinos (incursión, campaña, objetivos, puertas, pasillos, minimapa, textos, temas) en verde; `tsc` limpio.
- Capturas a 960×470 y 1280×720 en `docs/capturas/salas-secretas/`.

## No visto en juego
- Una partida a mano, los sonidos ni los FPS con gráfica real.
- Si el tiempo de la carrera resulta justo.

## A saber
- Los mapas en línea, patio, zigzag o espiral no tienen atajo.
- Los niveles a mano conservan además su cofre secreto de siempre.
- Fallo anterior a esta rama, sin tocar: en Datacore (semilla 5742, 8 salas) una sala deja solo 0,65 m de paso entre estanterías y una caja.
