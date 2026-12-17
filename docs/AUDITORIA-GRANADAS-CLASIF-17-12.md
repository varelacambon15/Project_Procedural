# Auditoría de reclasificación de equipamiento a granadas (17-12)

Rama: `sonnet/granadas-clasif-17-12` (base `ee3469e`). Sin push ni merge.

## Veredicto

La base ya traía la reclasificación de `orb`, `knife`, `mine`, `chain` y `harpoon` (encargo 25). La auditoría detectó un hueco real de pérdida de datos al cargar partidas viejas con la mochila llena y falta de cobertura de pruebas. Se completa el hueco sin tocar `arms.ts`, el escudo de `dummies.ts` ni `generator.ts`.

## Matriz hecho / falta

| Punto | Estado en base | Acción en esta rama |
| --- | --- | --- |
| Catálogo de granadas: 5 tipos con stats propios | Hecho: `src/game/grenades.ts:5-9,36-40,55` | Sin cambios |
| Equipamiento generable: 5 fuera de la lista (21 tipos) | Hecho: `src/game/gadgets.ts:47`; siguen en `GADGET_KINDS` (`16-44`) para efectos/miniaturas | Sin cambios |
| Lanzamiento con G de los 5 | Hecho inline en `src/game/main.ts:2758-2764` | Extraído `gadgetSpecForGrenade` (`src/game/gadgets.ts:78-82`) y usado en `src/game/main.ts:15,2761` |
| Cargas y recarga con la bolsa de granadas | Hecho: `src/game/grenades.ts:120-132`, `src/game/main.ts:2761` | Prueba de lanzamiento/cargas en `tests/save-migration.test.ts` |
| Migración v2→v3 de guardados | Hecho: `src/game/save.ts:79-103` (mueve los 5, reasigna uid, conserva stats y activos) | Sin cambios en la migración |
| Pérdida al cargar granadas migradas | **Falta en base:** `parseSave` cortaba `grenades` a 8 (`src/game/save.ts:181`); con 8+5 se perdían las 5 | Corregido con `SAVED_GRENADES_MAX = 16` (`src/game/save.ts:19-20,181`); prueba de ida y vuelta |
| Textos ES/EN de los 5 y `gd.glitch` | Hecho: `src/i18n.ts:102-104,256-258`; «Emisor de fallo» / «Glitch emitter» en `src/i18n-menus.ts:90,181`; sin claves `gd.` de los 5 | Sin cambios; nota: `gr.d.*` duplicadas sin uso (`src/i18n.ts:103,257`) |
| Fotos y modelos de los 5 | Hecho: `src/game/grenademodel.ts:43,87,215-266,358-360`; casos en `src/game/gadgetthumb.ts:64,87,155,166,178` | Sin cambios |
| Tienda y botín | Hecho: `makeGrenade` elige entre 18 (`src/game/grenades.ts:55,73-83`); `makeGadget` entre 21; tienda `src/game/ui/shop.ts:138,145,330-331`; botín `src/game/main.ts:2580-2581` | Sin cambios |
| Pruebas de catálogo/migración | Parcial: 2 pruebas y título obsoleto «12 granadas / 15 tipos» | Ampliadas a 8 pruebas y título corregido a 18/21 en `tests/save-migration.test.ts`; gesto largo `nade`/`inject` en `tests/gadgetanim.test.ts` |
| `tsc` y tests | — | `npx tsc --noEmit` OK; 8 archivos / 39 tests OK (ver abajo) |

## Riesgos y pendientes

- **Tope de juego vs guardado:** `src/game/main.ts:1287,2536`, `src/game/ui/shop.ts:277,325` y el texto `gr.full` siguen en 8. Una partida migrada puede llevar 13 (hasta 16 en `parseSave`) sin pérdida, pero no permite comprar/recoger más hasta bajar de 8. Propuesta: decisión de diseño explícita; si se quiere 16 en juego, unificar constante y textos.
- `GADGET_THROW` (`src/game/main.ts:621`) aún lista los 5; inocuo porque ya no pueden ser equipamiento activo, limpiable a `teleport`.
- `GadgetKind` y `GADGET_KINDS` conservan los 5 a propósito para `gadgetfx`/`gadgetthumb`; no usar `makeGadget(seed, kind)` explícito con ellos en juego.
- `gr.d.*` duplicadas sin uso (`src/i18n.ts:103,257`); la UI usa `gr.desc.*` (`src/game/ui/common.ts:385`). Borrar en limpieza.
- **Solapes:** `sonnet/granadas-17-12` (`193ea06`) contiene cambios equivalentes en los mismos 5 archivos; al integrar, quedarse con una copia y no duplicar pruebas. `sonnet/arpon-fuera-16-12` (`d366ddf`) solo cambia `src/weapons/generator.ts` (`types` excluye el arma `harpoon` del botín), sin choque con la granada `harpoon`; aquí no se toca `generator.ts`. `sonnet/lanzadores-17-12` no solapa.
- **Sin verificación visual:** por restricción no se abrió navegador ni capturas; queda revisar en pantalla la ranura G/E y las miniaturas de los 5.
- **Worktree sparse:** `tests/save-migration.test.ts` necesita `assets/weapons/manifest.json` y `tests/i18n.test.ts` necesita `index.html`; se copiaron temporalmente para ejecutar y se retiraron al terminar.

## Pruebas ejecutadas

- `npx tsc --noEmit` → OK.
- `npx vitest run tests/equipment.test.ts tests/gadgetanim.test.ts tests/gadgetmodel.test.ts tests/grenades.test.ts tests/i18n.test.ts tests/inventory4e.test.ts tests/save-migration.test.ts tests/save.test.ts --minWorkers=1 --maxWorkers=2` → 8 archivos, 39 tests OK (con `manifest.json` e `index.html` temporales).
