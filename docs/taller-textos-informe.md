# Taller: textos de taller/inventario — informe

Método: `node tools/taller-inventario.mjs` toma las claves consumidas en `ui/workshop.ts`/`ui/inventory.ts` (literales y plantillas expandidas; `sp.${sel}` solo `SUPER_IDS`, `supers.ts:7`) más todas las `shop.*`, sobre diccionarios fusionados ES/EN, y contrasta uso real con barrido completo de `src/**` (294 ficheros .ts, incluido `ui/shop.ts`) + `index.html`, contando como uso los patrones dinámicos de tienda: `shop.crate.${id}`/`…​${id}.desc` (`ui/shop.ts:156,159,371`), `shop.err.${reason}` (`:421,432,453`) y `shop.where.${r}` (`:536`).

| Clase | Antes | Después |
|---|---:|---:|
| Universo (claves) | 382 | 375 |
| Falta par / vacías / huecos descuadrados | 0 / 0 / 0 | 0 / 0 / 0 |
| Sin uso | 11 | 4 |
| ES=EN | 9 | 8 (legítimos: `Era`, `CR`, `Torso`, `red.`, `Req.`, `Mil-dot`, `Sci-fi`) |

Corrección: el muestreo del coordinador citó `shop.openFree/crate/sell/sellFor/buy/confirm/floor/pity` (`ui/shop.ts:142-271`), que nunca se retiraron (siguen en `i18n-menus.ts`); aun así se revirtió `53c29c45` (`9f46dcc2`), se corrigió el barrido (`19fffda1`) y solo se retiraron de nuevo (`74a82513`) las 7 con 0 hits literales en todo `src/**` y ningún patrón que las produzca: `shop.basic`, `shop.gotGear`, `shop.levelMax`, `shop.levelNext`, `shop.locked`, `shop.sellAcc`, `shop.soldAcc` EN+ES. Verificado por grep en `src/game/ui/shop.ts` (sin hits) y en `src/**`.

Peticiones: (1) `shop.tname.t1-t4` sin consumidor en `src/**`, retenidas porque `tests/i18n.test.ts:21` las exige: retirar claves+test o cablearlas. (2) `sp.stats` (`{a}`, `i18n.ts`): sin literal ni test; `sp.${sel}` no puede producirla: decidir retirada.

No verificado: taller e inventario vistos en juego; verificación por inventario, tests y `tsc`. No ejecutados `workshopflow`/`workshopt2` (lentos, sin textos tocados).

Pruebas: `vitest` i18n+reveal tienda+inventario-ux 21/21 (`--minWorkers=1 --maxWorkers=2`). `npx tsc --noEmit -p .` → 0.
