# HUD: textos en partida — informe

Método: `node tools/hud-inventario.mjs` escanea los ficheros dedicados (`ui/modulehud.ts`, `bossbar.ts`, `reticles.ts`: 0 `t()`; `galleryfx.ts`) y las zonas de `main.ts` que pintan el overlay (`hud()` arma/munición/hint, súper/granada/gadget, créditos/XP, `renderHuntTerm`, vida/objetivo/marca, prompt/pickcard, `tipsTick`), más `unit.cr` de `#crhud` en `index.html:36`, el patrón `foe./dummy.` de las barras (`dummies.ts:10,919`) y la familia `*.hud`/`hint.*`. Las plantillas se contrastan con su dominio real (uniones `WaveModifier/GadgetKind/GrenadeKind/TipId/RarityId/Good/ArmorEpic/ArmorLegendary`, `BUILDS`, `KINDS`); el uso se verifica con barrido completo de `src/**` (294 ficheros) + `index.html`, literales y patrones dinámicos citados.

| Clase | Antes | Después |
|---|---:|---:|
| Universo (claves) | 305 | 305 |
| Falta par / vacías / huecos descuadrados | 0 / 0 / 0 | 0 / 0 / 0 |
| Sin uso | 0 | 0 |
| ES=EN | 7 | 7 (legítimos: `Reactor`, `CR`, `×{c}`, `Sector {n}`, `Terminal`, `SHAFT//…`, `unit.cr`) |

Sin arreglos: no falta ninguna clave producible ni sobra ninguna sin pintar; nada que retirar (muestreo grep trivial: 0 retiradas). `hint.kbm`/`hint.pad` se consumen por ternario en `hud()` (`main.ts:1571`); el marcado HUD de `index.html` no lleva texto fijo salvo `unit.cr`, y `game.css` no pinta palabras (`content:` sin texto).

Peticiones: (1) los `t(variable)` de las zonas HUD —`t(h.key)`, `t(tk.key)`, `t(extra.key)`, `t(g.tag)`, `t(shaftEv.prompt)` (`main.ts:2741-3306`)— reciben claves de productores ajenos (`raid.ts`, `campaign.ts`, eventos): auditables por productor, no desde el consumidor; quedan fuera del universo. (2) Las letras de brújula del radar (`N/NE/E…`, `main.ts:2777`) son texto fijo sin clave: decidir si se internacionalizan.

No verificado: HUD visto en partida; verificación por inventario, tests y `tsc`.

Pruebas: `vitest` i18n+hud+e36+hude08+bossbar+reticles 38/38 (`--minWorkers=1 --maxWorkers=2`). `npx tsc --noEmit -p .` → 0.
