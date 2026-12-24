# Productores de textos: informe

Base `49e9068d`. Inventario reproducible: `node tools/productores-inventario.mjs` (diccionarios fusionados ES/EN; barrido completo de 294 ficheros `.ts` de `src/**` más `index.html`, con patrones dinámicos). Dominios restringidos por las guardas del propio sitio.

| Productor | Dominio | Claves | Antes | Después |
|---|---|---|---|---|
| `roomtask.ts` | TaskKind; Hack `k/kT`; Hunt shield/go (+C) | `ob.*`, `cp.hackOut` | falta 0 | falta 0 |
| `roomevent.ts` | kinds con spot/guía; merchant/champion aparte | `ev.*` warn/cut/on/use/go, `ev.mark.*` | falta 0 | falta 0 |
| `dares.ts`, `raidextras.ts` | DareKind; parejas tema→act de SECRET_STYLE | `da.*`, `se.*`, `sc.*` | falta 0 | falta 0 |
| `campaignrun.ts`, `raid.ts` | ObjectiveType; `cp.done` solo con RoomTask (`raid.ts:1731,1756`) | `cp.obj/cp.goal/cp.done/cp.chp/cp.ev` | falta 1 | falta 0 |
| `raid.ts`, `waves.ts`, `bossfight.ts`, `wavemods.ts` | RoomGoal alcanzable; fases 2–3; WaveModifier | `rd.*`, `sb.*`, `core.*`, `wm.*` | falta 0 | falta 0 |
| `shaftevents.ts`, `hallprops.ts` | Panel+ProxyBuff; HallPropId y STATIONS | `sh.*`, `hb.*` | falta 0 | falta 0 |
| `main.ts:2777` (brújula) | 8 ángulos fijos | `radar.card.*` | texto fijo sin clave | 8 claves ES+EN |

Universo: 294 claves producibles → 302 (las 8 de la brújula). Falta de par 1→0, vacías 0→0, huecos descuadrados 0→0, sin uso 0→0. ES=EN 2→7, todos legítimos: `{n}/{of}`, `Radio: {s}` y las abreviaturas N/NE/E/SE/S. ES usa SO/O/NO frente a EN SW/W/NW.

## Arreglos por commit

- `20d3bc80`: inventario reproducible de productores.
- `96baf2f5`: brújula a `radar.card.*` ES+EN (`main.ts:2777-2778`, 2 líneas, con `data-i18n`; posiciones de `radarHud` intactas).
- `68012bdb`: añade `cp.goal.extract` ES+EN (1→0; `raid.ts:1759` la anunciaba sin texto) y corrige la expansión de ObjectiveType en el inventario.

## Peticiones

Ninguna clave pendiente. No se añaden claves para valores no producibles (p. ej. `rd.phase1`, `ev.mark.champion` sin spot, `se.shoot.*` fuera de SECRET_STYLE): el inventario cita la guarda que los excluye. Ningún productor declara respaldo ante clave ausente; `t()` devolvería la clave cruda (`i18n.ts:437-438`).

## Pruebas

`node tools/productores-inventario.mjs`: 302 producibles, falta 0. Tests i18n+HUD (i18n, hud, e36-hud, hude08, bossbar, reticles) 38/38 con `--minWorkers=1 --maxWorkers=2`. `npx tsc --noEmit -p .` = 0.

## No verificado

Textos vistos en partida con cada productor. La brújula en juego tras cambiar de idioma (verificado por código: `data-i18n` + `applyStatic`; sin navegador en esta tarea).
