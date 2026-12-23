# Variantes de enemigos (tarea 8)

Rama `claude/enemigos-variantes`, sobre `claude/muertes`.

## Cómo se leen
Tres reglas, iguales en todo el juego:

- **Tela = dónde estás.** Cada tema tiene su uniforme: camuflaje propio, polvo del sitio en las botas, desgaste y forma de mochila (botella, petate, concha, bastidor o caja). Y la chapa de los robots cambia de tono.
- **Chaleco y visor = qué hacen.** Son los colores de siempre de cada tipo.
- **Casco y hombreras = cuánto mandan.**

| Rango | Casco | Quiénes |
|---|---|---|
| Tropa | de la tela | raso, básico, fallo de código |
| Especialista | acero | asalto, escopetero, francotirador, invocador, sanitario |
| Élite | latón, con hombreras | élite, grande, robusto, guardián |
| Mando | hueso, con hombreras | capitán, comandante |

Además, calcomanías gastadas por el uso: galones, emblema del sitio, número y símbolo del papel en la espalda. El sanitario conserva siempre el blanco, el botiquín verde y la cruz roja.

## Números

| | Antes | Después |
|---|---|---|
| Uniformes | 1 | 11 (10 temas y el de la casa) |
| Rangos distinguibles por el casco | 0 | 4 |
| Triángulos por soldado | ≤ 3.983 | ≤ 3.991 |
| Llamadas de dibujo por soldado | n | n + 1 |
| Texturas nuevas | – | 1 para todos (768×480) |

## Verificado
- 7 tests nuevos y 129 vecinos en verde; `tsc` limpio; ningún valor esperado cambiado.
- Dos uniformes nunca se confunden, y los cuatro cascos se distinguen en los once.
- Todos los soldados caben en 4.000 triángulos y enseñan su galón.
- Capturas en `docs/capturas/enemigos-variantes/` (el «antes» es la base común, sin las tareas 9, 10 y 12).

## No visto en juego
- Un combate a mano ni los FPS con gráfica real.
- Las calcomanías en un cadáver quemado o desintegrándose.
- El ascensor y la defensa, que usan el uniforme de su sala.

## A saber
- Es solo aspecto: vida, daño y comportamiento no cambian.
- Incinerador, granaderos y kamikaze siguen como estaban. Los jefes tampoco llevan variante.
- El rango va por tipo de enemigo. No hay «veteranos» dentro de un mismo tipo: no serían más duros y engañaría.
- Si el pecho va lleno de equipo, faltan calcomanías; el capitán lleva el galón detrás.
- En oleadas y campo de tiro usan el uniforme de la casa.
