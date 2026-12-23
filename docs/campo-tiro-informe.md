# campo-tiro

Rama sobre `claude/props-detalle` (usa sus cajas biseladas).

## Distancias: estaban mal

El mostrador te dejaba 1,05 m por detrás del cero desde el que se medía todo. Ahora quien se apoya en él tiene los ojos en el cero.

| Marca | Antes | Ahora |
|---|---|---|
| 5 m | 6,05 m | 5,00 m |
| 10 m | 11,05 m | 10,00 m |
| 25 m | 26,05 m | 25,00 m |
| 75 m | 76,05 m | 75,00 m |

Líneas, rótulos, focos, dianas y muñecos usan el mismo cero. El error máximo es de 10 cm, en la diana de 10 m, por colgar a un lado.

## Qué hay de nuevo

- **Puestos:** mostrador blindado con tapete, balda, bandeja de munición, esterilla y vainas. Una pantalla por calle da la distancia de la diana, el último acierto (0–10) y los tiros.
- **Separadores:** bastidor de acero, panel acústico, cristal y cascos colgados. Número de calle encima.
- **Dianas de papel:** seis, a 10, 15, 25, 35, 50 y 75 m, con carro, brazo, mástil, cable, motor y pinzas. Se balancean al acertar y guardan los agujeros. Tras 12 tiros giran de canto y cambian el papel.
- **Galería:** las doce dianas abatibles eran una placa sobre una caja. Ahora tienen eje, rodamientos, motor, pistón y chapa delantera. Puntos y tiempos no cambian.
- **Cinta de distancias:** tres en el suelo, con una marca por metro y doce números.
- **Fondo:** parabalas de lamas de acero, talud de goma y rótulo.
- **Zona trasera:** bancos, panel de cascos, normas y cubo de vainas.
- **Suelo:** hormigón. Sobre las losas del vestíbulo no se leían las líneas.

Textos en español e inglés. Sin luces reales.

## Coste

Desde el puesto 4: de 367 a unas 420 llamadas de dibujo.

## Cambios que debes saber

- El fondo jugable acaba 2,8 m antes, por el parabalas.
- Los separadores frenan el paso entre puestos. Se sigue saliendo a la zona de tiro por los dos lados.

## Verificado

- 8 tests nuevos y los del campo, el vestíbulo y los textos, en verde; `tsc` limpio.
- Fusil disparado por código a 10 m: 12 tiros, 10 agujeros; el papel gira y se cambia.
- Capturas miradas a 960×470 y 1280×720 en `docs/capturas/campo-tiro/`.

## No visto en juego

- FPS en una gráfica real y sonido del impacto en el papel.
