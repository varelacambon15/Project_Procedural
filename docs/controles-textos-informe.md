# Panel de controles: textos

Base `49e9068d`. Inventario: `node tools/controles-inventario.mjs`. Panel real: `controlsHTML` (`ui/start.ts:131-146`), enlazado con `ui.controls` desde título y pausa (`start.ts:71-72`). Dominios: `BIND_ORDER` (20 acciones, `input.ts:33-37`) y `PAD_ORDER` (13 botones, `input.ts:39-40`). Barrido de 294 `.ts` de `src/**` + `index.html`, con dinámicos `bind.${}`/`pbind.${}`/`set.${}`/`set.stick${}` citados.

| Entrada/grupo | Claves | Antes | Después |
|---|---|---|---|
| Títulos de grupo (`start.ts:139-145`) | `ui.controls/kbm/pad`; `set.aimSens/pad/binds/padBinds` (7) | completa/usada | completa/usada |
| Tabla teclado+ratón (`start.ts:132`) | `c.move/look/fire/reload/swap/sprint/crouch/inspect/use/inv/pause/toggles`, `c.space` (13) | completa/usada | completa/usada |
| Tabla mando (`start.ts:133`) | `c.sticks`, `c.menus.d` (2; `c.inv`/`c.pause` repiten) | completa/usada | completa/usada |
| Sliders y nota (`start.ts:140-141`, def. `:49`) | `set.adsSens/zoomSens1/2/6/padSens/padDeadL/R`, `set.zoomNote` (8) | completa/usada | completa/usada |
| Interruptores (`start.ts:135-136,139,141`) | `set.sprintToggle/aimToggle/crouchToggle/invertY/padRumble/toggleMode/holdMode`, `ui.on/off` (9) | completa/usada | completa/usada |
| Sticks en directo (`start.ts:142,160-162`) | `set.stickL/R/On/Off/None` (5) | completa/usada | completa/usada |
| Asignación de teclas (`start.ts:137-138,143`) | `bind.*` (20), `set.pressKey/bindsReset`, `c.space` ya contada (23) | completa/usada | completa/usada |
| Asignación de botones (`start.ts:144`) | `pbind.*` (13), `set.pressButton` (14; `set.bindsReset` ya contada) | completa/usada | completa/usada |

Universo del panel: 81 listadas, **80 únicas**. Falta de par 0→0, vacías 0→0, huecos descuadrados 0→0 (ninguna etiqueta lleva huecos), sin uso 0→0, clave sin pantalla **1→0** (ver Arreglos).

Heredado citado sin recontar: mando/táctil de ayuda (`ayuda-controles`/`mando-completo`, otras ramas); aquí solo las claves que pinta el panel. Ramas título/pausa y `save.warn.*` fuera de alcance (`titulo-textos`/`pausa-textos` entregadas). `tests/ajustes.test.ts:79` deriva `bind.*`/`pbind.*`/`set.stickL/R` de los dominios y `tests/i18n.test.ts:29` fuerza las `c.*` del panel.

## Arreglos

- Retirada de `pbind.super` (ES «Súper» / EN «Super») de `src/i18n.ts`, commit propio `5afd519e`. Evidencia: 0 hits fuera de i18n en el barrido completo; el panel solo itera `PAD_ORDER` con `pbind.${}` (`start.ts:144`) y `super` no está en `PAD_ORDER`; en mando la súper es `LB+RB` fijo (`main.ts:3039`). Ningún test la fuerza. Sin cambios en el cableado del panel.

## Peticiones

Ninguna. Si en el futuro la súper de mando pasa a ser asignable, habrá que reintroducir `pbind.super` en ES y EN.

## Pruebas

Inventario antes: 80/80, sin pantalla 1. Inventario después: 80/80, todo 0. Tests `ajustes`+`i18n`: 14/14 (`--minWorkers=1 --maxWorkers=2`). `npx tsc --noEmit -p .` = 0.

## No verificado

El panel de controles visto en juego.
