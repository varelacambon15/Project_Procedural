# 30k — Informe: ajuste fino por accesorio (tanda 4)

Encargo: `.delegaciones/encargos/30k_ajustes_accesorio.md`. Hecho completo; sin commits y sin tocar balanceo,
respiración, dispersión de escopetas ni `REAL_PATHS_OFF`.

## Archivos

| Archivo | Cambio |
|---|---|
| `src/weapons/acctune.ts` (nuevo) | Catálogo puro del ajuste: `TUNE_STEP`/`TUNE_MAX`, `cleanTune` (número → [−1,1] en pasos de 0,25), `tuneRow` (optic / muzzle / choke si el id empieza por `acc:esc_` / device; `light` = null), `TUNE_MODS` y `tuneMods` (porcentajes × t). |
| `src/weapons/types.ts` | `WeaponSpec.accTune?: Partial<Record<"optic"\|"muzzle"\|"device"\|"light", number>>` (ajuste de cada zona montada). |
| `src/weapons/generator.ts` | `computeStats` aplica `tuneMods` **después** de los mods del accesorio, en porcentaje (`s[k] *= 1 + pct/100`). Solo cuenta si el accesorio está realmente montado (mira integrada, pieza de kit en `parts`). Puro y determinista. |
| `src/weapons/accbank.ts` | `AccItem.tune?: number`; `newAcc(kind, id, tune?)`; `mountedTune`, `setTuneValue`, `setMountedTune`; `maxTune(gen, spec, kind)` (mayor \|t\| que deja el arma en banda en los dos signos, probando 4→1 pasos); `mountRaw`/`attach`/`detach`/`accessoriesOf` transportan el ajuste; `canMount` recorta el ajuste de la copia a `maxTune` en vez de rechazar el montaje. |
| `src/game/save.ts` | Banco: `tune` validado con `cleanTune` (3→1, 0,3→0,25, `"raro"`→0, sin `tune`→0); arma: `sanitizeMountedTune` sobre `spec.accTune` (solo optic/muzzle/device). Sin migraciones. |
| `src/game/ui/workshop.ts` | Deslizador bajo la ranura seleccionada (`tuneHTML`): nombre del ajuste, valor, las dos estadísticas con flecha y clases `up`/`down`, botón «Volver a 0», `data-nav` y min/max = ±`maxTune`. `input` aplica en vivo sin reconstruir (ficha y cifras en sitio); `change`/`focusout` cierran la edición, avisan (`changed`) y crean **una** entrada de deshacer por edición; `tune0` entra en el deshacer. `render` recorta ajustes que vinieran de un guardado fuera de banda (`clampTune`). El banco agrupa «×N» por id **y** ajuste y muestra el ajuste de cada copia. |
| `src/i18n-menus.ts` | ES/EN: `tune.optic/muzzle/choke/device`, `ui.tuneReset`, `ui.tuneNone`, `ui.tuneLabel`. |
| `src/game/menus.css` | Bloque `.tune` (deslizador, título, cifras, botón) y `.bankitem .tn`. |
| `tests/acctune.test.ts` (nuevo) | Los 5 casos del encargo (ver abajo). |

## Tests

- `npx tsc --noEmit` → limpio.
- `npx vitest run tests/acctune.test.ts tests/accbank.test.ts tests/save.test.ts tests/workshop.test.ts tests/generator.test.ts --exclude ".claude/**"` → **52/52 OK** (5 ficheros), ~7 min.
- `npx vitest run tests/i18n.test.ts tests/accdupes.test.ts tests/acc77.test.ts tests/modules.test.ts --exclude ".claude/**"` → OK.
- `tests/save-migration.test.ts` falla (`GRENADE_KIND_LIST` 12 ≠ 11 esperado). **Es ajeno a esta tanda**: ni `src/game/grenades.ts` ni ese test están modificados en el árbol de trabajo, así que el fallo ya está en `HEAD`.

Casos de `tests/acctune.test.ts`: (1) dos copias del mismo accesorio con ajustes distintos dan estadísticas distintas y del signo esperado; (2) desmontar pasa el `tune` al banco y volver a montar lo devuelve con las mismas estadísticas; (3) 30 semillas × 3 rarezas: con ±`maxTune` el arma sigue `inBand`, y una copia del banco con `tune: 1` se recorta al montarla; (4) `parseSave` recorta 3→1, 0,3→0,25, −2→−1, texto→0, sin campo→0, y `spec.accTune` se valida quitando `light`; (5) la ranura de módulo/luz no tiene ajuste (ni `maxTune`, ni efecto en `computeStats`).

## Decisiones (no estaban fijadas en el encargo)

- **Dónde vive el ajuste montado**: mapa `spec.accTune` por zona, no dentro de `tweaks.device/light` (esos se recopian en el generador y el ensamblador y el ajuste se perdería). Al desmontar, `detach` lo devuelve en el `AccItem` y borra la zona del arma.
- **Guardado sin materializar ceros**: `parseSave` omite `tune: 0` (se lee como 0 con `cleanTune`), para no romper los `toEqual` exactos de `tests/save.test.ts`.
- **`canMount` recorta, no rechaza**: un accesorio del banco con un ajuste que no cabe en el arma destino se monta con el máximo válido; así no se bloquean montajes que hoy funcionan.
- **Simetría del deslizador**: `maxTune` exige que +m y −m quepan; si solo cupiera un signo, devuelve 0 (el recorrido es simétrico).
- **`clampTune` al pintar el taller**: un guardado retocado a mano con un ajuste mayor del que cabe se recorta al abrir el arma, para que lo que se ve y lo que se guarda no saque el arma de banda.
- **Piezas de kit bajo el cañón**: también admiten la fila `device` (mismo mecanismo; el encargo no las distingue de las `acc:`).

## Lo que no se pudo hacer / pendientes

- **No hay ningún id `acc:esc_` en el repo**: la fila «Cierre del choke» está implementada y probada a nivel de catálogo, pero hoy ninguna pieza la usa (los chokes actuales son `acc:choke-full/mod/cyl` y usan la fila `muzzle`).
- **No hay prueba de interfaz real** (Playwright/capturas): el deslizador del taller está cubierto solo por `tsc` y por los tests de lógica; conviene mirarlo en el juego a 960×470 y 1280×720.
- El ajuste del **agarre** (`data-holdat`) sigue sin `data-nav` (comportamiento anterior); el del accesorio sí lo lleva.
- Con mando, `MenuNav` mueve el deslizador con izquierda/derecha emitiendo `input` (no `change`): la edición se cierra y se guarda al salir del foco, como el del agarre.
