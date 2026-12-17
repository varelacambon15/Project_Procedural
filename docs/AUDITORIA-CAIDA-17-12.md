# Auditoría: caída y movimiento de enemigos (17/12/2026)

Rama `sonnet/caida-grandes-17-12` · worktree `C:/Github/PP-caida-17-12` · base `ee3469e` (`sonnet/pruebas`).
Alcance: código, parsers de GLB y tests; sin abrir imágenes ni navegador. No se ha tocado `src/game/arms.ts`, `src/game/dummies.ts` ni `generator.ts`.

## 1. Resumen y recomendación

- **Humanoides (incluidos grandes y jefes)**: con la física encendida (por defecto) mueren y pasan a **ragdoll Rapier real** (`physworld.ts`). La caída procedural rígida (`deathTilt`) solo actúa como respaldo cuando la física está apagada, el ragdoll está desactivado para ese cadáver (`noRagdoll`: fuego, electrocución, desintegración, corte que pierde el torso), se alcanza el tope de ragdolls o el enemigo es un robot.
- **Robots grandes de suelo (`mech`)**: ya caen hacia atrás desde el commit `92274ca` (13/12, ancestro de `ee3469e`): inclinación de 1,48 rad en 0,85 s, rebote al 85 % y 1 s tumbado antes de desintegrarse. Sigue siendo una caída rígida de cuerpo entero, sin pose de articulaciones.
- **Los otros robots** (`gunroller`, `hound`, etc.) no pasan a ragdoll ni vuelcan: como mucho inclinan 0,5 rad (~29°) si el golpe pasó por `react()`.
- **Movimiento de los grandes**: los humanoides actuales son GLB segmentados (`mov_*`, sin esqueleto ni clips) con animación procedural compartida y escalada por `kind.scale`; el mech mueve piernas/torso/brazos por código. No hay `AnimationMixer` para enemigos.
- **Los 3 candidatos no son integrables como cambio acotado**: son mallas con esqueleto (`skin`) y **un único clip** (Motion / motion / Alert), sin locomoción, ataque ni caída/muerte; no usan el rig `mov_*` del que dependen animación, ragdoll, cortes y desmembramiento; dos son enormes para oleadas (26–48 MB y 51–93 k triángulos) y uno tiene licencia **CC-BY-NC-4.0** (no comercial).
- **Recomendación**: no cambiar la arquitectura todavía. Decidir un piloto con esqueleto (preferentemente el soldado azul: 2 MB, 10 k triángulos, CC-BY-4.0) con autoría de clips nueva en Blender y adaptador de rig; descartar o posponer el mecha warrior salvo que el uso no comercial sea aceptable o se obtenga permiso. Como mejora acotada alternativa sin candidatos (S) cabría añadir una pose de desplome a los `mov_*`/mech en la caída procedural sin ragdoll, pero no resolvería el movimiento de personaje.

## 2. Estado actual de muerte y caída

| Grupo | Tipos | Con física ON | Respaldo sin ragdoll |
|---|---|---|---|
| Humanoides normales y grandes no jefes | `small`, `basic`, `large` (×1,4), `sturdy`, `elite`, `guardian` (×1,25), `caster`, `gunner`, `sniper`, `medic`, `commander`, `glitch`, `mirror` | Ragdoll Rapier; vida 5,2 s; el fundido empieza a los 4,25 s (`late = 3,4`) | `deathTilt` hasta 1,42 rad (~81°) en 0,62 s, con rebote al 85 %; empuje por `deathV` |
| Jefes humanoides | `boss` (×1,7), `warden` (×2,0), `carrion` (×2,4), `butcher` (×2,0), `polymorph` | Igual que humanoides | `heavy`: 1,48 rad (~85°) en 0,85 s; `late = 1` s tumbado antes de fundirse |
| `mech` (jefe robot de suelo, ×1,25 sobre 2,62 m) | `mech` | No hay ragdoll (`ragdollParts()` devuelve `null` si `kind.shape`): cae con `deathTilt` `heavy` a 1,48 rad en 0,85 s y queda tumbado con `late = 1` | Es el mismo camino; no mueve articulaciones al morir (`animModel` solo corre con `alive`) |
| Otros robots | `drone`, `repairer`, `sentinel`, `bomber` (voladores); `spider`, `roller`, `swarmling`, `hound`, `gunroller`, `turret`, `pylon`, `core`, `coremod` | Sin ragdoll; `topples` es falso salvo para `mech`: si `react()` dejó `deathTilt`, inclinan como mucho 0,5 rad (~29°). `gunroller`/`hound` no vuelcan | Mismo camino; en muertes que no pasan por `react()` (p. ej. fuego directo) `deathTilt` puede quedar a 0 y no inclinarse |

Puntos de código (base `ee3469e`):

- `src/game/dummies.ts:254`: `react()` fija `deathDir`, `deathV` y `deathTilt = 0,01` al morir.
- `src/game/dummies.ts:589-596`: `push()` guarda `launch` para el ragdoll; `launch` se consume en `physworld.ts:161`.
- `src/game/dummies.ts:607-649`: `ragdollParts()`; devuelve `null` con `kind.shape` o `noRagdoll`. Para humanoides GLB usa los nodos `mov_*` y `hingeAxis` Z.
- `src/game/dummies.ts:402,406,497,562`: `noRagdoll` en fuego, electrocución (`stiffDeath`), `derezz()` y corte que deja el torso fuera.
- `src/game/physworld.ts:147-171`: creación de `Ragdoll`, tope `maxRags`, empuje inicial y retirada a los 5,2 s o al desaparecer.
- `src/game/dummies.ts:1675-1683`: caída procedural: `topples = !kind.shape || shape === "mech"`; `heavy = topples && (boss || shape)`; duración 0,85 s (`heavy`) o 0,62 s; ángulo 1,48 rad (`topples && heavy`), 1,42 rad (`topples` normal) o 0,5 rad; rebote al 85 %.
- `src/game/dummies.ts:1684-1692`: inclinación aplicada a `body.rotation.x/z` y desplazamiento a `body.position`; `dummies.ts:1682` solo flexiona `this.legs` (piernas procedurales), no los nodos `mov_*` del GLB.
- `src/game/dummies.ts:1696-1707`: fundido/desintegración; `late = ragdolled ? 3,4 : heavy ? 1 : 0` (línea 1701); reinicio al reaparecer (1707).
- `src/game/dummies.ts:1620`: `animModel` solo se llama con `alive`, así que el rig `mov_*` se queda congelado en la última pose durante la caída procedural.
- `92274ca` (13/12): añadió `topples`/`heavy` para `mech`, 0,85 s/1,48 rad y `late = 1`; verificado como ancestro de `ee3469e`.

Movimiento actual:

- `src/game/dummies.ts:1070-1177`: `animHumanoid()` mueve `mov_muslo_*`, `mov_espinilla_*`, `mov_brazo_*`, `mov_antebrazo_*` y `mov_cabeza` por código; la zancada usa la misma amplitud para todos los tipos (la escala la pone `kind.scale`). Amagos, golpes, cojera, golpe encajado e ingravidez también son procedurales.
- `src/game/dummies.ts:1022-1034`: animación procedural del `mech` (piernas alternas, torso que apunta, retroceso del brazo).
- `src/game/dummies.ts:834-865`: `fuseSegments()` funde mallas por segmento `mov_*` y por materiales `mat_*`; `src/game/enemymodels.ts:98-124` (`wrap`) monta el rig `mov_*`, gira el GLB de +X a +Z y anida antebrazos/espinillas.
- Assets actuales (`assets/enemigos/`): humanoides de 1,75–2,20 m, ~3,9 k triángulos, 211–272 KB, 11–17 nodos, **0 skins y 0 animaciones**; el resto de enemigos, 58–272 KB y 1,1–5,9 k triángulos, sin skins ni animaciones. En `src/` no hay `AnimationMixer` para enemigos (solo `SkinnedMesh` en brazos FPS y `deathfx.ts`).

## 3. Evaluación de los 3 candidatos

Metadatos leídos del chunk JSON de cada GLB en `Aportes propios/Animaciones y fotos de inspiracion/Diseños/`:

| Candidato | Tamaño | Triángulos / vértices | Nodos / skin | Animaciones | Mallas / materiales / imágenes | Caja (accesorios, sin normalizar) | Licencia (`asset.extras`) |
|---|---:|---:|---|---|---|---|---|
| `bot_mecha_warrior_3d_by_oscar_creativo.glb` | 48.631 KB (47,3 MiB) | 50.658 / 99.555 | 198 / 1 skin de 74 huesos | 1: `Motion`, 15,17 s, 305 canales | 16 / 16 / 57 imágenes (35,5 MB) | [-124,5,-32,2,0] … [124,3,39,6,191,5] | **CC-BY-NC-4.0** (no comercial + atribución) |
| `free_character_bot_blast_r-325_by_oscar_creativo.glb` | 26.656 KB (25,9 MiB) | 92.776 / 55.497 | 165 / 1 skin de 72 huesos | 1: `motion`, 24,98 s, 289 canales | 6 / 6 / 23 imágenes (12,9 MB) | [-64,0,-25,6,0] … [64,0,27,2,184,6] | CC-BY-4.0 (atribución) |
| `futuristic_blue_soldier_armored_sci-fi_character.glb` | 2.106 KB (2,0 MiB) | 10.000 / 8.323 | 34 / 1 skin de 25 huesos | 1: `Armature\|Armature\|Alert\|baselayer`, 4,00 s, 71 canales | 1 / 1 / 1 PNG (1,4 MB) | [-40,3,0,-22,0] … [40,3,170,0,22,0] | CC-BY-4.0 (atribución) |

Notas por candidato:

1. **Bot mecha warrior**: escala de FBX/escena sin normalizar (coordenadas en cm y eje Z hacia arriba; el `wrap` actual asume +X al frente y metros), 57 texturas incrustadas y 50 k triángulos. El único clip `Motion` no es una caída; habría que comprobar en Blender si sirve de idle y autorizar el resto. La licencia **CC-BY-NC-4.0** impide uso comercial sin permiso: decisión del usuario. Solo tendría sentido como jefe único muy optimizado, no como enemigo de oleada.
2. **Bot blast R-325**: 92,8 k triángulos y 26 MB lo descartan para oleadas; como jefe requeriría decimación fuerte, compresión de texturas y comprobar el clip `motion` (24,98 s). Licencia CC-BY-4.0 compatible con atribución.
3. **Soldado azul acorazado**: el más viable (2 MB, 10 k triángulos, 1 material/textura, 25 huesos, CC-BY-4.0), pero **una sola malla `SkinnedMesh`** y un único clip `Alert` de 4 s. No trae andar/correr, ataque, impacto ni caída/muerte; y al ser una sola malla no se puede trocear por `mov_*` para el desmembramiento/cortes actuales sin partir la geometría o cambiar el enfoque. La escala también pide normalizar (170 cm en el accesorio, eje Z arriba).

## 4. Por qué integrarlos no es un cambio acotado

1. **Rig incompatible**: el juego espera nodos `mov_cabeza`, `mov_brazo_*`, `mov_antebrazo_*`, `mov_muslo_*`, `mov_espinilla_*`, `pelvis` y `mov_torso` (`enemymodels.ts:98-124`, `dummies.ts:607-649,1070-1177`). Los candidatos usan sus propios huesos (`RL_BoneRoot`/`spine_01`, `CC_Base_Hip`/`Thigh`/`Calf`, `Hips`/`Spine`/`LeftArm`…) y `SkinnedMesh`. Hace falta un mapa semántico hueso→segmento y adaptar también `humanoidZoneOf`, `segOf`, `sever`/`slice`, `ragdollParts` y la oclusión de piezas.
2. **Sin clips de juego**: los tres traen un único clip (idle/movimiento/alert). Falta autorizar o retargetear en Blender: idle, andar/correr, amago y golpe, impacto/tambaleo, caída/muerte y (si no hay ragdoll) levantarse. Es trabajo de animación nuevo, no solo de código. Además no hay `AnimationMixer` ni máquina de estados de animación en enemigos; el ritmo de ataque/amago actual está cableado a `attackT`/`windT` en `dummies.ts`.
3. **Ragdoll**: `Ragdoll` (`ragdoll.ts`) usa `HumanoidParts` (torso, cabeza, pares brazo-antebrazo y muslo-espinilla, `hingeAxis`, `isSevered`). Con una sola malla con esqueleto, ocultar un hueso no oculta una pieza ni permite el ragdoll por segmentos actual; habría que mapear huesos a cuerpos rígidos y ocultar la malla skinned, o sustituir el ragdoll por un clip de caída, o partir el modelo en mallas por segmento. Esa decisión afecta también a la desintegración durante 4–5 s y a los ragdolls múltiples (tope `maxRags`).
4. **Cortes y desmembramiento (LISTA 5)**: `fuseSegments()` y `sever()` asumen mallas separadas por `mov_*` y materiales `mat_traje`/`mat_chaleco`/`mat_oscuro`/`mat_acento`/`mat_visor` para fundir y colorear por tipo (`tintMaterial`, `HUMANOID_TINT`). El soldado azul tiene 1 malla y 1 material: se perderían la paleta por enemigo, el visor emisivo, los trozos que salen volando y el corte por plano por pieza. `slice()` además raycastea y recorta mallas individuales.
5. **Rendimiento y carga**: `preloadEnemyModels()` precarga todos los GLB al arrancar; 48 MB y 57 texturas no son asumibles en web/móvil ni con decenas de enemigos con sombra. Los actuales pesan 0,06–0,27 MB y ~1–6 k triángulos. Habría que decimar, comprimir texturas (KTX2/Draco), atlas y medir con 50 dormidos / 16 ragdolls (`LISTA_PENDIENTES.md` punto 7).
6. **Licencias**: los tres son CC-BY (atribución visible en créditos/README y quizá en el ejecutable); el mecha warrior es CC-BY-NC-4.0 (restricción no comercial). Los datos de autoría están en `asset.extras.author`/`source` de cada GLB. Decisión del usuario antes de publicar.

## 5. Propuesta por tandas

| Tanda | Esfuerzo | Contenido | Criterio de cierre |
|---|---|---|---|
| 0. Decisión | S | Elegir piloto (recomendado: soldado azul) y confirmar si el uso no comercial del mecha warrior es aceptable; definir créditos de atribución | Decisión escrita del usuario |
| 1. Assets y clips | M | Normalizar escala/orientación/pivote; decimar a ~8–10 k triángulos (jefes hasta ~20 k), comprimir texturas; autorizar en Blender clips idle, andar/correr, amago/ataque, impacto, caída/muerte (y levantarse si aplica); exportar GLB a `assets/enemigos/`; mantener los GLB segmentados como respaldo | GLB validado por parser tipo `tests/soldados72.test.ts`; clips y duración documentados |
| 2. Adaptador de rig y animación | M | Mapa semántico hueso→segmento en `enemymodels.ts`; `AnimationMixer` + máquina de estados enlazada a `attackT`/`windT`/`moving`; mantener el camino procedural para el resto de tipos | Tests puros de selección/trancisiones de clip y del mapa de huesos; `tsc` y tests existentes verdes |
| 3. Muerte, ragdoll y gore | M-L | Elegir por tipo: clip de caída + ragdoll de huesos o segmentos partidos; adaptar `ragdollParts`, `isSevered`, `segOf`, `slice`, `fuseSegments` y `tintMaterial`; conservar `deathCut` (cabeza/explosión/fuego/eléctrico) | Tests de ragdoll, cortes, física y caída; sin atravesar suelo ni piezas huérfanas |
| 4. Rendimiento e integración | M | Presupuesto de precarga/memoria, sombras, móvil con 50 enemigos; asignar el candidato a tipos/jefes concretos; créditos; pruebas en juego y capturas | Medición de rendimiento y visto bueno de QA/usuario |

Estimación: piloto de un candidato con clips, adaptador, muerte/gore y rendimiento = **L** (varias tandas); sustituir todos los humanoides y jefes = **XL**. Para el mech warrior, solo como jefe único tras optimizar; el R-325, solo como jefe tras decimación fuerte.

## 6. Evidencia ejecutada

- Worktree aislado con sparse-checkout (`src`, `tests`; `node_modules` por junction).
- `npx tsc --noEmit` → salida 0.
- `npx vitest run tests/cortes.test.ts tests/ragdoll.test.ts tests/physics.test.ts tests/waves.test.ts tests/enemyai.test.ts tests/deathtimeline.test.ts tests/anim.test.ts --minWorkers=1 --maxWorkers=2` → **7 archivos, 41 tests pasados** (cortes 4, ragdoll 5, physics 6, waves 1, enemyai 11, deathtimeline 4, anim 10).
- No se modificó código de producción; no se tocaron `arms.ts`, `dummies.ts` ni `generator.ts`.
- No existe test específico de ángulos/tiempos de caída de enemigos (solo `ragdoll.test.ts` de física, `deathtimeline.test.ts` de la mano FPS y `cortes.test.ts` de piezas). Si se aprueba la mejora acotada alternativa o el piloto, habrá que añadirlos.

## 7. Decisión que se pide al usuario

1. ¿Piloto con esqueleto sí/no y con cuál candidato? Recomendación: soldado azul (CC-BY-4.0, 2 MB, 10 k triángulos) para un tipo o jefe; R-325 solo como jefe optimizado; mecha warrior solo con permiso/licencia compatible. Confirmar que se acepta autoría de clips en Blender.
2. ¿Se mantiene el ragdoll Rapier para humanoides y solo se añade clip de caída a quien no lo use (`mech`, física apagada, `noRagdoll`) o se quiere animación completa de locomoción/ataque/cadera?
3. ¿Dónde se acreditan las licencias CC-BY (créditos del juego, README, ejecutable)?
4. ¿Se autoriza mientras tanto la mejora acotada (S) de pose de desplome en la caída procedural de `mech` y humanoides sin ragdoll, con test de ángulos/tiempos?
