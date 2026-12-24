# Desguace justo: sin arbitraje en ningún canal medido

Marco: canal determinista (escaparate, equipo) exige venta ≤ compra siempre; canal con sorteo (tiers, cajas) exige EV(venta) y EV(desguace) < precio, y que la garantía pity cueste más que la legendaria asegurada. Herramienta: `tools/desguace-justo.mjs`, ejecutada ANTES de tocar nada: **sin FAIL** (2 WARN, abajo).

| Rareza | Compra (escaparate) | Venta | Desguace | Margen venta/compra |
|---|---|---|---|---|
| común | 45 | 12 | 5 | 27 % |
| poco común | 120 | 25 | 10 | 21 % |
| rara | 420 | 50 | 20 | 12 % |
| épica | 1500 | 100 | 40 | 7 % |
| legendaria | — (pity avanzada: 15×850=12.750) | 200 | 80 | 1,6 % sobre su garantía |

**Qué promete cada ratio.** Venta ≈2,5× desguace: `_sell` en `src/data/shop.json` (medido 2,4–2,5). Venta solo por rareza: `sellPrice` en `shop.ts:54`. Escaparate por rareza y nivel, nunca legendaria: `shop.ts:81,88-92` (al nivel 1, el más barato, la compra es 30/85/300/1080 y sigue por encima de venta y desguace). Equipo: «un tercio de su precio de escaparate», `sellbulk.ts:2,22-24` (30–287 CR, siempre < precio). Desguace del taller: `workshop.ts:111-119`, tabla hoy idéntica a `scrap` de `shop.json` (la usa la simulación, `economy.ts:35-36`); su coherencia queda medida. Duplicados de accesorios: 8 CR, `accbank.ts:270-271`; la cápsula de piezas (250) devuelve como mucho 24 desguazando todo.

**Canales con sorteo (EV de venta).** Tiers: 38,8<60, 56,7<160, 84,4<420, 128,6<950. Cajas de armas: 33,6<120, 70<850, 118<2600. Caja de equipo: 86,1<300 (y su mejor tirada suelta, 287, tampoco la cubre). Las piezas que devuelve el desguace van al banco y la venta es solo por rareza: sin conversión a créditos declarada; no se inventó ninguna.

**WARN (no arbitraje):** en t1/t2 una tirada de legendaria paga 200 > precio (60/160), pero con EV muy negativo: es el premio del azar, no un bucle garantizado.

**Arreglos: ninguno.** Sin arbitraje medido; no se tocó ningún dato. Nota de rama: el `_doc` obsoleto de `shop.json` (de `surtido-tienda`) no viene en esta rama y no se ha tocado.

**Órdenes.** `node tools/desguace-justo.mjs` → sin FAIL. `npx tsc --noEmit -p .` → 0. `vitest desguace-justo + shop` → 20/20 (`--minWorkers=1 --maxWorkers=2`).

**Peticiones:** ninguna bloqueante. Observación para el dueño de `weapons/`: la tabla de desguace está duplicada (`workshop.ts:118` y `shop.json`); hoy coinciden y el test lo vigila, pero una sola fuente sería más segura.

**No verificado.** Venta y desguace en partida real no vistos; solo tablas, fórmulas y disco de código.
