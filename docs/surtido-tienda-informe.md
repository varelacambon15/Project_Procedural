# Surtido tienda: el catálogo resuelve; el único defecto era el _doc obsoleto

Alcance medido: `src/data/shop.json` no lleva ids de objetos — declara tiers, escaparate, cajas y precios por rareza (`src/game/shop.ts:9-17,66-67`). Las armas las genera `WeaponGenerator` desde `assets/weapons/manifest.json` y las piezas salen de `ACCESSORIES` (`src/weapons/accessories.ts:14`); el pool de piezas se construye en runtime desde las opciones del generador (`ui/shop.ts:475`, carril C, sin tocar). Herramienta: `tools/surtido-tienda.mjs` (Node sin deps, parseo citado de las fuentes TS), ejecutada ANTES de tocar nada.

| Invariante | Promete (fichero:línea) | Antes | Después |
|---|---|---|---|
| Rarezas coherentes (unión = tabla) | `types.ts:68` = `generator.ts:119-125` | ok (5) | ok |
| Tiers: precio>0, suelo válido, unlock creciente | `shop.ts:11,21-28` | ok (4 niveles) | ok |
| Escaparate: ranuras sin legendaria y con precio | `shop.ts:81,90-91` (si falta precio, suelo de 5) | datos ok; `_doc` decía «5 ranuras» | `_doc` corregido a 6 (test `shop.test.ts:22` afirma 6; commit `660c267c`) |
| Cajas: claves = `CRATE_IDS`, odds suman 1 | `shop.ts:61-67,104-129` | datos ok (5 cápsulas); `_doc` decía «dos cajas» | `_doc` corregido a «cinco cajas» |
| Sell/scrap completos y ratio ~2,5 | `shop.ts:54`; `_sell` en `shop.json` | ok (2,4–2,5) | ok |
| Manifiesto resoluble | `generator.ts:455`; kit/iron con `file` | ok: 407+124+13 ids únicos, 1465 sources en disco | ok |
| Accesorios del banco | `accessories.ts:9,14` | ok: 38 ids únicos, 21 glb presentes | ok |

**Correcciones:** 1 línea de `_doc` en `src/data/shop.json` (commit `b2d617c5`). Nada de precios, odds ni ids: todo resolvía ya. ANTES: 2 FAIL (ambos del `_doc`). DESPUÉS: sin FAIL.

**Órdenes.** `node tools/surtido-tienda.mjs` → sin FAIL. `npx tsc --noEmit -p .` → 0. `vitest surtido-tienda + shop` → 18/18 (`--minWorkers=1 --maxWorkers=2`), sin expectativas cambiadas.

**Peticiones:** ninguna. Nota: el título «5 ranuras» de `tests/shop.test.ts:17` también quedó viejo (su aserción es 6); no se toca por la regla de no cambiar expectativas, queda registrado aquí.

**No verificado.** Compra real en partida y UI de la tienda (carril C) no vistas; solo datos y disco.
