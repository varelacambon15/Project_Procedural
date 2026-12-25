# Auditoría: menús, textos y ajustes (25/12)

Rama `kimi/d-fix-esc-captura`. Todo lo de aquí está **verificado en código y con tests ejecutados**; el final dice lo que no se ha visto en juego.

## Textos ES/EN

| Origen | EN | ES | Faltan | Repetidas |
|---|---|---|---|---|
| `src/i18n.ts` | 1.713 | 1.713 | 0 | 0 |
| `src/i18n-menus.ts` | 1.385 | 1.385 | 0 | 0 |
| **Total** | **3.098** | **3.098** | **0** | **0** |

Mismas claves en las dos lenguas en ambos ficheros (0 en los dos sentidos: EN→ES y ES→EN). Tests `tests/idiomas.test.ts` (paridad, sin claves repetidas, mismos huecos `{…}`), `tests/i18n.test.ts`, `tests/textos.test.ts` y `tests/ajustes.test.ts` en verde.

## Ajustes: consumidor y persistencia

- 44 claves en `DEFAULTS` (`src/game/settings.ts:75`). 43 las lee algún módulo del juego (`settings.<clave>`); la única sin consumidor directo es `mapV`, que no es un ajuste de usuario sino la versión para migrar (`settings.ts:138`).
- `adsSens` y `zoomSens1/2/6` se consumen de forma indirecta vía `lookScale(settings, …)` (`settings.ts:111`, llamado en `main.ts:3814`).
- Persistencia: `setSetting` guarda el objeto completo en `localStorage` (`pp.settings`, `settings.ts:145-149`); al cargar, `migrateSettings` repone lo que falte y corrige tipo, rango y opciones inventadas (`settings.ts:87-102`). `tests/ajustes.test.ts` (13 casos: migración, datos dañados, "lo cambiado sobrevive a reabrir") en verde.

## Fallo 1: Esc durante «Pulsa una tecla…» cerraba Controles

- Reproducir: menú → Ajustes → Controles → clic en una acción de teclado → Esc. Se cancelaba la captura **y** se volvía al menú anterior.
- Causa: `src/game/input.ts:85` (antes del arreglo) cancelaba la captura (`f("")`) pero dejaba seguir el evento; el oyente global de `src/game/main.ts:3430` recibía el mismo Esc y llamaba `back()`. Dos consumidores del mismo Esc.
- Cambio: `input.ts:89` corta la propagación inmediata (`stopImmediatePropagation`) cuando el Esc cancela la captura de tecla. Se sigue llamando `f("")`, así que el menú queda abierto y la fila deja de esperar.

## Fallo 2: Esc durante «Pulsa un botón…» dejaba la captura armada

- Reproducir: Controles → acción de mando → Esc (se cierra Controles) → volver a jugar → pulsar Ⓐ: se reasignaba la acción en silencio, sin pedir nada.
- Causa: el `keydown` de `input.ts:85` solo miraba `this.capture` (teclado); `padCapture` (`input.ts:66,69`, armado en `main.ts:985` desde `start.ts:224`) no se desarmaba con Esc.
- Cambio: `input.ts:88` — con Esc y captura de mando armada, se desarma y se avisa con `f(-1)`; `main.ts:985` no guarda nada con `btn < 0` y `start.ts:224` quita el estado «esperando». El siguiente botón ya no se captura.

## Comprobaciones ejecutadas

- `npx tsc --noEmit -p .` → sin errores.
- `npx vitest run tests/mando.test.ts tests/tactil.test.ts tests/ajustes.test.ts tests/settings.test.ts tests/idiomas.test.ts tests/i18n.test.ts tests/textos.test.ts tests/padicons.test.ts --minWorkers=1 --maxWorkers=2` → 8 ficheros, 39 tests en verde.
- Banco temporal (no commiteado, borrado después) con `Input` y oyentes de window falsos: sin el arreglo fallan los dos casos (el Esc llega al menú; la captura del mando sigue armada) y con el arreglo pasan (Esc → `""` / `-1`, sin llamar al menú, y el botón siguiente no se captura).
- **Ojo:** no hay en `tests/` un banco de pruebas de la clase `Input`; por eso el caso no queda como test permanente (el banco nuevo excedía el encargo).

## Sin comprobar en juego

- Desbordes de texto a 115 % y 130 % (tamaño de texto de los ajustes): solo revisado en código, sin capturas.
- Confirmación visual en navegador de los dos arreglos de Esc: verificado por lógica y con el banco simulado, **no** con el juego abierto.
