# Agarres y manos en primera persona (rama `claude/agarres`)

**Toca la primera persona** (`gun.ts`, `arms.ts` y la malla de los brazos), por encargo del usuario. No toca balanceo, respiración, miras ni dispersión.

## Qué cambia
- **Empuñadura (derecha).** El guardamonte se mide en la malla y el dedo medio se asienta justo debajo. Las empuñaduras muy tumbadas ya no arrastran la muñeca más de 20°.
- **Pistolas y revólveres (izquierda).** Agarre a dos manos de shooter moderno: la izquierda cubre los dedos de la derecha, pulgares adelante, antebrazos en V desde las esquinas al apuntar. Dorso y pulgares quedan por debajo de la línea de miras.
- **Armas largas (izquierda).** Los dedos cruzan por debajo y suben por el costado derecho (antes «señalaban» a la boca).
- **Guante y manga nuevos** (`tools/brazos-fp.mjs`): mismo esqueleto y colores cerrados. Dedos separados, nudillera moldeada, palma de cuero con parche de agarre, correa de velcro, costuras, pliegues y puño con dobladillo. El detalle fino va en dos texturas compartidas (52 y 342 kB); si no cargan, queda el color liso.

## Números
| | antes | ahora |
|---|---|---|
| Triángulos por brazo | 3.672 | 3.895 (tope 4.000) |
| Materiales por brazo | 9 | 4 |
| Medio, anular y meñique cerrados (40 armas) | fallaban, p. ej. fusil 3 | en todas |
| Revólver 3 apuntando | mano a 53 mm, mira a 42: tapada | despejada |

## Comprobado
- `tsc` limpio. En verde: grip, grip89, grip90, grip_target, grip_cortas, handhold, gripclear, e33, arms, codos, dedos, fistpose, vmpose, vmfit, poses, pose1612.
- Capturas miradas a 960×470: cadera, mira y dos momentos de recarga en pistola, revólver, subfusil, fusil, escopeta, francotirador, ametralladora y bullpup.

## No comprobado
- Con una GPU de verdad ni en Android (aquí se dibuja por software).
- La muerte usa la malla nueva sin sus texturas: guante liso.

## Herramientas
- `node tools/brazos-fp.mjs --texturas`: rehace malla y texturas (~40 s).
- `tools/capture/brazo.mjs`, `agarres.mjs` y `fp.mjs`: láminas del brazo suelto, de los agarres y de primera persona.
