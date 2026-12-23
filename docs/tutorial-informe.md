# Avisos de los primeros minutos (tarea 19)

Rama `claude/tutorial`, sobre `claude/menus-pulido`.

## Qué había
Un mensaje al empezar partida nueva (la cápsula gratis y los muñecos) y la fila de teclas de abajo. Ninguna mecánica se explicaba al aparecer.

## Qué hay ahora

| Aviso | Cuándo sale |
|---|---|
| Cúbrete | te disparan y te queda menos del 70 % de vida |
| Recarga | queda un cuarto de cargador o menos en pleno combate |
| Súper listo | cargado y con enemigos cerca |
| Granada | dos enemigos o más y llevas granada |
| Equipamiento | en combate, con una carga lista |
| Taller | delante del banco con un arma |
| Punto de habilidad | subes de nivel y no hay pelea |
| Mochila | llevas un arma guardada y no hay pelea |

## Reglas
- Uno a la vez, de 5 a 9 segundos, con 12 de descanso entre dos.
- Salen una sola vez, también entre partidas: se guardan en el navegador.
- Lo que haces por tu cuenta no se explica. Si haces lo que pide, el aviso se va.
- Muestran tu tecla, tu botón del mando o el icono táctil, aunque los hayas cambiado.
- Esperan si hay un mensaje emergente, un menú o un súper en marcha.
- En Ajustes: «Avisos de la primera vez» (sí/no) y «Volver a verlos».

## Números

| | Antes | Después |
|---|---|---|
| Mecánicas explicadas al aparecer | 0 | 8 |
| Solapes con el HUD en las vistas probadas | – | 0 |

## Arreglado de paso
En móvil vertical el mensaje emergente podía estirarse hasta tapar media pantalla.

## Verificado
- 13 tests nuevos (repetición, orden, descanso, apagado, datos dañados, idiomas). `tsc` limpio.
- En el navegador: «Cúbrete» a 1280×720, 960×470 y móvil (apaisado y vertical); «Taller» en inglés a 1280×720. Capturas en `docs/capturas/tutorial/`.

## No visto en juego
- Los otros seis en el navegador: solo por tests.
- Una partida a mano, un mando y un móvil de verdad.

## A saber
- Quien ya tiene partida también los verá, una vez cada uno.
- En móvil no hay botón de equipamiento, así que ese aviso no sale allí.
