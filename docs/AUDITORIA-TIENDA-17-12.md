# Auditoría de tienda y cápsulas (17/12/2026)

Rama `sonnet/tienda-capsulas-17-12` (desde `sonnet/pruebas` `ee3469e`), worktree sparse `C:/Github/PP-tienda-17-12`.
Punto 15 de `_docs/LISTA_PENDIENTES.md`: «Tienda y cápsulas: calibrar con la simulación económica y añadir cápsulas nuevas. M (yo la simulación; Go los datos)».
No se ha cambiado ningún dato ni lógica: las decisiones que quedan son del usuario.

## Matriz hecho / falta (archivo:línea)

| Pieza | Estado | Evidencia |
|---|---|---|
| Escaparate: 6 ranuras de arma, renovación 15 min de tiempo de juego, 1 venta por ranura, precios por rareza/nivel | **Hecho** | `src/data/shop.json:43-53`, `src/game/shop.ts:66,69-101`, `src/game/ui/shop.ts:59-95` |
| 2 huecos extra del escaparate (granada / equipamiento / armadura, deterministas) | **Hecho** | `src/game/ui/shop.ts:85,128-181` (no lo modela la simulación) |
| Cápsula común 120 CR (verde 68,5 / azul 30 / morada 1,5), primera gratis | **Hecho** | `src/data/shop.json:55-62`, `src/game/shop.ts:112-131` |
| Cápsula avanzada 850 CR (azul 68 / morada 28 / legendaria 4), garantía a 15 | **Hecho** | `src/data/shop.json:63-71`, `src/game/shop.ts:121-134`, `src/game/ui/shop.ts:303-313` |
| Cápsula de élite 2.600 CR (morada 82 / legendaria 18), garantía propia a la 5.ª | **Hecho (04/12)** | `src/data/shop.json:72-80`, `src/game/shop.ts:61-67,121-134`, `src/game/ui/shop.ts:96-110` |
| Cápsula de equipo 300 CR (granada 40 / equipamiento 30 / armadura 30; verde 55 / azul 33 / morada 10 / legendaria 2), solo si hay sitio | **Hecho (04/12)** | `src/data/shop.json:81-90`, `src/game/shop.ts:136-144`, `src/game/ui/shop.ts:321-337` |
| Cápsula de piezas 250 CR (3 accesorios/módulos distintos no presentes en el banco, nunca legendarios) | **Hecho (04/12)** | `src/data/shop.json:91-96`, `src/game/shop.ts:145-150`, `src/game/ui/shop.ts:338-362` |
| Textos ES/EN de las 5 cápsulas, probabilidades, garantía y errores | **Hecho** | `src/i18n-menus.ts:82-85,173-176` |
| Persistencia de escaparate, `pity` y `pityElite` | **Hecho** | `src/game/save.ts:163-171` |
| Tests de las 5 cápsulas, garantías, reparto de equipo, piezas y bandas de economía | **Hecho** | `tests/shop.test.ts:16-126` |
| Calibración de **élite, equipo y piezas** con la simulación | **Falta**: la simulación solo abre `common` y `advanced` | `src/game/economy.ts:60-69`, `docs/ECONOMIA.md:90` |
| Simulación de huecos extra del escaparate, muerte/zonas de tensión | **Falta (declarado)** | `docs/ECONOMIA.md:29-30`, `src/game/economy.ts:55-70` |
| Legendarios en cápsulas: 20 % de pieza legendaria → lanzador legendario (propuesta K) | **Pendiente de decisión**: no implementado; una cápsula de arma siempre genera arma | `src/game/main.ts:1216`, `src/game/ui/shop.ts:303-313`, `.delegaciones/PLAN_FORJA_Y_ECONOMIA.md:118-121` |
| Estructura «definitiva» K (Básica/Avanzada/Superior de 1/2/3 piezas mixtas + De armas + De granadas y equipamiento) | **Pendiente de confirmar**: sustituida en la práctica por la decisión del 04/12 (5 cápsulas actuales) | `.delegaciones/PLAN_FORJA_Y_ECONOMIA.md:99-117`, `docs/ESTADO_02-12.md:83` |
| Cápsula semanal / por clase de arma | **Descartada** por la estructura K; no existe | `.delegaciones/PLAN_FORJA_Y_ECONOMIA.md:26,117` |
| `freeUsed` se conserva al guardar antes de usar la común gratis | **Bug menor**: `parseSave` no copia `freeUsed`; al recargar una partida nueva sin abrir la gratis, deja de ser gratis | `src/game/shop.ts:15,131`, `src/game/save.ts:163-171` |

Los `sim-*.json` y `mixlong-check.json` de `C:/Github/Misc/_docs/` son simulaciones de **armas/mezcla de tipos** (`tipo`, `N`, `candidatos`), no económicas. La simulación económica es `src/game/economy.ts`.

## Números de la simulación (17/12, `summary(150, 60)` y `summary(60, 360)`, `economy.ts:76-92`)

| Magnitud (escenario base, oleadas, 5 bajas/min) | Valor |
|---|---|
| Primera compra | 0 min |
| Primera azul (mediana) | 4,67 min (botín 9,4 · cápsula 11,5 · escaparate casi nunca) |
| Primera morada (mediana) | 29,12 min (≈30; botín 38,9; cápsula casi nunca en 1 h) |
| Legendaria en 1 h | 18,7 % de partidas (mediana: no llega) |
| Primera legendaria en 6 h | 232,7 min (≈3,9 h); 100 % de partidas la consiguen |
| 1 h (mediana): ganado / gastado / ahorrado | 2.553 / 2.060 / 636 CR (≈42,6 CR/min ganados, incluida chatarra) |
| 1 h (mediana): compras, cápsulas común/avanzada, botín | 5 compras · 1 común · 2 avanzadas · 31 armas del suelo |
| 6 h (mediana): compras, cápsulas común/avanzada | 20 compras · 1 común · 18 avanzadas |

Coste esperado por legendaria con la garantía (`precio × aperturas esperadas`; script de comprobación con `shop.json`):

| Cápsula | Precio | P(legendaria) | Garantía | Aperturas esperadas | Coste esperado por legendaria |
|---|---|---|---|---|---|
| Avanzada | 850 | 4 % | 15 | 11,45 | **9.731 CR** |
| Élite | 2.600 | 18 % | 5 | 3,50 | **9.089 CR** |

La élite sale ~6,6 % **más barata** por legendaria que la avanzada (para igualarlas a 9.731 CR, la élite debería costar ~2.785 CR). Las dos quedan muy por debajo de los «>20.000 CR» del plan del 22/11, que no contaba con la garantía.

Cápsula de equipo: con precios de tienda por rareza (`src/game/grenades.ts:58-64`, `src/game/gadgets.ts:50-56`, `src/game/armor.ts:72-78`, reparto 40/30/30 de `src/game/shop.ts:136-144`), el valor medio de lo que entrega es **≈258 CR** a precio de escaparate (verde 181 · azul 293 · morada 468 · legendaria 772) frente a 300 CR de coste: −14 % respecto a comprar esa pieza exacta. No tiene garantía. La de piezas (250 CR por 3 piezas no legendarias) no tiene valor de referencia directo en la simulación.

## Decisiones pendientes (propuesta concreta)

1. **Estructura de cápsulas.** Recomendado: **mantener las 5 actuales** (decisión del usuario 04/12) y archivar la estructura K del 22/11. Alternativa: migrar a K (Básica/Avanzada/Superior mixtas con 1/2/3 piezas) exige tocar `shop.ts`, `ui/shop.ts`, `i18n`, `save` y tests; no es una tanda de datos.
2. **Lanzadores legendarios en cápsulas.** Opción A (plan K): 20 % de las piezas legendarias de las cápsulas de arma se sustituyen por un lanzador legendario al azar (`ubgl`), sin cambiar precios. Opción B: dejarlo fuera hasta cerrar la venta/pendientes de lanzadores. Recomendado: **B por ahora**; si se elige A, aplica a común/avanzada/élite (no a equipo/piezas) y se implementa en el hook de entrega, no en `openCrate`.
3. **Calibración de precios.** Recomendado: **no tocar** común/avanzada/escaparate (las bandas de `tests/shop.test.ts:76-92` cuadran). Para la élite, elegir entre mantener 2.600 (ligeramente mejor por legendaria) o subir a **2.800** para igualar a la avanzada. Para equipo, elegir entre mantener 300 (≈14 % de prima por pieza aleatoria de la categoría que quieras) o bajar a **260** (≈valor medio). La de piezas se queda en 250 salvo que el director la valore con la forja.
4. **Ampliar la simulación** (lo hace el director, no Go): añadir al jugador simulado élite (cuando tenga morada y ≥2.600 CR), equipo (si le faltan huecos) y piezas (si le faltan piezas del banco), o al menos un cálculo de coste esperado como el de arriba. Hoy `economy.ts:60-69` solo usa común/avanzada y no ve los huecos extra.
5. **Bug `freeUsed` (arreglo de 1 línea si se aprueba).** En `src/game/save.ts:163-171`, copiar `freeUsed` solo si viene explícitamente `false` (`if (isObj(raw.shop) && raw.shop.freeUsed === false) shop.freeUsed = false;`), para no regalar la cápsula a partidas antiguas. Test en `tests/save.test.ts` o `tests/shop.test.ts`.

## Verificación

- `npx tsc --noEmit`: 0 errores.
- `npx vitest run tests/shop.test.ts tests/save.test.ts tests/save-migration.test.ts tests/i18n.test.ts --minWorkers=1 --maxWorkers=2`: 4 archivos, 29 tests OK.
- Worktree con sparse-checkout (`src`, `tests`, `docs`, `.delegaciones`, `assets/weapons`) y `node_modules` por junction: ningún test falla por assets excluidos (`assets/weapons/manifest.json` está incluido).
