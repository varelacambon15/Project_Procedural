# Temas completos: los 10 temas y los 4 cielos están completos en datos

Dos sistemas, medidos por separado: (1) temas de incursión — `RAID_THEMES` (`raidgen.ts:52-65`), `PALETTES` (`raid.ts:133-140`, indexadas sin defecto en `raid.ts:929`), kits de ambientación (`themes/index.ts:15-31`) y etapas de campaña (`campaign.json`); (2) cielos al aire libre — `SKIES` (`sky.ts:128-141`, tipo `SkyLook` en `sky.ts:7-19`), usados por los kits abiertos y la cacería (`clonehunt.ts:359`). `nightcity.ts` no es un tema elegible: es atrezo fijo de la galería de noche, fuera del inventario. Herramienta: `tools/temas-completos.mjs`, ANTES de tocar nada: **sin FAIL**. Los kits se verifican además importándolos en el test (con el stub DOM existente `tests/fakedom.ts`).

| Tema | Campos obligatorios | Nombre ES/EN (`cp.sc.*`) | Antes | Después |
|---|---|---|---|---|
| datacore | sí (tema, paleta 1, kit) | Data core / Centro de datos | ok | ok |
| foundry | sí (paleta 2, kit) | Foundry / Fundición | ok | ok |
| labyrinth | sí (paleta 0, kit) | Labyrinth / Laberinto | ok | ok |
| arena | sí (paleta 4, kit + cielo) | Arena / Arena | ok | ok |
| biolab | sí (paleta 3, kit) | Biolab / Laboratorio | ok | ok |
| archive | sí (paleta 1, kit) | Archive / Archivo | ok | ok |
| reactor | sí (paleta 2, kit) | Reactor / Reactor | ok | ok |
| skyline | sí (paleta 0, kit + cielo) | Rooftops / Azoteas | ok | ok |
| nexus | sí (paleta 1, kit + cielo) | Nexus / Nexo | ok | ok |
| citadel | sí (paleta 4, kit) | Citadel / Ciudadela | ok | ok |

Cielos: skyline, arena, nexus y hunt traen `top/mid/haze`, `far{color,height,lit,window}` y `below{depth,color,line}` con rangos 0..1 sanos. Las 10 etapas de campaña usan los 10 temas, sin caídas a aleatorio.

**Opcional legítimo (declarado en el tipo, no defecto):** `RaidTheme.platforms`; en `ThemeKit`, `openSky/sky/parapet/corridorH/background/fog/plain/allowDeco` y los métodos `wallRelief/shell/cover/emblem/signature`; en `SkyLook`, `sun/clouds/stars/air`, `far.slab` y `below.grid`. El kit genérico es el defecto declarado para temas sin kit (`index.ts:28-31`); hoy ningún tema lo necesita.

**Arreglos: ninguno.** Completo sin tocar datos.

**Órdenes.** `node tools/temas-completos.mjs` → sin FAIL. `npx tsc --noEmit -p .` → 0. `vitest temas-completos + themes` → 9/9 (`--minWorkers=1 --maxWorkers=2`).

**Peticiones:** ninguna.

**No verificado.** Ningún tema visto en partida (sin navegador nuevo ni captura): solo datos, tipos y kits construidos en test.
