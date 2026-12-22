# puertas — informe

Sale de `claude/props-detalle`, porque usa su pintor de piezas. `claude/mundo-base` no existe en el remoto.

## Qué cambia

- **Salas de incursión y campaña**: el plano rojo translúcido pasa a ser una compuerta blindada de dos hojas. Lleva marco, guía de suelo, cremallera, motores, juntas, cerrojos y franjas en el canto. Se guarda dentro del muro; en las azoteas y donde el muro no da de sí, baja al suelo.
- **Estados**: ABIERTA, APÁRTATE, BLOQUEADA y CERRADA, con icono, texto y color, en español e inglés. Aparecen en el dintel, en las hojas y en tiras de las jambas.
- **Peso**: al cerrar acelera, golpea, rebota 2 cm y echa los cerrojos (0,76 s). Al abrir suelta los cerrojos y luego corre (0,9 s). Tres sonidos nuevos sintetizados, según la distancia.
- **Ascensor de ProcNet**: carril, correa, poleas, motor y carros que se mueven con las hojas; arranque y frenada suaves, cartel y sonido.
- **Hall**: las dos puertas llevan el mismo marco, siempre abiertas.
- Los pilotos verdes fijos de tres temas pasan a un color neutro: decían «abierta» con la puerta bloqueada.

## Cambios de juego

- Las balas ya no atraviesan la puerta bloqueada (antes sí cruzaban el plano rojo).
- Al despejar, el paso se libera a los 0,56 s, cuando el hueco ya es ancho. Antes era inmediato.

## Números

| Medida | Antes | Después |
|---|---|---|
| Mallas por mapa (media de diez temas) | 896 | 951 |
| Triángulos por mapa, Baja | 109-295 mil | 153-347 mil |

La primera versión sumaba 650 mallas; ahora las hojas solo se crean donde la sala se bloquea. Marco y hoja, cada uno por debajo de 3.000 triángulos.

## Verificado

- `tsc` limpio y 162 tests en verde (puertas, incursión, campaña, ascensor y liberación de recursos).
- Tests nuevos: aceleración, rebote y cerrojos, estados, tamaño del muro en 60 mapas y presupuesto.
- Capturas a 960×470 y 1280×720 en `docs/capturas/puertas/`.

## No visto en juego

- El sonido: solo comprobé duración y volumen máximo, no lo he oído.
- Una sala despejada jugando a mano. Los estados se han forzado por código.
- En la fundición, la viga del tema tapa el cartel del dintel; se leen los de las hojas.
