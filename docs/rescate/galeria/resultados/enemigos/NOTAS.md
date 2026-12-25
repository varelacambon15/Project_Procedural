# Notas del lote de enemigos (16-12)

Capturas de los 35 tipos de enemigo, hoja DESPUÉS/ANTES y secuencias de alerta y carrera.
Rama `sonnet/enemigos-15-12`, arnés `tools/audit/cdp-capture-16-12.mjs` (commit `7b5bbf5`).
**Ninguna imagen fue mirada a ojo**: el control de calidad son sondas de píxeles y datos del motor.

## Archivos

| Archivo | Contenido | Dimensiones | Celdas |
|---|---|---|---|
| `E-modelos-despues.png` | 35 tipos × 3 vistas (frente, 3/4, perfil), HEAD | 1096×14556 | 105 |
| `E-modelos-antes.png` | 35 tipos, vista 3/4, commit `ee3469e` | 380×14556 | 35 |
| `E-alerta-despues.png` | 8 fotogramas × 100 ms (basic, hound), 2 filas de 4 | 1872×1578 | 16 |
| `E-alerta-antes.png` | igual sobre `ee3469e` | 1872×1578 | 16 |
| `E-carrera-despues.png` | 8 fotogramas × 100 ms (hound, spider, roller) | 1872×2334 | 24 |
| `E-carrera-antes.png` | igual sobre `ee3469e` | 1872×2334 | 24 |
| `INDICE-ENEMIGOS.md` | E01–E35 → tipo, vistas, vida real, QA y diferencias medidas | — | — |

Cámara propia a ≥3 m apuntando al 62 % del alto de la caja del enemigo (pecho), recorte a la caja
proyectada con 15 % de margen; fondo liso (mallas del mundo ocultas en runtime, `scene.background`
sólido, sin niebla, sin HUD ni barra de vida). Cada celda se dibuja y se mide en el mismo tick.

## QA por píxeles (VERIFICADO)

- Hoja DESPUÉS: 35 filas, 0 fallos, 105/105 celdas, **0 fuera de umbral**. Brillo medio del enemigo
  51–146 (umbral 50–200) y ocupación vertical 0,62–0,79 (umbral ≥0,60).
- Hoja ANTES: 35 celdas, 0 fallos, brillo 55–118, ocupación 0,62–0,75.
- El fondo medido tras ACES+sRGB sale `[81,90,102]` aunque `scene.background` sea `[21,26,34]`: el
  umbral de detección es dinámico (`max(16, 5 + 2,2·σ)`), no una resta de color plano.

## PASO 4 — la luz cálida detrás del enemigo (con datos)

Los nombres que diste («reaptor, orso, cosmind») **no existen** en el repo: buscados en `src/**/*.ts`
y en los GLB solo aparecen coincidencias parciales («torso», «dorso»). Leección defectuosa de la hoja
antigua. Resuelto con el conjunto de los 35 tipos, que es lo que muestra la hoja:

- La luz es un **`PointLight` estático del decorado**, color `#fff4e6`, **intensidad base = pico = 22**
  y **`oscHz = 0`**: **no conmuta** (ni siquiera una vez por segundo, y mucho menos >3 veces/s).
- Hay **11 luces cálidas por tipo** (8 de `#fff4e6` a lo largo del pasillo, 1 `#ffc58a` de 3 y
  1 `#fff6ea` de 3,4); la de `(-14, 6,5, 8)`/`(14, 6,5, 8)` queda detrás del enemigo con la cámara del
  banco a ~19,5 m, que es la que se ve «fuerte detrás».
- El destello de daño propio del enemigo (`hitGlow`, color blanco) dura **1 fotograma**: pico 0,1 y
  **0 cruces al alza en 1,97 s** (0 Hz). No parpadea.
- Solo dos formas tienen emisivos que oscilan: `roller` (1,41→2,20, **0,5 Hz**) y `pylon`
  (0,88→2,06, **0,5 Hz**). Ninguno supera 3 conmutaciones/s.
- Mismo resultado medido sobre HEAD (`F-damage-after-1612.json`, 6 tipos) y sobre `ee3469e`
  (`F-damage-antes-1612.json`, 35 tipos): el diff `ee3469e..HEAD` no toca luces ni `hitGlow`.
  Es decir: **la luz cálida no es un cambio del lote de enemigos, es el decorado de siempre.**

## Cómo se midieron las secuencias (y dos trampas del arnés)

- **Carrera**: `beginRow` anula `d.chase` para poder encuadrar; la velocidad hay que capturarla **antes**
  de anularlo (el juego la pone en `waves.ts`: `sp = (data.speed[kind] ?? 2,4) · multiplicador`). Sin eso
  la secuencia salía a `v=0` y los 8 fotogramas idénticos.
- **Alerta**: el juego enfría la reacción 6 s (`alertCool`), y el paso de preparación del encuadre ya la
  había agotado → `alertT=0` en todos los fotogramas. El arnés re-arma `alertCool/seenPrev/alertT` en el
  fotograma en que el jugador asoma. Es un apaño **de runtime del harness**, no un cambio del juego.
- **`glitch`**: se auto-oculta ~6 % de los fotogramas; el arnés fuerza `group.visible`/`body.visible`
  al renderizar la celda, si no la hoja ANTES sacaba celdas vacías.

## Diferencias que hay que ver (cifras en el índice)

- Alerta (D3): `alertT` 0 → 0,2 s visible; respingo de cadera 0 → 0,047 m; giro hacia el jugador
  0,7 → 1,57 rad en los primeros 100 ms.
- Carrera (D5): reloj del paso en 0,7 s 3,5 → 8,15 (hound) y 3,5 → 7,48 (spider); zancada máx
  0,6 → 0,78 rad (hound); en el rodante la bola gira 0,9 → 1,6 rad/fotograma con la velocidad real.
  La velocidad final es la misma en ambos (5,6 / 5,0 / 6,5 m/s): lo que cambió es la animación, no la física.

## Pendiente de tu ojo (NO visto)

- Que el respingo de alerta se lea a 3 m sin HUD (los números dicen que existe; si lo ves pobre, se sube).
- Que la hoja DESPUÉS se vea mejor que la ANTES en 3/4 (las siluetas GLB son las mismas; el cambio es de ciclo).
- En `carrera` el ANTES ya mostraba aceleración de `speedNow`: si esperabas ver «de parado a máximo» solo
  en el DESPUÉS, no es así — lo que diferencia los dos es la cadencia y la amplitud de la zancada.

## Hallazgo sobre los servidores (importante para lotes futuros)

`:5211` no sirve esta rama: es un **servidor vite del worktree `ee3469e`**. La primera pasada de la hoja
DESPUÉS de esta sesión salió de ahí y **no era válida**; se regeneró contra un vite propio en `:5213`
(`vite.capturas-16-12.config.ts`, caché aparte porque `node_modules` es una junction compartida).
Consecuencia: **las capturas del 15-12 hechas contra `:5211` y etiquetadas «después» conviene repetirlas.**

Atajos conscientes (`shortcut`): el re-armado de alerta y el `visible=true` forzado son del arnés
(límite: miden la reacción aislada, no su encadenado natural en oleada; mejorarlo con un barrido de
cámara que gane visión de forma orgánica). `src/` no se modificó: `git status --porcelain -- src` vacío
al terminar; los PNG no están en git y los JSON de manifiesto quedan sin commitear a propósito.

## Encargo 16-12 (presentación de los humanoides): PASO 0–3 hechos, PASO 4 pendiente

Rama `sonnet/enemigos-15-12`, tres commits: `5bc6421` (peana), `407c2ba` (pose A) y `15a558d` (arma).

- **Peana (a): no hay peana que quitar.** Los nueve GLB humanoides solo tienen nodos `mov_*`, `pelvis`
  y `pieza_*`; lo que apoya en el suelo es la **suela de la bota**, parte de `mov_espinilla_*`, que nace
  en y = 0,000. Quitarla dejaría al personaje sin pies, así que el arreglo es de informe, no de modelo.
  El test (`tests/peana1612.test.ts`) vela por el patrón (nodo ancho y fino en el suelo) y por la suela.
- **Pose A (b): cerrada en código.** `humanoidBasePose()` (nuevo en `enemymodels.ts`, se aplica al
  cargar el GLB antes de capturar el `rest`) baja el hombro a ~5° de la vertical y adelanta el codo
  10°, sumando rotaciones: la animación, el apuntado y el ragdoll siguen funcionando encima.
  Apertura medida 9,0°→5,7° (soldados), 13,8°→5,4° (berserker), 11,2°→6,1° (granadero); 0 vértices de
  la mano dentro del torso y holgura 14–23 cm (`tests/pose1612.test.ts`).
- **Armas (c): del generador del proyecto, rareza común.** 17 tipos luchadores empuñan arma ensamblada
  y anclada por `handles.grip` al hueso de la mano derecha (0,00 cm de error, cañón al frente); el
  médico va sin arma con el puño cerrado; luces y láser del spec anulados: 0 luces dinámicas nuevas
  (`tests/arma1612.test.ts`). Suite dirigido: 15/15 en verde, `npx tsc --noEmit` limpio.
- **Hoja DESPUÉS de pose y arma: `E-humanoides-despues-pose.png`** (fuera de git), 1096×7518,
  **solo humanoides: 18 filas (E01–E08, E22, E23, E25, E28, E30–E35) × 3 vistas** (frente, 3/4,
  perfil), misma cámara y celda (348×372) que la hoja de los 35. Capturada contra el vite propio en
  `:5213` con `--noco --filetag hum` (commit de arnés `c717d0f`). QA interno del arnés 54/54 y QA
  externo (`tools/audit/qa-hum-16-12.ps1`, celda a celda contra `E-modelos-despues.png`):

  | tipo | brillo (0–255) | sd mín | MAD mín vs antes | tipo | brillo | sd mín | MAD mín |
  |---|---|---|---|---|---|---|---|
  | E01 small | 82,0–83,0 | 22,1 | 4,9 | E23 butcher | 80,4–81,7 | 27,0 | 5,7 |
  | E02 basic | 80,6–81,5 | 22,8 | 6,4 | E25 polymorph | 80,7–82,8 | 23,3 | 2,4 |
  | E03 large | 82,0–84,6 | 16,4 | 13,5 | E28 mirror | 81,5–82,7 | 23,8 | 2,6 |
  | E04 sturdy | 81,2–83,5 | 17,9 | 12,3 | E30 guardian | 84,2–94,7 | 22,8 | 7,5 |
  | E05 elite | 81,9–83,8 | 18,1 | 9,4 | E31 gunner | 81,9–84,2 | 17,4 | 3,9 |
  | E06 boss | 81,8–83,2 | 21,6 | 13,6 | E32 sniper | 81,4–84,7 | 17,5 | 3,5 |
  | E07 caster | 83,1–83,9 | 21,5 | 6,4 | E33 medic | 93,9–97,5 | 28,6 | 9,7 |
  | E08 warden | 80,9–83,5 | 21,1 | 13,3 | E34 commander | 82,8–84,1 | 27,2 | 17,4 |
  | E22 carrion | 82,2–82,8 | 25,3 | 8,2 | E35 glitch | 82,4–83,6 | 27,9 | 3,1 |

  Ninguna celda vacía ni negra (brillo ≥ 80,4, sd ≥ 16,4) y **las 54 superan el umbral MAD > 2**
  frente a la hoja anterior: la pose y el arma se aplican. MAD bajos (E25, E28, E35, E31/E32) son
  los cuya pose base ya caía cerca del cuerpo (invocador 7,4°→4,3°): el cambio visible es el arma.
  Lo que cambió por tipo: peana = ninguna, la suela del GLB intacta; brazos cerrados ~5° con codo
  adelantado (medida numérica en los commits 2); arma del generador en la mano derecha de los 17
  luchadores (E33 médico sin arma, puño cerrado). Sin luces nuevas ni cambios de vida/estados.
- **No verificado con el ojo**: el aspecto final de la hoja es del director (esta sesión no abre
  imágenes). Las cifras de QA dicen que todas las celdas tienen enemigo visible y distinto del antes;
  si al verla algún arma se lee mal (p. ej. E25/E28, MAD bajo), se retoca el anclaje sin tocar la pose.
- Nota de la caída: el PC remoto se apagó a media sesión (entre el commit 3 y la captura); al volver,
  el vite de `:5213` seguía sirviendo el worktree correcto y la captura se hizo sin tocar `src/`.

## Pase 2 del 16/12 (tardes): silueta propia por tipo y acabado de materiales

Objetivo: que a 10 m cada uno de los 18 humanoides se lea distinto y menos "de juguete". Commits:
`b2a9655` (silueta), `562db42` (acabado), `3507503` (arnés: sonda de coste y vite sin watcher).
Suite dirigido: `peana/pose/arma/silueta1612/cortes/acabado1612` 22/22 y `npx tsc --noEmit` limpio.

- **Qué se pintaba (PASO 1, informe):** cada GLB trae 5 materiales (`mat_traje`, `mat_chaleco`,
  `mat_oscuro`, `mat_acento`, `mat_visor`) **sin ninguna textura** (ni mapas ni COLOR_0), metal 0,2–0,75
  y rough 0,15–0,45; 3.287–3.823 triángulos y 47–74 primitivas por GLB. `Dummy.tintMaterial` ya teñía
  por tipo pero no tocaba rugosidad: de ahí el plástico uniforme. Los 18 tipos salían de 9 GLB
  compartidos y los cuatro soldados tenían ratio hombros/altura 0,36–0,37 (indistinguibles de lejos).
- **Silueta (`b2a9655`):** tabla `HUMANOID_SILUETA` por tipo aplicada al instanciar, **solo `scale` de
  los huesos `mov_*` en su marco local** (pivotes y `rest` intactos: alerta, carrera y ataque no se
  enteran) más equipo (placas, mochilas, capillas) en mallas fusionadas con la zona de su hueso:
  12–48 triángulos por tipo, **0 llamadas de dibujo extra** y las zonas de impacto sin cambiar
  (el impacto se resuelve por centro de hitbox más cercano). Ratios medidos hombros/altura:
  0,306 polymorph · 0,318 small · 0,331 sniper · 0,340 glitch · 0,374 basic · 0,390 mirror ·
  0,411 sturdy · 0,412 gunner · 0,419 medic · 0,441 guardian · 0,467 carrion · 0,470 large ·
  0,501 elite · 0,508 commander · 0,522 butcher · 0,561 boss · 0,761 warden (alturas 1,75–2,20 m).
  Rasgos: E01 casco grande y bajo; E03 +24 % hombros; E04 torso grueso de frente; E05 hombrera
  asimétrica + cresta y visor naranja/rojo (antes rosa, compartido con élite genérico); E06 antenas,
  E08 hombreras anchas y E23 mandobles frontales (tres pesados distintos); E22/E25/E28/E30–E35 con
  bulto propio; los jefes humanoides (E06, E08, E22, E23, E25) con escala y rasgo distintos entre sí.
  Los jefes no humanoides del índice (E24, E26, E27, E29) no son de los 18 GLB humanoides: intocados. Test `silueta1612`: los 16 pares que
  comparten GLB quedan distinguibles (≥4 % en ratio o volumen) y 15 tipos con ratio distinto del básico.
- **Acabado (`562db42`):** sin texturas descargadas ni AO horneado — dos `DataTexture` procedurales
  deterministas y **cacheadas a nivel de módulo** (tela 256², metal 128²; 320 KB crudos fijos para
  los 18 tipos, no por enemigo) con sRGB, mipmaps y anisotropía 8; van como `map` del material
  fundido y del visor (la fusión por vértice ahora **conserva la UV**). Horquilla PBR por ranura:
  metal 0,34–0,55 y rough 0,45–0,62 (antes 0,2–0,75 / 0,15–0,45). El visor mantiene su emissive fijo,
  sin bloom nuevo ni luces dinámicas. Materiales por enemigo: sin cambio; `tintMaterial` sigue pintando.
- **Escudo del guardián (corregido en rama `sonnet/escudo-guardian-16-12`, worktree `C:/Github/PP-escudo`):**
  la losa blanca lisa de E30 salía de `robotPlate` sin textura en `dummies.ts`.
  - `0f179b6`: la placa usa el helper `escudoAcento()` (`mat_acento` del tipo, rough 0,46, metal 0,55,
    `map` de `texturaAcabado("metal")` cacheada; sirve a la ruta GLB y a la procedural).
  - `3b83b58`: en la ruta GLB la placa ya no cuelga de `mov_antebrazo_izq` (allí el giro del brazo la dejaba
    tumbada como una tabla) sino de `m.root`, en vertical delante del torso: `(-0.05, 1.3, 0.42)`, mismas
    coordenadas que la ruta procedural; sin rotación. Zona `shield`, hitbox y `strip` intactos.
  - Verificado: `tsc --noEmit` limpio y 21 tests (6 archivos: `acabado1612`, `silueta1612`, `peana1612`,
    `pose1612`, `soldados72`, `arma1612`) OK. Captura `E30-guardian-escudo-fix.png` (arnés de enemigos,
    1 tipo × 3 vistas, QA 3/3): placa vertical delante del torso, tinte azul con patrón de metal visible y
    tira naranja. Cierra el cuerpo del guardián de frente (es un escudo grande). Sin merge ni push.
- **Coste medido antes→después (sonda `--probe`, `P-coste-p3c/p3d2.json` en el repo):** en los 18
  tipos idénticos mallas (19–121), materiales (3–10), llamadas de dibujo del enemigo (20–122) y
  triángulos; únicas diferencias: +2 mallas con `map` y +2 texturas +2 programas en GPU (fijos).
  La sonda mide las llamadas por resta (escena con/sin el dummy) y elige el estado completo tras
  varias pasadas: el arma del generador llega asíncrona y había filas sorprendidas a medio montar.
- **Hoja `E-humanoides-v2.png`** (fuera de git), misma cámara y celdas que `E-humanoides-despues-pose.png`,
  18×3 vistas, contra el vite propio en `:5213` con `--sec after --noco --filetag v2` (arnés `3507503`).
  QA interno del arnés 54/54; QA externo (`tools/audit/qa-hum-v2-16-12.ps1`, celda a celda contra la
  hoja de pose): **54/54 celdas** con brillo ≥ 80,0, sd ≥ 16,1 y **MAD > 2 en los 18 tipos**
  (mínimos por tipo: 2,58 sniper · 3,69 gunner · 4,09 basic · 4,59 mirror · 5,18 large · 5,4 elite ·
  5,78 boss · 6,25 sturdy · 6,86 guardian · 7,56 warden · 7,64 small · 7,69 caster · 8,14 commander ·
  8,45 carrion · 9,28 butcher · 9,43 polymorph · 9,48 medic · 13,56 glitch). El MAD frente a la hoja de
  pose mide "ha cambiado", no "se ve bien": lo visual lo juzga el director (esta sesión no abre imágenes).
- Atajos conscientes (`shortcut`): la textura del cuerpo fundido es la de tela también para las piezas
  metálicas fundidas (una sola instancia compartida; si se quisiera por ranura, hacer el `map` por
  atributo en el shader del `VertexPbrMaterial`); y no se han fusionado las mallas del GLB por
  (nodo, material) — la sonda muestra que la mayor parte de las llamadas del cuerpo ya van fundidas.
