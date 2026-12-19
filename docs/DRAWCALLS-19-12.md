# Draw calls ≤350 (encargo 1, 19-12)

Sonda `tools/capture/drawcalls.mjs` (intercepta `renderBufferDirect`; RX 580 real vía `schtasks /it`; calidad medium;
1920×1080; mediana de 9 fotogramas por plano). Color = pasadas rt + pantalla.

## Medido

| Plano | ee3469e antes → después (`sonnet/drawcalls-port-17-12`) | base PBR 851d956 antes → después (`sonnet/drawcalls-17-12`) |
|---|---|---|
| spawn | 418 → **305** | 365 → **301** |
| cerca | 491 (máx 518) → **341** (máx 342) | 379 (máx 400) → **326** (máx 342) |
| rasante | 410 → **270** | 335 → **270** |
| muñeco a 3 m | — | 207 → **140** |
| galería | — | 378 → **270** |
| sombras cerca | 554 → 204 | 205 → 209 (igual) |

## Cambios de este paso (`3beca82`, portado en `19348ff`)
1. **Visor de los humanoides fundido por vértice**: `VertexPbrMaterial` lee un atributo `em` (emisivo × intensidad, solo
   `mat_visor`) y un factor `emK` (0 al carbonizarse, 1 al reaparecer). ~8 llamadas menos por muñeco (5 a la vista).
2. **Anillo de escaneo** oculto cuando su opacidad es 0 (antes costaba una llamada por muñeco vivo).
3. **Galería**: placa y cabeza se ven como una malla por blanco; las dos piezas siguen siendo los blancos (material
   `visible:false`, el rayo sí las toca; `ghostHit` solo mira `visible` del objeto).

Más los de `sonnet/drawcalls-17-12` (2b21384, 3088f40, 24c8ccd, 3b3b4d2), que ee3469e no tenía.

## Regresión visual
Capturas antes/después en la misma ejecución (`docs/capturas/drawcalls/ab_*`): diferencia media por píxel 0,07/255 en el
muñeco cercano, 0,13 en la galería entera, 0,03 en «cerca» (lo distinto son muñecos que se mueven).

## Checks
- tsc 0 en las dos ramas.
- ee3469e: vitest 10/10 archivos (`kit` 6/6, `compat`, `montaje_largas`, `gallery`, `gore`, `ragdoll`, `hallkit`,
  `hallbot`, `hallatrezo`, `worldsolapes`).
- 851d956: 2/2 archivos (`pbrmaterials`, `normales-ktx2`; ese repo no tiene más tests).

## No visto en juego
Disparar a la galería en una ronda real (la ruta de impacto no cambia, pero no se ha jugado); visor carbonizado por fuego;
día/noche de las luminarias fundidas. El grupo de precalentado (y=-60) sigue vivo >2 min (16→20 hijos): ruido ±20.
