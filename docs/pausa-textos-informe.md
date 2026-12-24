# Menú de pausa: textos

Base `49e9068d`. Inventario: `node tools/pausa-inventario.mjs`. Pantalla real: `StartScreen` en modo `pause` (`ui/start.ts:15-16,66-88`), abierta por `openStart` (`main.ts:1114-1117`). Comparte pantalla con el título: se mide la rama pausa, el cromo común pintado en pausa y el aviso de guardado. Barrido de 294 `.ts` de `src/**` + `index.html`.

| Opción/texto | Claves | Antes | Después |
|---|---|---|---|
| Cabecera y pie (`start.ts:68-69,87`) | `ui.pause/simBuild/navigate/select/back` (5) | completa/usada | completa/usada |
| Opciones de pausa (`start.ts:71`) | `ui.resume/toHub/saves/settings/controls/language/toTitle`, `ach.title` (8) | completa/usada | completa/usada |
| Panel principal (`start.ts:78`) | `ui.pauseIntro/showcaseLoad` (2) | completa/usada | completa/usada |
| Confirmación salir al título (`start.ts:204`) | `ui.toTitleConfirm/toTitleUnsaved` (2) | completa/usada | completa/usada |
| Aviso de guardado (`start.ts:86,167-169`; `main.ts:1248,1259,1262-1265`) | `save.warn.<k>` y `.d`, 8 tipos (16) | completa/usada | completa/usada |
| Acciones del aviso (`main.ts:1264-1272`) | `save.act.take/other/ok/export/retry` (5) | completa/usada | completa/usada |

Universo de pausa/aviso: 38 claves esperadas. Falta de par 0→0, vacías 0→0, huecos descuadrados 0→0 (ninguna etiqueta de la rama lleva huecos ni recibe args), sin uso 0→0, clave sin pantalla 0→0. Tipos del aviso: `StoreFail` (`storage.ts:8`) + `recovered/partial/newer/lost` (`main.ts:1248`); dinámicos `save.warn.${}` y `save.act.${}` citados en `main.ts:1259,1265`.

Fuera de alcance, declarado: la rama título (`ui.simReady/intro/continue/newGame/load/quit`) y los subpaneles compartidos (ajustes `set.*`, controles `c.*`/`bind.*`/`pbind.*`, partidas `save.*` salvo el aviso), familias de otras tareas. `tests/i18n.test.ts:29` fuerza `ui.pause/pauseIntro/resume/language` y `tests/guardado.test.ts:284` fuerza todo `save.warn.*`/`save.act.*` en ES y EN.

## Arreglos

Ninguno: el antes ya estaba completo. Sin cambios en diccionarios ni en el cableado de la pausa.

## Peticiones

Ninguna.

## Pruebas

Inventario: 38/38 completas/usadas (todo 0). Tests `guardado`+`i18n`: 31/31. `npx tsc --noEmit -p .` = 0.

## No verificado

El menú de pausa visto en juego.
