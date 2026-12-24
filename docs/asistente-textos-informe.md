# Asistente textos: las 78 líneas `bot.*` existen en ES/EN y todas tienen disparador

Inventario: claves en `i18n-menus.ts:117` (EN) y `:238` (ES); alcance declarado `BOT_LINES` (15 clases, 70 frases numeradas) y `BotEvent` (7) en `hallbot.ts:24,28`, construido en `pick() :195` como `bot.${kind}.${k}`. Barrido en todo `src/**` (incluida `src/game/ui/**`, sin usos): solo `hallbot.ts`, `main.ts:1038` (`bot.furn`) y los diccionarios. `hb.ouch.*` no es `bot.*`: es la aspiradora de `hallprops`, fuera de este sistema.

| Estado | Claves | ES/EN | Disparador (cita) | Antes | Después |
|---|---|---|---|---|---|
| idle | 14 | 14+14 | Temporizador `hallbot.ts:152` | 0 | 0 |
| shot / rage | 8 / 6 | completas | Al dispararle `:106` (furioso si enfado ≥5) | 0 | 0 |
| forgive | 4 | completas | Al calmarse `:131` | 0 | 0 |
| near | 5 | completas | Al acercarte `:150` | 0 | 0 |
| bored / wake | 4 / 3 | completas | Ignorado `:146` / al despertar `:147` | 0 | 0 |
| drone | 5 | completas | `defendDrone :112` ← `main.ts:462` | 0 | 0 |
| Eventos (7×3) | 21 | completas | `event() :116-119` ← `main.ts:1037,1374,1393,2093,2296,2937,3489` | 0 | 0 |
| hello / helloAnon | 3 / 3 | completas | `greet() :189-191` al entrar | 0 | 0 |
| friend / furn | 1 / 1 | completas | Respaldo `{n}` `:196` / compra `main.ts:1038` | 0 | 0 |

Huecos: solo `{n}` (nombre o `bot.friend`) donde `pick()`/`greet`/`furn` pasan params; `helloAnon` no lleva ninguno y no recibe ninguno. Sin vacíos, sin duplicados por bloque (156 ocurrencias = 78×2), sin claves fuera del alcance ni huecos descuadrados.

**Arreglos: ninguno.** Completo sin tocar; `i18n-menus.ts` y `hallbot.ts` intactos. El `tests/hallbot.test.ts` existente (2/2, solo 4 eventos) se ejecutó junto al nuevo.

**Peticiones:** ninguna de datos. Fuera de medición: cobertura del índice de voz grabada (`sonidos/ia/indice.json`, `hallbot.ts:96,208-216`); si falta un audio, el código declara síntesis del navegador (`:218-232`).

**Órdenes.** `node tools/asistente-textos.mjs` → sin violaciones, repetida tras commits. `npx tsc --noEmit -p .` → 0. `npx vitest run tests/asistente-textos.test.ts tests/hallbot.test.ts --minWorkers=1 --maxWorkers=2` → 9/9.

**No verificado.** Asistente oído en el hall en juego: voz (grabada o síntesis), subtítulo y cuándo habla de verdad.
