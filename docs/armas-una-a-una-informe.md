# Armas una a una (E37)

Rama `claude/armas-una-a-una`. Se rehace con `node tools/pulir-modelos.mjs --write` (parte siempre de los modelos de `86eb2b3e`, 1 min).

## Qué cambia

- **Bordes y luz**: 499 modelos (375 armas y 124 accesorios) con cantos biselados, normales suaves y sombra de contacto. Triángulos por arma: media 4.121 → 6.602; máximo 20.649 → 20.278.
- **Piezas simples**: empuñaduras y culatas talladas de nuevo, relieve en cajones y guardamanos lisos, cañones cuadrados torneados.
- **Cargadores**: 62 revisados. Los rehechos son un arco limpio de ancho constante, con base a escuadra en dos piezas, lomo, nervios y testigos de munición. Ninguno asoma por las paredes del pozo.
- **Armas calcadas de una real**: cambian culata, cargador, collar del pozo y chapas.
- **G36 (FALKE-36 y G36C)**: sin asa de transporte; raíl bajo en su sitio. La G36C conserva su alza y su punto, bajados al raíl, y su guardamanos llega ya hasta el cajón.
- **SHRYKE-B**: sin caja ni cinta. Cargador curvo en el pozo que ya tenía y tapa donde entraba la cinta.
- **KARHU-62**: gatillo y retén nuevos.
- **Encaje**: dos familias de pozo (`fusil`, 9 armas; `ak`, 4) que se prestan cargadores aunque sean de otro tipo; culata y guardamanos ajenos cierran la mitad de la junta; el taco de una mira llega a todas sus patas (antes medía siempre 5 cm).

## Verificado

- `tsc` sin errores. Suite sin `effects.test.ts`: 1.483 en verde, 2 omitidos que ya lo estaban.
- Paredes hacia dentro: había unas 60 piezas tras el primer pulido; corregidas.
- Capturas del arma suelta: los modelos con cambio de diseño y 32 armas generadas al azar.

## Avisos

- `tests/pack6.test.ts`: el tope por arma sube de 7.500 a 15.000 triángulos, por el detalle pedido.
- `tests/apoyo.test.ts`: cinco semillas más en la muestra. En las antiguas ya casi no hay nada que asentar y no se llegaba al mínimo de casos; el mínimo no cambia.
- Una misma semilla puede dar otra arma. Las armas guardadas no cambian de receta, solo de aspecto.

## No visto

- En el juego, en primera persona, ni FPS en Android: hay más triángulos por arma.
- La TIDAL-12 (retirada, ya no sale) se queda sin pulir: trae las normales al revés.
- Flojo todavía: cajas de munición (M249, MG4, BASTION-L), empuñadura de la KRAIT, miras de hierro sobre tacos altos y manchas pentagonales de la textura de desgaste.
