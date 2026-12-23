# 13 · Botín en el suelo

Rama `claude/botin-visual`. Capturas en `docs/capturas/botin/` (izquierda, antes; derecha, después).

## Qué cambia

- **Forma real.** El equipamiento caía como un cristal igual para los 21 tipos; ahora cae el aparato que se despliega (mina, torreta, cúpula, gancho…). Las granadas, armaduras y armas ya usaban su modelo.
- **Caída con peso.** Las piezas salen despedidas girando, golpean a más de 5 m/s, botan una vez, corto, y quedan quietas en menos de 1,3 s. Ya no flotan ni dan vueltas: un fusil queda de lado, una coraza de espaldas y un casco de pie. Suenan al tocar el suelo (sonido existente, más grave cuanto más pesada).
- **Rareza legible sin color.** El haz lleva un rombo por nivel (0 a 4) y crece con la rareza: 0,55 / 0,95 / 1,4 / 1,95 / 2,6 m. El aro del suelo se parte en tantos arcos como el nivel.
- **Haz más discreto.** Antes todos los objetos tenían un haz de 2,2 a 4,7 m, también los comunes. Ahora es más fino, se apaga hacia arriba y se retira a menos de 4 m para no tapar la pieza.

## Fallos encontrados y arreglados

- **Balcones:** granadas, armaduras y equipamiento de un enemigo muerto en alto aparecían en el piso de abajo, y las armas atravesaban la losa. Ahora se quedan donde caen o bajan si salen por el borde.
- **Paredes:** la pieza se frenaba solo cuando su centro ya tocaba el muro; ahora guarda 18 cm.
- **Aviso de caducidad:** solo las armas parpadeaban los últimos 10 s; ahora también lo demás.
- **Memoria:** cada granada, armadura o aparato creaba una geometría de haz que no se liberaba. Ahora la marca comparte dos geometrías y cinco texturas.

## Lo que conviene saber

- «Compilarse» al aparecer baja de 0,9 a 0,3 s; si no, tapaba la caída.
- La distancia para recoger armas pasa de 2,60 a 2,75 m, porque ahora están en el suelo y no a 45 cm.
- No cambian probabilidades, rarezas ni los segundos hasta caducar.

## Verificado

- `tsc` limpio. 6 tests nuevos (`tests/lootdrop.test.ts`): peso, balcón, pared, caja baja, postura y marca. Los 5 de botín, en verde sin cambios.
- Capturas miradas a 960×470 (hall) y 1280×720 (incursión), con los cinco niveles de cada tipo.

## No visto en juego

- Partida jugada a mano, sonido oído y FPS en una gráfica real.
- Muchos objetos amontonados en el mismo punto: las piezas no chocan entre sí.
- En el vestíbulo, el mapa del HUD puede quedar delante de un haz legendario cercano.
