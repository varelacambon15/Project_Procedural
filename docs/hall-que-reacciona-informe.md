# Hall que reacciona: trofeos, récords y comentario de la última partida

**Módulo puro** (`src/game/hallreact.ts`): `HallSummary {bosses, records, lastRun}`, `sanitiseRecords`/`sanitiseLastRun`, `formatRecord` («—» sin marca), `trophyState`/`visibleTrophies` y `lastRunEvent`/`lastRunMood`/`lastRunSignature`. Los 10 trofeos reutilizan los ids reales de etapa y jefe de `STAGES` (`campaign.ts:135`: e1 warden … e10 core), sin inventar ninguno. El tablón de `world.ts:652-676` no se toca ni se duplica.

**Hall físico** (`hallprops.ts buildHallBoard/setHallSummary`): panel de 5,6×2,9 m en la pared del fondo (x 17,5, z 27,8, base a 1,1 m sobre las cajas), sin collider nuevo ni tocar puestos o el centro decorable. 10 medallas (2×5) con su etiqueta `E<n> <JEFE>` y «?» si no poseído, más un marcador dinámico de supervivencia/defensa/SHAFT/galería. Presupuesto **antes 0 → después 33 mallas creadas, 13–23 draw calls visibles** (13 sin jefes, +1 por trofeo encendido).

**Asistente** (`hallbot.ts`): `commentLastRun()` y opción `lastRun` en `HallBotOpts`; al entrar al hall dice la última partida con modo, bajas, créditos y récord («De vuelta de la incursión, Ana: 42 bajas, 1.250 CR…»), 3 variantes por resultado en ES+EN (`bot.lastRunWon/Lost.*`, `bot.mode.*`), ánimo según resultado (ganada+récord = smug; perdida con récord = surprised) y sin repetir partida ni variante (`lastRunSeen` + `lastLine`).

**Petición (a), carril de main/estado.** 1) En `main.ts:187` añadir `lastRun: () => ultimaPartida` a las opciones del `HallBot`. 2) Sustituir `hallBot.event(...)` en `main.ts:2093` (`returnHub`) y `main.ts:2296` (`huntEnd`) por capturar el resumen: `mode: run.mode`, `won: run.result === "won"`, `kills: run.kills`, `credits: max(0, inv.credits - run.cr0)` (campos en `main.ts:1995,2005`; bajas en `main.ts:576`) y `recordBroken` si un récord subió durante la partida. 3) Llamar `hallProps.setHallSummary(...)` tras cargar (`main.ts:1184`, récords en `inv.records`) y en `returnHub` (`main.ts:2097`), con `bosses` = etapas con `stageDone(camp, e)` (`campaign.ts:539`).

**Petición (b).** Supervivencia/defensa/SHAFT/galería no crean `Run` (tipos en `main.ts:1995`): su resumen debe capturarse en sus fines (`leaveSurvival`, `defenseEnd`, fin del shaft y de la galería), marcando `recordBroken` en los puntos donde hoy suben los récords (`main.ts:1789,2181,2442,2504,2543,485-486`).

**Órdenes.** `npx tsc --noEmit -p .` → 0. `vitest hallreact+hallbot` → 10/10; `hallkit+hallatrezo` → 9/9 (`--minWorkers=1 --maxWorkers=2`).

**No verificado.** Sin estado real cableado todo sale apagado y el bot no comenta nada: hasta (a)/(b) no hay partida que comentar. Panel sin ver (43 procesos de navegador ajenos); pendiente de captura.
