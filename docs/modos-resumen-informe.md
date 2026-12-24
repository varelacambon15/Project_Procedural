# Modos resumen: supervivencia, defensa, SHAFT y galería ya comentan su partida

Cierre común: `finishHallRun(won, res?)` generalizado en `main.ts:2096-2097` (con `res` fija `ultimaPartida`, limpia el snapshot y vuelca el panel; sin `res` conserva el comportamiento de hall-cableado). Snapshot único `modoSnap {cr0, rec0, kills}` (`main.ts:189`) y bajas reales por el evento global `kill` (`main.ts:527`, el mismo que alimenta el reto diario; solo cuenta con supervivencia/defensa/SHAFT activos).

| Modo | Snapshot | Cierre | won / créditos / recordBroken |
|---|---|---|---|
| Supervivencia | `startSurvival main.ts:2187` y consola `waves :3360` | `leaveSurvival :2195` | won = `php.value > 0` al salir (muerte llega con 0; salida voluntaria, vivo). Créditos = `inv.credits-cr0` (el pago del reto diario se abona después en la misma función y no cuenta). recordBroken = récord de oleada superado en esta partida |
| Defensa | `startDefense :2497` | `defenseEnd :2563` | won = núcleo y jugador vivos (`defense.core.hp > 0 && php.value > 0`): caen con núcleo destruido o muerte; salida voluntaria, ganada. Créditos incluyen la recompensa por oleadas (abonada antes del cierre). recordBroken análogo |
| SHAFT | `startShaft :2449` | `shaftEnd :2464` | won = `!!r` (extraído vivo con botín; morir o salir con el botón pasa `r=null`, la semántica que ya codificaba `returnHub`). recordBroken = mejor planta superada |
| Galería | consola `:3358` | `finished :491` | Sin bajas: `kills: 0` declarado, puntuación no disfrazada. won = batió su récord anterior (y `recordBroken` igual). Créditos incluyen el premio |

Defensa y SHAFT siguen llamando después a `returnHub`, que dispara el evento genérico con un pendiente; al entrar al hall el asistente comprueba primero `lastRun` y lo borra, así que se oye la línea concreta. La galería termina dentro del hall: su comentario suena en la siguiente entrada. Sin snapshot (partida empezada antes de este cambio), créditos = 0 y `recordBroken` = false.

**Cuenta del commit solo-`main.ts` (`372c0655`): +14/−3 = 17 líneas tocadas** (net +11), dentro del presupuesto (<30 tocadas). Sin helper puro nuevo: la generalización cupo en la propia `finishHallRun`.

**Órdenes.** `npx tsc --noEmit -p .` → 0. `vitest hallreact+hallbot` → 12/12; `hallkit+hallatrezo` → 9/9 (`--minWorkers=1 --maxWorkers=2`). Sin expectativas cambiadas.

**No verificado.** Sin partida real ni captura (máquina compartida, sin navegador nuevo): que el asistente diga cada línea en juego y que el panel se encienda quedan pendientes de verlos.
