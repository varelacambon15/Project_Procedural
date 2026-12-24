# Taller: textos de taller/inventario — informe

Método: `node tools/taller-inventario.mjs` toma las claves consumidas en `ui/workshop.ts`/`ui/inventory.ts` (literales y plantillas `t(`zona.${k}`)`, `t(`pg.s.${id}`)`, `t(`sp.${id}`)`… expandidas contra diccionario; `sp.${sel}` solo con `SUPER_IDS`, `supers.ts:7`) más todas las `shop.*`, sobre los diccionarios fusionados ES/EN, y contrasta uso real en `src/**`+`index.html`.

| Clase | Antes | Después |
|---|---:|---:|
| Universo (claves) | 382 | 375 |
| Falta par / vacías / huecos descuadrados | 0 / 0 / 0 | 0 / 0 / 0 |
| Sin uso | 11 | 4 |
| ES=EN | 9 | 8 (legítimos: `Era`, `CR`, `Torso`, `red.`, `Req.`, `Mil-dot`, `Sci-fi`) |

Arreglos: `61a365af` inventario. `53c29c45`: retiradas EN+ES de `i18n-menus.ts` las 7 `shop.*` sin consumo en `src/**` (grep sin hits fuera del diccionario; las plantillas de tienda son solo `shop.crate/err/where`, `ui/shop.ts:156-536`): `shop.basic`, `shop.gotGear`, `shop.levelMax`, `shop.levelNext`, `shop.locked`, `shop.sellAcc`, `shop.soldAcc`. Sin añadir pares ni tocar valores: no faltaba ninguno.

Peticiones: (1) `shop.tname.t1-t4` sin consumidor en `src/**`, retenidas porque `tests/i18n.test.ts:21` las exige como familia: retirar claves+test o cablearlas. (2) `sp.stats` (`{a}`, en `i18n.ts`): sin literal en `src/**` ni test; la plantilla `sp.${sel}` no puede producirla (`SUPER_IDS`): decidir retirada en `i18n.ts`.

No verificado: taller e inventario vistos en juego; verificación por inventario, tests y `tsc`. No ejecutados `workshopflow`/`workshopt2` (lentos y sin textos tocados).

Pruebas: `vitest` i18n+reveal tienda+inventario-ux 21/21 (`--minWorkers=1 --maxWorkers=2`). `npx tsc --noEmit -p .` → 0.
