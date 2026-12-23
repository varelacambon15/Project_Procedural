# Registro de logros (tarea 20)

Rama `claude/logros`, sobre `claude/menus-pulido`.

## Qué había ya
- Contratos diarios (3) y semanales (2), con contador, premio y pantalla.
- Reto diario y cadena semanal, en la misma pantalla.
- Desafíos de cada nivel de campaña y bajas por mira que abren retículas.

Todo eso caduca o va por partes. Faltaba un registro permanente, así que solo he añadido eso.

## Qué hay ahora
- 20 logros con tres grados (bronce, plata y oro): 60 medallas en Combate, Modos y Trayectoria.
- Cada uno tiene contador, barra hasta el siguiente grado y premio.
- Pantalla propia, desde la pausa y desde el tablero de contratos. Se cobra todo con un botón.
- Aviso en pantalla y sonido al conseguir una medalla.

| | Antes | Después |
|---|---|---|
| Metas permanentes | 0 | 60 |
| Premio por bronce / plata / oro | – | 60 / 180 / 450 CR |
| Total si se consigue todo | – | 13.800 CR |

## Cómo cuenta
- Las bajas son solo de enemigos; los blancos de práctica no valen.
- Un grado conseguido no se pierde: si vendes una legendaria, la medalla se queda.
- En partidas que ya existían cuentan los récords, el nivel, la campaña y las bajas que llevan tus armas. Lo demás empieza en cero.
- Se guarda con la partida. Una partida nueva empieza sin medallas.

## Verificado
- 8 tests nuevos: metas alcanzables, contadores, cobro único, partidas antiguas, datos dañados, guardar y cargar. `tsc` limpio.
- En el navegador, desde la pausa: abrir, cobrar (150 → 3.000 CR), volver con Esc. Sin textos cortados a 960×470, 1280×720 y móvil en los dos sentidos.
- Capturas en `docs/capturas/logros/`.

## No visto en juego
- Conseguir una medalla jugando de verdad ni oír el sonido.
- Entrar desde el tablero de contratos y un mando físico.

## A saber
- Los premios son cifras nuevas: dime si las quieres más altas o más bajas. Con unos 60 CR por minuto en incursión, el total equivale a casi cuatro horas de juego, repartidas en muchas más.
- Al cargar una partida avanzada salen varias medallas de golpe, en un solo aviso.
