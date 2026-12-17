# Auditoría de ritmo de combate (17-12)

Rama aislada `sonnet/ritmo-combate-17-12` en `C:/Github/PP-ritmo-17-12`, creada desde `sonnet/pruebas` (`ee3469e`).
Referencia: `.delegaciones/PLAN_COMBATE_Y_CAMPANA.md` sección A y `.delegaciones/PLAN_IA_ENEMIGOS.md`.

## Matriz hecho / parcial / falta

| Punto del plan | Estado | Evidencia |
|---|---|---|
| A.2 Roles de enemigo con comportamiento distinto y telegrafía | **Hecho** | `src/game/dummies.ts:39-89` (KINDS: guardián con escudo, francotirador, médico, comandante, sabueso, reparador, centinela, lanzamisiles, etc.); `src/game/waves.ts:194-210` (ataques por rol: ráfagas, abanico, bomba, salva, mira láser); `src/game/enemyai.ts` (flanqueo, curación, salto, separación, telegrafía); `src/game/squadai.ts:4-34` (roles advance/flank/suppress/hold, tácticas press/flank/cover/snipe/shield/heal/support, telegrafía `TELEGRAPH_SECONDS`); `src/game/elitevariants.ts:6-33` (rasgos de élite). |
| A.3 Ritmo por encuentro (emboscada → pico → pausa breve) y pesos por oleada | **Parcial** | Hay pausa fija y oleadas de datos: `src/data/waves.json:62-63` (`spawnInterval: 0.45`, `pauseBetween: 4`), `src/game/waves.ts:156-168` (mezcla y modificador por oleada), `waves.ts:443-451` (spawn continuo y pausa entre oleadas). Faltan fases de emboscada/pico y la pausa no sirve para recoger munición/vida. |
| A.4 Botín inmediato: bajas sueltan munición/vida/recarga de súper | **Falta** | Solo sueltan armas: `src/weapons/loot.ts:7-36` (`LootSource` y `LootDirector`), `src/game/main.ts:2574-2597` (`dropLoot`), `src/game/pickups.ts:1-28` (pickups de armas). No hay objetos de munición, vida ni carga de súper. |
| A.4 Racha «impulso»: bonus corto de recarga/daño, se pierde quieto o al recibir golpe | **Hecho en esta tanda** | Antes solo había créditos por racha (`src/game/streaks.ts:20-61`, `main.ts:1521`). Añadido `src/game/impulse.ts` (`IMPULSE`: 3 bajas encadenadas, ventana 4 s, 1,5 s quieto, recarga ×1,3, daño ×1,15) y conexión en `main.ts:40,446,1514,1521,1612,1643,1650,1914,1921,2217,2265,2926`. |
| A.5 Movimiento con decisión (deslizamiento/esquiva con enfriamiento) | **Parcial** | Deslizamiento existente: `src/game/player.ts:6,26,49-58` (agacharse esprintando, 0,9 s) y `main.ts:1627` (`onSlide`). No hay esquiva con enfriamiento ni coste; no se ha tocado. |
| A.5 Cobertura útil y recarga cancelable | **Parcial / sin verificar** | La IA enemiga elige cobertura (`squadai.ts:15,47`), pero no consta un sistema de cobertura para el jugador; la recarga del arma no se ha auditado a fondo en esta tanda. |

## Cambio implementado (acotado y con test)

- Nuevo `src/game/impulse.ts`: lógica pura del impulso de racha.
- Nuevo `tests/impulse.test.ts`: 5 pruebas (activación, caducidad por ventana, pérdida por quietud, corte por golpe, reinicio).
- `src/game/main.ts`: multiplica daño a enemigos reales, acelera recarga, se alimenta en `streakKill`, se corta al recibir daño y se actualiza cada fotograma con la velocidad del jugador; se reinicia junto a la racha en muerte, inicio/fin de supervivencia, defensa y salida al hall.
- No se tocaron `src/game/arms.ts` ni el bloque de escudo de `dummies.ts`.

## Pruebas ejecutadas

- `npx tsc --noEmit` → salida 0 (RAM libre comprobada antes: 1,4 GB).
- `npx vitest run tests/impulse.test.ts tests/streaks.test.ts tests/loot.test.ts` → 3 archivos, 15 pruebas, todas en verde (salida 0).

## Qué queda

1. Drops de munición/vida/recarga de súper y su recogida.
2. Fases de oleada emboscada → pico → pausa con datos en `waves.ts`/`waves.json`.
3. Esquiva con enfriamiento y política de cobertura para el jugador; revisar recarga cancelable.
4. Captura/clip de juego real (no se abrió Chrome ni imágenes en esta tanda).

Commits en la rama: `eeaf2b8` (lógica + tests) y `ff33975` (conexión en `main.ts`).
