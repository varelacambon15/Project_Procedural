# Coleccionables: 12 objetos con historia y vitrina en el hall

**Catálogo** (`src/game/hallcollect.ts`, puro; nombre+historia `hc.<id>.*` en ES/EN, `src/i18n-menus.ts`). Cada pieza reutiliza un builder existente; la pista es un dato (tema/sala) para el carril B.

| # | Objeto | Pieza reutilizada | Pista (tema · sala) |
|---|---|---|---|
| 1 | Taza de horno | `hallprops.ts:415` taza cafetera | foundry · botín |
| 2 | Bidón azul | `hallprops.ts:163` garrafa fuente | biolab · sala |
| 3 | Dardo de oro | `hallprops.ts:391` reverso diana | arena · jefe |
| 4 | Pez de neón | `hallprops.ts:367` pez acuario | skyline · exterior |
| 5 | Lata del club | `hallprops.ts:149` máquina bebidas | city · sala |
| 6 | Disco duro viejo | `hallprops.ts:377` caja TV | datacore · sala |
| 7 | Página de archivo | `hallprops.ts:171` corcho tablón | archive · botín |
| 8 | Cristal del nexo | `world.ts:628` icosaedro holograma | nexus · sala |
| 9 | Mininúcleo | `hallprops.ts:156` tira ámbar | reactor · jefe |
| 10 | Casquillo del laberinto | `hallprops.ts:415` cilindro latón | labyrinth · secreta |
| 11 | Tarjeta de puerta | `hallprops.ts:424` caja recreativa | citadel · secreta |
| 12 | Anilla de granada | `hallprops.ts:438` toro aspirador | hall · secreta |

**Vitrina** (`hallprops.ts buildShowcase/setCollectibles`): panel 5,4×2,6 m en la pared del fondo (x 17,5, z 27,8, centro y 2,6), 12 huecos 4×3; poseído = pieza + nombre, si no «?». Sin collider nuevo (sobre 1,3 m, no toca puestos ni el centro decorable). Presupuesto **antes 0 → después 50 mallas creadas, 26–38 draw calls visibles** según poseídos.

**Peticiones.** (a) Carril B: al generar la sala secreta/sala del tema (`secretplan.ts:38-49`, `EXTRA_ODDS:40`), colocar el coleccionable cuyo `theme`/`room` coincida con el mapa (datos en `COLLECTIBLES`) y, al recogerlo, avisar al hall. (b) Carril A: campo `collectibles?: string[]` en `save.ts` junto a `furniture`/`supersOwned` (`save.ts:51-54`), sanitizado como en `:271,281` (solo strings de `COLLECTIBLE_IDS`), y pasar el conjunto a `HallProps.setCollectibles()` al cargar.

**Órdenes.** `npx tsc --noEmit -p .` → 0. `vitest run tests/hallcollect.test.ts` → 3/3. `vitest run tests/hallkit.test.ts` → 4/4 (ambos `--minWorkers=1 --maxWorkers=2`).

**No verificado.** **En partida aún no se puede recoger nada** (faltan B y A). Vitrina sin ver: navegador ocupado; pendiente de captura antes de darla por buena.
