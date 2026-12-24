# Armaduras: textos

Base `49e9068d`. Inventario: `node tools/armadura-inventario.mjs`. Catálogo real en `src/game/armor.ts`: slots `:5`, variantes `:10`, perks `:14-21`, épicos `:29-35`, legendarios `:37-42`, sets `:53-57`. Sin asumir listas: todo sale de esas uniones y de los consumidores citados. Barrido completo de 294 `.ts` de `src/**` + `index.html`; dinámicos `ar.name.${slot}.${variant}`, `ar.fx.${…}`, `ar.fxd.${…}`, `ar.perk.${…}`, `ar.set*.${variant}` en `ui/common.ts:429-449`, y `sp.tab.${k}` en `ui/inventory.ts:252,314`.

| Familia | Claves | Antes | Después |
|---|---:|---|---|
| slot (`ar.slot.*`, `ar.key.*`) | 6 | completa/usada | completa/usada |
| variante+set (`ar.var/desc/set/set2/set3.*`) | 15 | completa/usada | completa/usada |
| nombre pieza (`ar.name.*.*`) | 9 | completa/usada | completa/usada |
| perk (`ar.perk.*`) | 14 | completa/usada | completa/usada |
| fx épico (`ar.fx/fxd.*`, 15) | 30 | completa/usada | completa/usada |
| fx legendario (`ar.fx/fxd.*`, 6) | 12 | completa/usada | completa/usada |
| sistema (`ar.title/reduction/…`) | 15 | completa/usada | completa/usada |
| arena no pieza (`ar.ruin/hangar/substation` + `ar.d.*`) | 6 | completa/usada | completa/usada |

## Conteos

`ar.*` en diccionarios 108→107; esperadas 107. Falta de par 0→0, vacías 0→0, huecos 0→0, sin uso 0→0, pieza sin clave 0→0. Huecos suministrados: `ar.bought {n}` en `ui/shop.ts:394`, `ar.found {n,r}` en `main.ts:2907`. `sp.tab.armor` Armour/Armadura se conserva: la pinta `sp.tab.${k}` con `armor` en `TABS` (`ui/inventory.ts:314`); la fuerza `tests/e20.test.ts:48`.

## Arreglos (commit propio, clave a clave)

- `ar.setPieces` ({n}/3 pieces/piezas): clave sin pieza y sin uso; 0 hits fuera de `i18n.ts` en `src/**`+`index.html`, sin test que la fuerce. Retirada ES+EN.
- `sp.stats` ({a}/{a}): sin uso; 0 hits literales y los dinámicos `sp.${id/sel}` solo toman `SUPER_IDS` (`supers.ts:6-7`, sin `stats`) y `sp.tab.${k}` solo `TABS` (`inventory.ts:314`, sin `stats`). Retirada ES+EN. Nada más: sin faltas de par, sin textos reescritos, sin lógica tocada.

## Peticiones

Ninguna.

## Pruebas

Inventario DESPUÉS: 107/107 completas/usadas (todo 0). Tests `armor`+`armorfx`+`armor_effects`+`i18n`+`e20`: 38/38 con `--minWorkers=1 --maxWorkers=2`. `npx tsc --noEmit -p .` = 0.

## No verificado

El panel de armadura visto en juego.
