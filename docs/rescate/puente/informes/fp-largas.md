# fp-largas: encuadre de las armas largas y mano de apoyo (2026-12-19, Claude)

## v2 (tras el rechazo del usuario: «torcidas hacia arriba», «alejadas», «SMG 1, 2 y 10 estaban bien antes»)
Commits nuevos encima, sin reescribir la historia:
- `f0f36b08`: revierte los 6 commits de encuadre v1. `anim.json` vuelve a ser **idéntico a 8ebef276**: sin roll, sin subir la boca y con la misma distancia. Subfusil exacto.
- `aef3aa86`: revierte `9a71280a` (SUPPORT_REACH_ANCHOR 0,78 → 0,87). Ese alcance también lo usa la mano DERECHA anclada, y cambiaba el brazo derecho de los subfusiles.
- Se queda `c9b374e1`: la mano izquierda va unos cm más atrás en el guardamanos. No mueve el arma y no afecta al subfusil (comprobado en las capturas).
- `e12beb29` **fusil**: el arma se traslada unos 2 cm a la derecha y 1,5 cm hacia abajo, sin girarla. grip [0,655, 0,89] → [0,685, 0,93]; muzzle [0,52, 0,565] → [0,531, 0,58]. El cabeceo no sube (fusil 18: 0,014 → 0,005 rad) y la boca queda algo más baja.
- `af0f2e7b` **bullpup**: misma distancia y escala. grip [0,73, 0,86] → [0,78, 0,94]; aim [0,04, 0,08] → [0,10, 0,06]. La boca queda a la misma altura de pantalla (y 0,576 → 0,581; 0,563 → 0,562; 0,552 → 0,551).
- Francotirador, escopeta y ametralladora: encuadre sin tocar.

**Verificado:** comparativas a tres columnas (referencia recortada | 8ebef276 | después) con el veredicto de cada arma, en `capturas\largas\v2\<clase>-ref-antes-despues.png`.
- Subfusiles 1, 2 y 10: iguales que antes.
- Fusil: algo más parecido. La culata del 18 tapa menos, pero sigue enorme por la geometría de la base (P4).
- Bullpup: más parecido; ya no invade el centro ni el borde superior. Aún va más horizontal que la referencia.
- Resto: solo la mano izquierda, apenas más parecido.
- Apuntado: miras centradas en las 6 clases (`v2\apuntado-v2.png`).

**No visto en juego:** movimiento, recarga e inspección.

---
(Lo que sigue es la v1, rechazada y revertida.)

Rama `sonnet/fp-largas` (desde `8ebef276`), worktree `[ruta local quitada]`. Sin push ni merge. **Pendiente de OK del usuario e integrar.**

## Diagnóstico
- No era un giro por clase. El encuadre se resuelve por objetivos en pantalla (`hipframe.solveHip`). Con la empuñadura alta y casi al centro (0,655; 0,89) y la boca en el centro, el cañón iba casi horizontal (cabeceo de 0,01 a 0,05 rad). La culata va **por encima** de la empuñadura y su extremo quedaba a 1-5 cm de la cámara (sonda: z = 0,013 m en el fusil 18), así que entraba enorme por el borde derecho y el arma se veía de perfil.
- Mano izquierda: estaba en el 45-60 % del tramo empuñadura→boca. Con la perspectiva parecía la boca. El brazo se resolvía con el hombro a 0,87 × su largo (casi recto).

## Commits (antes → después)
| Commit | Clase | Cambio en `anim.json` (frame) |
|---|---|---|
| fcf03d94 | fusil | grip [0,655, 0,89]→[0,74, 0,95]; muzzle [0,52, 0,565]→[0,58, 0,52]; roll 0→0,15 |
| 86f7e733 | francotirador | igual que el fusil |
| 9d9e9690 | subfusil | grip [0,70, 0,90]→[0,74, 0,95]; aim [0,03, 0,05]→[0,18, 0,06]; roll 0,15 |
| 313872e5 | escopeta | grip [0,69, 0,89]→[0,74, 0,95]; aim [0,015, 0,05]→[0,13, 0,06]; roll 0,15 |
| 61c3f760 | ametralladora | grip [0,68, 0,86]→[0,74, 0,95]; aim [0,02, 0,02]→[0,18, 0,04]; roll 0,12 |
| 33559358 | bullpup | grip [0,73, 0,86]→[0,80, 0,99]; aim [0,04, 0,08]→[0,24, 0,05]; depth 0,36→0,46; roll 0,12. **Sin cambiar la escala.** |
| c9b374e1 | mano de apoyo | `supportParameter`: fusil 0,62→0,45, francotirador 0,70→0,50, ametralladora 0,50→0,38, escopeta 0,60→0,45. Tope de alcance 0,28→0,24 m (ametralladora 0,36→0,30). Test `grip_target` actualizado |
| 9a71280a | brazo de apoyo | `SUPPORT_REACH_ANCHOR` 0,87→0,78 (codo de ~120° a ~102°) |

La profundidad de `8ebef276` se mantiene (solo el bullpup se adelanta).

## Verificado
- Capturas en `puente\capturas\largas\`, todas revisadas: `<clase>-antes-despues.png` (3 armas por clase; el «después» es solo del encuadre), `mano-antes-despues.png` (8 armas), `cortas-y-apuntado-antes-despues.png` y `apuntado-despues.png`. Hoja completa en `largas\hoja\`.
- **Encuadre:** el arma va abajo a la derecha y apunta en diagonal hacia el centro. Se ve el lomo y la culata sale por la esquina inferior derecha. Los bullpups ya no tapan media pantalla.
- **Pistolas y revólveres** (pistola 1 y revólver 1): iguales.
- **Apuntado:** miras centradas en las 6 clases (en el bullpup 6, vista de óptica). El subfusil y el fusil apuntando se ven igual que antes.
- **Pruebas:** `tsc` limpio. 16 ficheros de test y 115 tests en verde: hipframe, anim, arms, grip, grip89, grip90, grip_support, grip_target, gripclear, gunplay, miras_ads, poses, pump_anim, vgrip_alcance, vmpose y handhold.

## No visto en juego
- Movimiento, retroceso, recarga, esprint e inspección con el encuadre nuevo.
- Transición cadera↔apuntado: ahora el giro es mayor, así que puede notarse más.
- El efecto en la mano de las escopetas de corredera es mínimo, porque ya iban al centro de la corredera.

## Pendiente (opinión)
- La mano de apoyo apenas retrocede unos 3 cm: la limita el inicio útil del guardamanos.
- El brazo sigue pareciendo un cilindro: es el modelo, no la pose.
- No se ha tocado P4 (culatas gigantes por geometría, p. ej. x-p2-rd-556).
- Si el usuario las quiere más grandes, el siguiente paso es bajar `depth`, no subir la empuñadura.
