# Auditoría de rediseño: sniper_2 (17-12-2026)

Rama: `sonnet/sniper-2-17-12` (base `ee3469e`). Ámbito: `raw/kit39/sniper_2/` y su salida en `assets/weapons/`.
Sin push ni merge. No se ha abierto ninguna captura ni visor: toda la evidencia es numérica y de tests.

## Resultado (antes → después)

| Métrica | Antes | Después |
|---|---:|---:|
| Largo total | 1,180 m | 1,180 m |
| Alto total | 0,3456 m | 0,3060 m |
| Grosor total | 0,0991 m | 0,1021 m |
| Triángulos totales | 5.575 | **4.675** |
| `cuerpo` (largo · tris) | 0,6018 m (51 %) · 836 | **0,350 m (35 cm)** · 472 |
| `culata` (largo · tris) | 0,1416 m · 308 | 0,240 m · 288 |
| `guardamanos_canon` (largo · tris) | 0,4366 m (37 %) · 588 | **0,590 m (50 %)** · 476 |
| `empunadura` (alto x · largo y · tris) | 0,2006 m · 0,1604 m · 456 | **0,098 m** · 0,150 m · 140 |
| `cargador` (ancho x · alto y · tris) | 0,1842 m · 0,1923 m · 236 | 0,084 m · **0,112 m** · 148 |
| `mira` (sin tocar) | 3.151 tris | 3.151 tris |
| Materiales | 1 liso por pieza | 1 liso por pieza (`mat_<pieza>`) |

Desglose del guardamanos/cañón: guardamanos octogonal hasta 0,30 m; cañón estriado octogonal visible
0,30–0,507 m; collarín 0,505–0,547 m; freno de boca con dos lumbreras 0,546–0,590 m (boca en x=+0,590).
Cuerpo: cajón 0,35 m con paneles laterales en relieve (hundidos), ventana de expulsión en +Z, cerrojo con
maneta en +Z, raíl superior con 15 ranuras y labio del pozo de cargador. Culata: esqueleto con viga
superior, carrillera, puntal inferior inclinado, cantonera y tornillos hexagonales. Empuñadura: perfil
inclinado de 9,8 cm con guardamonte, gatillo, resalte y tornillos. Cargador: caja extraíble de 11,2 cm
con base y refuerzos laterales.

Presupuesto: 1.524 tris en las cinco piezas no-mira (antes 2.424), 3.151 en la mira original copiada
vértice a vértice; total 4.675 < 6.000.

## Anclas (m)

| Ancla | Antes | Después |
|---|---|---|
| `boca` | [0,5900, 0,2206, 0] | [0,5900, 0,1820, 0] |
| `pozo_cargador` | [-0,0546, 0,1927, 0] | [-0,1550, 0,1500, 0] |
| `raíl_superior` | [-0,2733, 0,2573, 0] | [-0,2100, 0,2180, 0] |
| `cara_culata` | [-0,4484, 0,1937, 0] | [-0,3500, 0,1780, 0] |
| `cara_guardamanos` | [0,1534, 0,2214, 0] | [0,0000, 0,1780, 0] |
| `cara_empunadura` | [-0,3363, 0,1728, 0] | [-0,2550, 0,1500, 0] |
| `centro_lente` | [-0,4764, 0,3088, 0] | [-0,4131, 0,2695, 0] |
| `raíl_frontal` | [0,5674, 0,2462, 0] | [0,2540, 0,2180, 0] |

Todas las piezas y las 8 anclas se conservan; `boca` coincide con el extremo x=+0,590 y `centro_lente` con
el origen de la mira más su `centro_lente_local`. `boca_diametro_m`: 0,0386 → 0,0350 m.

## Método

1. **Medición previa** con `node tools/medir-sniper-2.mjs`: parsea el GLB raw (accessors, bbox por pieza,
   materiales, nodos y anclas), el `manifest.json` raw y la entrada del manifest de juego.
2. **Rediseño procedural** con `node tools/redisenar-sniper-2.mjs` (Node sin dependencias): genera las
   cinco piezas con cajas biseladas, extrusiones y cilindros/prismas (estriado de 8 caras), conserva la
   malla de la mira tal cual y escribe GLB (6 mallas + 8 empties), `raw/kit39/sniper_2/manifest.json` y
   solo la entrada `sniper_2` de `raw/kit39/catalogo.json`.
3. **Regeneración de juego** con `node tools/build-assets.mjs x-sniper-2`: aplica la escala uniforme del
   contrato kit39 (largo 1,2 m × `lengthMul`) y actualiza `assets/weapons/kit39/x-sniper-2.glb` y
   `assets/weapons/manifest.json`. Resultado en juego: 4.675 tris, 6 partes (receiver, stock, front, grip,
   magazine, scope), bounds [-0,600, -0,1556, -0,0519] .. [0,600, 0,1556, 0,0519], joints y sockets
   recalculados sin errores.
4. **Medición posterior** repetida con el mismo script; valores de la tabla.

## Verificación de combinaciones laterales

`npx vite-node tools/verificar-sniper-2.ts`: recorre semillas `sniper`, filtra las que usan
`x-sniper-2` como receptor, comprueba determinismo, existencia de piezas, estadísticas finitas/positivas y
escalado razonable (`stock`, `front`, `grip`, `magLen`, `stockH` en 0,5–1,6; `|gripAngle| ≤ 0,25`).
Revisadas 4 semillas; escalas observadas 0,628–1,527. Tres combinaciones laterales distintas verificadas:
1. `stock:x-ar70 | grip:x-sniper-2 | front:x-sniper-2 | magazine:x-sniper-2` (gripAngle -0,108; 0,72/0,76/0,91)
2. `stock:x-k-helvet-5 | grip:x-sniper-2 | front:x-p4-m82 | magazine:x-sniper-2` (-0,076; 1,45/1,17/0,86)
3. `stock:x-p4-sr25 | grip:x-sniper-2 | front:x-p4-m82 | magazine:x-sniper-2` (-0,044; 1,53/0,63/1,01)

## Checks ejecutados

| Check | Resultado |
|---|---|
| `node tools/build-assets.mjs x-sniper-2` | OK — `kit39/x-sniper-2.glb` 4675 tris (6 piezas); el 404 de navegador es ruido de recursos ya existente en el build |
| `npx tsc --noEmit` | Limpio |
| `npx vitest run tests/kit.test.ts --minWorkers=1 --maxWorkers=2` | 6/6 tests OK |
| `npx vitest run tests/generator.test.ts ...` | 26/26 tests OK (~673 s) |
| `npx vitest run tests/montaje_largas.test.ts ...` | 1/1 OK |
| `npx vite-node tools/verificar-sniper-2.ts` | OK, 3 combinaciones laterales |

Notas y límites: no hay `tests/armas-geo.test.ts` en el repo; la comprobación geométrica es
`tools/medir-sniper-2.mjs`. No se ha revisado el arma en el juego ni en capturas. No se ha tocado
`raw/pack19_kermet/` (untracked ajeno). La altura baja de 0,3456 a 0,3060 m al bajar la línea de mira y la
mira (la mira conserva su geometría y proporciones; `raíl_superior` se mantiene a 0,218 en la versión
actual y el juego aplica su escala). El catálogo solo cambia la entrada de `sniper_2`.
