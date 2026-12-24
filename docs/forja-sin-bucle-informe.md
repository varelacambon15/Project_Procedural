# Forja sin bucle: ninguna operación se recupera vendiendo o desguazando

La forja vive en `src/game/forge.ts`: paga créditos + DT (datos). Vender y desguazar dependen **solo de la rareza** (`sellPrice` en `shop.ts:54`; desguace en `workshop.ts:118`), así que dos operaciones ni mueven el precio, una lo sube a un coste mayor que todo lo recuperable, y fabricar solo se puede «deshacer» como duplicado a 8 CR (`accbank.ts:271`). DT no tiene conversión declarada a créditos (se gana en hack/campaña y solo se gasta en forja, `forge.ts:2,30-31`, `main.ts:1078`) y vender/desguazar no da DT: el bucle se mide por moneda, sin inventar precios. Herramienta: `tools/forja-sin-bucle.mjs`, ANTES de tocar nada: **sin FAIL**.

| Operación (nivel×rareza) | Coste | Rendimiento al deshacer | Neto |
|---|---|---|---|
| Reforjar (n=0, ×1,5 por intento) | 120 CR + 8 DT y subiendo | 0 (misma rareza) | −coste |
| Subir nivel (1→2 … 99→100) | 62 → 1250 CR (+4 → 83 DT) | 0 | −coste |
| común→poco común | 250 CR + 15 DT | venta 25 / desguace 10 | −225 / −240 |
| poco→rara | 700 CR + 45 DT | venta 50 / desguace 20 | −650 / −680 |
| rara→épica | 1800 CR + 110 DT | venta 100 / desguace 40 | −1700 / −1760 |
| Fabricar (5 clases) | 90–220 CR + 6–18 DT | máx. 8 (duplicado) | ≤ −82 |

**Qué declara el código.** «El coste sube con cada reforja» (`forge.ts:4-5,23`), «crece con el nivel de destino» (`:26,43-44`; en DT el redondeo empata algún nivel, nunca decrece), subida «una sola vez y como mucho hasta épica» (`:6,82-86`; sin destino legendaria en la tabla), fabricar «nunca las piezas legendarias» (`:8,114`). En DT todo gasto es neto negativo por construcción: ningún canal de salida devuelve DT.

**Arreglos: ninguno.** Sin bucle medido; no se tocó ningún coste. Ni siquiera con el arma base gratis (botín) la subida de rareza se acerca a cubrirse: el escalón más favorable devuelve 25 de 250.

**Órdenes.** `node tools/forja-sin-bucle.mjs` → sin FAIL. `npx tsc --noEmit -p .` → 0. `vitest forja-sin-bucle + forge` → 9/9 (`--minWorkers=1 --maxWorkers=2`); no se ejecutaron workshopflow/workshopt2/shop porque no se tocó ninguna de esas tablas.

**Peticiones:** ninguna.

**No verificado.** La forja en partida real (UI del taller, cobros de `main.ts`) no vista; solo tablas, fórmulas y funciones reales en test.
