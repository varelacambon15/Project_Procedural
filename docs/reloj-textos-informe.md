# Reloj de muñeca: textos

Base `49e9068d`. Inventario: `node tools/reloj-inventario.mjs`. Modos: catálogo `WATCH` (`watch.ts:8-16`) = unión `WatchSoft` (`watch.ts:5`), más `off` (`inventory.ts:347,351-352`). Barrido de 294 `.ts` de `src/**` + `index.html`.

| Modo | Nombre EN / ES | Descripción EN / ES | Antes | Después |
|---|---|---|---|---|
| hora | Clock / Hora | Your device's time and date; the frame counts the seconds. / La hora y la fecha de tu dispositivo; el marco cuenta los segundos. | completa/usada | completa/usada |
| cubo | Cube / Cubo | Screensaver: a wireframe cube, spinning. / Salvapantallas: un cubo de líneas que gira. | completa/usada | completa/usada |
| estrellas | Hyperspace / Hiperespacio | Screensaver: stars rushing past. / Salvapantallas: estrellas que pasan a toda velocidad. | completa/usada | completa/usada |
| ondas | Waves / Ondas | Screensaver: five waves crossing. / Salvapantallas: cinco ondas que se cruzan. | completa/usada | completa/usada |
| vida | Game of Life / Juego de la vida | Screensaver: cells that are born, move and die. / Salvapantallas: células que nacen, se mueven y mueren. | completa/usada | completa/usada |
| lluvia | Code / Código | Screensaver: falling characters. / Salvapantallas: caracteres que caen. | completa/usada | completa/usada |
| rebote | Bounce / Rebote | Screensaver: the logo bounces. Will it hit the corner? / Salvapantallas: el logo rebota. ¿Dará en la esquina? | completa/usada | completa/usada |
| off | No software / Sin software | The screen stays off. / La pantalla se queda apagada. | completa/usada | completa/usada |

Sistema (`inventory.ts:346-352`): `wt.key` W/R, `wt.slot` Watch/Reloj, `wt.soft` Watch software/Software del reloj; completas/usadas.

Universo `wt.*`: 19 claves en `i18n.ts` (16 de modos + 3 de sistema). Todo 0→0: falta de par, vacías, huecos, sin uso, clave sin modo, modo sin clave.

## Arreglos y Peticiones

Ninguno: el ANTES ya estaba completo, sin cambios en diccionarios ni lógica. `tests/reloj.test.ts:9` fuerza nombre+descripción para `off` + todo `WATCH`; el inventario lo confirma.

## Pruebas

Inventario: 8/8 modos y 3/3 de sistema completos/usados. Tests `reloj`+`i18n` 8/8. `npx tsc --noEmit -p .` = 0.

## No verificado

El reloj visto en partida y al cambiar de idioma (cableado por código: `t()` y `getLang()`).
