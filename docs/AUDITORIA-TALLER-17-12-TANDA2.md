# Taller — Tanda 2 (rendimiento, piezas M1–M5)

Rama aislada `sonnet/taller-fix2-17-12`, partiendo de la Tanda 1. Sin captura en navegador: la evidencia es `tsc`,
`vitest` y el benchmark con `vite-node` (`tools/bench-taller.mjs`, sin DOM ni WebGL).

## Cambios

| Pieza | Dónde | Qué hace |
|---|---|---|
| M1 | `src/weapons/accbank.ts` (`FitCache`), `src/game/ui/workshop.ts` (`side()`) | Memoiza `canMount` por pieza (`kind\|id\|tune`) y firma de spec (calculada una vez por render con `specSignature`). La firma cambia sola al cambiar la spec y `clear()` vacía la caché en mutaciones (montar, deshacer, duplicados, ajustes, carga de configuración, abrir/cerrar). |
| M2 | `workshop.ts` (`previewStats`, `explain`, `restoreCardStats`) | Guarda la última pieza previsualizada (`uid`) y la última ayuda mostrada; si el `mouseover` que burbujea desde hijos no cambia la pieza, sale sin clonar, sin `computeStats` y sin `innerHTML`. `mouseleave` y la reconstrucción de ficha/lado reinician el estado. |
| M3 | `workshop.ts` (`tuneInput`) | Durante el arrastre actualiza en sitio `.stats` (`statsHTML`) y `.big strong` (`damageText`) dentro de la ficha existente; no reemplaza `#ws-card` ni el deslizador. |
| M4 | `common.ts` (`ModelView.update`, `sameSlotPoints`), `workshop.ts` (`drawSlots`, `slotGeo`) | `update` sale sin tocar el renderer si `document.hidden`. `onSlots` solo se avisa si los puntos proyectados cambian. `drawSlots` mide `offset*` una vez por botón y reutiliza la geometría; se invalida al cambiar los botones de ranura, al redimensionar o al abrir el taller. |
| M5 | `workshop.ts` (`render(...parts)`) | `render` acepta regiones (`head`, `list`, `card`, `side`, `foot`); las acciones que solo afectan al banco reconstruyen `side`, las de selección/ajuste `list`+`card`+`side`, etc. `inv.find` se llama una vez por arma en la lista. `common.ts` (`Thumbnails.fill`) indexa por `uid` con un `Map`. |

## Benchmark (`vite-node tools/bench-taller.mjs 120 15`)

Arma `gen.generate(42, "rifle")`, banco sintético con ajustes variados, 15 repeticiones:

| Operación | Antes (sin caché) | Después (caché caliente) |
|---|---|---|
| `side()` con 120 piezas | mediana 14,44 ms · máx 16,08 ms | mediana 1,69 ms · máx 1,77 ms (×8,5) |
| `side()` con 20 piezas | mediana 1,89 ms · máx 2,18 ms | mediana 0,35 ms · máx 0,40 ms (×5,4) |
| `canMount` directo por pieza | 0,05 ms | — |
| Vista previa completa (`clone+attach+stats+HTML`) | 0,22–0,24 ms por evento | 0 si no cambia la pieza |
| Ficha: `weaponCard` completa vs `statsHTML+damageText` en sitio | 0,006 ms | 0,003 ms (sin reemplazar DOM) |

La medición de `side()` frío/caliente es del propio script y verifica que ambos caminos generan el mismo HTML. No se midió
el frame real del visor 3D (requiere GPU/navegador); la pausa por `document.hidden` y el `onSlots` sin cambios están
cubiertos por tests unitarios.

## Tests

- `npx tsc --noEmit`: 0 errores.
- `vitest run` (9 archivos, 60 tests en verde): `workshop`, `workshopflow`, `workshopa11y`, `workshopt2` (nuevo, 9 tests),
  `accdupes`, `accbank`, `acctune`, `i18n` y `loadouts` (7 tests).
- `tests/workshopt2.test.ts`: `FitCache` (acierto, firma, `clear`, ajustes distintos), `previewStats`/`explain` sin
  escrituras repetidas, `render` por regiones, `tuneInput` en sitio, pausa del visor oculto, `sameSlotPoints` y caché de
  geometría de `drawSlots`.

## Pendiente

- M6: estado de carga/error visible en `ModelView.show` y `specSignature` sin `JSON.stringify` completo (solo campos que
  afectan al modelo).
- M7: limpieza de restos muertos (`inspect`, textos i18n huérfanos) una vez decidido S2.
- Comprobación manual de fluidez/GPU en el equipo objetivo (sin abrir navegador en esta tanda).
