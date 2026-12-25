# E08 — Revisión (E16, solo lectura)

Rama `sonnet/e08` (49e9b091) contra `c036e3ac`.

**Veredicto: ACEPTAR**, con una condición en la integración (conflicto con E10, más abajo).

## Verificado
- Barra de vida: marco fino en `game.css` (`#phealth .ptrack.hp`, `#phpnum`) sin tocar la parte del escudo; lo comprueba `tests/hude08.test.ts:49-58`.
- Heartbeat: fuera del HUD de la izquierda (`infoModHudLayer("mod-heartbeat")` da nulo y `modulehud.ts` ya no tiene `drawHeart`). El icono queda solo en el arma (`gun.drawInfoHeart`), que ya existía en el tronco: E08 no toca `gun.ts`.
- Mapa de sala: `index.html` añade `<canvas class="rmap">` dentro de `#radarhud`; `main.ts:2621-2703` (`floorPlanNow`, `drawFloorPlan`, `radarHud`); `src/game/floorplan.ts` nuevo y puro, con test. Ajuste `minimap` (`settings.ts:25`), activado por defecto (`settings.ts:54`), con textos en los dos idiomas.
- Icono duplicado del arma: estaba en la cápsula de la tienda. Ahora la cápsula abierta se queda vacía y la foto solo va en la ficha (`src/game/ui/shop.ts:392-399`).

## Tests (en `[ruta local quitada]`, `vitest --no-cache`)
- `tsc --noEmit`: exit 0.
- `hud`, `infomodules`, `floorplan`, `hude08`, `settings`, `i18n`: 6 ficheros, 45 tests, todo pasado.
- `git status --porcelain` vacío después de ejecutar.

## Conflictos (`git merge-tree` contra el resto)
- Con E07 en `src/game/main.ts`: las dos ramas reescriben el mismo bloque del radar. Detalle y resolución en `E07-revision.md`.
- Con E10 en `src/game/ui/shop.ts`: dos bloques de `drawReveal`. E10 vuelve a poner la foto dentro de la cápsula (`shop.ts:421` de E10, con `data-capsule-thumb` en `shop.ts:47`), lo que deshace este arreglo y rompe `tests/hude08.test.ts:64-66`, que fija el marcado exacto. Resolución propuesta en `E16.md`.
- Resto de parejas (E05, E06, E09): sin conflicto.

## A tener en cuenta al integrar
- Con el mapa activado, `radarHud` dibuja el plano y vuelve sin pintar el radar clásico (`main.ts:2684`). Los puntos rojos de enemigos de E07 no se verían salvo que el jugador apague el mapa. Es una decisión pendiente, recogida en `E16.md`.

## No visto en juego
- El mapa en partida real (hub, incursión, caza, oleadas) y el interruptor de Ajustes. E08.md menciona una captura del heartbeat «con noDraw», pero no deja ningún archivo de captura en `informes`.

REFUSAL: sin REFUSAL.
