# Usos hall: los 8 props usables tienen prompt ES+EN y manejador real

Inventario: `HallPropId` (`hallprops.ts:19`), prompt genérico `t(\`hb.use.${id}\`)` con `{c}/{s}` (`:479`), resolución en `main.ts:3299-3300,3337-3338` (barrido en todo `src/**`, incluida `ui/`: sin otros llamadores). Claves en `i18n-menus.ts:117` (EN) y `:238` (ES).

| Interacción | Prompt ES/EN | Manejador (cita) | Antes | Después |
|---|---|---|---|---|
| rack | `hb.use.rack`, sin huecos | `openStorage` `hallprops.ts:467` ← hooks `main.ts:458` | 0 | 0 |
| radio | `hb.use.radio` `{s}` | `nextStation :468`; `{s}`=`hb.st.*` `:479` | 0 | 0 |
| vending | `hb.use.vending` `{c}` | `spend+drink :469-471` (`{c}`=15) | 0 | 0 |
| cooler | `hb.use.cooler` | Toast `hb.water.0-2 :472` | 0 | 0 |
| board | `hb.use.board` | Toast `hb.tip.0-5 :473` | 0 | 0 |
| coffee | `hb.use.coffee` `{c}` | `spend+coffee :474-476` (`{c}`=10) | 0 | 0 |
| arcade | `hb.use.arcade` | Toast `hb.arcade.0-2 :477` | 0 | 0 |
| furniture | `fs.use` (sin `hb.use.*`) | `openFurniture()` `main.ts:3337`, intercepta antes (`:3299`) | Declarado aparte | Ídem |

Huecos emparejados EN=ES y solo donde `prompt()` los rellena; respuestas `hb.drink {s}`, `hb.noCredits {c}`, `hb.coffee` completas. Sin prompt sin prop ni prop sin prompt: los 8 ids están registrados (`cProps.push`/`addProp`).

**Arreglos: ninguno.** Completo sin tocar. Avisos declarados: `furniture` no tiene rama en `interact()` ni clave `hb.use.furniture` — inalcanzable hoy porque `main.ts` lo intercepta antes; si alguna vez pasara por la rama genérica mostraría la clave cruda. Golpeables sin prompt por diseño: saco (`hitBag :481`) y diana (`dart :459-463`), no son `HallPropId`. Ejecutado junto al nuevo: `tests/hallatrezo.test.ts` 5/5 (importa `hallprops`); `hallkit` no ejecutado.

**Peticiones:** ninguna de datos. Si se quiere robustez sin tocar `main.ts` (prohibido aquí): añadir `hb.use.furniture` y rama en `interact()` quedaría sombreado por la interceptación actual.

**Órdenes.** `node tools/usos-hall.mjs` → sin violaciones (2 avisos), repetida tras commits. `npx tsc --noEmit -p .` → 0. `npx vitest run tests/usos-hall.test.ts tests/hallatrezo.test.ts --minWorkers=1 --maxWorkers=2` → 12/12.

**No verificado.** Interacciones usadas en el hall en juego: prompts vistos, precios mostrados y efectos al usar.
