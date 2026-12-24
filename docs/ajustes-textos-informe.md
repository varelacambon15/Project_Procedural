# Panel de ajustes: textos

Base `49e9068d`. Inventario: `node tools/ajustes-inventario.mjs`. Panel real: `settingsHTML` (`ui/start.ts:91-114`), subpanel `settings` (`:83`). Deslizadores vía `range()` (`:49`), interruptores vía `toggle()` (`:94`). Dominios: `QUALITIES` (`settings.ts:8`), `COLOR_MODES` (`settings.ts:11`). Barrido de 294 `.ts` de `src/**` + `index.html`; dinámicos `set.${}`/`set.cb.${}`/`set.dev.${}` citados.

| Opción | Claves | Antes | Después |
|---|---|---|---|
| Deslizadores (`start.ts:96-97,104,107`) | `set.sensitivity/fov/volume/music/screenShake/renderScale` (6) | completa/usada | completa/usada |
| Valor lateral de FOV (`start.ts:46`) | `set.fovSide` `{d}` (1) | completa/usada | completa/usada |
| Nombre y voz (`start.ts:98`) | `set.playerName/playerNameHint/botVoice` (3) | completa/usada | completa/usada |
| Acceso (`start.ts:100-102`) | `set.access/textSize/colorblind` (3) | completa/usada | completa/usada |
| Daltonismo (`start.ts:102,118`) | `set.cb.off/protan/deutan/tritan/foe/boss/ally/goal` (8) | completa/usada | completa/usada |
| Pantalla (`start.ts:93,105-108`) | `set.screen/quality/pixel` + `set.quality.low/medium/high/ultra` (7) | completa/usada | completa/usada |
| Interruptores (`start.ts:104,109-110`) | `set.reduceFlash/goreReduced/damageNumbers/impactFx/hitArrows/minimap/arms/night/bloom/showFps/tips` (11) | completa/usada | completa/usada |
| Aviso de tips (`start.ts:110`; `main.ts:877`) | `set.tipsAgain/tipsAgainBtn/tipsReset` (3) | completa/usada | completa/usada |
| Avisos dev (`main.ts:889,892,907,916,918`) | `set.dev.needGame/modulesDone/armorDone/accDone{n}/gearDone{g,e}` (5) | completa/usada | completa/usada |
| Nota de sesión (`main.ts:294`) | `set.sessionNote` (1) | completa/usada | completa/usada |
| Dev (`start.ts:111-112`) | `set.devTitle/dev/sessionLog/devNote` + `set.dev.lvl1/lvl10/cr/modules/armor/gear/acc` (11) | completa/usada | completa/usada |
| Nota de guardado (`start.ts:113`) | `set.saved` (1) | completa/usada | completa/usada |

Universo del panel: **60 claves únicas**. Falta de par 0→0, vacías 0→0, huecos descuadrados 0→0 (solo `fovSide`/`accDone`/`gearDone` llevan huecos, suministrados en las citas), sin uso 0→0, clave sin pantalla **2→0**. Candidatas `set.*`: 89→87.

Heredado citado sin recontar: las 27 `set.*` que pinta el panel de controles (`controles-textos`): sliders `adsSens`/`zoomSens*`/`padSens`/`padDead*`, títulos, toggles de mando, sticks en directo, `pressKey`/`pressButton`/`bindsReset`. El comportamiento lo midió `ajustes-vivos`; aquí solo textos. También citados sin recontar: el cromo `ui.settings/language/on/off` y los `rarity.*` de la leyenda (`start.ts:118`). `tests/ajustes.test.ts:79-80` fuerza sliders y `set.cb.*` en ambos idiomas.

## Arreglos

- Retirada de `set.dev.raid` (ES+EN) de `src/i18n.ts`, commit propio `e4cb8f2f`. Evidencia: 0 hits fuera de i18n en el barrido completo; los botones dev (`start.ts:112`) no incluyen `raid` y el handler (`main.ts:888-918`) no tiene rama ni dinámico que la produzca; ningún test la fuerza.
- Retirada de `set.dev.raidDone` (ES+EN), commit propio `40c8aeb1`. Misma evidencia.

## Peticiones

Ninguna. Si `raid` vuelve como botón dev, habrá que reintroducir ambas claves en ES y EN.

## Pruebas

Inventario antes: 60/60, sin pantalla 2. Después: 60/60, todo 0. Tests `ajustes`+`i18n`: 14/14 (`--minWorkers=1 --maxWorkers=2`). `npx tsc --noEmit -p .` = 0.

## No verificado

El panel de ajustes visto en juego.
