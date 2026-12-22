# Auditoría de efectos de arma y legendarias (17/12/2026)

Rama `sonnet/efectos-arma-17-12`, worktree aislado sobre `sonnet/pruebas` (ee3469e).
Alcance: efectos A/B/L de `src/data/effects.json` frente a la lista de ideas de
`delegaciones/IDEAS_EFECTOS.md` y al plan de tandas de `docs/PLAN_CONTENIDO_03-12.md` §6.

## 1. Catálogo actual (tras este lote)

| Fuente | Total | A | B | L |
|---|---:|---:|---:|---:|
| `src/data/effects.json` (`EFFECT_DEFS`) | 80 | 34 | 28 | 18 |
| `src/data/recipes.json` → `special` (`RECIPE_DEFS`) | 39 | 2 | 25 | 12 |
| `src/data/recipes.json` → `pairs` (26 pares × 2 recetas A) | 52 | 52 | 0 | 0 |
| Total recetas de generador | 91 | 54 | 25 | 12 |

Antes de este lote eran 75 efectos en `effects.json` (31 A, 26 B, 18 L). El «28 de ~38»
de `PLAN_CONTENIDO_03-12.md` cuenta los efectos de las tandas 1–3 y el Núcleo Solar; la
mitad de ellos (Calibre alto, Recarga táctica, Recuperación, Munición disruptora,
Fragmentaria, Golpe pesado, Acaparador, Culatazo rápido, Escáner, Botín extra,
Reconocimiento, Doble gatillo, Cañón al rojo, Núcleo Solar) no salen de
`IDEAS_EFECTOS.md`, sino de los puntos 16 y 20 del documento de contenido.

## 2. Matriz de ideas de `IDEAS_EFECTOS.md` (51 entradas; 25, 29 y 32 no existen en el original)

Leyenda: ✅ hecho · ◐ parcial · ❌ falta. La columna «Dónde» usa la numeración de línea
actual tras este lote.

| # | Idea | Nivel | Estado | Id / dónde |
|---:|---|---|---|---|
| 1 | Eco de recarga | A (F) | ❌ | — |
| 2 | Pulso de salto | A (F) | ✅ | `jumpulse` — `weapons/effects.ts:229,264,265`; `data/effects.json:83` |
| 3 | Mano derecha | A (F) | ❌ | — |
| 4 | Rastreador | A (M) | ✅ | `tracker` — `weapons/effects.ts:329,358` |
| 5 | Cierre rápido | A (F) | ❌ | — |
| 6 | Parapeto | A (M) | ✅ | `bulwark` — `weapons/effects.ts:286` |
| 7 | Aliento de combate | A (M) | ❌ | — |
| 8 | Cazador de élites | A (F) | ✅ | `elitehunter` — `weapons/effects.ts:327`; `data/effects.json:81`; `game/gun.ts:53` |
| 9 | Recarga de oportunidad | A (M) | ✅ | `emptyreload` — `weapons/effects.ts:449` |
| 10 | Residuo | A (F) | ✅ | `residue` — `weapons/effects.ts:401` |
| 11 | Gatillo templado | A (F) | ❌ | — |
| 12 | Reflejos | A (M) | ✅ | `reflexes` — `weapons/effects.ts:250,257` |
| 13 | Munición perforante-térmica | B (M) | ❌ | — |
| 14 | Escarcha | B (M) | ❌ | requiere estado hielo/ralentización |
| 15 | Cadena de bajas | B (M) | ❌ | — |
| 16 | Rebote de cargador | B (M) | ✅ | `magbounce` — `weapons/effects.ts:348`; `game/gun.ts:3208` |
| 17 | Mina de bala | B (M) | ✅ | `bulletmine` — `weapons/effects.ts:363,364` |
| 18 | Doble recarga | B (F) | ❌ | — |
| 19 | Ruptura | B (M) | ✅ | `rupture` — `weapons/effects.ts:330,359,361` |
| 20 | Tiro de gracia | B (F) | ✅ | `executioner` — `weapons/effects.ts:325` |
| 21 | Sobrecarga | B (M) | ✅ | `overcharge` — `weapons/effects.ts:236,289,317` |
| 22 | Ventana de oportunidad | B (M) | ❌ | — |
| 23 | Lluvia ácida | B (M) | ❌ | — |
| 24 | Pantalla de humo | B (D) | ❌ | IA sin puntería por zonas (aparcada) |
| 26 | Sinfonía de plomo | L (M) | ✅ | receta `rc-l-symphony` — `data/recipes.json:884` |
| 27 | Marca de cazador | L (M) | ✅ | `quarry` — `weapons/effects.ts:285,365-367,403` |
| 28 | Cañón fantasma | L (D) | ❌ | — |
| 30 | Resonancia | L (M) | ✅ | receta `rc-l-resonance` — `data/recipes.json:905` |
| 31 | Tormenta de cristal | L (M) | ✅ | receta `rc-l-glassstorm` — `data/recipes.json:823` |
| 33 | Quiebre del tiempo | L (D) | ❌ | estado de control pendiente (aparcada) |
| 34 | Ancla de gravedad | L (D) | ❌ | — |
| 35 | Carga por cabeza | A (F) | ❌ | — |
| 36 | Doblete | A (F) | ✅ | `doublekill` — `weapons/effects.ts:386,387,388`; `data/effects.json:82` |
| 37 | Aéreo | A (F) | ❌ | — |
| 38 | Cabeza fría | B (F) | ✅ | `coldhead` — `weapons/effects.ts:402` |
| 39 | Modo de ruptura | B (M) | ❌ | — |
| 40 | Prueba de talla | B (M) | ❌ | choca con nombre fijo/guardado (aparcada) |
| 41 | Ataque orbital por racha | L (M) | ✅ | receta `rc-l-orbital` — `data/recipes.json:863` |
| 42 | Cazador-asesino | L (M) | ✅ | receta `rc-l-hunterkiller` — `data/recipes.json:803` |
| 43 | Sombra | L (D) | ❌ | requiere IA de detección |
| 44 | Tirada del destino | L (M) | ❌ | choca con guardado (aparcada) |
| 45 | Recarga detonante | L (D) | ✅ | `partingshot` — `weapons/effects.ts:450,467`; `game/gun.ts` (`floatGun`) |
| 46 | Lanzada (lanzable) | L (D) | ✅ | `throwaway` — `weapons/effects.ts:450,464` |
| 47 | Patas (lanzable) | L (D) | ❌ | `throwGun` no tiene modo «patas» |
| 48 | Bumerán (lanzable) | L (D) | ❌ | `throwGun` no tiene modo «bumerán» |
| 49 | Órbita (lanzable) | L (D) | ❌ | `throwGun` no tiene modo «órbita» |
| 50 | Rebote crítico | L (B en la idea) | ✅ | receta `rc-l-critricochet` — `data/recipes.json:843` |
| 51 | Puntería creciente | A (F) | ❌ | — |
| 52 | Cargador creciente | B (M) | ✅ | `growingmag` — `weapons/effects.ts:433-442`; `game/gun.ts:746,3168-3326`; `game/main.ts:1345,1442` |
| 53 | Modo por apuntado | B (M) | ❌ | — |
| 54 | Conversión elemental | B (M) | ◐ | `alternator` alterna dos elementos al recargar (`weapons/effects.ts:475`), no los tres en rotación |

Recuento: **24 hechas**, **1 parcial** y **26 faltan** de las 51 ideas. La tanda 4
(este lote) añade 5: 2, 8, 16, 36 y 52.

## 3. Lanzables ×3 y «Cargador creciente»

- **Armas lanzables de usar y tirar (PLAN §6, «lanzables ×3»):** ya estaban completas antes de este
  lote: `throwaway` (Lanzada), `bloodhound` (Sabueso, modo `seek`) y `scatterbrain`
  (Racimo, modo `cluster`), más `partingshot` (Recarga detonante) de la tanda 3. La
  tanda 1 las dejó «para otra tanda» y la tanda 2 las cerró; el PLAN está actualizado en
  la línea 70.
- **Faltan de la familia de armas lanzables en el sentido de `IDEAS_EFECTOS.md` §45–49:** Patas,
  Bumerán y Órbita. En `weapons/effects.ts:462-467` `reloadStart` solo emite
  `throwGun` con `mode: "seek" | "cluster"` o `floatGun`; los tres modos nuevos
  (correr con patas, arco de bumerán, esfera que persigue) exigen vuelo propio en
  `game/gun.ts` (`updateThrown`/`throwGun`) y no son un cambio de datos.
- **Cargador creciente:** implementado en este lote (ver §4). El estado `grow` vive solo
  en `EffectRunner` (runtime); no se guarda en la partida ni en `WeaponSpec.stats`, y se
  reinicia al recargar. El cargador efectivo se expone como `gun.magCap` y lo usan recarga,
  HUD, pantalla del arma y las acciones `ammo`/`refill`/`overfill`.

## 4. Tanda 4 segura (este lote, 5 efectos)

| Id | Nombre | Tier | Gancho | Línea clave |
|---|---|---|---|---|
| `elitehunter` | Cazador de élites | A | `hitMult` con `armored` (armadura o `kind.shield`) | `weapons/effects.ts:327`, `game/gun.ts:53` |
| `doublekill` | Doblete | A | `kill`: 2ª baja en <2 s → `{type:"super", n:0.06}` | `weapons/effects.ts:386-388` |
| `jumpulse` | Pulso de salto | A | `tick(grounded)`, `shot(airborne)`: +10 % precisión 1 s tras aterrizar | `weapons/effects.ts:229,264,265`, `game/gun.ts:1496,3208` |
| `magbounce` | Rebote de cargador | B | `afterHit`: últimos 5 disparos (`ammoLeft` 1..5) → `{type:"bounce"}` | `weapons/effects.ts:348`, `game/gun.ts:3168,3208` |
| `growingmag` | Cargador creciente | B | `afterShot` → `{type:"ammo", n:1}`; `magSize(base)`; `reloadEnd` reinicia | `weapons/effects.ts:433-442,472`, `game/gun.ts:746` |

Textos EN/ES: `src/i18n.ts:162-166` y `:321-325`. Pruebas: `tests/effects.test.ts:225`
(`describe("tanda 4 de efectos (17/12)")`), con comprobación de textos en ambos idiomas.

### Criterio de aceptación de la tanda

- `npx tsc --noEmit` sin errores.
- `vitest run` sobre `tests/effects.test.ts`, `tests/recipes.test.ts`, `tests/counters.test.ts`,
  `tests/generator.test.ts`, `tests/forge.test.ts`, `tests/i18n.test.ts`,
  `tests/modules.test.ts` e `tests/inventory4e.test.ts` en verde.
- El estado nuevo no toca partidas guardadas: `grow`, `doubleT`, `jumpT`, `airShot`,
  `ammoLeft` y `wasAir` son campos privados de `EffectRunner` o de `Gun`, no del guardado.

Resultado (17/12/2026, worktree remoto): `npx tsc --noEmit` salida 0; `vitest run` de los
8 archivos: 8/8 archivos y 92/92 pruebas en verde (418,7 s). RAM libre 3,9 GB; C: 6,7 GB libres.

## 5. Plan por fases para lo que falta

### Fase 1 — Tanda 5a (A y B con ganchos ya existentes, bajo riesgo)

| # | Idea | Notas de implementación |
|---:|---|---|
| 5 | Cierre rápido | `Gun`: primer disparo tras recargar con `drawIn`/retardo reducido; usa `reloadEnd` y un flag en `EffectRunner` |
| 11 | Gatillo templado | multiplicador de retroceso acumulado en `shot`/`recoil`; dato puro |
| 51 | Puntería creciente | `shot.spread` según racha `sinceShot`; dato puro con decaimiento en `tick` |
| 35 | Carga por cabeza | `kill({head:true})` → `{type:"super", n}`; gancho existente de `residue` |
| 37 | Aéreo | `kill` con `airborne` + `{type:"super"}` y bonus de daño 2 s; extiende `jumpulse` |
| 1 | Eco de recarga | `kill` marca flag y `reloadEnd` emite `{type:"ammo", n:1}` |
| 3 | Mano derecha | requiere saber el hueco equipado en `Gun.setWeapon`; `hitMult` o `dmgMult` |

### Fase 2 — Tanda 5b (B y M nuevos)

| # | Idea | Notas |
|---:|---|---|
| 18 | Doble recarga | `reloadStart` con 0 balas recarga el arma secundaria (acción nueva o callback en `Gun`) |
| 22 | Ventana de oportunidad | evento `onDodge` desde `player.ts`/deslizamiento; buff temporal de daño |
| 7 | Aliento de combate | temporizador en `EffectRunner` alimentado por `playerHurt` y disparo |
| 23 | Lluvia ácida | daño por tiempo apilable: nueva acción `dot` en `runFx` + lista de enemigos afectados |
| 15 | Cadena de bajas | contador de bajas ≤3 s y siguiente disparo con `chain`; gancho `kill` y `afterShot` |
| 13 | Munición perforante-térmica | marca de calor 2 s por objetivo; reutiliza patrón de `tracker`/`bulletmine` |
| 39 | Modo de ruptura | contador de impactos y cambio temporal de modo de disparo (semiautomática/ráfaga) en `Gun` |
| 53 | Modo por apuntado | rama de `fire()` según `aimT`/ADS; cambio de modo y daño |

### Fase 3 — Armas lanzables (D, requiere física/vuelo nuevos)

| # | Idea | Notas |
|---:|---|---|
| 47 | Patas | nuevo modo `run` en `throwGun`: el arma corre por el suelo y dispara sola; extiende `updateThrown` |
| 48 | Bumerán | nuevo modo `boomerang`: arco de ida/vuelta con disparos radiales |
| 49 | Órbita | nuevo modo `orb`: esfera que busca al enemigo cercano; reutiliza el vuelo de `spawnOrb` |

Cada modo necesita pruebas puras de trayectoria y límites de enfriamiento; no requieren
arte nuevo (se reutiliza la malla del arma y los efectos de partículas existentes).

### Fase 4 — Aparcadas / dependientes de otros sistemas

| # | Idea | Motivo |
|---:|---|---|
| 14 | Escarcha | estado de ralentización nuevo en enemigos |
| 33 | Quiebre del tiempo | ralentización del entorno, no del jugador |
| 24 | Pantalla de humo | la IA no tiene puntería por zonas |
| 43 | Sombra | IA de detección visual |
| 40 | Prueba de talla | choca con nombre fijo y guardado |
| 44 | Tirada del destino | choca con guardado/reescritura de B |
| 28 | Cañón fantasma | réplica de bala atravesando todo el mapa (vuelo nuevo) |
| 34 | Ancla de gravedad | pozo de atracción con física de enemigos |
| 54 | Conversión elemental | completar `alternator` a rotación de 3 elementos |

## 6. Notas de entorno

El worktree remoto se creó con `git worktree add --no-checkout` y sparse-checkout para
no llenar el disco (el C: del equipo estaba por debajo de 1 GB libre; un checkout completo
falló al 29 %). Quedan excluidos `assets`, `raw`, `docs/capturas`, `release`, `dist`,
`.claude`, `tools` y `test-results`; `node_modules` entra por junction del repo principal.
`tests/effects.test.ts` y `tests/recipes.test.ts` leen `assets/weapons/manifest.json`,
ausente en el sparse: para ejecutarlos se copia temporalmente ese único archivo desde el
repo principal, se ejecutan las pruebas y se borra la carpeta `assets` creada, con
`git sparse-checkout reapply` para restaurar las marcas de exclusión (no se versiona nada).
Tras liberar espacio en el equipo (C: pasó de ~0,3 GB a ~6,7 GB libres) el sparse se
mantiene para no duplicar 1,7 GB de material ajeno al cambio.
