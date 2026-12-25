# E07 — Revisión (E16, solo lectura)

Rama `sonnet/e07` (32e0895c) contra `c036e3ac`.

**Veredicto: CAMBIOS** (solo por la integración con E08; la rama suelta está bien).

## Verificado
- `src/game/radarblips.ts` nuevo (`radarBlips`, `wrapPi`: enemigos a ≤30 m y a la misma altura ±3 m, fuera de `main.ts` para poder probarlo); `objmark.ts` nuevo (`objMarkAt`, usado en `main.ts:2604-2606`); `hubflow.ts` nuevo (`hubArrival`, `hubLootSpot`, `hubSpot`).
- `main.ts:70-72` importa los tres; `main.ts:1966` `hubBack = hubArrival(run?.mode)`; `main.ts:1970` `hubLootSpot`; `main.ts:2639-2643` recoge contactos de `mobs.list`, `waves.list` y `dummies`.
- Vuelta al hall: `toHall()` sin argumento en `main.ts:1620` (limpieza tras error) y `main.ts:2044` (`leaveSurvival`) toma «modes» por defecto, correcto para supervivencia; ProcNet usa `hubBack` (vestíbulo).
- `i18n.ts`: claves `cp.mark.obj` / `cp.mark.exit` en EN y ES.
- Capturas antes/después en `puente/informes/E07-capturas/` (5 PNG: radar y marcador de sala antes/después, marcador inicio/objetivo, vuelta al vestíbulo).

## Tests (en `[ruta local quitada]`, `--no-cache`)
- `tsc --noEmit`: exit 0.
- `radarblips`, `objmark`, `hubflow`, `campaignrun`, `shaftpartida`, `i18n`, `hud`, `resumen_css`: 8 ficheros, 71 tests, todo pasado.
- `git status --porcelain` vacío después de ejecutar.

## Conflictos (`git merge-tree` contra el resto)
- Con E06 en `src/i18n.ts`: dos bloques (EN y ES), ver `E06-revision.md`. Resolución: unión de claves.
- Con E08 en `src/game/main.ts`: un bloque. E07 añade ahí `rContacts`/`rCollect` y `let radarT = 1;`; E08 reescribe la zona con `RADAR_RANGE`, `wrapPi`, `let radarT = 1, radarWasMap = false;`, `floorPlanNow()` y `drawFloorPlan()`. Resolución: conservar el bloque de E08 y añadir las líneas de E07 (`rContacts`, `rCollect` y su `wrapPi` de radarblips), sin duplicar `radarT` (vale el de E08).
- Resto de parejas (E05, E09, E10): sin conflicto.

## Motivo del CAMBIOS (integración con E08)
- En E08, `main.ts:2679-2684`: con `settings.minimap` — que está activado por defecto (`settings.ts:54`) — y plano disponible, `radarHud` dibuja el plano y hace `return`. Los puntos rojos de E07 solo se pintarían con el mapa apagado o donde no haya plano.
- Hace falta decidir y programar: pintar los enemigos sobre el mapa de sala (reutilizando `radarBlips()` y proyectando con la transformación de `drawFloorPlan`), o mantener el disco del radar junto al plano.

## No visto en juego
- Según `E07.md`: el resto de modos (hack, defensa) y el flujo real en pantalla; hay capturas de radar, marcador y vuelta al vestíbulo.

REFUSAL: sin REFUSAL.
