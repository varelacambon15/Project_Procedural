# Robot jugador — informe (carril A)

## Verificado

`tools/robot.mjs` (Node puro, CDP, sin Playwright) juega los 9 modos con semilla mulberry32
pre-navegación, reutilizando `tools/bot/cerebro.js` en 7 de ellos. Añade monitor (NaN, fuera de
límites, enemigos parados >20 s sim), rutinas de tiro/arena y acciones con teclas reales que el
cerebro no hace (disparar, recargar, cambiar arma, granada, gadget, súper, mover, menús). Salida:
`docs/robot-resultado.json` (fin, fallos, avisos, acciones y detalle por sesión). Solo mata sus
PID (vite 5199, CDP 9223); si el puerto está ocupado, no lo pisa.

| modo | sesiones (semillas) | fallos | semilla con fallos |
|---|---|---|---|
| tiro | 2 (7, 8) | 0 | — |
| arena | 1 (7) | 0 | — |
| supervivencia | 1 (7) | 0 | — |
| defensa | 1 (7) | 1 | 7 |
| incursión | 1 (7) | 0 | — |
| hack | 1 (7) | 0 | — |
| campaña | 1 (7) | 0 | — |
| ascensor | 1 (7) | 0 | — |
| cacería | 1 (7) | 0 | — |

Acciones verificadas: disparo, recarga en 150 pasos, cambio de arma, granada, gadget, súper,
8 m de desplazamiento y menús que abren/cierran. Campaña y cacería ganadas (semilla 7); hack,
incursión, ascensor y supervivencia (oleada 7/12) llegan a 600 s sim sin fallos duros.
`npx tsc --noEmit -p .` en verde (este carril no toca `src/`).

## Fallos y avisos

- **Defensa, semilla 7**: `fin:nucleo-destruido` a los 115 s simulados (el robot no retiene el
  núcleo); el monitor no registra NaN ni salidas del mapa. Es derrota del robot, no un cuelgue.
- **Arena, semilla 7**: entra por el terminal de Supervivencia (no existe interactuable `waves`),
  mata 4 de 5 enemigos de la oleada 1 en el tope de 240 s simulados; sin fallos, `fin:tope`.
- **Avisos**: enemigos parados >20 s en hack (roller/guardian/caster hacia 749,130) e incursión
  (guardian hacia 744,36), semilla 7; puede ser guardia de objetivo, queda registrado.
- **Ascensor, semilla 7**: aviso `sin-dano` en la primera planta (`supplyPod`, meta planta 10):
  en 600 s simulados el robot no daña el objetivo de esa planta; salas y objetivos a 0.
- El 404 de consola era el favicon (filtrado). Las tandas se fusionan en `robot-resultado.json`.

## No visto en juego / límites

El robot es simulación por estado (`window.__game` vía CDP), no captura de píxeles: un
`ganada`/`tiempo` no certifica cómo se ve. La matriz 10×9 no cabe: cada sesión tarda ~2–7 min
reales (90 serían 3–10 h; 5199 disputado y un reinicio obligaron a repetir tandas una vez). Se
entregan 10 sesiones (1–2 por modo, todas con la 7 para repetir cualquier fallo).

## Peticiones (fuera de este carril)

Ninguna de código. La caza visual por captura CDP sería otro encargo.
