# Auditoría de reclasificación de equipamiento a granadas (17-12)

Rama: `sonnet/granadas-clasif-17-12` (base `ee3469e`). Sin push ni merge.

## Veredicto

La base ya traía la reclasificación de `orb`, `knife`, `mine`, `chain` y `harpoon` (encargo 25). La auditoría detectó un hueco real de pérdida de datos al cargar partidas viejas con la mochila llena y falta de cobertura de pruebas. Se completa el hueco y se cierran los pendientes de tope y textos sin tocar `arms.ts`, el escudo de `dummies.ts` ni `generator.ts`.

## Matriz hecho / falta

| Punto | Estado en base | Acción en esta rama |
| --- | --- | --- |
| Catálogo de granadas: 5 tipos con stats propios | Hecho: `src/game/grenades.ts:5-9,36-40,55` | Sin cambios |
| Equipamiento generable: 5 fuera de la lista (21 tipos) | Hecho: `src/game/gadgets.ts:47`; siguen en `GADGET_KINDS` (`16-44`) para efectos/miniaturas | Sin cambios |
| Lanzamiento con G de los 5 | Hecho inline en `src/game/main.ts:2758-2764` | Extraído `gadgetSpecForGrenade` (`src/game/gadgets.ts:78-82`) y usado en `src/game/main.ts:15,2761` |
| Cargas y recarga con la bolsa de granadas | Hecho: `src/game/grenades.ts:120-132`, `src/game/main.ts:2761` | Prueba de lanzamiento/cargas en `tests/save-migration.test.ts` |
| Migración v2→v3 de guardados | Hecho: `src/game/save.ts:79-103` (mueve los 5, reasigna uid, conserva stats y activos) | Sin cambios en la migración |
| Pérdida al cargar granadas migradas | **Falta en base:** `parseSave` cortaba `grenades` a 8 (`src/game/save.ts:181`); con la mochila llena se perdían las reclasificadas | Corregido usando `GRENADE_CARRY_MAX` (`src/game/save.ts:13,179`); prueba de ida y vuelta |
| Tope de granadas en juego | Base: 8 fijo en tienda/recogida, incoherente con partidas migradas de hasta 16 | **Decisión: 16** (`GRENADE_CARRY_MAX` y `canCarryGrenade` en `src/game/grenades.ts:10-12`), usado en `main.ts:17,1285,2534`, `ui/shop.ts:9,277,325` y `save.ts:13,179`; textos `gr.full` ES/EN a 16 (`src/i18n.ts:100,253`); prueba en `tests/save-migration.test.ts:160-177` |
| Textos ES/EN de los 5 y `gd.glitch` | Hecho: `src/i18n.ts:102,254`; «Emisor de fallo» / «Glitch emitter» en `src/i18n-menus.ts:90,181`; sin claves `gd.` de los 5 | Sin cambios en textos de los 5; eliminadas las claves `gr.d.*` duplicadas sin uso (antes `src/i18n.ts:103,257`); la UI usa `gr.desc.*` (`src/game/ui/common.ts:385`) |
| Gesto al usar equipamiento | `GADGET_THROW` (`main.ts:621`) listaba los 5 ya movidos + `teleport` | Eliminado: solo `teleport` lanza (`src/game/main.ts:2749`); los 5 van por la rama de granada con gesto `nade` |
| Fotos y modelos de los 5 | Hecho: `src/game/grenademodel.ts:43,87,215-266,358-360`; casos en `src/game/gadgetthumb.ts:64,87,155,166,178` | Sin cambios |
| Tienda y botín | Hecho: `makeGrenade` elige entre 18 (`src/game/grenades.ts:55,73-83`); `makeGadget` entre 21; tienda `src/game/ui/shop.ts:138,145,330-331`; botín `src/game/main.ts:2580-2581` | Sin cambios; la cápsula de equipo y la compra usan el tope 16 |
| Pruebas de catálogo/migración | Parcial: 2 pruebas y título obsoleto «12 granadas / 15 tipos» | Ampliadas a 9 pruebas y título corregido a 18/21 en `tests/save-migration.test.ts`; gesto largo `nade`/`inject` en `tests/gadgetanim.test.ts` |
| `tsc` y tests | — | `npx tsc --noEmit` OK; 8 archivos / 40 tests OK (ver abajo) |

## Decisión sobre el tope (16)

Antes de la reclasificación el jugador podía llevar **8 granadas y 8 equipos** por separado; como los 5 tipos movidos podían ocupar cualquiera de los 8 huecos de equipo (incluso repetidos), una partida vieja puede llegar a **8 + 8 = 16 granadas** tras migrar (el caso de prueba con 3 equipos que se quedan da 8 + 5 = 13). Mantener el tope de 8 habría bloqueado compra/recogida a esas partidas y habría mostrado «hasta 8» llevando 13. Se unifica el tope en 16 para todos (constante única `GRENADE_CARRY_MAX`, helper `canCarryGrenade` en tienda, recogida, cápsula de equipo y `parseSave`), coherente con los textos ES/EN. El equipamiento restante conserva su tope de diseño de 8 piezas (21 tipos; plan de slot E: máx. 8) y las armaduras siguen en 12.

## Riesgos y pendientes

- `GadgetKind` y `GADGET_KINDS` conservan los 5 a propósito para `gadgetfx`/`gadgetthumb`; no usar `makeGadget(seed, kind)` explícito con ellos en juego.
- **Solapes:** `sonnet/granadas-17-12` (`193ea06`) contiene cambios equivalentes en los mismos 5 archivos; al integrar, quedarse con una copia y no duplicar pruebas. `sonnet/arpon-fuera-16-12` (`d366ddf`) solo cambia `src/weapons/generator.ts` (`types` excluye el arma `harpoon` del botín), sin choque con la granada `harpoon`; aquí no se toca `generator.ts`. `sonnet/lanzadores-17-12` no solapa.
- **Sin verificación visual:** por restricción no se abrió navegador ni capturas; queda revisar en pantalla la ranura G/E y las miniaturas de los 5.
- **Worktree sparse:** `tests/save-migration.test.ts` necesita `assets/weapons/manifest.json` y `tests/i18n.test.ts` necesita `index.html`; se copiaron temporalmente para ejecutar y se retiraron al terminar.

## Pruebas ejecutadas

- `npx tsc --noEmit` → OK.
- `npx vitest run tests/equipment.test.ts tests/gadgetanim.test.ts tests/gadgetmodel.test.ts tests/grenades.test.ts tests/i18n.test.ts tests/inventory4e.test.ts tests/save-migration.test.ts tests/save.test.ts --minWorkers=1 --maxWorkers=2` → 8 archivos, 40 tests OK (con `manifest.json` e `index.html` temporales).

## Commits de esta rama

- `60b71d1` tope de guardado 16 y `gadgetSpecForGrenade`.
- `d8014dc` pruebas de migración/catálogo/lanzamiento/gesto largo.
- `8838832` auditoría inicial.
- `8be089f` tope 16 en compra, recogida, guardado y textos.
- `5399294` quitar los 5 de `GADGET_THROW` y limpiar `gr.d.*`.
