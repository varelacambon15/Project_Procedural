# Código muerto: informe tarea 0.3

Base `kimi/codigo-muerto` (`08354af1`); `origin/claude/reloj` añade 17 ficheros (solo contrastado con `git diff --name-only 08354af1..origin/claude/reloj`): cifras sobre la base.

## Método

AST Node+`typescript` en `src/**/*.ts` (fuera `game/main.ts`, `bench/main.ts`, `vite.config.ts`, `*.d.ts`): cuentan import, re-export, `import type`, `import("…").Tipo`, destructuring dinámico y `namespace.prop`. Scripts en `%TEMP%\opencode\kimi-t4-*.cjs` (no versionados).

## 1. Exports

Analizados: **2974**. Usados en `src/`: **1779**.
(b) Solo `tests`/`tools`: **543** en 167 ficheros; máx.: `arms.ts:27`,`shaftpartida.ts:19`,`raidmissions.ts:19`,`synthsurf.ts:16`,`generator.ts:14`,`shafttower.ts:13`,`pbrmaterials.ts:12`,`campaign.ts:11` (resto: 412 en 159).

(a) Sin uso en `src/`: **652** en 208 ficheros. Primero en ficheros enteros solo-`tests`/`tools` (no hay TS muertos, §2): `shaftpartida.ts:10@ShaftTheme:16`,`raidmissions.ts:8@RaidTrait:28`,`synthsurf.ts:7@NoiseLayer:36`,`purger.ts:6@PurgerState:21`,`economy.ts:3@SimResult:14`,`shafttower.ts:3@TowerRoom:13`,`corruption.ts:2@CorruptionPhase:19` (=39).
Después, por conteo: `arms.ts:24@HandTargets:52`,`generator.ts:19@UNDERBARREL_CHANCE:131`,`campaign.ts:18@OBJECTIVE_TYPES:19`,`pistolgen.ts:13@PFamily:13`,`tension.ts:11@TensionMode:14`,`enemymodels.ts:10@ModelShape:14`,`music.ts:10@Intensity:8`,`pbrmaterials.ts:10@PbrMap:15`,`arenagen.ts:9@ArenaPiece:11`,`furnplace.ts:9@HallBounds:8`,`shop.ts:9@TierId:10`,`stageboss.ts:9@DEG:18` (retirada después en la baja de codigo muerto e7a7d97d; informe de su fecha),`recipes.ts:9@RCond:9` (=160). Resto: 453 en 188 ficheros (≤8/fichero).

## 2. Ficheros

Grafo desde HTML (`index.html`,`bench.html`), `vite.config.ts`, `tests/`, `tools/`. TS en `src/`: 294; alcanzables desde la app: 286; **inalcanzables: 0**. Evitado el falso positivo `ambworker.ts`: entra por `import("./ambworker?worker&inline")` (`audio.ts:15`).
Solo `tests`/`tools` (8): `corruption.ts:5864B`,`economy.ts:7295B`,`loadout.ts:1421B`,`purger.ts:11318B`,`raidmissions.ts:17902B`,`shaftpartida.ts:10429B`,`shafttower.ts:7857B`,`synthsurf.ts:14440B`. CSS/JSON fuera del conteo TS (van por link/import HTML).

## 3. Comentarios

Búsqueda: scanner de comentarios (6967), `rg` de `TODO:|FIXME|@deprecated|ya-no-se-usa|sin-uso` (8 líneas, 1 string), cifras junto a constantes (35) y «lo usa X» (60 menciones); todo verificado en ambos lados. Probadas (3):

- `grenades.ts:3` dice «lo usa `gun.ts` (lanzamiento)»; `gun.ts:3-51` no importa `grenades` (su «grenade» es UBGL, `gun.ts:193`); lanzan `main.ts:21` y `grenadefx.ts:7`.
- `hallcollide.ts:1-2` dice que lo comparten `world.ts`, `hallprops.ts` y tests; `world.ts:25` sí importa, `hallprops.ts:9-17` no (define `mezzanineBoxes:24` aparte).
- Literal: `campaign.ts:509` «ya no lo escribe ni lo lee» (`finalReward`); `campaign.ts:516` lo escribe y `:605` lo lee/escribe al migrar (la propia frase admite la migración).

## 4. Claves i18n

Diccionarios: 2563/idioma. Sin uso literal ni por plantilla/concatenación en `src/` ni `data-i18n` HTML: **82** = 77 sin uso en ningún sitio + 5 solo-tests.
77: `c.menus`,`cp.menu.title`,`cp.lv.{h1,h2,h3,h4,h5}`,`fs.modeHelp`,`hk.{node,nd,go}.{fight,elite,loot,cipher,guardian}`,`hk.{cipherFail,dataU,depth,desc,guardIn,guardNext,howto,next,start}`,`rt.{color,shape}`,`sala.content.{boss,done,stage}`,`sb.condenser.broken,sb.parts.broken`,`shop.{basic,gotGear,levelMax,levelNext,locked,sellAcc,soldAcc}`,`sign.{control,inspect,sealed,waves}`,`ui.{after,afterVsBefore,before,beforeAfter,beforeVsAfter,benchKeys,drag,dropHere,eyebrow,invKeys,looseParts,noParts,noWeapon,nowInHand,openCrate,packCount,parts,partsBox,partsBoxInfo,partsEmpty,play,remove,scrap,scrapWeapon,scrapped,slot,tabToSee}` (=77, verificado expandiendo).
Solo-tests (5; `tests/i18n.test.ts:21,29`): `ui.preview`,`shop.tname.{t1,t2,t3,t4}`. El «81» previo =82−`ui.preview` (incluía `shop.tname`). `cp.lv.h4` va en las 77. Nada borrado. (Nota de 26/12, posterior al informe: ya retiradas del código 23 de las 77 — `c.menus`, `fs.modeHelp`, `hk.{guardIn,guardNext}`, `sala.content.{boss,done,stage}`, `sb.condenser.broken`, `sb.parts.broken`, `shop.{basic,gotGear,levelMax,levelNext,locked,sellAcc,soldAcc}`, `sign.sealed`, `ui.{after,afterVsBefore,before,beforeAfter,beforeVsAfter,nowInHand}` —; las demás siguen en los diccionarios, sin uso.)

## 5. No verificado

- Sin `vitest`/`tsc`/dev (base en curso en otro clon): no probado que borrar un export «sin uso» sea seguro.
- Usos por reflexión, JSON/`fetch` por URL o claves sin prefijo literal pueden mover las cifras; tampoco usos vía `window.__game`.
- Sin capturas: informe solo-estático, sin cambios visuales.
