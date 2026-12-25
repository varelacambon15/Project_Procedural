# E10 — Revisión (E16, solo lectura)

Rama `sonnet/e10` (36da2ee8) contra `c036e3ac`.

**Veredicto: CAMBIOS**, por el choque con E08 en la cápsula de la tienda. El resto está bien.

## Verificado
- Lanzagranadas bajo el cañón: `ubgl.ts:111` (20 s, antes 25) y `regenUbglReserve` con `seconds` e `inCombat`; en combate no avanza y conserva lo acumulado. `gun.ts:1496` pasa el estado de combate y `main.ts:492` lo calcula con el mismo reloj que las marcas de combate (`main.ts:337`, `main.ts:1760`). Cumple el brief («~20 s fuera de combate, configurable»).
- Iconos de granada: `grenadeicons.ts` nuevo, una silueta por tipo (`grenadeicons.ts:6` obliga a cubrirlos todos); el HUD la usa en `main.ts:736`.
- Cápsulas de equipo: `src/game/ui/shop.ts` amplía la revelación a armadura, granada y equipamiento (`RevealItem`, `revealRarity`, `revealThumbAttr`). El texto de «guardada en la mochila» existe en los dos idiomas (`i18n-menus.ts:88`, `:179`).
- `gun.ts`: dos líneas para el estado de combate. No toca el viewmodel.

## Tests (en `[ruta local quitada]`, `vitest --no-cache`)
- `tsc --noEmit`: exit 0.
- `ubgl`, `grenadeicons`, `shopreveal`, `hud`, `shop`: 5 ficheros, 42 tests, todo pasado.
- `git status --porcelain` vacío después de ejecutar.
- Dos de los tests nuevos comprueban sobre todo el texto del código (`shopreveal.test.ts:33-44` lee `shop.ts`; `grenadeicons.test.ts:30-33` lee `main.ts`). Lo que prueban de verdad es la regeneración, la rareza y color por tipo, y las siluetas.

## Motivo del CAMBIOS
- E10 vuelve a meter la foto dentro de la cápsula abierta (`shop.ts:421`, con `data-capsule-thumb` para el arma en `shop.ts:47`). El arma saldría otra vez dos veces (cápsula y ficha), que es justo lo que E08 arregló por nota del usuario, y `tests/hude08.test.ts:64-66` fallaría.
- Además `shopreveal.test.ts:36-44` fija el marcado de E10, así que arreglarlo exige tocar código y test, no solo resolver el conflicto.

## Conflictos (`git merge-tree` contra el resto)
- Con E08 en `src/game/ui/shop.ts`: dos bloques de `drawReveal` (líneas 421-429 en E10, 392-399 en E08).
- Resto de parejas (E05, E06, E07, E09): sin conflicto.

## No visto en juego
- Animación de las cápsulas de equipo y aspecto de los iconos en el HUD. Sin capturas.

## Notas menores
- `i18n-menus.ts:179`: «Guardada en la mochila» queda en femenino también para equipamiento.
- «En combate» significa que alguien dio o recibió un golpe en los últimos 1,5 s; disparar el lanzador sin acertar no detiene la regeneración.

REFUSAL: sin REFUSAL.
