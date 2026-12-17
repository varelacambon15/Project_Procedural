# Auditoría — poses reales de manos (17/12/2026)

Rama `sonnet/poses-manos-17-12` (worktree aislado `C:/Github/PP-poses-17-12`), base `sonnet/pruebas` @ `ee3469e`.
Objetivo: punto 23 y §8.25 de `LISTA_PENDIENTES.md` (piloto de recarga de fusil, encargo 23, y extensión por clases).

## Resumen ejecutivo

- **El piloto del encargo 23 ya está** (recarga de fusil con recorrido real), y además el encargo 49 (tandas A/B/C)
  dejó implementados datos, lógica y tests para **todas** las clases: `rifle`, `pistol`, `revolver`, `shotgun`, `smg`,
  `sniper`, `lmg` y `bullpup`.
- **Pero en juego solo está activo el fusil**: `REAL_PATHS_OFF = true` en `src/game/gun.ts:33-39` hace que
  `realOff(c)` devuelva `true` para toda clase distinta de `rifle`, y los wrappers devuelven `null` (fallback al
  procedural). El comentario de `gun.ts:33-34` indica que las tandas A/B/C se vieron antinaturales el 24/11.
- Esa puerta está marcada como **decisión cerrada**: `docs/HANDOFF-CLAUDE.md:87` («`REAL_PATHS_OFF` (no tocar)»),
  `docs/HANDOFF-CLAUDE.md:199` («recorridos remapeados de otros juegos descartados (`REAL_PATHS_OFF`)») y
  `docs/TRASPASO_OPUS.md:17`.
- Por eso **no se ha activado ninguna clase nueva ni se ha tocado `gun.ts`/`arms.ts`/`poses.json`**: extender una
  clase en juego exige reabrir esa decisión cerrada y validar antes con capturas (no permitidas en este encargo).
  Se entrega esta auditoría con matriz hecho/falta y propuesta por tandas.

## Matriz hecho / falta (archivo:línea)

| Pieza | Estado | Evidencia |
|---|---|---|
| Tabla modelo→clase (37 modelos reales de `poses_lowpoly_iw.json`, todos con `clase: "otro"` en origen; `__ads` es metadato) | Hecho | `tools/build-poses.mjs:26-44` (`CLASES`, 37 entradas), `MODELOS` `:47-56` (27 modelos usados en 8 clases), `m32→launcher`, `rothsteyr→pistol`, `tkb408→bullpup` |
| Generador `poses.json` (marco canónico, tiempos, curvatura, orientación, fases, agarre) | Hecho | `tools/build-poses.mjs:1-333`; salida `src/data/poses.json` v2, 116.428 B (~114 KB; límite encargo 49 ≤200 KB) |
| `handpath.ts` puro (sin DOM/Three): `sequencePathAt`/`handPathAt`, `sequenceOrientAt`, `sequencePhases`, `gripAt`, selección/fallback | Hecho | `src/game/handpath.ts:18`, `:40-51` (`pathsFor`, `HAND_PATH_CLASSES`, `hasHandPath`, `hasSequence`), `:186-216` (posición/`handPathAt`), `:224-244` (orientación con `ORIENT_MAX`), `:247-251` (fases), `:258-276` (`gripAt` solo si hay `grip`) |
| Datos por clase | Hecho | `poses.json`: `rifle` (4 paths; `reload`, `reload_empty`), `pistol` (2; +`draw`, `inspect`, `idle`, `grip`), `revolver` (2; +4 seq, `grip`), `shotgun` (2; +4 seq), `smg` (3; +4 seq), `sniper` (1; +4 seq), `lmg` (4; +4 seq), `bullpup` (1; +4 seq) |
| Selección / fallback sin dato | Hecho (datos) | `handpath.ts:40-51`; `tests/poses.test.ts:15-21` (`launcher`, `flamethrower` → `false`/`null`); `poses.json` no tiene `launcher` (aunque `CLASES` lo etiqueta, `MODELOS` no lo incluye) ni `flamethrower` |
| Tests tandas A/B/C + piloto | Hecho | `tests/poses.test.ts:15-64` fusil, `:66-140` pistola/revólver, `:144-181` orientación, `:185-260` escopeta/smg, `:264-339` sniper/lmg/bullpup (28 tests; 62 en verde con el resto de la suite relevante) |
| Integración en `gun.ts` (recarga, cartucho a cartucho, tambor, sacar, inspeccionar, orientación, curvatura) | Hecho pero **apagado salvo fusil** | `gun.ts:33-39` interruptor; `:46-47` `EMPTY_RELOAD`; `:2682-2706` anclas `rest/mag/far/high`; `:2718-2736` escopeta `shells`; `:2754-2771` revólver `cylinder`; `:2773-2806` recarga por clase; `:2880-2901` `gripAt` + `draw`/`inspect`; `:2964-2985` orientación (excluye fusil en `:2969`) |
| Tanda D (rehacer fusil: `draw`, `inspect`, `idle`, agarre/dedos, correr) | **Falta** | `build-poses.mjs:57-66`: `SECUENCIAS.rifle = ["reload","reload_empty"]`; `poses.json.classes.rifle` sin `draw`/`inspect`/`idle` ni `grip`; `gun.ts:2967-2969` «el fusil conserva su pose de mano actual hasta su tanda» |
| «Dedos» / agarre por referencia en reposo | Parcial | `gripAt` solo `pistol`/`revolver` (`build-poses.mjs:70` `CLASES_AGARRE`, `poses.json` `grip`); en largas solo hay curvatura durante secuencias con dato (`gun.ts:2985`); `rifle` sin `idle`/`grip` |
| Validación visual / capturas de tandas A/B/C | Pendiente / descartada el 24/11 | Capturas en `main`: `.delegaciones/capturas/anim_<clase>_*.png`; decisión en `gun.ts:33-34`, `docs/HANDOFF-CLAUDE.md:87,199` |
| Reproducibilidad del generador | **Falta** | Las fuentes `.delegaciones/herramientas/poses/poses_*.json` están ignoradas localmente (`.git/info/exclude:7`), no versionadas ni presentes en un worktree limpio; `build-poses.mjs:22` las lee de ahí. No hay test que regenere/valide `poses.json` |

Notas:
- `tests/fistsgun.test.ts` no existe en esta rama; el equivalente es `tests/gunplay.test.ts` (3 tests, en verde).
- `src/game/arms.ts` no se ha tocado. `dummies.ts` y `generator.ts` no se han tocado.

## Propuesta por tandas

1. **Tanda 0 — decisión (director/usuario).** Confirmar si se mantiene `REAL_PATHS_OFF` como decisión cerrada o si se
   reabre para validar una clase. Sin esa decisión no se toca `gun.ts:33-39`.
2. **Tanda D — fusil (única clase activa hoy, sin reabrir el interruptor).** Las fuentes ya traen `draw`, `inspect` e
   `idle` para los 4 fusiles. Añadir esas secuencias a `SECUENCIAS.rifle` y al `grip` de `idle` en
   `tools/build-poses.mjs:47-70`; regenerar `poses.json` (≤200 KB); ampliar `tests/poses.test.ts` con los casos de
   `draw`/`inspect`/`idle` del fusil; incluir `rifle` en la condición de orientación `gun.ts:2969`; capturas
   secuenciales para revisión. Cualquier desviación se revierte dejando el fusil como está.
3. **Tanda E — piloto de UNA clase nueva.** Recomendada `pistol` (5 secuencias + `grip` + tests A completos). Sustituir
   el booleano por una allowlist pura y testeable (p. ej. `realPathOn(clase): boolean` en `handpath.ts` o módulo
   nuevo, con `Set(["rifle"])` por defecto) y activar solo `pistol` tras capturas aprobadas; test de selección y
   fallback para el resto. Solo con OK expreso de la tanda 0.
4. **Tanda F — dedos y largas.** Extender `idle`/`grip` (curvatura de dedos en reposo) a `shotgun`, `smg`, `sniper`,
   `lmg` y `bullpup`, y después evaluar `revolver` (tambor) y el resto de secuencias de `rifle`.
5. **Tanda G — reproducibilidad.** Copiar/versionar las fuentes de poses (o un extracto compacto) dentro de `tools/`
   para que `node tools/build-poses.mjs` funcione en un clon limpio, y añadir un test de frescura/esquema de
   `poses.json`.

## Verificación ejecutada (worktree `C:/Github/PP-poses-17-12`)

- Worktree con sparse-checkout (`src`, `tests`, `.delegaciones`, `tools`, `demos`, `desktop`, `.github`; sin `docs`
  tracked de ~1,2 GB ni `assets`), `node_modules` por junction al repo principal. Árbol ~6,3 MB.
- `npx tsc --noEmit`: exit 0.
- `npx vitest run tests/poses.test.ts tests/anim.test.ts tests/vmpose.test.ts tests/fistcombo.test.ts
  tests/gunplay.test.ts tests/optic_ads.test.ts --minWorkers=1 --maxWorkers=2`: **6 archivos, 62 tests en verde**.
- `tests/grip.test.ts` no se pudo ejecutar en el worktree sparse: `ENOENT assets/weapons/manifest.json` (no es fallo
  de código; `assets` queda fuera del sparse-checkout por tamaño).
- Sin abrir imágenes ni lanzar Chrome. RAM libre comprobada antes de tsc/vitest (~4 GB).
