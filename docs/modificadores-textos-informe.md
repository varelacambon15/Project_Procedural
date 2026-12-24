# Modificadores textos: cada modificador declara su efecto una vez y el texto lo dice

Catálogo: tipo y tabla `WAVE_MODIFIERS` (`wavemods.ts:6-13`, efectos `speed/hp/dmg/extraSmall/reward`), leído por `waves.ts:200,209-216,632` y validado en `campaign.ts:92`. Textos `wm.*` en `i18n.ts:81` (EN) y `:285` (ES); consumidor principal `main.ts:957,1790,2176,2224,2572,2732` (solo lectura). La lógica de oleadas es del carril B: aquí solo catálogo ↔ textos ↔ consumidor, con barrido completo de `src/**` incluida `ui/`.

| Modificador | Textos ES/EN | Consumidor (cita) | Antes | Después |
|---|---|---|---|---|
| `fast` (speed 1,5; reward 1,3) | `wm.fast`/`wm.d.fast` sí: «+50 % de velocidad» | `wm.start` (`main.ts:1790`); HUD `:2732` | 0 | 0 |
| `tough` (hp 1,8; reward 1,5) | `wm.tough`/`wm.d.tough` sí: «80 % más de vida» | `wm.start`; diario `:957,2176` | 0 | 0 |
| `swarm` (extraSmall 10; reward 1,3) | `wm.swarm`/`wm.d.swarm` sí: «10 pequeños extra» | `waves.ts:200` mete los 10; HUD | 0 | 0 |
| `noregen` (reward 1,4) | `wm.noregen`/`wm.d.noregen` sí: «tu vida no se regenera» | `php.noRegen` (`main.ts:1790,2216`); `waves.ts:952,957` | 0 | 0 |
| `lethal` (dmg 1,7; reward 1,4) | `wm.lethal`/`wm.d.lethal` sí: «70 % más fuerte» | `wm.start`; campaña `:2224` | 0 | 0 |

Familia completa: 11 claves por idioma (5 nombres + 5 descripciones + `wm.start` con `{m,d}` emparejados y suministrados en sus tres llamadores). Sin clave sin modificador ni modificador sin clave; `DAILY_MODS` (`challenges.ts:11`) reparte el mismo catálogo de 5. Las cifras de cada descripción se derivan de la tabla declarada, no de copias: si un multiplicador cambia, el test lo caza.

**Arreglos: ninguno.** Completo sin tocar. No ejecutado `tests/waves.test.ts` (lógica del carril B, ya medida en `olas-sanas`/`modificadores-oleada`): basta la muestra de lo medido aquí.

**Peticiones:** ninguna.

**Órdenes.** `node tools/modificadores-textos.mjs` → sin violaciones, repetida tras commits. `npx tsc --noEmit -p .` → 0. `npx vitest run tests/modificadores-textos.test.ts --minWorkers=1 --maxWorkers=2` → 6/6.

**No verificado.** Modificadores vistos en oleada: aviso de inicio, HUD y efecto en partida.
