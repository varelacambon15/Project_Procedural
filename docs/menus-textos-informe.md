# Textos de menús — informe

Método: `node tools/menus-textos-inventario.mjs` cruza EN/ES (890+139 claves antes), huecos `{}` y uso en `src/**` + `index.html` (literal o plantilla con punto, p. ej. `t(`fs.n.${id}`)`, `t(`ach.${id}`)`). Greps dirigidos sin hits fuera de los diccionarios para los clusters retirados (`furnmode.ts:236` usa `fs.key.*`; `world.ts:662-676` no pinta `sala.content.stage/boss/done`; `shop.ts` usa `shop.short/tier/crate`; `world.ts:174` retiró el letrero sellado).

| Clase | Antes | Después |
|---|---:|---:|
| Falta par ES/EN | 0 | 0 |
| Vacías | 0 | 0 |
| Huecos descuadrados | 0 | 0 |
| ES=EN indebido | 8 | 0 |
| ES=EN legítimo (cognados/abrev.) | 14 | 14 |
| Sin uso en `i18n-menus.ts` | 24 | 4 |
| Sin uso en `i18n.ts` (prefijo menú) | 18 | 18 |

Arreglos: `b5005361` inventario. `9e08000a`: ES `sign.hack`/`hk.use` (`i18n-menus.ts:236`) y `sala.content.into` (`:240`) de «Into the ProcNet» a «Entrar en la ProcNet»/«ENTRAR EN LA PROCNET»; `set.cb.protan/deutan/tritan` (`:202`) con acento español. `064eddd2`: retiradas 20 claves EN+ES sin uso: `fs.modeHelp`, `hk.guardIn`, `hk.guardNext`, `sala.content.stage/boss/done`, `shop.basic/gotGear/levelMax/levelNext/locked/sellAcc/soldAcc`, `sign.sealed`, `ui.after/afterVsBefore/before/beforeAfter/beforeVsAfter/nowInHand` (menus 890→870 por idioma).

Peticiones: (1) `shop.tname.t1-t4` (`:110,230`) sin consumidor en `src/**`; se conservan porque `tests/i18n.test.ts:21` los exige: retirar claves+test o cablearlos. (2) 18 `ui.*` de `i18n.ts` sin uso (`benchKeys…tabToSee`; `ui.preview` también forzada en `tests/i18n.test.ts:29`): fuera del alcance de borrado en ese fichero; decidir retirada o cableado. Los 14 ES=EN restantes son cognados/abreviaturas (`Era`, `Radio`, `CR`, `Ultra`…).

No verificado: textos vistos en menús en juego tras los cambios; verificación por inventario, tests y `tsc`.

Pruebas: `vitest` i18n+reveal tienda+ajustes 17/17 (`--minWorkers=1 --maxWorkers=2`). `npx tsc --noEmit -p .` → 0. Final: 0 falta par/vacías/huecos.
