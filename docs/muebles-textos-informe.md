# Muebles textos: los 19 muebles tienen nombre y descripción ES+EN; pet retirada

Catálogo: `FURNITURE` (`hallprops.ts:54-62`), consumidores dinámicos `fs.n.${id}`/`fs.d.${id}` (`main.ts:1001,1008,1036-1038`, `furnmode.ts:207-241`; barrido en todo `src/**` incluida `ui/`). Claves en `i18n-menus.ts:117` (EN) y `:238` (ES), fusionadas en `i18n.ts:416-417`.

| Mueble | Nombre ES/EN | Descripción ES/EN | Antes | Después |
|---|---|---|---|---|
| Pared: posters, neon, tv, board, dartboard (`furnplace.ts:16`) | Sí, sin huecos | Sí, sin huecos | 0 | 0 |
| Suelo: plants, crates, rug, benches, cooler, vending, coffee, radio, bag, arcade, drones, aquarium, roomba (`FOOTPRINT :21-27`) | Sí, sin huecos | Sí, sin huecos | 0 | 0 |
| Fijo: mezzanine (`furnplace.ts:18`) | Sí, sin huecos | Sí, sin huecos | 0 | 0 |
| `pet` (sin mueble) | `fs.n.pet` ES+EN | `fs.d.pet` ES+EN | Sin mueble | Retirada |

`fs.*` queda 79=79 ES/EN con par completo; categorías `fs.cat.*` (fun/util/life/decor/all) presentes. Ningún consumidor pasa parámetros a `fs.n.*`/`fs.d.*`: huecos 0 en ambos idiomas.

**Arreglo (1, commit propio):** retiradas `fs.n.pet`/`fs.d.pet` ES+EN. Barrido completo `src/**`+`tests`: 0 hits literales fuera de `i18n-menus.ts`; ningún id dinámico puede ser `pet` (`FURNITURE` no lo tiene, `storedFurniture` filtra suelo y lo colocado se saneaba a suelo, `furnplace.ts:125`) y la migración `pet→roomba` (`main.ts:1178`) lo convierte antes de llegar a la tienda. Declarada sin uso (no borrada, no es clave de mueble): `fs.modeHelp` ES+EN con 0 hits fuera del diccionario; el modo pinta la ayuda con `fs.key.*` (`furnmode.ts:236`). Ejecutado junto al nuevo: `tests/furnplace.test.ts` 5/5; `hallkit` no ejecutado.

**Peticiones:** decidir `fs.modeHelp`: consumirla en el modo de colocación o retirarla (0 hits medidos). Ninguna de catálogo.

**Órdenes.** `node tools/muebles-textos.mjs` → sin violaciones (1 aviso), repetida tras commits. `npx tsc --noEmit -p .` → 0. `npx vitest run tests/muebles-textos.test.ts tests/furnplace.test.ts --minWorkers=1 --maxWorkers=2` → 11/11.

**No verificado.** Tienda de muebles en juego: textos vistos en la lista, compra y colocación.
