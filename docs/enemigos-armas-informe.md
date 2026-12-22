# enemigos-armas — informe

Sale de la base común (`claude/mundo-base` no existe en el remoto). No se ha tocado ningún modelo de arma ni `src/weapons/`.

## Qué pasaba

- La mano izquierda iba al aire: los brazos seguían ángulos fijos, iguales para una pistola y un fusil de francotirador.
- El cañón apuntaba siempre al frente del cuerpo y en horizontal, aunque estuvieras más arriba o más abajo.
- **Las balas, el fogonazo y el láser del francotirador salían del pecho.**
- El cibersoldado que dispara ráfagas de subfusil llevaba una pistola.

## Qué hay ahora (`src/game/gunpose.ts`)

- La postura parte del arma: culata al hombro y cañón al blanco, y los dos brazos van a ella. Arma baja y cruzada cuando no te tienen a tiro.
- Las armas son las mismas del generador que lleva el jugador, en rareza común.
- Culatazo en cada disparo; un brazo tocado baja el arma.
- Fogonazo alargado en la boca. El artillero y el francotirador, que no tenían, también.
- Los de cuerpo a cuerpo con arma larga (básico, grande, recio, élite, comandante) la llevan a dos manos entre golpe y golpe.

| Medida (8 tipos que disparan, 4 blancos a distinta altura) | Resultado |
|---|---|
| Mano derecha a la empuñadura | 0,0 cm |
| Mano izquierda al eje del arma | 0,9-4,4 cm |
| Desvío del cañón respecto al blanco | 0,0° |
| Fogonazo a la boca | menos de 6 cm (antes, más de 40) |
| Coste con 50 soldados | 0,34 ms por fotograma |

## Cambios de juego que debes saber

- **No disparan de espaldas**: esperan a tenerte a menos de 52° de su frente. Pueden tardar unas décimas más en el primer tiro si les sorprendes por detrás.
- Si la boca asoma al otro lado de una pared, la bala sale del pecho, como antes.
- Daño, cadencia y alcance no cambian.
- Pediste dejar como están al granadero y al incinerador: su aspecto no cambia. El granadero sí empuña con las dos manos.

## Verificado

- `tsc` limpio; 3 tests nuevos y 130 de enemigos en verde.
- Capturas a 960×470 y 1280×720 en `docs/capturas/enemigos-armas/`.
- `arma1612.test.ts` supera su límite de 5 s en esta máquina, también en la base sin estos cambios (unos 6 s). Con límite de 30 s pasa entero.

## No visto en juego

- Una partida real: solo escenas preparadas.
- Jefes, guardián y los que llevan pistola sin disparar siguen con su postura anterior.
