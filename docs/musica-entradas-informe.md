# claude/musica-entradas: la música ya no entra cortada

**Qué pasaba** (`src/game/music.ts`):
- Al pedir una pista, la vieja empezaba a bajar aunque la nueva aún no sonara: hueco casi mudo.
- Cruce con rampas lineales: −3 dB a mitad, y peor si la intensidad iba y venía.
- La capa nueva entraba en cualquier punto del compás y desfasada respecto a la otra.
- Subir de nivel o una legendaria bajaban y devolvían la música de golpe.

**Qué hace ahora**
- La pista vieja sigue a pleno volumen hasta que la nueva suena de verdad.
- Las capas del mismo modo entran en un pulso y se cuadran a un volumen inaudible antes de cruzarse (1,2 s). Las de otro modo entran en un compás (2,5 s).
- El cruce mantiene la potencia constante, aunque haya tres capas a medias.
- Los bucles se cierran en compás exacto y antes de la cola muda.
- Los momentos cortos agachan la música en rampa (0,25 s abajo, 1,5 s arriba).
- El tempo y el final útil salen de medir los `.ogg` (tabla `GRID`); `musica.json` ya no se usa.

**Verificado**

| Caso | Antes | Ahora |
|---|---|---|
| Entrar en incursión, fichero lento (simulado) | −14,3 dB | 0 dB |
| Salto al ganar una legendaria (potencia por fotograma) | 88 % | 8,5 % |
| Entrar en incursión (Chromium, pistas reales) | −4,6 dB | 0 dB |
| Desfase máximo entre capas (Chromium, pistas reales) | 161 ms | 13 ms |

- `tests/musica-entradas.test.ts` (7 pruebas): falla si la potencia baja más de 1,5 dB, si salta más de un 6 % en un fotograma o si el desfase pasa de 20 ms.
- `tests/music.test.ts` y `tests/tension.test.ts` pasan sin cambiar ningún valor. `tsc` limpio.

**No verificado**
- **No lo he oído.** Son medidas de volumen y de reloj, no de gusto.
- La prueba en Chromium es en una página vacía, no una partida.
- Android sin probar: la latencia es otra, aunque el código la mide y compensa.

**A cambio:** el combate tarda algo más en cambiar la música: entre 0,5 y 1 s.

**Para decidir:** la incursión arranca directamente en «alerta» si ya hay enemigos en la sala, así que la pista de exploración (`i1`) suena poco. No lo he tocado.
