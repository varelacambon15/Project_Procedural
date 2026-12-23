# 6 · Cielos y fondos

Rama `claude/cielos`. Capturas en `docs/capturas/cielos/` (izquierda, antes; derecha, después).

## Fallo de fondo, arreglado

Azoteas, Arena y Cacería **no mostraban su cielo ni su niebla**. Al empezar la partida, al cambiar de arma o al tocar un ajuste, el juego volvía a poner los del vestíbulo: la Arena salía con cielo blanco siendo de noche, y las calles de la Cacería se perdían en gris claro. Ahora, mientras una partida tiene cielo propio, el vestíbulo no los toca. Afectaba también a la niebla de los temas con techo.

## Qué hay nuevo

- **Cielo** (`src/game/sky.ts`): degradado, sol o luna, nubes en movimiento, estrellas y tres planos de siluetas con ventanas. Hacia abajo se ve la ciudad (o la rejilla, en el Nexo) perdiéndose en la bruma. No hay borde en ninguna dirección.
- **Torres** (`src/game/towers.ts`): las de Azoteas flotaban con la base cortada. Ahora tienen fachada, cornisas, equipos y antena, y bajan 75 m con niebla por alturas.
- **Las salas ya no cuelgan del vacío:** en Azoteas y Arena cada una descansa sobre su edificio.
- **Partículas del aire** por tema: polvo con viento, ascuas y motas de datos. La Cacería conserva su lluvia.
- **Público de la Arena:** eran cubos; ahora son figuras sentadas o con los brazos en alto. Pensadas para verse desde el foso, no de cerca.

## Medidas (media de 8 direcciones, centro de la sala)

| Tema | Llamadas de dibujo | Triángulos, máximo |
|---|---|---|
| Azoteas | 361 → 304 | 82.000 → 85.000 |
| Arena | 276 → 279 | 114.000 → 191.000 (el público) |
| Nexo | 408 → 420 | 158.000 → 162.000 |

Sin luces nuevas ni dependencias. En calidad baja, nubes más simples y la mitad de partículas.

## Verificado

- `tsc` limpio. 6 tests nuevos (`tests/sky.test.ts`): cielo y niebla propios en los tres temas, todo se restaura al salir, no se acumula al cambiar de mapa, no para balas y las torres llegan a la bruma. Tests de temas en verde sin cambios.
- Capturas miradas a 960×470 (los cuatro) y 1280×720 (Azoteas y Arena).

## No visto en juego

- Coste en una gráfica real: el cielo se calcula por píxel y aquí solo hay dibujo por software.
- Cambiar día/noche en ajustes a mitad de una partida.
- Supervivencia y Defensa se juegan bajo techo: no se han tocado.
- La Arena y la Cacería se ven ahora más oscuras al fondo que antes. Es el color que ya tenían escrito, pero conviene jugarlo.
