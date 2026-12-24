# Hall cableado: el hall reacciona con el estado real

**Constructor puro** (`hallreact.ts buildHallSummary`, commit propio con test): copia los jefes poseídos y sanea récords y última partida antes de llegar al panel o al bot.

| Fuente (main.ts) | Destino | Línea |
|---|---|---|
| `inv.records {survival, defense, shaft, gallery}` al cargar (`:1186`) | `hallProps.setHallSummary` vía `pushHallSummary()` | `:1187` |
| `STAGES` + `stageDone(camp, e)` (`:88`) | trofeos encendidos del panel | `:2091` |
| `run {mode, kills, cr0}` + `inv.credits` en `returnHub` | `ultimaPartida` → bot al entrar y panel | `:2093,2100` |
| idem en `huntEnd` (la cacería sí crea `Run`) | idem | `:2303` |
| `ultimaPartida` (`:188`) | getter `lastRun` de `HallBot` | `:189` |

**Commit solo-`main.ts`: +11/−4 líneas (7 netas).** `finishHallRun(won)` captura `{mode, won, kills, credits: max(0, inv.credits-cr0), recordBroken: false}` y vuelca el panel; sin `run` conserva el evento genérico `raidWon/raidLost`, así nunca suenan las dos líneas (el bot además deduplica por huella). `recordBroken` va a false: incursión/campaña/hackeo/cacería no tocan los cuatro récords del resumen. Los cuatro campos de `inv.records` existen (carga en `:1186`); ninguno se pinta a 0 por ausencia.

**Sigue sin cablear (petición renovada).** Supervivencia, defensa, SHAFT y galería no crean `Run`: no hay `cr0` ni bajas unificados, y capturarlos exige guardar créditos/récord al *empezar* cada modo además de al terminar (`leaveSurvival:2187`, `defenseEnd:2548`, `shaftEnd:2447`, `finished` de galería `:485`; récords en `:1792,2188,2449,2511,2550,488`). Eso ya no cabe con prudencia en el presupuesto de un commit solo-main: queda para un turno con snapshot por modo.

**Órdenes.** `npx tsc --noEmit -p .` → 0. `vitest hallreact+hallbot` → 12/12; `hallkit+hallatrezo` → 9/9 (`--minWorkers=1 --maxWorkers=2`). Sin expectativas cambiadas.

**No verificado.** En partida aún no visto (sin navegador libre en esta máquina): el panel encendido y el comentario concreto quedan pendientes de captura antes de darlos por buenos.
