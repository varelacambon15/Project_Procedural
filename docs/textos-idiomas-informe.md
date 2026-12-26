# Tarea textos-idiomas · informe

Rama `kimi/textos-idiomas`, base `origin/claude/enemigos-tripo` (`08354af1`).

## Qué se hizo
Auditoría Node sobre `src/i18n.ts`, `src/i18n-menus.ts` y referencias en `src/`, `tests/`, `tools/` e `index.html`. La base ya tenía 2.563 claves por idioma, 0 ausentes en un idioma y 0 huecos `{…}` descuadrados: nada que añadir.

Cambios en los diccionarios:
- 8 textos corregidos (tabla): al comparar `t()` antes→después cambian solo esas 8 claves.
- 3 duplicados (`ui.intro`, `ui.inHand`, `acc.reflex`) quitados de `i18n.ts` (`Object.assign` los pisaba con `MENUS_*`; la copia de `ui.intro` hablaba de cápsulas y escudos). Cambio en `t()`: 0.
- Valores idénticos no vacíos EN=ES: **52 → 45**. Los 45 quedan justificados en lista blanca de `tests/idiomas.test.ts`: marcas («Into the ProcNet», «SHAFT//»), unidades/plantillas («CR», «m»), palabras válidas en español («Terminal», «Reactor», «Normal», «Arena», «Era») y tecla «T» (Torso en ambos). Las 3 vacías (`rc.cond.always`, `rc.trig.onShot`, `rc.trig.passive`) son intencionales (`labels.ts`) y quedan como únicas permitidas.

|Clave|Idioma|Antes|Después|
|-|-|-|-|
|`ar.short`|EN|`red.`|`dmg red.`|
|`mode.semi`|ES|`Semi`|`Semiauto`|
|`cp.lv.h4`|ES|`Biolab`|`Laboratorio`|
|`era.scifi`|ES|`Sci-fi`|`Ciencia ficción`|
|`set.cb.off`|ES|`No`|`Desactivado`|
|`set.cb.protan`|ES|`Protanopia`|`Protanopía`|
|`set.cb.deutan`|ES|`Deuteranopia`|`Deuteranopía`|
|`set.cb.tritan`|ES|`Tritanopia`|`Tritanopía`|

Nuevo `tests/idiomas.test.ts` (4 tests): paridad de claves y claves usadas, duplicados internos y entre ficheros, huecos `{…}` sustituidos por `t()`, y vacías/idénticas permitidas. Tests previos intactos.

## Solo listado (no tocado)
- **81 claves sin referencia en `src/`** (más `ui.preview` y `shop.tname.t1–t4`, solo en `tests/i18n.test.ts`). No borradas; `cp.lv.h4` está entre ellas y se tradujo igualmente. (Nota de 26/12, posterior al informe: ya retiradas del código 23 de las 81 — `c.menus`, `fs.modeHelp`, `hk.{guardIn,guardNext}`, `sala.content.{boss,done,stage}`, `sb.condenser.broken`, `sb.parts.broken`, `shop.{basic,gotGear,levelMax,levelNext,locked,sellAcc,soldAcc}`, `sign.sealed`, `ui.{after,afterVsBefore,before,beforeAfter,beforeVsAfter,nowInHand}` —; las demás siguen sin uso.) `{…}` = sufijos:
  `c.menus`, `cp.menu.title`, `cp.lv.{h1,h2,h3,h4,h5}`, `fs.modeHelp`, `hk.{node,nd,go}.{fight,elite,loot,cipher,guardian}`, `hk.{desc,start,depth,dataU,next,cipherFail,howto,guardNext,guardIn}`, `rt.{shape,color}`, `sala.content.{stage,boss,done}`, `sb.condenser.broken`, `sb.parts.broken`, `shop.tname.{t1,t2,t3,t4}`, `shop.{gotGear,basic,sellAcc,soldAcc,locked,levelNext,levelMax}`, `sign.{control,inspect,waves,sealed}`, `ui.{play,eyebrow,slot,dropHere,invKeys,packCount,looseParts,scrap,benchKeys,parts,drag,remove,noParts,partsBox,partsBoxInfo,partsEmpty,scrapWeapon,scrapped,openCrate,tabToSee,noWeapon,before,after,beforeAfter,afterVsBefore,beforeVsAfter,nowInHand}`.
- Textos a mano: `src/game/themes/archive.ts:298` («¡La estantería se viene abajo!») y `src/game/themes/skyline.ts:250` («¡Rachas de viento!»), que salen en español en inglés; `src/bench/main.ts:99` («Sin efectos especiales. Chatarra fiable.») y `:574` («No se pudieron cargar las armas…»); `src/game/main.ts:294` («● REC») y `:322`, `:328` (avisos GPU bilingües fijos).

## Pruebas ejecutadas
- `npx vitest run tests/idiomas.test.ts tests/textos.test.ts tests/i18n.test.ts --minWorkers=1 --maxWorkers=2` → **13/13 OK** (9 previos + 4 nuevos), 3,8 s.
- `npx tsc --noEmit -p .` → **0 errores** (también en base; solo incluye `src`).

## No verificado
- No abierto en juego/navegador: falta ver el ancho de «Desactivado» y «Ciencia ficción» a 1280×720 (hay chips de 14 caracteres en el mismo grupo).
- No provocados los fallos GPU ni el error de `bench.html`; el conteo de «sin referencia» puede pasar por alto composiciones no literales.
