# Pulido de enemigos

Rama `claude/enemigos-pulido`, desde `sonnet/integra-20-12`.

## Comportamiento
Iban siempre en línea recta y se quedaban empujando la primera caja.

- **Rodean obstáculos** (`enemypath.ts`): si la recta está tapada, buscan camino. Si va libre, siguen como antes.
- **El tirador sin línea de tiro** se quedaba clavado. Ahora sale a buscarte.
- **El cuerpo a cuerpo que llegaba a tu lado no pegaba** si no te movías, por un redondeo.

| Arena con el jugador quieto, 60 intentos por tipo | Antes | Después |
|---|---|---|
| Cuerpo a cuerpo que llega a atacar | 22 | 60 |
| Cibersoldado con escopeta | 33 | 60 |
| Cibersoldado con fusil | 36 | 60 |
| Sabueso | 27 | 60 |
| Salen de un rincón en U (10 intentos) | 1 | 10 |

En el motor, 12 enemigos en 3 arenas: parados sin verte, 7–19 % → 0 %.

## Diseño: detallado y realista
- **Colores de uniforme.** El color vivo queda en visor y luces.
- **Superficie** (`enemydetail.ts`): cantos gastados, camuflaje y trama en la tela, juntas y rozaduras en las placas. También en robots.
- **Prendas con forma** en vez de cajas lisas: hombreras, cresta, capucha, mochila, visera, antena y peto.
- **Guardián:** escudo con mirilla y marco. **Araña:** carcasa de placas.

| 8 enemigos en pantalla (CPU) | Antes | Después |
|---|---|---|
| Llamadas de dibujo | 156 | 156 |
| Fotograma, Medio/Alto | 68 ms | 70 ms |
| Fotograma, Baja (sin relieve) | 68 ms | 64 ms |
| Crear un enemigo | 9,8 ms | 12 ms |

Todos los soldados, equipados, caben en 4.000 triángulos. Texturas: 0,5 MB fijos.

## Sin tocar
Incinerador, granaderos, kamikaze y desmembramiento: captura idéntica píxel a píxel. **Granaderos e incinerador siguen atascándose en las cajas** (lista `AS_IS`, `enemymodels.ts`).

## Verificado
- `tsc` limpio. Tres tests nuevos (`enemigos-rodeo`, `-piezas`, `-detalle`) y 31 ficheros de enemigos en verde, sin cambiar valores esperados.
- `arma1612.test.ts` roza su límite de 5 s ya en la base.
- Capturas miradas a 1280×720 y 960×470, y retratos de 18 tipos.

## No visto en el juego
- **La dificultad sube:** ahora llegan todos. No he tocado vida ni daño.
- No he jugado un combate ni medido en un móvil o con gráfica.
- Sin medir el atasco en incursión.
