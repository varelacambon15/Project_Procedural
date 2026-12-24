# Móvil táctil — informe

Método: inventario del código rehaciendo la herramienta desde reloj. Comando: `node tools/tactil-inventario.mjs` (citas fichero:línea por fila). Botones nuevos de 46×46 px (≥44 declarados), patrón `.t-btn`/`.t-sm` existente.

| Acción | Teclado/mando | Táctil antes | Táctil después |
|---|---|---|---|
| Moverse, mirar, disparar, apuntar, saltar, correr, agacharse | WASD, ratón… | stick, arrastre, botones | igual |
| Recoger/equipar del suelo | E mantenido | SIN (E era solo pulsar) | E mantenido (`useHeld`) |
| Recargar, usar, inventario, pausa, mapa, granada, súper, cambiar arma | R/E/Tab… | botones R/E/☰/II/mapa/✹/✦/⇄ | igual |
| Equipamiento y gancho mantenido | X / LB | SIN (ni botón ni aviso) | ◆ junto a súper, mantenido |
| Patada, luz/láser | Z, T | SIN | 🦶, 🔦 sobre E/R |
| Inspeccionar arma | F | SIN (mapeo sin botón) | 🔍 tras el mapa |
| Colocación: elegir, rejilla y resto | 1–9, T, clic… | chips/barra/botones HUD a 44 px | igual |
| Menús; zoom del visor 3D | taps; rueda/gatillos | taps OK; zoom SIN | igual |
| Renombrar (texto con OSK propia) | teclado | teclado en pantalla | igual |
| Nombre de jugador, nota F9 (dev) | texto libre | SIN | SIN |

Gaps por commit: `4c862a35` inventario (antes: 6 jugables SIN). `3bad1232` E mantenido (0→1 vía). `a7e31b43` equipamiento+gancho (0→2). `64466d7e` patada/luz (0→2). `eed21242` inspección (0→1). `8f724aed` solo-`main.ts`, 2 líneas: glifo ◆ en el aviso y contador sin excluir táctil.

Imposibles por diseño: nombre de jugador y nota F9 son texto libre sin teclado en pantalla propio en esos campos (`start.ts:98`, `main.ts:292`); renombrar sí tiene OSK (`dialog.ts`).

Peticiones: ninguna bloqueante. Menor: zoom del visor 3D sin vía táctil (rueda/gatillos en las otras vías); no tocado por ser patrón nuevo.

No verificado: móvil real, dedo humano y rendimiento en terminal modesto. Sí verificado con Chrome CDP y touch emulado: capa activa y botones nuevos visibles a 46×46 px sin solapes en 1280×720 y 960×470, con capturas leídas; procesos propios cerrados al terminar.

Pruebas: `npx vitest run tests/tactil.test.ts tests/ajustes.test.ts tests/mapa.test.ts tests/hud.test.ts --minWorkers=1 --maxWorkers=2` → 35 tests en verde. `npx tsc --noEmit -p .` → 0. Script final: 0 jugables SIN.
