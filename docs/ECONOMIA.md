# Economía de la tienda (prompt 05-D) — propuesta [C]

Todos los números viven en `src/data/shop.json` (tienda) y `src/data/loot.json` (botín). La simulación está en
`src/game/economy.ts` y usa la misma lógica que el juego (botín, escaparate y cajas). Tú decides los ajustes finales.

## Tabla

| Concepto | Valor |
|---|---|
| Créditos iniciales | 150 |
| Ingreso por baja | pequeño 3 · normal 5 · grande 15 · jefe 40 |
| Ingreso por fin de oleada | 25 |
| Chatarra al desguazar | blanca 5 · verde 10 · azul 20 · morada 40 · legendaria 80 |
| Escaparate: precio base (nivel 8; +4 % por nivel) | blanca 45 · verde 120 · azul 420 · morada 1500 |
| Escaparate: composición | 2 × blanca/verde · 2 × verde/azul · 1 × azul/morada (nunca legendaria) |
| Escaparate: renovación | cada 15 min de tiempo de juego (se guarda) |
| Caja común | 120 · verde 68,5 % · azul 30 % · morada 1,5 % |
| Caja avanzada | 850 · azul 68 % · morada 28 % · legendaria 4 % · legendaria garantizada tras 15 sin salir |
| Caja de élite (04/12) | 2.600 · morada 82 % · legendaria 18 % · legendaria garantizada como mucho a la 5.ª (cuenta propia) |
| Caja de equipo (04/12) | 300 · granada 40 % / equipamiento 30 % / armadura 30 % (solo de lo que quepa) · verde 55 % · azul 33 % · morada 10 % · legendaria 2 % |
| Caja de piezas (04/12) | 250 · 3 accesorios o módulos distintos que aún no estén en el banco (nunca legendarios) |
| Sin armas | arma básica gratis en la tienda (nunca sin salida) |
| Pérdida por muerte (todos los modos) | 15 % de los créditos, mínimo 50 y máximo 5.000; el saldo nunca baja de 0. Si tienes menos de 50, pierdes lo que tienes. Se aplica en `main.ts` antes de guardar y se muestra en el resumen |
| Zonas de tensión (Incursión y Ascensor) | +50 % de créditos ganados y +1 nivel de rareza en el 25 % del botín (épica → legendaria aumenta la probabilidad de legendaria). Al morir se pierde además la mochila no equipada; se conservan ranuras, almacén y legendarias de jefe |
| Hack (no tensión) | `DEATH_LOSS = 0,6`: al caer se pierde el 60 % de los datos aún no cobrados; se suma a la pérdida general de créditos; no se pierden objetos |

## Suposiciones de la simulación

- La simulación no modela muertes ni zonas de tensión: sus cifras son el escenario base. Las reglas de pérdida y
  bonificación del encargo 82 (tabla anterior) se aplican solo en partida, centralizadas en `src/game/tension.ts`.
- 5 bajas por minuto (30 % pequeñas, 60 % normales, 10 % grandes) y una oleada cada 2,5 min.
- El jugador simulado mejora su mejor arma por la vía más barata que tenga a mano:
  - compra en el escaparate la mejor ranura que mejore la suya y pueda pagar;
  - si en el escaparate hay algo mejor que aún no puede pagar, ahorra para eso;
  - si no, abre caja común mientras su mejor arma es blanca o verde, y caja avanzada desde azul;
  - con blanca o verde, prefiere la caja común a ahorrar si sale más barata por mejora esperada
    (precio ÷ probabilidad de azul o más) que la ranura del escaparate;
  - desguaza lo que sustituye y lo que no le sirve.
- Recoge todo lo que cae.
- 300 partidas de 1 h y 150 de 6 h (medianas, en minutos).

## Resultados

| Hito | Mediana (cualquier vía) | Escaparate | Caja | Botín |
|---|---|---|---|---|
| Primera compra | 0 min (con los créditos iniciales) | | | |
| Primera azul | 4,7 | rara vez la primera | 10 | 9,4 |
| Primera morada | 30 | rara vez la primera | más de 60 | 40 |
| Primera legendaria | ≈ 2,5 h (20 % la consigue en la 1.ª hora) | nunca (no está a la venta) | | |

| En 1 h (mediana) | |
|---|---|
| Compras (escaparate + cajas) | 4 (1 caja común, 2 avanzadas) |
| Armas recogidas del suelo | 30 |
| Créditos ahorrados al final | ≈ 640 |

## Ajuste de la ronda 07

- **Morada en 30 min** (antes 27): caja avanzada a 850 con algo menos de morada (28 %) y morada del escaparate a 1500.
- **La caja común tiene papel:** más barata (120) y con más azul (30 %). Es la apuesta barata del principio: sale
  más a cuenta por mejora esperada que ahorrar para la azul del escaparate. La primera azul llega hacia los 5 min.
- El botín no se ha tocado (sigue en ~8 armas por cada 100 bajas).

## Lo que sigue sin quedar del todo bien (honesto)

- **El escaparate rara vez es la primera vía** para azul o morada (el botín y las cajas llegan antes).
  - Se compra en él al principio (blancas y verdes) y de vez en cuando más tarde.
  - Si quieres que pese más: precios de azul y morada más bajos.
- **Créditos ahorrados (~640 al acabar la hora):** el jugador simulado guarda para la caja avanzada; si en juego
  sobra dinero, se puede abaratar algo la caja avanzada o subir la morada del escaparate a la venta.

## Calibración por modos (04/12, bloque 4b)

La simulación solo contaba las bajas y el fin de oleada (~37 CR/min). Ahora `simulate(…, { extraPerMinute })` suma
las recompensas de cada modo (nivel superado, extracción, cacería…) estimadas por minuto de juego. Resultados
(200 partidas de 1 h, medianas, solo con créditos y botín de bajas; no cuenta el arma garantizada de cada nivel):

| Modo (extra estimado) | Primera azul | Primera morada | Legendaria en 1 h |
|---|---|---|---|
| Oleadas (0) | 4,7 min | 30 min | 21 % |
| Incursión (~30 CR/min) | 2,7 | 22,5 | 27 % |
| Cacería con clon (~45) | 2,6 | 20 | 31 % |
| Campaña antes (~90: niveles de 300–1.000 CR, ×2 la primera vez) | 2 | **13** | 36 % |
| Campaña ahora (~55) | 2,5 | 18–19 | ~30 % |

- **Ajuste:** créditos de la campaña al 60 % (niveles, incremento por nivel y jefes de las etapas 1–4; el ×2 de la
  primera vez se queda). El jefe final sigue en 1.200 por ser el remate de la campaña.
- La tienda y las cajas no cambian: con oleadas siguen en su objetivo (morada a los 30 min) y la campaña, que es el
  modo principal, sigue siendo la vía más rápida sin dejar la tienda sin papel.
- Cápsulas: quedan cinco (común, avanzada, élite, equipo y piezas; ver la tabla de arriba). El jugador simulado no
  usa las tres nuevas, así que las cifras de esta tabla no cambian.
