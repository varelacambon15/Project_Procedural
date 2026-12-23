# Muertes e impactos

Capturas: `docs/capturas/muertes/`.

## Qué cambia en el juego

- Los cuerpos ya no atraviesan paredes, con física o sin ella. Antes, las de menos de 0,5 m no existían para los muertos.
- Sin física (y con fuego o descarga) hay una caída nueva; el cadáver dura entero 2,3 s, antes 0,85.
- Cada arma mata distinto. Pistola: desplome. Automática: gira. Escopeta: de espaldas. Francotirador: seco y girando.
- Cada zona también. Cabeza: desplome. Brazo: gira. Pierna: cae hacia quien dispara.
- Los vivos acusan el golpe donde les dan.
- El arma cae suelta.
- Daño, empujón y desmembramiento, intactos.

## Números (60 muertes simuladas por fila)

| Medida | Antes | Después |
|---|---|---|
| Pared de 20 cm con física, media / peor | 130 / 400 cm | 0 / 1 cm |
| Pared de 20 cm sin física, ya tendido, media / peor | 128 / 263 cm | 0,1 / 2 cm |
| Lo mismo, cayendo, peor | 263 cm | 18 cm |
| Temblor junto a cobertura con física, media | 1,8 cm/s | 0,1–1,2 cm/s según la tanda |
| Temblor sin física | 0 | 0–0,3 cm/s |
| Retroceso, pistola / escopeta, con física | 0,7 / 0,6 m | 0,8 / 2,2 m |
| Tiro en la pierna: ángulo de caída respecto al tiro | 9° | ~160° |

En campo abierto con física ya casi no temblaban.

Coste de 24 cuerpos cayendo a la vez: con física, sin diferencia medible; sin ella, de 0,2 a 3–5 ms por fotograma, y casi 0 ya tendidos.

Arreglado de paso: la física dejaba 10 cuerpos invisibles cayendo siempre.

## Verificado

- `tsc` limpio; pasan los tests de muertes, ragdoll, física, cortes, gore, desmembramiento, E09 y enemigos.
- Capturas a 960×470, 1280×720 y 1600×780, con y sin física.

## No visto en juego

- Partida a mano, móvil, incursión con muchos muertos ni pantallas de más de 60 Hz.
- Disparos reales: el tipo de arma está conectado, pero las capturas no aprietan el gatillo.

## Defectos conocidos

- Contra una pared, alguno queda doblado (peor caso, 3 de 18).
- Los cuerpos se atraviesan entre sí (como antes).
- Los vivos siguen metiendo brazos y equipo hasta 39 cm en la pared.
- Robots y muñecos sin esqueleto: caída antigua.
