# Integración preparada en `sonnet/integra-17-12` (encargo 2, 19-12)

**Solo preparada: sin push y sin merge a `sonnet/pruebas` ni a `main`.** El paso final lo das tú, por ejemplo:

```
git checkout sonnet/pruebas
git merge --ff-only sonnet/integra-17-12
```

Es fast-forward: la rama sale de `sonnet/pruebas` = `ee3469e`.

## Qué entra

- **137 de 138 ramas candidatas** (`sonnet/*-17-12`, `*-16-12`, `*-15-12` y afines con commits sobre `ee3469e`),
  fusionadas con `--no-ff`, una por commit `integra: <rama>`, en orden de fecha.
  - Primera pasada: 119 limpias, 1 con el manifest fusionado por entradas JSON, 18 conflictos resueltos a mano y 1
    abortada (sniper2).
  - Segunda pasada: 6 de ellas recibieron commits a las 06:08 del 19-12 y se vuelven a fusionar, sin conflicto
    (fusil-7, sr410, volkovk, ashotgun, volkov30 y rev-h).
- **Manifest y catálogos**: fusión a 3 bandas por entradas (`tools` en el scratchpad: `mergejson.mjs`, clave
  id/nombre/name/key). Conserva el formato de Python (`x.0`, exponentes, sangría y EOL), con ida y vuelta idéntica en
  manifest, kit39 y pack4.
- Validado:
  - `manifest.json` parsea con 376 armas, 0 ids duplicados y 0 GLB que falten;
  - los catálogos kit39 y pack2–6 parsean, sin duplicados.

## Conflictos resueltos (cada uno con tsc 0 después)

| Rama | Fichero | Decisión |
|---|---|---|
| gore-15-12 | settings.ts, start.ts, i18n-menus.ts | fusión por tokens: entran las dos opciones |
| materiales-16-12, enemigos-15-12, escudo-guardian, enemigos-variedad | .gitignore, dummies.ts | unión; dummies por tokens |
| hud-15-12 | main.ts | munición `cur/cap` con `gun.magCap` (ya en la base); se conservan hitfx y onShieldReset de las dos |
| sesion-f10 | main.ts | + fix `io = ppSession ?? sessionIo` (browserSessionIo es ahora una fábrica) |
| hall-bot, recarga-doble | gun.ts | `breakReloadAmmo` combinado con el bucle fx de `reloadEnd` |
| fichas-super | save.ts, i18n.ts | SAVE_VERSION 5; SUPER_GLYPH y campaignDone importados |
| ritmo-combate, melee-alcance | main.ts, dummies.ts | las dos líneas (meleeReach y los tests de zancada) |
| taller-fix, taller-fix2 | index.html | unión |
| **granadas-clasif** | main.ts, save.ts, i18n.ts, save-migration | **sustituye a `granadas`**: GRENADE_CARRY_MAX, tests de la suya; fix quita `SAVED_GRENADES_MAX` y `GadgetKind` sin uso |
| fusil-3, shotgun-1 | tools/medir-kit39.mjs (add/add) | se queda la nuestra (difieren solo en BOM y salto final) |
| armas-show | manifest.json | por entradas (incluye los reworks de 10 bases) |

Solapes conocidos: enemigos-variedad/enemigos2 se resolvieron limpios sobre dummies.ts; granadas/granadas-clasif,
ver la fila de arriba; los tests `*1612` entraron sin conflicto.

## Sin resolver (decisión tuya)

- **`sonnet/sniper2-17-12`** (19-12, x-sniper-2 por clustering 6.547 → 3.376) compite con `sonnet/sniper-2-17-12`
  (17-12, rediseño procedural a 4.675, ya integrado). Es elección de diseño: no fusionada.
- **30 ramas viejas (13–14/12)**, con base anterior. No se integran. Lista: `opus/armas-notas`, `opus/brazos`,
  `wip/otro-chat-campo-tiro`, `sonnet/{graficos, luz-pintada, mano, suelo, anclajes, arma-quemada, combo, corte,
  corte2-auditoria, dedos, guante, hall, integra-noche, integra-noche2, integra-noche3, integra-vfx, mano-palma,
  n-interfaz, niveles-ui, notas-vfx, notas-vfx2, notas-vfx3, n-paredes, n-pegada, reticulas, texturas,
  notas-agarres}`.
  - Fusión de prueba con abort: 15 sin conflicto y 15 con 1–5.
  - 29 tienen commits que no están en la integración.
  - integra-noche3 no tiene ninguno propio.

## Tests

- Suite completa (181 ficheros sin `generator.test.ts`, `--maxWorkers=2`, 1.845 s) en la primera pasada: 176 OK,
  4 fallos, 1 saltado.
- Los 4 fallos:
  - `enemigo_proto` y `hall_props_blender`: era el entorno. El sparse-checkout no traía `raw/enemigos_v2` ni
    `raw/hall_v2`, que sí están trackeados; añadidos.
  - `hud.test`: la regex exigía el texto `cargador * 0.25`; ahora acepta `magCap`, con el umbral intacto.
  - `grip_support`: la bisección señala `integra: mp9`. La rama sola pasa. El nuevo manifest desplaza semillas y
    aparece una SMG (semilla 375) con apoyo `wrap`, cuya ancla el test validaba con la regla de vgrip. El front de
    MP9 mide 27,2 mm de ancho (mínimo 28 para la mano), igual que en ee3469e, así que no es una regresión del rework.
  - Los dos ajustes de test van en el commit `integra(fix)`.
- Tras la segunda pasada y el fix: tsc 0; 9/9 ficheros y 64 tests (hud, grip_support, enemigo_proto,
  hall_props_blender, kit, compat, montaje_largas, revhsindonantes y save-migration).
- **Suite completa sobre la punta final** (182 ficheros sin `generator.test.ts`, 1.873 s): **181 OK, 1 saltado, 0 fallos.**
