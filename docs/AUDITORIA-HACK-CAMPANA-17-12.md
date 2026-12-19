# Auditoría: Campaña Hack / ProcNet (punto 10 de LISTA_PENDIENTES)

Fecha: 17/12/2026 · Rama: `sonnet/hack-campana-17-12` (worktree `C:/Github/PP-hack-campana-17-12`, desde `sonnet/pruebas` ee3469e) · Solo lectura de código; sin cambios de lógica.

## Veredicto

El punto 10 **ya está implementado en su mayor parte** y ha sido **ampliado** respecto a la lista: la campaña pasó de «5 niveles» a **10 etapas × 10 niveles** (`PROCNET 10×5`, commits `31d129d`, `f3b98ee`, `c279783`, `96f738f`, `6031815`, `d9c1a42`, `50543c3`). La cadena de objetivos, el guardado, los desafíos (sustituyen a las estrellas) y la legendaria garantizada del jefe final existen y están cubiertos por tests puros. Lo que queda es **decisión de diseño/arte** (jefes repetidos, sala/intro del jefe final) y **limpieza de textos/comentarios obsoletos**; no hay una pieza de lógica principal ausente que justifique reimplementarla.

`npx tsc --noEmit`: OK (exit 0).
Tests relevantes (`vitest run`): **88/88 OK** — `campaign.test.ts` (19), `campaignrun.test.ts` (30), `hack-objetivo.test.ts` (4), `objetivos-alcanzables.test.ts` (1), `stageboss.test.ts` (14), `coreboss.test.ts` (5), `save.test.ts` (11), `save-migration.test.ts` (4).

## Matriz hecho / falta

| Requisito del punto 10 | Estado | Evidencia (archivo:línea) |
|---|---|---|
| 5 niveles | **Hecho y ampliado** a 10 etapas × 10 niveles (100 niveles por semilla) | `src/data/campaign.json:3-54`; `src/game/campaign.ts:133-135` (`STAGE_COUNT`, `LEVELS_PER_STAGE=10`), `:279-326` (`generateLevel`), `:177` (`ALL_LEVEL_IDS`); `campaign.test.ts:19,50` |
| Cadena de objetivos | **Hecho**: 16 tipos de objetivo (`clear`, `eliminate`, `hack`, `destroy`, `retrieve`, `survive`, `escort`, `zone`, `sabotage`, `collect`, `chase`, `power`, `precision`, `rescue`, `boss`, `extract`), cadenas de 2–4 + salida/jefe por nivel, plan de salas determinista, motor en incursión | `campaign.ts:15-35,181-187,198-253,289-310,351-369`; `campaignrun.ts:11-174`; `raid.ts:281-336,402-430,455-636`; tests `campaignrun.test.ts:19-128,191`, `campaign.test.ts:54-88,147-182` |
| Variedad: tipos de nivel, sucesos, élites, registros | **Hecho**: 8 tipos especiales (`horde`, `timer`, `stealth`, `platform`, `vault`, `tower`, `duel`, `convoy`), 7 sucesos, mezcla de élites, registro recogible por etapa | `campaign.ts:54-72,143-160,259-271,312-319,372-412`; `raid.ts:287-309,378-400`; `campaignrun.ts:17-86`; `campaign.test.ts:103-130` |
| Estrellas | **Sustituidas** (decisión en commit `6031815`): desafío sorteado por partida (14 tipos, umbrales escalan con etapa/nivel) que paga créditos si se completa; el guardado migra y **descarta estrellas antiguas** | `campaign.ts:37-48,421-490,556-578,584-589`; `campaignrun.ts:34-39,176-220`; `campaign.test.ts:208-229,247-288`; `main.ts:2394-2397,2453-2455`; UI muestra nº de desafíos, no estrellas |
| Guardado | **Hecho**: `campaign` en `SaveData`, migración suave al cargar (`migrateCampaign`), legado h1–h5 → e1-l1..l5 y jefe l5→l10 si `per≠10`, autosave incluye `campaign` | `save.ts:49,197`; `main.ts:1033,1059,1097`; `campaign.ts:492-578,590-623`; `campaign.test.ts:247-295`; `save.test.ts`, `save-migration.test.ts` |
| Jefe del nivel 5 con legendaria garantizada | **Hecho, movido al jefe final e10-l10** (`core`, «El Núcleo»): `bossReward.once=true` + `rarity:"legendaria"`; `finishLevel` marca `guaranteed` solo la primera vez y luego devuelve la rareza normal de la etapa (`epica`); e1–e9 dan épica garantizada en su jefe | `campaign.json:50-52` (y `:25` e5); `campaign.ts:75,321-324,567,574`; `main.ts:1972-1987` (1976: `rollWeapon("legendaria")` + `markBossLegendary` + `stow`), `:1957-1963` (`stow` no pierde el arma si inventario lleno); `tension.ts` (`markBossLegendary`/`isBossLegendary`, sobrevive a pérdida por tensión); `campaign.test.ts:230-246`; `tension.test.ts:49-69`; `save-migration.test.ts:44-78` |
| Jefes | **Parcial**: 3 fases y lógica pura para `core` (final), 4 jefes propios para e3/e4/e7/e9 (`carrion`, `butcher`, `overcharge`, `polymorph`), e1 `warden`, mech e2/e6/e8; cableado en `raid.ts` | `coreboss.ts:1-121`; `stageboss.ts:2-46`; `bossfight.ts`; `raid.ts:59-61,1261-1262,1305-1329,1408`; `coreboss.test.ts`, `stageboss.test.ts`; `campaign.ts:397-398` |
| UI hall / sala de mando | **Hecho**: selector de 10 etapas y 10 niveles, candado/desafíos/hecho, panel de sala con progreso por etapa, HUD de objetivo + desafío y marcador de objetivo | `main.ts:2343-2404,2420-2422,2446-2459,2465-2470`; `world.ts:591-601,941-942` |

## Qué falta / riesgos reales

1. **Jefes repetidos (diseño/arte).** `core` («El Núcleo», jefe final) sale en **e5 y e10**; `mech` en **e2, e6 y e8**; `warden` en e1. `bossTodo` está definido (`campaign.ts:76-77`) pero ninguna etapa lo marca. La ficha del punto 10 pedía jefe **muy distinto** con escala, sala propia, fases e introducción: las 3 fases de `core` existen y están testeadas (`coreboss.ts:13-36`), pero no hay sala/arena dedicada ni intro cinemática (la sala de jefe es la última sala de combate normal del mapa, `campaign.ts:389-398`). Decidir si se mantiene core en e5 o se crea jefe propio, y si e10 lleva sala/intro propias.
2. **Comentarios/documentación obsoletos (bajo riesgo, S).** Siguen diciendo «5 niveles/5 etapas» o «estrellas»: `campaign.ts:2,5,580`; `main.ts:1940,2369`; `campaign.json:2` (`_doc`: 5 niveles y opcionales de estrellas); `save.ts:49`; `world.ts:594,597,601` (variable `stars` = desafíos). Además el texto de carga **visible al jugador** `load.tip.7` dice que en la campaña «las estrellas se ganan cumpliendo objetivos sin recibir daño» (`i18n.ts:135` inglés / `:288` español): es incorrecto tras `6031815`.
3. **`finalReward` muerto en partidas nuevas (S).** `finishLevel` nunca lo pone a `true` (`campaign.ts:498-505,556-578`); solo se conserva en la migración. La garantía real usa `firstClear` + `bossReward.once`. No hay consumidor que lo lea; conviene retirarlo o documentarlo.
4. **Cobertura de la entrega real de la legendaria (S–M).** Los tests cubren `finishLevel` (`campaign.test.ts:230-246`) y la marca `bossGuaranteed` (`tension.test.ts`, `save-migration.test.ts`), y la migración de guardado; pero `main.ts:1972-1987` (donde se hace `rollWeapon("legendaria")` → `markBossLegendary` → `stow` y el aviso «¡Legendaria garantizada del jefe final!») no tiene test unitario. Un helper puro `campaignLoot(rewards)` + test cerraría el hueco.
5. **Estrellas 3-por-nivel (decisión de usuario).** Si el usuario aún quiere estrellas por opcionales además del desafío actual, es cambio de diseño/UI, no un bug.

## Plan por tandas propuesto

- **Tanda 1 (S, sin riesgo, se puede hacer ya):** limpiar textos y comentarios obsoletos (puntos 2 y 3), corregir `load.tip.7` en ambos idiomas y añadir/ajustar el test i18n; retirar o poblar `finalReward`. Verificar `tsc` + `i18n.test.ts`.
- **Tanda 2 (S–M):** extraer y testear la entrega de botín de campaña (`rollWeapon` de rareza garantizada + `markBossLegendary` + `stow` con inventario lleno + no repetición de `once`), reutilizando `finishLevel` y `tension.ts`.
- **Tanda 3 (M–L, diseño/arte):** decidir plantel de jefes: jefe propio para e5 (o asumir reutilización), jefe(s) únicos para e2/e6/e8, y sala + introducción del jefe final e10; después modelos procedurales/siluetas y pruebas.
- **Tanda 4 (M, solo si el usuario lo pide):** estrellas 3 por nivel/opcionales sobre el sistema de desafíos actual (datos + UI + migración + tests).

## Notas de método

- Sin `git push` ni merge; cambios solo en la rama/worktree indicados. No se tocaron `arms.ts` ni el bloque del escudo de `dummies.ts` (no se editó código de juego).
- RAM libre comprobada antes de los tests (~2,3 GB); no se lanzó Chrome.
