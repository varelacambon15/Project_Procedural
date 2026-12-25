# E06 — Revisión (E16, solo lectura)

Rama `sonnet/e06` (6db95551) contra `c036e3ac`.

**Veredicto: CAMBIOS.** Un test del tronco falla por un cambio de E06; el resto del diff está bien.

## Motivo del CAMBIOS
- `tests/granadero1712.test.ts:59-60` (test del tronco) exige que los únicos tipos que montan `soldado_base` sean `["basic", "medic"]`. Con E06 salen `["basic", "cyberrifle", "medic"]`, porque `src/game/enemymodels.ts:29` asigna `cyberrifle: "soldado_base"`.
- Comprobado: el test **pasa en `[ruta local quitada]`** (tronco sin E06; 1/1) y **falla en `[ruta local quitada]`** (`expected [ 'basic', 'cyberrifle', 'medic' ] to deeply equal [ 'basic', 'medic' ]`).
- El informe `E06.md:20` da «17 ficheros de test relacionados … 160 … pruebas en verde»; en realidad son 17 ficheros, 142 pasadas y 1 fallida (143).
- Arreglo (uno de los dos): actualizar `tests/granadero1712.test.ts:58-60` para incluir `cyberrifle` si el fusilero debe usar el cuerpo del Básico, o mapear `cyberrifle` a otro GLB humanoide.

## Verificado
- `src/game/gunmen.ts` nuevo (perfiles de disparo); `waves.ts:31` (hook `onEnemyShot`), `:215` (`gunmanOf`), `:259-264` (`gunShot`), `:432` (andanada por ráfagas).
- `main.ts:1672` y `main.ts:1798`: los dos `new Waves(` reciben `onEnemyShot`.
- `waves.json`: pesos y `ranged`; `squadai.ts:27` (`ASSAULT` incluye `cybershotgun`); `enemymodels.ts:29-31` (modelos de los tres tipos); `defense.ts`, `hackgen.ts`, `raid.ts`, `raidgen.ts`, `procnetlevels.ts` añaden los tipos.
- `tests/gunmen.test.ts` (nuevo) prueba comportamiento real: DPS por ráfaga, presencia en oleadas/incursiones/campaña, ángulos de perdigones.
- No toca ficheros de primera persona (`gun.ts` intacto); `raw/` no se commitea.

## Tests (en `[ruta local quitada]`, `--no-cache`)
- `tsc --noEmit`: exit 0.
- 17 ficheros (`gunmen`, `silueta1612`, `soldados72`, `procnetlevels`, `waves`, `squadai`, `defense`, `raid`, `raidmissions`, `raidvariedad`, `raidvertical`, `hack`, `hack-objetivo`, `enemyai`, `ia`, `granadero1712`, `cortes`): 16 ficheros y 142 tests pasados; **1 fallido** (`granadero1712.test.ts`, arriba).
- `git status --porcelain` vacío después de ejecutar.
- `effects.test.ts` no lanzado (como declara el informe).

## Conflictos (`git merge-tree` contra el resto)
- Con E07 en `src/i18n.ts`: dos bloques (EN y ES). Las dos ramas añaden claves al final de la misma línea larga: E06 sus claves de armas y E07 `cp.mark.obj` / `cp.mark.exit`. Resolución: unión de claves de ambas en los dos idiomas y `tests/i18n.test.ts` en verde. Con E02/E12 se espera el mismo tipo de choque (nombres), pendiente de comprobar cuando E02/E12 estén accesibles.
- Resto de parejas (E05, E08, E09, E10): sin conflicto.

## No visto en juego
- Aspecto de la estela, el fogonazo y los modelos nuevos (sin captura). Volumen y mezcla del sonido de disparo (0,4 es estimado). Equilibrio real de daño y de la campaña.

## Notas
- `dummies.ts:890` y `:1056`: el arma en mano solo distingue `sniper` (`gunProp(kind.gun === "sniper")`); pistolero y escopetero llevan la misma prop larga que el fusilero.

REFUSAL: sin REFUSAL.
