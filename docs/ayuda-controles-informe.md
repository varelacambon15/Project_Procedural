# Ayuda de controles — informe

Método: `node tools/ayuda-inventario.mjs` cruza bindings reales (`input.ts`, `touch.ts`, teclas fijas de `main.ts`) con el resumen de Controles, las filas dinámicas de binds, `#hint` y la barra de colocación.

| Acción | Binding real | Ayuda antes | Ayuda después |
|---|---|---|---|
| Soltar en menús | R3 (11), `inventory.ts:558` | «RB drop» **errónea** (RB cambia de pestaña/foco) | «R3 drop / R3 soltar» |
| Luz/láser | T / ✚↑, `main.ts:3363` | «Activate module / Activar módulo» **errónea** | «Flashlight / laser · Linterna / láser» |
| Súper con mando | LB+RB, `input.ts:161` | solo binds de teclado y `#hint`; panel sin línea **(hueco)** | fila «LB + RB» en el resumen de mando |
| Claves `c.menus`, `pbind.super` | nadie las pinta | **sin uso** | retiradas (ES+EN) |
| Resto (20 acciones teclado, 13 mando, N/P/L, M, Esc/Start…) | `input.ts:33-40,133-140` | resumen, binds y `#hint` correctos | igual |
| Colocación (1–9, Q/E, R, F, G, T, Esc) | `furnmode.ts:92-168` | barra teclado correcta | igual |

Arreglos por commit: `52edfaed` inventario. `b8ddbf4a` R3 en `c.menus.d`. `9e213923` etiqueta de luz. `d00e5f40` fila LB+RB (`start.ts`, clave `c.super` ES+EN). `3d2884d6` retirada de las dos claves sin uso.

Peticiones: (1) la barra de colocación no dice los equivalentes de mando (LT/RT giran, Ⓐ coloca): `furnmode.ts` es solo lectura en esta tarea. (2) El panel no tiene sección táctil para los 12 botones de `touch.ts`, y añadirla sería rediseño; además inspeccionar/equipamiento/patada/luz no tienen botón táctil en esta base (rama `movil-tactil`). (3) El resumen fijo de teclas no sigue reasignaciones; mandan las filas dinámicas de binds.

Fuera de alcance: escribir texto (nombre de jugador, `start.ts:98`) no es un binding.

No verificado: ayuda vista en juego, mando físico y móvil real; verificación por inventario, tests y `tsc`.

Pruebas: `npx vitest run tests/i18n.test.ts tests/ajustes.test.ts --minWorkers=1 --maxWorkers=2` → 14/14. `npx tsc --noEmit -p .` → 0. Script final: 0 erróneas, 0 sin uso, 0 huecos de panel.
