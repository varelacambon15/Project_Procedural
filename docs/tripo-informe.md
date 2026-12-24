# Informe: modelos de Tripo en el juego (24/12)

Rama `claude/tripo-fusil`, desde `claude/agarre-astra`.

## Qué entra
| Grupo | Modelos | Triángulos | Antes |
|---|---|---|---|
| Armas `x-t-*` | 31, separadas en piezas (6 subfusiles, 5 escopetas, 5 revólveres, 5 bullpup, 4 fusiles, 3 pistolas, 2 ametralladoras, 1 de precisión) | largas 18-20 mil, cortas 10-12 mil | — |
| Accesorios de boca | 5 | — | — |
| Armaduras | 9 (tres pesos × casco, peto, piernas) | foto 8.000 · suelo 3.000 | 800-1.400 |
| Granadas | 7 diseños para 13 tipos | mano y foto 9.000 · vuelo 3.000 | 1 modelo recoloreado |
| Dron de escolta | 1, con cuatro hélices que giran | 2.994 | 1.008 |

Las fotos de referencia no están en el repositorio. Los diseños llevan cambios respecto a ellas (`raw/tripo/*.json` guarda la receta de cada uno).

## Qué cambia en el generador
- **Bullpup es una disposición, no una categoría:** hay subfusiles, fusiles, escopetas y de precisión bullpup, cada uno con los números de su clase.
- **Pistolas y revólveres importados mezclan piezas:** antes 0 de 500 semillas; ahora todas. La corredera se separa del armazón y su largo se ajusta.
- **La linterna y la venda ya no van sobre la corredera**, que se mueve al disparar: la linterna cuelga del raíl.
- **Armas de los enemigos en versión ligera:** ≤4.000 triángulos y una llamada de dibujo (antes 7.819-25.751 y 5-83).

- **Mangos de revólver:** el REV-H lleva los de DESPERADO o JUDGE-44 (el que llevaba parecía un palo con un taco), el `rb-454` ya no sale como arma base y JABALÍ no acepta el de ALCE.

## Pruebas cambiadas (valores esperados)
- `generator`: usa la clase del arma en vez de `type`; semilla de la serie SD 1673 → 1787.
- `revhsindonantes`: semillas 310, 1286 y 5739 → 300, 310 y 414.
- `acc77`, `apoyo`, `accdevice`, `balance-e05`, `armas-geo`: tratan los bullpup por su clase.
- `gadgetmodel`: el dron pasa de 1.200 a 3.000 triángulos y de 3 a 4 materiales.
- `e04`, `arma1612`: ajuste de búsqueda y de tiempo.

Suite completa (sin `effects`): 1.555 en verde, 2 omitidas.

## Sin comprobar
- Nada se ha jugado en una máquina con gráfica: solo capturas con dibujo por software.
- El dron a 3.000 triángulos se ve algo abollado de cerca; con 8.000 quedaría limpio, pero supera el tope del equipamiento.
- Unir con `claude/integra-mundo` da conflicto en `main.ts`, `inventory.ts`, `shop.ts` y `arma1612.test.ts`.
