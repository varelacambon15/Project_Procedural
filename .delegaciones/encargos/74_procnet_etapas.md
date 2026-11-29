# 74 — Into the ProcNet: 5 etapas × 5 niveles generados (fase 1 de `.delegaciones/PLAN_PROCNET.md`)

Lee antes `.delegaciones/PLAN_PROCNET.md` (aprobado). Hoy hay 5 niveles fijos en `src/data/campaign.json`
(h1–h5) con lógica en `src/game/campaign.ts` (planLevel, finishLevel, isUnlocked, migrateCampaign…), ejecución en
`src/game/campaignrun.ts` y menú/arranque en `src/game/main.ts`. Rama actual `opus/campana`; NO commit.

## Objetivo
1. **Datos** (`src/data/campaign.json`): sustituir `levels` por `stages` (5): id `e1`…`e5`, `theme` (e1 datacore,
   e2 foundry, e3 biolab, e4 labyrinth, e5 arena), `boss` (e1 `warden`, e2 `mech`, e3 `warden` PROVISIONAL, e4
   `warden` PROVISIONAL, e5 `core`; marca los provisionales con un campo `bossTodo: true`), recompensas base y
   escalado. Mantén `_doc` actualizado.
2. **Generador** (`campaign.ts`): `generateLevel(stage, n, seed): CampaignLevel` determinista por semilla.
   - n=1..4: 2–4 objetivos sorteados del pool existente (clear, eliminate, hack, destroy, retrieve, survive), sin el
     mismo tipo dos veces seguidas, siempre terminando en `extract`; salas 3–6 creciendo con n y etapa;
     dificultad y `mod` (de `wavemods.ts`, a veces null) crecientes con etapa y n; parámetros (hold, count/hp,
     waves, target) escalados.
   - n=5: 1–2 objetivos cortos + `boss` con el jefe de la etapa (sin extract, como el h5 actual).
   - 3 opcionales sorteados del pool (chest, time, nodamage) con límites escalados.
   - Id del nivel: `e{etapa}-l{n}`. La semilla es nueva en cada intento (la elige quien llama, como hoy).
   - Debe pasar `validateLevels`.
3. **Progreso** (`CampaignState`): registros por id `e{e}-l{n}` (done, stars, bestTime, runs). Desbloqueo lineal:
   e1-l1 abierto; l(n+1) al acabar ln; e(k+1)-l1 al acabar ek-l5. Estrellas: las 3 de cada nivel valen por
   «posición» (aunque los opcionales se sorteen, cuenta cuántas estrellas tienes en ese hueco, máx. 3).
   Recompensa del jefe: épica garantizada en e1–e4, LEGENDARIA garantizada la primera vez en e5 (sustituye a
   `finalReward`, conservando que no se repita).
4. **Migración** (`migrateCampaign`, decisión difícil de deshacer: cuidado): un guardado viejo con h1..h5 pasa a
   e1-l1..e1-l5 con sus done/stars/bestTime/runs; `finalReward` viejo se conserva. Nunca pierde datos; datos raros
   → estado válido. El campo sigue siendo `campaign` en `save.ts` (no toques el resto del guardado).
5. **Menú** (`main.ts`, donde hoy se lista la campaña): selector de 5 etapas (nombre, escenario, jefe, estrellas
   x/15, candado) y dentro los 5 niveles (el 5 marcado como JEFE). Textos nuevos en `src/i18n.ts` en ES y EN
   (nombres de etapa: «Centro de datos / Data Core», «Fundición / Foundry», «Laboratorio / Biolab», «Laberinto /
   Labyrinth», «Núcleo de la ProcNet / ProcNet Core»). Estilo igual que el menú actual.
6. `campaignrun.ts`/`raid.ts`: solo lo mínimo para que reciban el `CampaignLevel` generado en vez del fijo.

## Restricciones
- No toques otros archivos que los citados + tests. No commit. No instales nada. Sin luces nuevas.
- Tests existentes de `tests/campaign.test.ts` y `tests/campaignrun.test.ts`: solo puedes adaptar los que dependen
  de la tabla fija h1–h5; LISTA en el informe cada test cambiado (antes → después y por qué). No toques otros tests.
- Tests nuevos: generador determinista (misma semilla → mismo nivel; semillas distintas varían), todos los
  niveles generados de 1..5 × 1..5 × 50 semillas pasan validateLevels, sin tipo repetido seguido, l5 termina en
  boss correcto, desbloqueo lineal, migración h1..h5 → e1 sin pérdida, legendaria solo una vez.

## Verificación
`npx tsc --noEmit` limpio; `npx vitest run tests/campaign.test.ts tests/campaignrun.test.ts` en verde.
Informe: archivos tocados, tests cambiados, 3 ejemplos de niveles generados (e1-l2, e3-l4, e5-l5) en JSON.
