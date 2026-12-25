# 05-HUD — barra de vida sin celdas, mira solo-escopeta, granadas y medidas del súper

Repo: `[ruta local quitada]` (rama `sonnet/hud-15-12`). Commit final: `69d35ab` (enmienda del WIP `d11fee4`,
que se encontró coherente: tsc limpio y 12/12 tests ya al heredarlo). Sin push ni merge. Capturas del
repo en `docs/capturas/hud/` y JSON de medidas en `docs/capturas/hud/medidas/`.

## Qué cambió
- **Vida sin celdas** (rechazada la forma anterior): dos variantes alternables por clase en `#phealth`,
  ancla 320×16 intacta y color por estado (ámbar solo crítico), ids conservados:
  - `hp-v1` (de serie): línea fina continua de 2 px + marca de 10 px en el extremo.
  - `hp-v2`: barra fina con punta biselada (`clip-path`) + rastro tenue de vida perdida (`.hpghost`,
    retardo CSS 0,15 s + 0,55 s, una pasada, nunca parpadea; el ancho sigue al valor real en `main.ts`).
  - Las celdas verticales cada 10 % quedan **solo en el escudo** (`.ptrack.shield::after`).
- **Mira**: el círculo exterior solo en escopetas, decidido por `WeaponSpec.type` real
  (`#crosshair:not([data-type="shotgun"]) .ring { display:none }`), no por el nombre; esprint sigue
  tapándolo todo.
- **Granadas**: capturas nuevas del chip `#nadehud` con 3/3 (sin barra de recarga) y 0/3 (barra de
  recarga a 0 %); el modo `nade` del harness congela la recarga real para foto estable. Se expuso
  `pouch` en `__game` (solo API de pruebas) para fijar cargas reales.
- **Súper**: se re-capturaron sp-v1/sp-v2 a 0/50/100 sobre el código final y quedaron **committed en
  JSON los rects y solapes** (antes solo salían por stdout).
- Munición (dígitos del mismo color, ámbar entero con cargador ≤25 %, sin parpadeo) y nivel del arma
  junto al icono (`#wlvl`, usa `spec.level` real): **ya venían hechos y con test** en `6bbc8a7` y
  `6f18760`; se verifican en las sondas del harness, nada que terminar.

## Qué está verificado (ejecutado, no opinado)
- `npx tsc --noEmit`: **salida 0** (tras tocar main.ts/hud15.mjs).
- `npx vitest run tests/hud.test.ts`: **12/12 en verde** (incluye los dos casos nuevos: variantes de
  vida con ancla/traza/marcador y mira solo-escopeta con estados estables).
- JSON de medidas (1280×720, committed): sp-v1 cuadro 68×68 (≤72 px); sp-v2 cápsula 206×28;
  **solapes 0 px²** contra eqdock/nade/gadget/crhud/phealth/hint/weaponhud en 0/50/100; anillo/barra
  trazan el `meter.charge` real (0/50/100 coinciden; el caso 0% de v2 es límite de la sonda, ver abajo).
- `#phealth .ptrack.hp`: ancho 320, alto 16, y≈H−53 medido en la sonda vida del harness.
- Chips de granada: rects medidos (593,642,95×36) sin solape con weaponhud/crhud.
- Sin animaciones en bucle en vida ni súper (sonda `anim: []`).
- `git status --short`: **vacío** tras el commit.

## Qué NO se ha visto en juego (riesgos)
- **Nada de esto se ha probado en combate real**: el rastro de daño de hp-v2 en un tiroteo (que la
  traza se abra y cierre bien, no con daño doble rápido), la cuenta 0/3 a media partida y el anillo
  de escopeta en pantalla real son capturas de harness sobre el juego en marcha (modo play), no sesión
  humana de juego.
- hp-v1/hp-v2: sus JSON de sonda no quedaron committed (los corrió el agente previo; se ven en las
  capturas y los tests, no en un rect-JSON en el repo).
- Sonda sp-v2 al 0 %: `shownPct null` porque la barra de relleno mide 0 px (el HUD pinta bien; límite
  de la sonda, anotado como `shortcut` en el commit).
- Glifo `>>` del módulo súper no está en la fuente SimPixel (tofu) — defecto ya conocido de 3e320e9,
  sin tocar.
- La elección entre hp-v1 y hp-v2 (y sp-v1 vs sp-v2) sigue siendo del jugador: v1 es la de serie en
  el HTML; cambiar de variante es una clase en `#phealth`.

## Fotogramas completos 1920×1080 (seguimiento del 16/12, commit `9de7713`)
En `completos/`: 17 fotogramas de pantalla entera con el nivel renderizado detrás, misma cámara y
misma arma (LMG 4242) en todo el lote — único cambio de arma: los dos fotogramas de mira, que es lo
que se quiere ver. Nombres: `hp-v1-100/40`, `hp-v2-100/40`, `sp-v1-0/50/100`, `sp-v2-0/50/100`,
`municion-normal/baja`, `granadas-3/0`, `mira-pistola/escopeta`, `creditos`. Hojas resumen por pareja
(v1 arriba, v2 abajo, fila 1280 px): `resumen-vida-100/40`, `resumen-super-0/50/100`.
Sonda en el mismo lote: `completos/fotogramas-full.json` (copia; la del repo en
`docs/capturas/hud/medidas/`): súper trazado == real en 0/50/100, aro `pistol:none / shotgun:block`,
0 errores de página. Vida asentada (traza de v2 sin volar) en las fotos de 40 %.

### Contraste de la línea de vida (luminancia relativa 0–255, píxeles reales del fotograma)
| Variante | Vida | Línea | Alrededor (±14 px) | Δ |
|---|---|---|---|---|
| hp-v1 (línea 2 px) | 100 % | 208,5 | 70,3 | **138,2** |
| hp-v1 | ~40 % | 190,7 | 62,3 | **128,4** |
| hp-v2 (barra biselada 16 px) | 100 % | 204,1 | 81,2 | 123,0 |
| hp-v2 | ~40 % | 189,2 | 85,1 | 104,1 |

Lectura honesta: v1 tiene el Δ de luminancia **mayor** que v2; lo que la hace difícil de ver en el
recorte es su **grosor (2 px)**, no el contraste. Sin cambio de diseño (así se pidió); si al jugador
le sigue perdiendo en pantalla completa, la palanca sería engrosar la línea, no recolorearla.

## Ficheros de esta carpeta (1280 px, harness)
`hp-v1.png`, `hp-v2.png` (chips con escudo real para ver que sus celdas siguen) · `sp-v1.png`,
`sp-v2.png` (al 100 %) · `municion-normal.png`, `municion-baja.png` · `granadas-3.png`,
`granadas-0.png` · `mira-pistola.png`, `mira-escopeta.png`.
