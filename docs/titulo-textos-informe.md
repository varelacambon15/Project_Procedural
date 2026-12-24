# Pantalla de título: textos

Base `49e9068d`. Inventario: `node tools/titulo-inventario.mjs`. Pantalla real: `StartScreen` en modo `title` (`ui/start.ts:15-16,66-88`), abierta por `openStart` sin partida (`main.ts:1114-1117`). Barrido de 294 `.ts` de `src/**` + `index.html`.

| Opción/texto | Claves | Antes | Después |
|---|---|---|---|
| Exclusiva de título (`start.ts:69,72,78,188`) | `ui.simReady/continue/newGame/load/quit/intro` (6) | completa/usada | completa/usada |
| Opciones compartidas pintadas en título (`start.ts:72`) | `ui.settings/controls/language` (3) | completa/usada | completa/usada |
| Cromo común en título (`index.html:50`; `start.ts:68,78,87`) | `ui.title/simBuild/showcaseLoad/navigate/select/back` (6) | completa/usada | completa/usada |

Universo de título: 15 claves esperadas, todas en diccionario. Falta de par 0→0, vacías 0→0, huecos descuadrados 0→0 (ninguna etiqueta de la rama lleva huecos ni recibe args), sin uso 0→0, clave sin pantalla 0→0. Usos: literales en `start.ts` y `data-i18n` en `index.html:50` (`ui.title`, también `ui.back`). `ui.load` pinta además el encabezado del subpanel de partidas (`start.ts:188`), sin recontar ese subpanel.

Heredado de `pausa-textos`, citado sin recontar: la rama pausa completa y el aviso `save.warn.*`/`save.act.*` (entregados en otra rama). Del cromo común solo se verifica su pintado en título. Subpaneles de ajustes ya medidos (`ajustes-vivos`) quedan fuera salvo las claves de arriba, que el título mismo pinta. `tests/i18n.test.ts:29` fuerza `ui.title` y `ui.language` en ambos idiomas.

## Arreglos

Ninguno: el antes ya estaba completo. Sin cambios en diccionarios ni en el cableado del título.

## Peticiones

Ninguna.

## Pruebas

Inventario: 15/15 completas/usadas (todo 0). No hay test dedicado de la pantalla de título en esta base; `tests/i18n.test.ts`: 2/2. `npx tsc --noEmit -p .` = 0.

## No verificado

La pantalla de título vista en juego.
