# Auditoría de enemigos y jefes — 17/12

Base: rama `sonnet/pruebas` (`ee3469e`), worktree sparse `C:/Github/PP-enemigos2-17-12`, rama `sonnet/enemigos2-17-12`.
Los tests `acabado1612`, `silueta1612`, `peana1612`, `pose1612`, `arma1612`, `alerta-carrera` y `stride-carrera`
**no existen en `ee3469e`**: viven en la cadena `sonnet/enemigos-15-12` (`562db42`, `b2a9655`, `15a558d`, `407c2ba`,
`5bc6421`, `651c592`, `d57c8fa`), de la que también sale `sonnet/enemigos-variedad-17-12`. Aquí se verifica lo que sí
está en la base (ver «Verificación»).

## 1. Plantel actual (`src/game/dummies.ts:39-90`)

- **Humanoides (14 tipos)**: `small, basic, large, sturdy, elite, boss, caster, warden, guardian, gunner, sniper,
  medic, commander, glitch` (`dummies.ts:41-49,83-89`). Montan GLB segmentado de `assets/enemigos/` vía
  `HUMANOID_FOR_KIND` (`src/game/enemymodels.ts:22-28`) y `humanoidModelNow` (`dummies.ts:728-734`); reserva procedural
  hasta que carga (`dummies.ts:687`). Animación de zancada/brazos/cabeza: `animHumanoid` (`dummies.ts:1070-1150`).
- **Robots clásicos procedurales (4)**: `drone`, `spider`, `roller`, `turret` (`dummies.ts:51-54`; `buildRobot`).
- **Robots nuevos con GLB (6 + pylon)**: `hound`, `repairer`, `sentinel`, `gunroller`, `bomber`, `swarmling`, `mech`
  (`dummies.ts:56-66`), `MODEL_SHAPES`/`FILE`/`MODEL_SCALE` en `enemymodels.ts:9-38`; `pylon` procedural
  (`dummies.ts:65,954-964`).
- **Jefes / partes**: `boss`, `warden` (humanoides), `carrion`, `butcher`, `overcharge` (core), `polymorph`,
  `mirror`, `mech`, `core` + `coremod`/`nodule`/`condenser` (`dummies.ts:46,49,66,69,72-81`). Mecánicas:
  `stageboss.ts:45-46` (`carrion/butcher/overcharge/polymorph`), `coreboss.ts`, `bossfight.ts`.

## 2. Matriz planes y encargos

| Plan / encargo | Estado | Archivo:línea / evidencia |
|---|---|---|
| **39** rodante explosivo | **Falta integrar** | GLB en `raw/pack10_lote2/enemigo_rodante_explosivo.glb` (3.924 tris, >3.500 de robot); **no** está en `assets/enemigos/`; `roller` sigue procedural (`dummies.ts:53`, `enemymodels.ts:9-11`). `gunroller` (artillero) sí está hecho (`dummies.ts:61`, `waves.ts:52`). |
| **40** soldado ciber modular | **Parcial** | `raw/pack11_soldado/` entregado; en runtime se usan 4 variantes segmentadas (`assets/enemigos/soldado_*.glb`, `enemymodels.ts:18-27`, test `soldados72.test.ts`). La biblioteca de piezas sueltas de pack11 no se carga en runtime; el fuente segmentado (`raw/pack18_soldados_seg`) no está versionado a propósito (`docs/TRASPASO_OPUS.md:13`). Segunda pasada (44) no reflejada en `raw/pack11_soldado`. |
| **42** robots lote 3 | **Hecho** | 6 GLB en `assets/enemigos/`; todos integrados (`enemymodels.ts:9-38`, `dummies.ts:56-66`, spawns `waves.ts:49-55`). Tris: sabueso 3.424, reparador 2.628, centinela 3.476, bombardero 3.464, arañita 1.404, mech 5.824 (≤6.000 jefe). Rediseño de sabueso/mech (45) dado por bueno (`PROGRESO.md:36`). |
| **43** humanoides especiales | **Modelos hecho; roles propios parciales** | 5 GLB en `assets/enemigos/` (3.866–3.938 tris ≤4.000): asesino → `small/polymorph/mirror/glitch` (`enemymodels.ts:25,27`); granadero → `gunner` (esta rama, `enemymodels.ts:26`); incinerador → `carrion` (`:25`); invocador → `caster` (`:26`); berserker → `boss/warden/butcher` (`:24-25`). Comportamientos propios (sigilo/cuchillas/teletransporte, lanzagranadas de área, lanzallamas + depósito explosivo, drones + campo, exobrazo/empuje) no existen como tales: reutilizan IA existente (`waves.ts:193-210,308-324,387`, `dummies.ts:1622-1625`, `stageboss.ts`). |
| **Jefes nuevos** | **Núcleo hecho; Colosus y Reina araña faltan** | Núcleo: `core/coremod` (`dummies.ts:69,77-81`, `enemymodels.ts:13,34,37`, `coreboss.ts`, `campaign.json:25,50`, `assets/enemigos/enemigo_nucleo*.glb`). Colosus (mech gigante) y Reina araña no tienen GLB ni tipo (solo `mech` pesado y `enemigo_arana` crudo). |
| **Plan IA** (`PLAN_IA_ENEMIGOS.md`) | **Parcial** | Reparador/médico curan (`enemyai.ts:23-31`, `waves.ts:193-199`); granadas telegrafiadas de gunner/comandante y escuadra (`waves.ts:308-324,387`); guardián con escudo frontal (`dummies.ts:811-816`). Pendientes: cobertura real, torreta del comandante, cúpula del médico, mina/reposición del sniper, escolta del guardián, flanqueo de small, carga de large/sturdy, esquiva de elite. |
| **Modos** | **Parcial** | Robots nuevos aparecen en oleadas generadas (`waves.ts:49-55`), élites (`elitevariants.ts:23-25`) y `shaftevents.ts:36`. Sin referencias en `raidgen.ts`, `hackgen.ts` ni `defense.ts` (solo el apoyo `repairer` de torre en `defense.ts:56`). |

## 3. GLB de enemigos propios sin usar

- **Antes de este cambio**: `assets/enemigos/humanoide_granadero.glb` (3.874 tris) se precargaba
  (`enemymodels.ts:19,141-143`) pero ningún tipo lo montaba. Tras el cambio **0 GLB de `assets/enemigos/` sin uso**
  (18/18: 9 robots + 9 humanoides).
- **En `raw/` sin copiar a `assets/enemigos/`**:
  - `raw/pack10_lote2/enemigo_rodante_explosivo.glb` — 3.924 tris (encargo 39, >3.500).
  - `raw/pack10_lote2/enemigo_arana.glb` — 3.952 tris (>3.500; sin tipo «araña»).
  - `raw/pack8_pilotos/enemigo_dron.glb` y `enemigo_torreta.glb` — legado; `drone`/`turret` siguen procedurales.
  - `raw/pack14_humanoides/*` piezas sueltas ya embebidas en `assets/enemigos/humanoide_*.glb`;
    `raw/pack11_soldado/*` piezas/variantes sustituidas por los `soldado_*.glb` segmentados;
    `raw/pack15_super/sentry_super.glb` ya se usa como torreta del jugador (`assets/equipo3d/sentry_super.glb`,
    `src/game/sentrymodel.ts:9`), no es enemigo.

## 4. Cambio aplicado (mínimo, sin arte nuevo)

- `src/game/enemymodels.ts:26`: `gunner: "soldado_base"` → `gunner: "humanoide_granadero"`. El Ametrallador pasa a
  montar el granadero (cuerpo ancho, visera, hombrera, cinturón y lanzagranadas en antebrazo derecho), que ya estaba en
  `assets/enemigos` y en `HUMANOID_SHAPES`; `basic` y `medic` conservan `soldado_base`. No se tocan `arms.ts`, el
  escudo de `dummies.ts` ni `generator.ts`.
- Test nuevo `tests/granadero1712.test.ts`: ningún GLB humanoide sin asignar, `gunner`→granadero, piezas colgadas de
  `mov_antebrazo_der`/`mov_brazo_izq`/`mov_cabeza`/`mov_torso`, nodos `mov_*` de la zancada, presupuesto ≤4.000 tris
  (granadero 3.874) y sin texturas/luces/cámaras.
- **Solapamiento**: `sonnet/enemigos-variedad-17-12` (`635a511` + `b7992ed`) hace exactamente el mismo reparto
  `gunner`→`humanoide_granadero` y test equivalente, pero sobre una base posterior (`sonnet/enemigos-15-12`, con los
  cambios 1612). Al integrar ambas ramas, conservar una sola asignación y un solo test; no hay solapamiento con armas,
  escudo ni generador.

## 5. Propuesta por tandas

1. **Consolidar base**: integrar `sonnet/enemigos-15-12` (acabado/silueta/pose/peana/arma 1612 y tests) y resolver el
   solapamiento con `variedad-17-12`/esta rama (una línea y un test).
2. **Roles de humanoides especiales sin arte nuevo**: reutilizar el GLB ya asignado y la lógica existente —
   `incinerador` (carrion) lanzallamas + explosión al morir; `granadero` (gunner) lanzagranadas de área reutilizando el
   aviso/daño de `strikePattern`/`blastDamage`; `caster` invoca `swarmling` (ya existe `summon` en `raid.ts:1313`) +
   campo; `berserker` carga como `large`; `asesino` reutiliza el salto de `glitch`. Tests puros en `enemyai.test.ts`.
3. **Rodante explosivo (39)**: recortar a ≤3.500 tris en Blender o documentar excepción, copiar a `assets/enemigos`,
   añadir `ModelShape`/fallback y `zoneOf`, mantener `roller` con su IA kamikaze; test de presupuesto y modelo.
4. **Jefes que faltan**: Colosus y Reina araña requieren arte nuevo (Blender) y fases en `stageboss.ts`; Núcleo ya está.
5. **Modos y Plan IA**: llevar los robots nuevos a `raidgen.ts`/`hackgen.ts` y completar coberturas/equipo del Plan IA
   con tests de IA; medir rendimiento móvil (≤8 GB / presupuesto de tris).

## 6. Verificación

- `npx tsc --noEmit` → OK (exit 0).
- `npx vitest run tests/granadero1712.test.ts tests/soldados72.test.ts tests/enemyai.test.ts tests/waves.test.ts --minWorkers=1 --maxWorkers=2` → 4 archivos, 18 tests OK.
- Ausentes en `ee3469e` (no ejecutables aquí): `acabado1612`, `silueta1612`, `peana1612`, `pose1612`, `arma1612`,
  `alerta-carrera`, `stride-carrera`.
