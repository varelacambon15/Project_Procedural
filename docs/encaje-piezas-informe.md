# Encaje de piezas en las armas (rama `claude/encaje-piezas`, sale de `claude/agarres`)

52 commits, uno por cambio, con sus números. **Toca la primera persona**: `gun.ts`, `arms.ts` y `anim.ts` (altura de la mano, apuntado, foco) y `assembler.ts` (miras, anclas, materiales).

## Qué cambia
- **Juntas.** 12 armas estaban modeladas torcidas (hasta 7,2°): niveladas. El corte entre mango y cajón se mide en 126 modelos. Bocas centradas en su cañón en 18 armas (hasta 33 mm fuera).
- **Piezas mal repartidas.** Gatillos y guardamontes que viajaban con la empuñadura prestada pasan al cajón (28 armas y las sueltas). Los 187 cajones, revisados: 9 gatillos nuevos.
- **Cargadores.** Asientan en su brocal; el que va dentro del mango no se presta; tambores a la medida.
- **Miras.** Una sola por arma: fuera las fundidas en 14 cajones. Ametralladoras y bullpups por código llevan miras de hierro (98 de 120 apuntaban por el lomo).
- **Kit.** Rehechas miras, supresores, luces, empuñaduras delanteras, culatas y bombeo.
- **Huecos.** Las armas se pintan por las dos caras (178 de 336 modelos se veían huecos por algún lado).

- **Mano de disparo.** Mide bien los guardamontes finos: las pistolas del kit la llevaban 5 cm baja. En cajones bajos (vector, gseries) el pulgar ya no pasa por encima.

## Números
| | antes | ahora |
|---|---|---|
| Piezas sueltas (112 armas) | 23 | 2, no a la vista |
| Armas con dos puntos de mira (360) | 8 | 0 |
| Punto de mira en el aire (450 subfusiles) | 3 | 0 |
| Mango propio más alto | 266 mm | 193 mm |

## Tests cambiados (avisar)
Ningún umbral. Semillas, porque cambian las recetas: `generator` (SD-45, 454→1673) y `armas-geo` (R003, 215→843). `apoyo` mide tres semillas más y `e31piezas`, dos. `miras_ads` pasa `sightZ`. Nuevos: `miras_apoyo` y `rayo`.

## Comprobado
`tsc` limpio. Suite completa sin `effects`: 1.509 en verde, 2 omitidos, 0 fallos.

Capturas de taller miradas en todas las clases; apuntando en el juego, 14 armas alineadas.

## No comprobado
- Con una GPU de verdad ni en Android.
- Los tambores, gatillos y guardamontes nuevos, solo en el taller.
- El coste de pintar a dos caras en móvil.

## Pendiente
Guardamonte del `x-subfusil-1` sin poste; culata del krone-sg estirada; punto de mira sobre algún silenciador.

## Herramientas (en este orden)
nivelar-modelos, centrar-bocas, detallar-cajones, arreglar-piezas, tapar-rendijas, detallar-cargadores, detallar-kit, rehacer-miras, cortar-mangos, medir-juntas, asentar-correderas.
