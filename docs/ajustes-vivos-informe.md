# Ajustes vivos — informe

Método: `node tools/ajustes-inventario.mjs` extrae claves y rangos de `settings.ts`, lo declarado en `ui/start.ts` y grep de consumidores en `src/**` (fuera de ambos), con citas por fila.

| Ajuste | Declarado | Consumidor | Antes | Después |
|---|---|---|---|---|
| `arms` | toggle `start.ts:109`, `settings.ts:26` | ninguno en `src/**` | **muerto** | retirado (UI, interfaz y defecto) |
| `screenShake` | deslizador 0–1, `start.ts:104` | `main.ts` (+22) | **parcial**: aterrizaje `(0.5+0.5x)` en `main.ts:3422` | `×x` (a 1, idéntico; a 0, nada) |
| Sensibilidad, FOV, volumen, música, escala, `padSens`, zonas muertas, `adsSens`/`zoomSens*` (vía `lookScale`, `main.ts:3361`) | deslizadores con `RANGES` `settings.ts:67-70` | `main.ts:408-410,164`, `audio.ts:12,191`, `input.ts:30,147` | vivos | igual |
| Calidad, daltonismo, texto | elecciones `start.ts:101-106` | `applyGfx/applyLook/applyScale` `main.ts:219-244`, `colorblind.ts:77`, CSS `[data-tx]` | vivos | igual |
| Resto de sí/no (daño, impactos, flechas, mapa, noche, bloom, FPS, tips, dev, sesión, gore, destellos, toggles, invertir Y, vibración, voz, nombre, binds) | toggles `start.ts:98-141` | p. ej. `hitfx.ts:156`, `main.ts:370,843,3052,3233,2836`, `input.ts:189,194`, `gore.ts:84` | vivos | igual |
| `mapV`, `physics` | sin UI (`settings.ts:37,40`) | migración / `main.ts:3213` | fuera de UI | igual |
| Nivel de píxel, idioma | `start.ts:99,108` (fuera de `pp.settings`) | `textures.ts:187`, `i18n.ts` | vivos | igual |

Arreglos por commit: `add57602` inventario (antes: 38 declarados, 1 muerto, 1 parcial). `2eb85470` retira `arms`: cablearlo exigía `gun.ts` (viewmodel prohibido); quitarlo es seguro — `save.ts:42,266` guarda `settings` como registro genérico y `migrateSettings` solo valida las claves de `DEFAULTS`, así que un guardado viejo carga (test nuevo). `6aaad5e9` solo-`main.ts`, 1 línea, citado arriba.

Peticiones: ninguna. Queda huérfano el texto i18n `set.arms` (su test lo exige presente); sin efecto.

No verificado: el efecto visible en juego del aterrizaje con sacudida a 0 ni capturas del panel sin el toggle; verificación por inventario, tests y `tsc`.

Pruebas: `npx vitest run tests/ajustes.test.ts tests/i18n.test.ts --minWorkers=1 --maxWorkers=2` → 15/15. `npx tsc --noEmit -p .` → 0. Inventario final: 0 muertos, 0 parciales.
