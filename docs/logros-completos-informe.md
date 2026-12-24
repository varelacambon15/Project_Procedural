# Logros completos: los 20 logros tienen texto ES+EN y umbrales coherentes

Catálogo puro: `ACHS` (`achievements.ts:15-36`), evaluación `value/check` (`:68-81`), textos `ach.<id>`/`ach.<id>.d` (`i18n-menus.ts:15` EN, `:135` ES) pintados en `ui/achscreen.ts:11-22` con `{n: goal, m: MASTERY, d: FAR}`. Barrido en todo `src/**` incluida `ui/`: patrones dinámicos `ach.${id}`, `ach.${id}.d`, `ach.c.${cat}`, `ach.g.${grado}` y literales generales, sin otros consumidores.

| Logro | Condición (cita) | ES/EN | Antes | Después |
|---|---|---|---|---|
| Combat (7): kills, heads, far, fists, blast, bosses, arsenal | Contadores y `w.*` vía `addKill :61-66`; `far` usa `FAR=50`, `arsenal` cuenta armas con `MASTERY=50` (`:69`) | Nombre+desc sí | 0 | 0 |
| Modes (7): raids, survival, cleanWaves, defense, shaft, hackDepth, hunts | `Snapshot` de récords (`:7`) leído por `value :70` | Nombre+desc sí | 0 | 0 |
| Career (6): campaign, level, legends, supers, furniture, credits | `Snapshot` (nivel, campaña…) y contador `credits` | Nombre+desc sí | 0 | 0 |
| Generales + categorías + grados | `ach.title/of/claim/none/full/paid/got/gotMore/waiting`, `ach.c.*`, `ach.g.*` | Sí (55=55) | 0 | 0 |

Huecos: solo en descripciones, `{n}` (umbral del grado) en los 20 ES+EN, más `{d}` en `far` y `{m}` en `arsenal`; emparejados entre idiomas y suministrados por el consumidor. Nombres sin huecos. Umbrales: 3 por logro, positivos y monótonos; `from` siempre contador, campo de `Snapshot` o `arsenal`; `arsenal` oro = 7 = tipos de arma (`WEAPONS :14`).

**Arreglos: ninguno.** Completo sin tocar. Ejecutado junto al nuevo: `tests/logros.test.ts` 8/8 (existente, ya cubría ids/umbrales/textos y lo alcanzable); `progress.test.ts` no ejecutado (curva XP ajena, no reabierta).

**Peticiones:** ninguna.

**Órdenes.** `node tools/logros-completos.mjs` → sin violaciones, repetida tras commits. `npx tsc --noEmit -p .` → 0. `npx vitest run tests/logros-completos.test.ts tests/logros.test.ts --minWorkers=1 --maxWorkers=2` → 15/15.

**No verificado.** Logros vistos o desbloqueados en partida: pantalla, avisos `ach.got` y cobro en juego.
