# Viewmodel en primera persona: encuadre de armas (16-12)

Rama `sonnet/viewmodel-16-12` (worktree aparte del proyecto). Arma de cadera y apuntado (ADS) y **agarres** medidos con
sondas de matrices del motor y con el fotograma, **sin mirar ninguna imagen a ojo**: bbox proyectado, píxeles de desvío
de mira, porcentaje de puntos por detrás del plano de cámara, cajas de manos/antebrazos y hueco de silueta entre dedos.
Las capturas son volcados del mismo render; las mira el director.

Commits por paso: `915c2fb` solver por caja + tests · `b6a8192` cableado `computeBoxFit`/`vmBoxFit` · `79cc681` test
con el FOV real del viewmodel (62°) · `24f57ae` paso 1 · `a5d9c40` paso 1 v2 (no cruzar el centro + poses de cadera) ·
`a748276` paso 2 (profundidad de empuñadura 0,55–0,90 m, ancla por familia, sonda de manos) · `d57dfaf` paso 3 (morros
de fusil y francotirador) · `fe3e423` sondas (`vmcheck`, `vmhand`, `penetra`, `vmhoja`, `solapes`, `armas`) ·
`2c26559` agarres: dedos legibles · `9879d51` sondas de agarre (`vmagarre2`, `vmdedos`).

## Cadera: antes → después (1280×720, 16:9, jugador quieto, pose de 420 pasos)

| Familia | ANTES (ancho % × alto %) | DESPUÉS (ancho % × alto %) | ruido entre 3 tandas | en banda 30-45 / ≤60 | borde izq. / inferior | tras cámara |
|---|---|---|---|---|---|---|
| pistol | 13,4 × 61,8 | **33,4 × 39,8** | 33,4 / 39,8 (idéntico) | sí | 0,554 / 0,931 | 0 % |
| revolver | 10,0 × 49,1 | **31,6 × 49,5** | 31,6 / 49,5–49,6 | sí | 0,563 / 0,940 | 0 % |
| smg | 73,5 × 148,7 | **35,7 × 34,0** | 35,7–37,1 / 33,7–34,2 | sí | 0,541 / 0,921 | 0 % |
| rifle | 124,7 × 224,0 | **34,1 × 39,5** | 34,1–35,5 / 39,5–41,1 | sí | 0,611 / 0,943 | 0 % |
| lmg | 59,0 × 138,5 | **42,9 × 34,6** | 42,9 / 34,6–34,7 | sí | 0,529 / 0,933 | 0 % |
| bullpup | 1077,8 × 1614,4 | **30,2 × 37,3** | 30,0–30,2 / 37,2–37,3 | sí | 0,567 / 0,920 | 0 % |
| shotgun | 34,7 × 82,5 | **31,5 × 33,3** (bimodal, ver abajo) | **31,5–45,4 / 33,3–41,7** | sí en la tanda buena | 0,540 / 0,933 | 0 % |
| sniper | 524,4 × 928,9 | **39,6 × 32,0** | 39,4–39,6 / 32,0 | sí | 0,590 / 0,923 | 0 % |
| harpoon | 489,2 × 953,1 | **42,6 × 35,3** | 42,6 / 35,1–35,3 | sí | 0,560 / 0,931 | 0 % |

- ANTES = arnés de catálogo con el HEAD anterior (el arma se salía de escala y de cuadro: hasta 10× el ancho).
- Ningún bbox cruza el centro exacto: el borde izquierdo más próximo medido es 0,529 (lmg) y el punto más bajo 0,943.
- El desvío de mira en cadera (147–440 px a la derecha) es informativo: en cadera el arma no alinea con la retícula.
- `vmcheck` **no es determinista entre tandas**: con el mismo código y la misma semilla la silueta varía 0,1–1,4 puntos.
  Se publican 3 tandas y su rango. La escopeta es el caso grave (bimodal, ver «pendiente»).

## Manos y antebrazos (criterio del tercio inferior, umbral foreTop ≥ 0,667)

Lectura usada: `foreTop` = punto más **alto** del antebrazo de apoyo visible (0 = borde superior, 1 = inferior); con
esa convención hay que leerlo como **1 − foreTop** desde la base: 0,683 → el antebrazo ocupa desde el 68,3 % de la
altura hacia abajo, o sea entra de lleno en el tercio inferior. Doble lectura por familia (antes `vmhand21` → después
`vmhand24`):

| Familia | foreTop desde arriba | % del tercio inferior (1 − foreTop leído desde abajo) | caja de la mano (y inferior) antes → después |
|---|---|---|---|
| pistol | 0,751 → **0,751** | 24,9 % por debajo de 0,751 | 0,774 → 0,774 |
| revolver | null → **0,991** | sin antebrazo visible (antebrazo oculto) | 1,016 → **1,006** (aún fuera de cuadro) |
| smg | 0,754 → **0,772** | 22,8 % | 0,778 → 0,798 |
| rifle | 0,677 → **0,683** | 31,7 % | 0,713 → 0,727 |
| lmg | 0,676 → **0,677** | 32,3 % | 0,719 → 0,720 |
| bullpup | 0,681 → **0,681** | 31,9 % | 0,702 → 0,703 |
| shotgun | 0,680 → **0,682** | 31,8 % | 0,706 → 0,711 |
| sniper | 0,675 → **0,673** | 32,7 % | 0,727 → 0,725 |
| harpoon | 0,680 → **0,680** | 32,0 % | 0,732 → 0,732 |

Con el umbral en la otra lectura (foreTop desde arriba ≥ 0,667) cumplen las 8 familias con antebrazo visible; la
excepción es el **revólver**, cuyo antebrazo de apoyo no llega a proyectarse (null antes, 0,991 después: asoma justo
en el borde inferior) y cuya caja de mano sigue saliendo 6 px por debajo del cuadro (1,006).

## ADS (apuntar)

Desvío del alza respecto al centro con `aimT = 1` y estado `play` real: `[0,1]`, `[0,−1]`, `[0,1]`, `[0,−1]`,
`[0,0]`, `[0,0]`, `[0,0]`, `[0,0]`, `[0,1]` px sobre las 9 familias → **todos ≤ 1 px**, dentro del criterio ≤ 4 px.
No se tocó el encuadre ADS: ya centraba por construcción. La *silueta* en ADS que vuelca `vmcheck` (hasta 399 % de
alto en fusil) no es comparable con la banda de cadera: en apuntado hay geometría por detrás del plano de cámara
(fusil 28,97 %, ametralladora 25,88 %) y el bbox se dispara; la banda 30-45/≤60 se pide y se cumple **en cadera**.

## Solapes de la escopeta: descartados como defecto

Los dos únicos solapes que pasaban el criterio estricto (intersección real en los 3 ejes y ≥ 2 cm) se verificaron con
la sonda de mallas `tools/capture/penetra.mjs` (holgura mínima entre nubes de vértices + paridad Möller-Trumbore en
los dos sentidos, `penetra2.log`):

- `barrel:k-barrel-12ga-01 ↔ pump:k-pumphandle-12ga-02`: holgura real **2,4 mm**. El guardamanos es un manguito que
  abraza el cañón: las «intrusiones» de caja eran artefacto del cascarón abierto de la malla. No hay solape de
  superficie.
- `stock:k-stock-rod-01 ↔ grip:k-handle-01`: holgura **20,5 mm** y **0 puntos dentro** en ambos sentidos → es **hueco
  de la caja envolvente**, no solape. Por la regla del lote, no se toca.

Consecuencia: **`kitPlacements` no se modifica** (ni la geometría de las piezas, ni el contrato del kit, ni el modelo
favorito del jugador). El recuento de solapes por caja que daba `armas_metricas_A.json` (pistola 12 · revólver 5 ·
SMG 5 · fusil 12 · ametralladora 9 · bullpup 11 · escopeta 16 · francotirador 4 · arpón 8) sigue siendo contabilidad
de cajas, no defectos.

## Agarres por familia (lo que señaló el jugador: «un bloque marrón sin dedos»)

**Causa raíz medida, no opinada.** El guante de los GLB `assets/equipo3d/brazo_v2_{R,L}.glb` (los genera
`.delegaciones/blender/equipo/brazos_v2.py`) monta **cuatro tubos de 26,2 / 26,8 / 25,0 / 22,2 mm sobre nudillos
separados solo 22,3 / 22,5 / 21,6 mm**: 100 mm de dedo para 67 mm de fila, o sea **4 mm de solape por construcción**.
Al cerrar el puño sobre la empuñadura las siluetas de los tubos se funden y no hay dedos que leer. No es un problema de
pose (el resolver ya dejaba la palma a 0–2 cm y el índice en el gatillo), es de forma de la malla.

**Arreglo: aplanar el dedo por su eje de separación** (`src/game/arms.ts`, `FINGER_FLAT = 0,78` sobre la escala X del
hueso de la falange 1 de cada dedo, que se hereda a las falanges; idempotente con `userData.dedoPlano`). No se toca el
GLB ni el contrato del kit ni el largo del dedo ni el coste de malla. Se eligió el eje X tras medir con
`tools/capture/vmagarre2.mjs` que, en el marco del MCP, el dedo crece en Y y el vecino cae en X. Las cajas de
colisión de `resolveGrip` usan `getMaxScaleOnAxis()` (sigue en 1), así que la malla queda **más fina que su volumen de
referencia**: el contacto medido no puede empeorar ni aparecer una penetración nueva.

**Medición (`tools/capture/vmdedos.mjs`, A/B dentro de la misma página y del mismo agarre resuelto, porque el resolver
no es determinista).** Hueco real de silueta en píxeles entre dedos contiguos de la mano de empuñadura (índice→medio /
medio→anular / anular→meñique, cuadro de 1024 px de ancho), proyectando los vértices con el skinning de three.js
recalculado en CPU. `1,282` = guante de fábrica, `1` = parche commiteado (0,78):

| Familia | hueco antes → después | ancho de dedo antes → después | valles de luminancia | contacto palma-empuñadura (`gripcheck`) |
|---|---|---|---|---|
| pistol | −2 / −2 / +1 → **+2 / +2 / +4** | 20/21/20/20 → 16/17/17/16 px | 2 → 2 | 1,3 → 1,2 cm |
| revolver | −2 / −1 / +2 → **+3 / +3 / +7** | 22/23/22/21 → 18/18/17/17 | 4 → 8 (mejora) | 0 → 0 cm |
| smg | +7 / 0 / +1 → **+11 / +4 / +4** | 19/18/18/16 → 16/14/14/13 | 1 → 1 | 1,2 → 1,2 cm |
| rifle | +10 / 0 / −1 → **+14 / +3 / +3** | 21/20/20/20 → 18/16/16/16 | 1 → 3 (mejora) | 1,8 → 1,9 cm |
| lmg | +8 / −2 / +1 → **+11 / +2 / +5** | 21/18/18/16 → 19/14/14/13 | 0 → 0 | 1,6 → 1,8 cm |
| bullpup | +7 / 0 / +1 → **+11 / +4 / +5** | 20/19/19/18 → 17/15/15/14 | 1 → 1 | 0,3 → 1,2 cm |
| shotgun | +5 / −2 / +1 → **+9 / +1 / +4** | 20/21/22/20 → 16/17/19/17 | 1 → 1 | 0,2 → 0,2 cm |
| sniper | −17 / −2 / +1 → **−13 / +1 / +5** | 19/26/26/23 → 15/24/23/20 | 0 → 0 | 1,2 → 1,8 cm |
| harpoon | +9 / +4 / −1 → **+12 / +8 / +3** | 24/18/20/18 → 20/14/16/14 | 4 → 1 (peor) | 2,0 → 1,7 cm |

De **12 pares solapados (hueco negativo) de 27 pasan a 1**: el índice→medio del francotirador. Ahí el índice va estirado
al gatillo y sigue pegado al macizo de la mano: **queda como defecto conocido**.

Lo que **no** afirma esta tabla: los *valles de luminancia* (contar hundidos oscuros a lo largo de la fila de nudillos
en el fotograma) no son fiables como criterio — con la mano de 40–110 px sobre guante marrón y arma oscura suben en
revólver y fusil y bajan en arpón. La medida publicable es el hueco geométrico de silueta; los valles van como
indicación. El `contacto` de `gripcheck` (fila `hip`) se mueve hasta ±0,9 cm entre las dos tandas (bullpup 0,3 → 1,2):
no es efecto del parche —las cajas de colisión no cambian, el resolver sigue viendo el mismo mundo—, es el ruido del
propio resolver entre ejecuciones.

**Probado y descartado en este lote** (medido, no de opinión): extender al resolver el canal de abducción que ya usaba
solo el índice (`ang[3]`, `qz`, tope ±0,35 rad) para abanicar los cuatro dedos. Se aplica (`fan = −0,34` en fusil) pero
el hueco no mejora de forma consistente: escopeta −8 → −1, fusil −3 → −6, francotirador +4 → −5. No entra en el commit.

**Regresión aceptada y medida**: afinar el tubo deja menos superficie tocando la empuñadura y el contador de dedos con
punta a <1 cm de la malla (`fingersR`) baja un dedo en 4 de 9 familias en cadera (pistol 4/4→3/4, smg 4/4→3/4, rifle
1/4→0/4, lmg 3/4→2/4) y sube en francotirador (1/4→2/4). El veredicto del medidor canónico era `FALLA` antes y después
en las 18 filas (hip+ads de 9 familias). **Corrección 17/12 (agente de encuadre, rama `sonnet/vm-encuadre-17-12`):** no es
por `spanR` (el código `okRow` no lee `spanR`), sino por defecto real de agarre: `palmaL` en 18 filas, `dedosR` 10→11,
`dedosL` 8, `palmaR` 7 y `codoL` 4→5; el ruido entre tandas es ±0,9 cm. No tocar el medidor sin lote propio de agarre.

**Encuadre corregido en `sonnet/vm-encuadre-17-12` (`a9f6d48`, sin merge):** la escopeta ya es estable (34,3×35,7–36,1,
`ok:true`, `x0=0,531`); bullpup queda en banda pero con `ok:false`; ADS sin cambios (≤1 px). Tests del área 74/74.

## Pendiente / no cumplido


1. **Escopeta bimodal en cadera (sin arreglar).** Con el mismo código y la misma semilla, 2 de 3 tandas dan 45,4 × 41,7
   (un punto fuera de banda, boca a 0,983) y la tercera 31,5 × 33,3 (dentro). Causa medida en los `flags` del solver:
   gana el candidato **anclado** y ese candidato devuelve `w = 0,455` con `ok:false` — la rejilla anclada no exige el
   borde izquierdo ≥ 0,53 (`vmfit.ts:264`), así que puede pasarse del tope de ancho y aun así preferirse por la regla
   de presencia de `gun.ts` (`ra.w > r.w - 0.015`).
   Intento hecho y **revertido**: preferir el candidato que cae dentro de banda (`enBanda` con `wMin/wMax/hMax` antes
   del desempate). Efecto: escopeta estable en 31,5 % ✓, pero en 2 de 3 tandas la suelta **cruza el centro**
   (x0 = 0,466) y el bullpup sube a 43,6 × 49,8 con el borde derecho en 0,998. Cambia de defecto, no lo quita, y no
   hay tests que lo cubran → no se commit.
   Arreglo propuesto (para otro lote): endurecer el borde de centro **también con ancla** en `vmfit.ts` y exponer
   `x0/x1` en `VmFitResult` para poder comparar candidatos por violación en vez de por presencia; exige rehacer los
   tests de `vmfit.test.ts` (la invariante actual asume que con ancla el centro es blando).
2. **Revólver sin subir la empuñadura.** El delta `hip[1] −0,0925 → −0,03` probado **rompe** la invariante declarada
   en `encuadre51.test.ts` («la empuñadura arranca abajo a la derecha», `y < 0` → daba +0,02) y no mejoraba nada fuera
   del ruido (caja de la mano de apoyo 1,016 → 1,012). Revertido; queda documentado como defecto conocido (6 px fuera
   del cuadro por abajo).
3. **Acercamiento del guardamanos en la hoja**: `vmhoja.mjs` toma la pieza con `role = pump`; en la escopeta común la
   caja salió `null` y el recuadro de detalle usa la caja del arma entera (`shortcut: detalle de guardamanos solo en
   pistola/ametralladora/bullpup/arpón; mejorar resolviendo el role por nombre de malla`).
4. Los PNG **no están en git** (salen a `%TEMP%\vmhoja` y se copian a esta carpeta); el worktree queda sin binarios.
5. **Agarres: dos cosas sin cerrar.** (a) El **índice del francotirador** sigue solapado con la masa de la mano
   (−13 px de hueco tras el aplanado; con 0,66 sería −11 px: no se paga afinar más). (b) El veredicto del medidor
   canónico `gripcheck` sigue siendo `FALLA` en las 18 filas (9 familias × cadera/ADS), arrastrado por `spanR`
   (la mano de empuñadura ocupa 10–25 % del alto en cadera y en ADS la caja se dispara por geometría detrás del plano
   de cámara, 198–40 740 %). Eso es encuadre, no agarre: **no se ha tocado en este lote** porque el encuadre ADS ya
   centra ±1 px y cambiarlo exige el trabajo de `vmfit.ts` descrito en el punto 1.
6. **El aplanado está ajustado a número, no a ojo.** El criterio «dedos legibles» se ha medido como hueco de silueta
   geométrico y valles de luminancia; **ninguna imagen se ha mirado a ojo** (regla del lote) y la diferencia visual
   sobre el fondo oscuro del arma puede ser menor que los píxeles sugieren. Queda para el director con las capturas.

## Verificado por números vs. no visto en juego

**Verificado por números** (sonda de matrices sobre el render real, `vmcheck58/59/60.log` + `vmhand24.log` +
`penetra2.log` + `vmcheck_flat.log` + `vmdedos_flat5.log` + `gripcheck_a1612/flat1612.md`): silueta de cadera en banda
por familia y su ruido, bbox sin cruzar el centro, 0 % de geometría tras la cámara en cadera, desvío de mira ADS ≤ 1 px,
`foreTop` del antebrazo de apoyo, holgura real de los dos solapes de la escopeta, hueco de silueta entre dedos (12 pares
solapados → 1) y contacto palma-empuñadura sin cambio, `tsc --noEmit` limpio y **70/70** en los 7 ficheros del área
(`vmfit`, `vmfit_viewmodel`, `hipframe`, `hipsize`, `encuadre51`, `vmpose`, `arms`). Con el aplanado commiteado la cadera
sigue en banda: 30,9–43,7 × 32,2–49,5 %, borde izquierdo mínimo 0,529 (lmg) y 0 % tras la cámara en las 9 familias.

**No visto en juego** (no lo afirma este lote): que la escopeta *se vea* bien o mal a ojo (su encuadre es bimodal y no
se ha mirado ninguna imagen), **que los dedos se lean a ojo** en las capturas de agarre (el criterio es geométrico: hueco
de silueta en px; la legibilidad real sobre el guante marrón oscuro la decide el director con las 18 imágenes), el
aspecto del revolver con la mano 6 px fuera de cuadro, la legibilidad del armario de
armas y de las transiciones (draw/holster/recarga) con el nuevo encuadre, el comportamiento con otro factor de aspecto
(ultraancho, 4:3) o con la respiración/bobbing reales del jugador en movimiento, y el coste de render del solver de
caja (no medido este lote).

## Capturas de este lote

`capturas\16-12_hoja_cadera.png` (9 tiras 1280×720 con caja del arma, línea de banda y tercio inferior) y una tira por
familia: `16-12_cadera_{pistol,revolver,smg,rifle,lmg,bullpup,shotgun,sniper,harpoon}.png`. Métricas de las cajas en
`capturas\16-12_hoja_metricas.json`; resumen numérico de cadera/ADS en `metricas_vmcheck_despues.json`.

**Antes/después del agarre, una pareja por familia** (`{familia}-antes.png` / `{familia}-despues.png`, 1024×576, sin HUD,
misma cámara y mismo encuadre por familia; lo único que cambia entre tandas es `FINGER_FLAT` en `src/game/arms.ts`).
El resolver de agarre no es determinista, así que el puño puede caer unos grados distinto en cada foto: la comparación
numérica sin ese ruido está en `vmdedos_flat5.log` (A/B dentro de la misma página).

| Familia | ANTES md5 | DESPUÉS md5 | | Familia | ANTES md5 | DESPUÉS md5 |
|---|---|---|---|---|---|---|
| pistol | `630029D8` | `D1AB8857` | | bullpup | `F5287B48` | `C06A7571` |
| revolver | `04691C7A` | `0B8E49BC` | | shotgun | `C21C1EE1` | `5BB519E8` |
| smg | `13E7196E` | `F5FC7B40` | | sniper | `E072A360` | `04141F65` |
| rifle | `782DDA70` | `E4414396` | | harpoon | `E94811BB` | `54EC1E2C` |
| lmg | `83E0A4DB` | `3EFDD7D0` | | | | |

Los logs de la tanda de agarres están en `medidas\`: `vmdedos_flat5.log` (A/B de hueco y valles), `vmagr2_a.log` y
`vmagr2_flat.log` (hueco teórico y solape mano-pieza por mano), `vmcheck_flat.log` (cadera con el aplanado),
`gripcheck_a1612.md` / `gripcheck_flat1612.md` (medidor canónico antes y después) y `tsc_post1612.log` /
`vitest_post1612.log` (70/70 en el árbol commiteado).

## Cómo repetir la medición

```
npx vite --port 5173 --strictPort
node tools/capture/vmcheck.mjs --url [enlace quitado]    # encuadre cadera + ADS por familia
node tools/capture/vmhand.mjs  --url [enlace quitado]    # manos y antebrazos
node tools/capture/penetra.mjs --tipos shotgun --url [enlace quitado]   # intrusión real por mallas
node tools/capture/vmhoja.mjs  --out %TEMP%\vmhoja --url [enlace quitado]  # tiras + hoja
node tools/capture/vmagarre2.mjs --url [enlace quitado] --png %TEMP%\agarre --etiqueta despues  # agarre + capturas
node tools/capture/vmdedos.mjs --url [enlace quitado] --sx 1.282,1,0.85,0.72  # A/B de legibilidad de dedos
node tools/capture/gripcheck.mjs --url [enlace quitado] --out %TEMP%\grip --tag _flat --merge _a1612
```
(Sobre este worktree el vite tuvo que ir en **5217** con `--strictPort`: el 5173 lo ocupa otro worktree de la máquina.)
Todas fijan al jugador (`vel` a cero en cada paso) y arrancan el juego hasta el estado de partida: sin eso, el
balanceo de zancada mueve la caja 2–4 puntos y las armas entraban y salían de banda según el fotograma.
