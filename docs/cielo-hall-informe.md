# Cielo hall: gradación, fondo y techos del hub válidos y pintados

El hall no lleva domo: su «cielo» es gradación por zona (`hubatmo.ts:1` solo niebla y hemisferio), fondo base de escena y techo físico. Heredado sin recontar: `temas-completos` midió los 10 temas y `luces-hall` el alumbrado (PointLight/luminarias, no el cielo); `SKIES` (`sky.ts:128-141`) se cita aquí solo en resolución/consumo.

| Declaración | Promete (cita) | Consumidor (cita) | Antes | Después |
|---|---|---|---|---|
| `hall = BASE` día/noche (`hubatmo.ts:21-28`) | `fog{color,near,far}` + `hemi{sky,ground,intensity}` | `applyAtmo` (`world.ts:966-970`); `null`→hall (`hubatmo.ts:49-51`) | 0 | 0 |
| `range` y `room` día/noche (`:29-37`) | Ídem, cálido y cian | Ídem; zona por `hubZone` (`world.ts:1036`, `main.ts:2796`) | 0 | 0 |
| Fondo y niebla base (`world.ts:946,999-1000`) | Día `0xb9c0c7`, noche `0x1a1430`; niebla = BASE | `scene.background/fog`; con `skyOwner.on` no se toca (`:970,998`) | 0 | 0 |
| Techos hall y sala (`world.ts:187-190,902-904`) | Color hex + `roughness 0.95`, PBR `techo` | `scene.add(ceil/roomCeil)` | 0 | 0 |
| `SKIES` heredado (4 cielos) | `top/mid/haze` + rangos 0..1 (`sky.ts:7-19`) | `new Sky` de tema (`raid.ts:937`) y `SKIES.hunt` (`clonehunt.ts:359`) | 0 | 0 |

Valores: hex en `0x000000-0xffffff`, `near<far` positivos, intensidades >0; la BASE del hall coincide literalmente con el hemisferio/niebla fijos de `setNight` y con el fondo inicial de día. Sin zona sin cielo: fuera del hub se resuelve a la base del hall, y con cielo de partida manda el domo del shader (solo lectura, sin defecto de datos medido ahí).

**Arreglos: ninguno.** Completo sin tocar. Ejecutados junto al nuevo: `tests/hubatmo.test.ts` 5/5 y `tests/sky.test.ts` 6/6; `themes.test.ts` no ejecutado (suite heredada).

**Peticiones:** ninguna.

**Órdenes.** `node tools/cielo-hall.mjs` → sin violaciones, repetida tras commits. `npx tsc --noEmit -p .` → 0. `npx vitest run tests/cielo-hall.test.ts tests/hubatmo.test.ts tests/sky.test.ts --minWorkers=1 --maxWorkers=2` → 17/17.

**No verificado.** Cielo del hall y de las zonas visto en juego, sin captura: shaders GPU y aspecto día/noche.
