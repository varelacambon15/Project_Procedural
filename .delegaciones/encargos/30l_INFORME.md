# 30l — Informe: configuraciones con nombre en el taller (tanda 5)

Encargo: `.delegaciones/encargos/30l_configuraciones.md`. Hecho completo; sin commits, sin instalar nada y sin tocar
balanceo, respiración, dispersión de escopetas, `REAL_PATHS_OFF` ni `CREDITS.md`. En `src/game/main.ts` solo se han
añadido las tres líneas de integración (hook del nombre, guardar y cargar); los cambios ajenos de `rangeDummyLos`
siguen intactos.

## Archivos

| Archivo | Cambio |
|---|---|
| `src/weapons/loadouts.ts` (nuevo) | Módulo puro. `LOADOUT_MAX = 12`, `LOADOUT_NAME_MAX = 24`, tipos `Loadout`/`PlanZone`/`ApplyPlan`/`ApplyResult`; `cleanLoadoutName` (controles fuera, espacios juntos, recorte a 24), `makeLoadout(name, spec)`, `validateLoadout(raw)`, `addLoadout(list, l)`, `planApply(loadout, spec, bank, gen?)` (plan sin mutar nada: `baseOk`/`typeOk`, por zona `want`/`have`/`tune`/`uid` y `action` `none\|tune\|mount\|detach\|blocked` con `reason`) y `applyPlan(plan, spec, bank, gen)` (todo o nada, devuelve spec y banco nuevos). |
| `src/game/inventory.ts` | `loadouts: Loadout[] = []` y se vacía en `clear()`. |
| `src/game/save.ts` | `SaveData.loadouts?` opcional; en `parseSave` se valida uno a uno con `validateLoadout`, se descartan los inválidos y se corta a 12; sin el campo queda `undefined` (partidas viejas cargan igual, sin migración). |
| `src/game/main.ts` | Mínimo: `loadouts: inv.loadouts` en `collectRaw`, `inv.loadouts = d.loadouts ?? []` en `apply` y hook `askName` → `dialog.ask` para el taller. |
| `src/game/ui/workshop.ts` | Botón «Configuraciones» (`data-act="loadouts"`, `data-nav`) que abre la lista con contador `n/12`; por configuración: Aplicar (muestra antes el plan zona a zona, con lo que falta y su motivo), Sobrescribir (conserva el nombre) y Borrar (confirmación suave `softConfirm`, la que ya existe). «Guardar actual» pide el nombre con el `TextDialog` del juego. Aplicar usa `pushUndo` (una sola entrada: Z / LB revierte spec y banco enteros). Cualquier otro cambio del taller cierra el plan abierto, y `back()`/Esc descarta primero el plan. |
| `src/i18n-menus.ts` | ES/EN: `ui.loadouts/loadoutHide/loadoutSave/loadoutApply/loadoutOverwrite/loadoutDelete/loadoutDeleteConfirm/loadoutName/loadoutFull/loadoutNone/loadoutHint/loadoutPlan/loadoutWillMount/loadoutWillDetach/loadoutWillTune/loadoutKeep/loadoutSaved/loadoutOver/loadoutDel/loadoutApplied/loadoutLabel`, motivos `loadout.base/type/missing/noApply` y `dlg.loadoutTitle/loadoutHint`. |
| `src/game/menus.css` | Bloque `.loadouts`/`.loadout`/`.lplan`/`.lrow` (lista con estados `bad`, plan compacto, colores `up`/`down`). |
| `tests/loadouts.test.ts` (nuevo) | Los 5 casos del encargo (7 tests con las comprobaciones de validación y de base). |

## Tests

- `npx tsc --noEmit` → limpio (sin salida).
- `npx vitest run tests/loadouts.test.ts tests/acctune.test.ts tests/accbank.test.ts tests/save.test.ts tests/workshopflow.test.ts --exclude ".claude/**"` → **38/38 OK** (6 ficheros; añadí `tests/i18n.test.ts`, también OK). `tests/loadouts.test.ts` tarda ~2 min porque genera cientos de armas para encontrar una con dos zonas y margen de ajuste real.

Casos de `tests/loadouts.test.ts`:
1. Guardar y cargar con `SaveManager` devuelve la misma configuración; en crudo se descartan las que no tienen nombre o base, y el tope de 12 se aplica también al cargar.
2. Con las piezas en el banco, aplicar deja las mismas piezas por zona, el mismo `tune` (±0,5), las mismas `stats`, la misma pintura y retícula; el banco no tiene copias duplicadas.
3. Si falta una pieza el plan la marca (`loadout.missing`, `ok: false`); aplicar deja esa zona como estaba, no crea piezas y no toca el banco ni los créditos.
4. Aplicar y deshacer (una entrada con spec y banco previos) devuelve exactamente la spec y el banco de antes.
5. Un nombre con `<script>` se muestra con `esc` (`&lt;script&gt;`) y `addLoadout` corta en 12. Extra: `no aplica en otra base` (lo dice el plan y `applyPlan` no toca nada).

## Decisiones (no estaban fijadas)

- **Firma de `planApply`/`applyPlan`**: el encargo fija `planApply(loadout, spec, bank)`. Para comprobar de verdad el encaje y la banda de poder, `planApply` acepta un cuarto parámetro **opcional** `gen` y `applyPlan` lo exige; sin generador el plan comprueba base, clase y presencia de piezas (por eso el caso 3 puede probar el plan sin generador). `applyPlan` re-resuelve el plan al aplicar, así que una vista previa obsoleta nunca corrompe nada.
- **Aplicar = plan real, no mutación directa**: se simula sobre copias con las mismas funciones del taller (`canMount`/`canDetach`/`attach`/`detach`/`setMountedTune`/`repaint`). Por eso se respetan zona, calibre, módulos y banda, y las piezas anteriores vuelven al banco sin duplicarse (mismo `uid` reciclado por `newAcc`).
- **Identidad**: la configuración es `{ name, base, type, acc, reticle?, reticleColor?, paint? }`, sin `uid`; se acciona por índice en la lista que se acaba de pintar. `base` es `parts[0].from` y `paint` el `id` del catálogo.
- **Zona bloqueada = se queda como estaba**: el resto sí se aplica. Solo se aborta todo si falla un montaje inesperado (se devuelve `ok: false` y las originales) o si la base/clase no coinciden.
- **Solo cosmético**: si la configuración solo cambia retícula, color o acabado (sin tocar piezas), el botón Aplicar también se habilita y entra en el deshacer.
- **Nombre**: se usa el `TextDialog` existente (teclado en pantalla para mando) con el hook opcional `askName`; el `cleanName` del diálogo rechaza caracteres raros al teclear, y `cleanLoadoutName`/`esc` protegen igualmente el guardado y el pintado (el test inyecta el `<script>` directamente).
- **Sin confirmar montajes**: se mantiene el estilo Gunsmith del taller (aplicar al momento, deshacer con Z / LB); no se añade un modal nuevo para aplicar.

## Pendientes / lo que no se pudo hacer

- **No hay prueba de interfaz real** (Playwright/capturas): la lista, el plan y el diálogo de nombre están cubiertos por `tsc` y por los tests de lógica; conviene mirarlos en el juego a 960×470 y 1280×720 con ratón, teclado y mando.
- **Orden de montaje fijo** (`optic → muzzle → device → light`): como el taller, cada montaje comprueba la banda de poder. En un caso extremo, un estado intermedio fuera de banda podría bloquear una zona aunque el estado final sí cupiera; se marca y se deja como estaba. No ha aparecido en los tests (la banda es ±5 % sobre una referencia que ya está dentro).
- **`TYPES` duplicado** en `src/weapons/loadouts.ts`: la lista de clases válidas está copiada a mano porque el repo no expone una lista en tiempo de ejecución; si se añade un tipo de arma habrá que añadirlo aquí.
- **El ajuste (`tune`) puede recortarse** al montar en un arma de la misma base pero distinta rareza/nivel (`canMount` recorta a `maxTune`); la configuración se aplica igual, con el máximo válido.
- **`tests/save-migration.test.ts`**: no forma parte de la verificación pedida; el fallo de `GRENADE_KIND_LIST` ya venía de `HEAD` (lo señala el informe 30k) y no lo he tocado.
