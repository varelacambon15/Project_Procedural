# Mando completo — informe

Método: inventario del código, con citas en la salida del script. Comando: `node tools/mando-inventario.mjs`.

| Acción | Teclado | Mando antes | Mando después |
|---|---|---|---|
| Moverse, mirar, disparar, apuntar | WASD, ratón, clics | sticks; RT/LT | igual |
| Saltar, correr, agacharse, patada | Espacio, Shift, C, Z | Ⓐ, L3, Ⓑ, R3 | igual |
| Recargar, usar/recoger | R, E | Ⓧ pulsar/mantener | igual |
| Cambiar arma; armas 1/2 directas | Q, rueda; 1·2 | Ⓨ alterna ambas, sin bind directo | igual |
| Granada, equipamiento, súper | G, X, V | RB, LB, LB+RB | igual |
| Inspeccionar, luz, mapa | F, T, M | ✚↓, ✚↑, ✚→ | igual |
| Inventario, pausa | Tab/I, Esc | View, Start | igual |
| Menús y atajos por pantalla | flechas, Enter, Esc + teclas | cruceta+Ⓐ/Ⓑ, cursor y atajos cableados | igual |
| Colocación: elegir pieza | 1–9, clic en hueco | — | ✚←/✚→ (14/15) |
| Colocación: rejilla sí/no | T | — | ✚↑ (12) |
| Colocación: girar, colocar, recoger, mover, salir | Q/E, clic, R, F, G, Esc | LT/RT, Ⓐ, Ⓧ, ✚↓, Ⓑ | igual |
| Escribir al renombrar | teclado | teclado en pantalla (ya existía) | igual |
| Escribir el nombre de jugador | campo de texto | — | — |
| Nota de sesión F9 (dev) | F9 + texto | — (F8 marca sí: View) | — |

Gaps por commit: `04f15933`, script de inventario (antes: 2 jugables SIN). `e946dbe8`: `furnmode.ts`, cruceta 14/15 elige (0→2 botones), 12 rejilla (0→1); la barra lo anuncia; test nuevo.

Imposibles por diseño: nombre de jugador y nota F9 (texto libre sin teclado en pantalla); renombrar arma o partida sí lo tiene.

Peticiones: ninguna a `main.ts`. Notas: L/N/P tienen equivalente solo en Ajustes; slot1/slot2 no tienen bind directo (solo quedaba libre el botón 14) y Ⓨ alcanza ambas armas.

No verificado: mando físico y colocación en juego real (sin unidad); equivalencia por inventario y tests del mapeo puro.

Pruebas: `npx vitest run tests/mando.test.ts tests/ajustes.test.ts tests/mapa.test.ts --minWorkers=1 --maxWorkers=2` → 23 tests en verde. `npx tsc --noEmit -p .` → 0. Script final: 0 SIN jugables.
