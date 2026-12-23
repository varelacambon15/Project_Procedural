# ia-fase3

Rama sobre `claude/avisos-ataque`. Plan: `.delegaciones/PLAN_IA_ENEMIGOS.md`.

## Qué estaba hecho y qué faltaba

Ya funcionaban (commits `15f3ae89`, `914e18f0`, `3f95d130`): papeles, flancos, coberturas bajas, granada del artillero, torreta del comandante, cúpula del sanitario, mina y reposición del francotirador, escolta del escudo, carga, rodeo, esquiva y repliegue al caer un élite.

Faltaba, y ya está:

- **Supresión:** si te pierden de vista, uno o dos fusileros disparan 5 s al último sitio donde te vieron. No saben dónde estás ahora.
- **Granada al escondido:** cae en ese mismo sitio si nadie te ve durante 2,5 s.
- **Asomarse:** detrás de una cobertura alta se esconden 2 s, salen por el canto que te ve, disparan y vuelven.
- **Retirada:** con un 35 % de vida o menos y compañeros vivos, corren a cubierto o junto al sanitario 4,5 s. Una vez cada uno.
- **Tus granadas:** la función existía, pero nadie la llamaba. A los 0,45 s de tenerla a los pies salen del radio por el lado libre. El escudo aguanta, y no huyen de humo, sirena ni tinta.
- **Sala:** los destinos de escuadra ya no pueden caer fuera de su sala.

## Simulación (enemigos reales, 6 semillas)

| Medida | Antes | Después |
|---|---|---|
| Disparos a tu escondite antes de encontrarte | 12 | 20 |
| Tiempo hasta encontrarte | 2,7 s | 2,7 s |
| Ángulo que cubren a tu alrededor | 207° | 183° |
| Disparos desde cobertura alta en 14 s | 45 | 51 |
| Tiempo a cubierto | 47 % | 49 % |
| Malherido: metros que se aleja | 4,0 | 8,1 |
| Malherido: segundos fuera de tu vista (de 2) | 0 | 2 |
| Soldados en el radio de tu granada al estallar (de 4) | 3,0 | 1,8 |
| Fotogramas fuera de la sala o dentro de un objeto | 0 | 0 |

## Cambios que debes saber

- Tus granadas alcanzan a menos gente si caen a la vista. La pegajosa ya pegada no se esquiva.
- Quedarse escondido deja de ser seguro.

## Verificado

- 10 tests nuevos y 82 vecinos en verde, sin cambiar valores esperados; `tsc` limpio.

## No visto en juego

- No he jugado estas peleas en pantalla. La granada al escondido solo está probada en su test: en la simulación te encuentran antes de que toque lanzarla.
- Si la dificultad sube demasiado en Pesadilla.
