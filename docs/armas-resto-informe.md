# Resto de armas flojas · informe

Rama `claude/armas-resto`, sobre `claude/brazos-tacticos`. No toca las manos ni la posición del arma.

| Pieza | Antes | Ahora | Triángulos |
|---|---|---|---|
| Culata `x-k-skarn-61` | dos alambres sin apoyo para el hombro | cantonera nervada entre los dos | 8.343 → 8.815 |
| Culata `x-k-tundra-7` | varilla suelta debajo y 2 mm de aire en la bisagra | varilla fuera y casquillo que une tubo y bisagra | 13.785 → 13.733 |
| Guardamonte de `x-subfusil-1` | barra plana sin poste, con una lámina suelta en la empuñadura | pletina curva del cajón a la empuñadura | 17.955 → 18.236 |
| Guardamonte de `x-subfusil-3` | barra plana | pletina curva hasta el pozo del cargador | 12.694 → 13.013 |
| Punto de mira con el frente silenciado `x-mp9` | en un poste alto encima del silenciador | en la punta del asa del cajón, a la altura del alza | — |
| Boca con el frente `x-mp9`, que ya es un silenciador | dos silenciadores seguidos (6 de 1.000 subfusiles) | uno; el accesorio conserva sus efectos | — |

## Armas que cambian por semilla
Las piezas tienen otra silueta y el generador mezcla distinto en unas pocas: 2 de 400 subfusiles y 8 de 400 francotiradores.

## Comprobado
- Capturas de costado y en tres cuartos de los subfusiles 2, 10, 20, 22, 49, 54, 57, 75, 253, 401 y 418, y del francotirador 6379.
- `tsc` sin errores. Suite completa sin `effects`: 1.509 pruebas en verde y 2 omitidas.
- `tools/arreglar-piezas.mjs` se puede repetir sin que vuelva a cambiar nada.

## Pendiente
- Culatas estiradas hasta ×1,8 por el generador (fusil 28): se ven bien, pero los agujeros salen ovalados.
- Detalle de gatillos y miras del kit, bípodes, compensadores y bocachas.

## No visto
- Nada de esto se ha probado en partida.
