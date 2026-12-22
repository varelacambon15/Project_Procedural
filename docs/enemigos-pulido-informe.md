# Pulido de enemigos

Rama `claude/enemigos-pulido`, desde `sonnet/integra-20-12`.

## Comportamiento
Los enemigos iban siempre en línea recta y se quedaban empujando la primera caja que encontraban.

- **Rodean obstáculos** (`enemypath.ts`): si la recta está tapada, buscan camino. Si va libre, siguen como antes.
- **El tirador a tiro pero sin verte** se quedaba clavado tras la cobertura. Ahora sale a buscarte.
- **El cuerpo a cuerpo que llegaba a tu lado no pegaba** si no te movías: por redondeo se paraba un pelo fuera de su alcance.

| Arena con el jugador quieto, 60 intentos por tipo | Antes | Después |
|---|---|---|
| Cuerpo a cuerpo que llega a atacar | 22 | 60 |
| Cibersoldado con escopeta | 33 | 60 |
| Cibersoldado con fusil | 36 | 60 |
| Sabueso | 27 | 60 |
| Salen de un rincón en U (10 intentos) | 1 | 10 |

En el motor real, 12 enemigos en 3 arenas: tiempo parados sin verte, 7–19 % → 0 %. Coste por paso, 1,84 → 1,88 ms.

## Diseño
- **Guardián:** el escudo era una losa azul lisa. Ahora es una placa con mirilla, alas, marco y nervios, del mismo tamaño y con la misma protección salvo la mirilla.
- **Araña:** placas, rejillas y antenas en vez de una cúpula blanca.
- **Comandante y médico:** dejan el amarillo y el verde chillones; conservan visor y detalles de su color.

## Sin tocar
Incinerador, granaderos (`gunner` y `cybergrenadier`), kamikaze y desmembramiento. **Los granaderos y el incinerador, por tanto, siguen atascándose en las cajas.** Si quieres que también las rodeen, basta con quitarlos de la lista `AS_IS` en `dummies.ts`.

## Verificado
- `tsc` limpio. Dos tests nuevos (`enemigos-rodeo`, `enemigos-piezas`) y 15 ficheros de enemigos, oleadas y campaña en verde, sin cambiar valores esperados.
- `arma1612.test.ts` roza su límite de 5 s ya en la base: con la máquina cargada puede fallar por tiempo.
- Capturas miradas a 1280×720 y 960×470.

## No visto en el juego
- **La dificultad sube:** ahora llegan todos. No he tocado vida ni daño; pruébalo antes de ajustar.
- No he jugado un combate ni medido en un móvil.
- En incursión no he medido el atasco por separado: usa el mismo código.
- `claude/e36-hud` también toca `dummies.ts` (barras de vida), en otras líneas.
