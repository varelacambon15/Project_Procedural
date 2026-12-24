# Diario textos: umbrales y etiquetas declarados una vez, con huecos suministrados

Catálogo: racha (`STREAK_TIERS`/`STREAK_WINDOW` en `streaks.ts:10,20-26`), reto diario y cadena semanal (`challenges.ts:10-16,29-61`). Textos `ch.*`/`streak.reached` en `i18n.ts:81-82` (EN) y `:285-286` (ES); consumidores en `main.ts:954-960,1110,1744,2164,2176,2189` (solo lectura). Heredado sin recontar: `recompensas-textos` (`streak.reached` ya verificada allí como genérica; aquí se mide con sus umbrales). Barrido completo de `src/**` incluida `ui/`.

| Etiqueta/umbral | Textos ES/EN | Consumidor (cita) | Antes | Después |
|---|---|---|---|---|
| Racha: 5→25, 10→60, 15→110, 20→180, 30→300 (ventana 4 s) | `streak.reached` sí, `{n,c}` | `StreakTracker.kill` (`streaks.ts:48-61`); aviso `main.ts:1744` | 0 | 0 |
| Diario del día (arma, mod, arena por fecha) | `ch.dailyDesc`/`ch.go` sí, `{w,m}` | `dailyChallenge` (`challenges.ts:29-32`); `main.ts:957,2176` | 0 | 0 |
| Pago diario: puntos oleada×100+bajas; 80+30·oleada, tope 700, solo el primer intento | `ch.paid/record/done`, `firstPrize/triesDone` sí | `finishDaily` (`challenges.ts:42-52`); `main.ts:958,2189` | 0 | 0 |
| Cadena: oleada 8, planta 10, incursión 1; premio 500 CR y arma épica | `ch.step.*`, `weekPrize/weekClaim/weekPaid` sí | `chainEvent/claimWeek` (`challenges.ts:55-61`); `main.ts:954-960,1110,2164` | 0 | 0 |

Las 19 etiquetas existen en ambos idiomas con los huecos exactos de su llamador (p. ej. `ch.step.wave` recibe el goal 8 desde datos, no uno escrito en el texto). Sin clave sin etiqueta: el conjunto `ch.*`+`streak.*` coincide exactamente con lo declarado. El objetivo de incursión no lleva hueco («gana una incursión») y el llamador lo suministra igual: sin hueco vivo.

**Arreglos: ninguno.** Completo sin tocar. Ejecutados también los tests existentes ligeros `tests/challenges.test.ts` 4/4 y `tests/streaks.test.ts` 5/5.

**Peticiones:** ninguna.

**Órdenes.** `node tools/diario-textos.mjs` → sin violaciones, repetida tras commits. `npx tsc --noEmit -p .` → 0. `npx vitest run tests/diario-textos.test.ts tests/challenges.test.ts tests/streaks.test.ts --minWorkers=1 --maxWorkers=2` → 16/16.

**No verificado.** Racha vista al cobrar el diario: avisos de umbral, pago diario y avance de cadena en partida.
