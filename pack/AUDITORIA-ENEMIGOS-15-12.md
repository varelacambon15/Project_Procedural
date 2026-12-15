# Auditoría de enemigos — FPS Procedural

**Rama:** `sonnet/enemigos-15-12` · **Base:** `ee3469e` · **Fecha:** 15-12-2026
**Alcance:** medir y documentar. **No se ha modificado lógica de juego ni arte.**

## 0. Método y evidencia

- Origen: copia de trabajo del repo en `C:\Github\PP-enemigos` (checkout aislado; no se toca el principal).
- Fuente autoritativa = el **código**, no `data/waves.json` ni los docs de diseño. Cuando un dato de
  tabla coincidía con el código se cita `archivo:línea`.
- Herramientas de medición usadas:
  - `tsc --noEmit -p tsconfig.json` → **0 errores** (repo íntegro, compila).
  - Servidor `vite --port 5211` levantado desde el worktree; página arranca y expone `window.__game`.
  - Driver CDP propio `tools/audit/cdp-capture-15-12.mjs` (headless Chromium/Playwright ya instalado):
    congela el reloj, aísla un enemigo con `waves.stop()` + `waves.spawnAt(kind,pos)`, lo encuadra con la
    cámara del jugador y captura 1280×720. Manifiesto en `capturas/enemigos/manifiesto-captura.json`.
  - Conteo de triángulos/texturas por GLB: script `tri.mjs` que parsea los chunks JSON de cada `.glb`
    (accessors POSITION / indices, `images`, `textures`). Valores exactos en §3.

**Reglas duras del proyecto verificadas contra el código:** sin cel shading, sin luces dinámicas nuevas,
sin escudos de energía (los tipos con `shield` son físicos cuerpo-a-cuerpo), hit-stop solo cuerpo a cuerpo,
audio procedural, sin assets copiados (todo GLB es propio del repo). Ninguna de ellas se ha roto por este
trabajo (solo lectura).

---

## 1. Tabla por tipo (35 tipos — `game/dummies.ts` `KINDS`)

**Vida real en juego:** los tipos **normales** se escalan ×0.8 al instanciarse
(`ENEMY_HEALTH_SCALE=0.8` en `dummies.ts:38`, aplicado en `dummies.ts:654-655`; el `maxHp` real es la suma
de `layers` en `dummies.ts:292`). Los tipos con `boss:true` **no** se escalan. “Vida real” = valor efectivo
para un enemigo suelto en oleada; otros multiplicadores (nivel del jugador, modificador de oleada) se citan
en §4.

Velocidad = `chase.speed` efectiva en `data/waves.json` / `waves.ts`. “Distancia” = `attackRange` o
`ranged.range`. Daño = por golpe de ese tipo. **Elemento** según el `onAttack` de `waves.ts:186-209`:
`melee` (cuerpo a cuerpo), `orb` (proyectil de energía), `explosive` (estallido), `ballistic` (bala rápida).

| Tipo | Rol | Vida base | **Vida real** | Nivel | Escala | Daño | Vel m/s | Alcance | Elemento | Comportamiento | Dónde aparece | Jefe |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| small | explorador ligero | 150 | **120** | 8 | 0.72 | 6 | 3.2 | 1.6 melee | melee | rápido, cuerpo a cuerpo | raidgen `roomEnemies` (x<0.2), waves.json, polígono | no |
| basic | infante | 300 | **240** | 10 | 1.0 | 9 | 2.4 | 1.6 melee | melee | estándar melee | roomEnemies (x<0.38), waves.json, defensa, polígono | no |
| large | pesado cuerpo a cuerpo | 1600 | **1280** | 14 | 1.4 | 18 | 1.6 | 1.6 melee | melee | lento, tanque | roomEnemies (x<0.96+late), waves.json, defensa | no |
| sturdy | pesado blindado | 750 | **600** | 12 | 1.04 | 12 | 2.2 | 1.6 melee | melee | tanque ligero | roomEnemies (x<0.89), waves.json, defensa, shaft | no |
| elite | élite genérico | 1400 | **1120** | 15 | 1.08 | 14 | 2.6 | 1.6 melee | melee | melee duro; **semilla de variantes de élite** | roomEnemies (resto), sustituido por elitevariants | no |
| boss | mini-jefe melee | 7000 | **7000** | 20 | 1.7 | 20 | 1.8 | melee | melee | barra siempre (`alwaysBar`) | polígono/demo, `waves.ts` boss | sí |
| caster | lanzador de orbes | 420 | **336** | 12 | 0.95 | 10 | 2.0 | 17 rango | orb | proyectil de energía, `needsLos` | waves.json, roomEnemies (x<0.84), defensa, PERCHERS | no |
| warden | jefe de oleada | 9000 | **9000** | 25 | 2.0 | 28 | 1.5 | 2.4 (volley) | orb | melee+volley cada 3.5 s, sin LOS | oleada 5 de waves.json, shaft (piso 10), campaign boss por defecto | sí |
| drone | zángano volador | 260 | **208** | 11 | 1.0 | 8 | 3.4 | 13 rango | orb | vuela, orbes, `needsLos` | roomEnemies (x<0.48), defensa, raid adds, swarm | no |
| spider | araña saltarina | 380 | **304** | 12 | 1.0 | 12 | 5.0 | melee + pounce | melee | embiste/pierde (`pounceT`) | roomEnemies (x<0.56), defensa, raid adds | no |
| roller | rodante suicida | 120 | **96** | 9 | 1.0 | 30 | 6.5 | 1.4 contacto | explosive | **explota al tocar** (`onSelfDestruct`) | roomEnemies (x<0.63), defensa, swarm | no |
| turret | torreta fija | 600 | **480** | 12 | 1.0 | 7 | 0 | 70 rango | orb | fija, disparo rápido, no se mueve | roomEnemies (x<0.68), PERCHERS | no |
| hound | sabueso veloz | 340 | **272** | 12 | 1.0 | 10 | 5.6 | melee | melee | el más rápido; variante de élite “fast” | elitevariants, defensa | no |
| repairer | reparador volador | 240 | **192** | 12 | 1.0 (fly 2.4) | 4 | 3.0 | 12 curación | — | **cura aliados** (`healBeam`), sin LOS; variante “healer” | elitevariants, defensa (support) | no |
| sentinel | centinela volador | 900 | **720** | 14 | 1.0 (fly 0.22) | 9 | 1.1 | 24 rango | orb | **ráfaga de 3 esferas**, muy lento al moverse | elitevariants (gunner), defensa | no |
| gunroller | rodante artillero | 420 | **336** | 12 | 1.0 | 5 | 3.2 | 14 rango | ballistic | rueda y **dispara 4 balas**; variante “gunner” | elitevariants, defensa | no |
| bomber | bombardero volador | 380 | **304** | 13 | 1.0 (fly 4.2) | 22 | 3.6 | 2.5 | explosive | **suelta bomba** (`bomb`) | swarm, defensa | no |
| swarmling | cría de enjambre | 45 | **36** | 9 | 1.0 | 4 | 6.2 | melee | melee | mínimo, en grupo, muy rápido | raid `summon`, swarm | no |
| pylon | pilón estático | 900 | **720** | 12 | 1.0 | 0 | 0 | — | — | estructura fija, sin ataque | raid (`spawnAt("pylon")`), objetivo | no |
| mech | walker pesado | 6500 | **6500** | 18 | 1.4 | 30 | 1.2 | 18 rango | orb | **salvos de 9**, muy lento, derriba | campaign “eliminate” (mech), elite | sí |
| core | núcleo (raid final) | 12000 | **12000** | 25 | 1.7 | — | 0 | — | orb | objetivo estático, domo/núcleo | raid boss (room incluye “core”) | sí |
| carrion | engendro (jefe e3) | 9000 | **9000** | 25 | 2.4 | — | — | 2.6 | explosive/vomit | **escupe + nódulos**, radio 2.6 | stageboss e3 biolab | sí |
| butcher | verdugo (jefe e4) | 8500 | **8500** | 25 | 2.0 | — | — | clawReach | melee | **se sube a la pared**, zancada, garras | stageboss e4 labyrinth | sí |
| overcharge | sobrecarga (jefe e7) | 10000 | **10000** | 25 | 1.7 | — | — | franjas | orb | **franjas de suelo + condensadores** | stageboss e7 reactor | sí |
| polymorph | polymorph (jefe e9) | 9500 | **9500** | 25 | 1.05 | — | — | lunge | melee | **clones mirror**, estocada | stageboss e9 nexus | sí |
| nodule | nódulo (add de carrion) | 900 | **720** | 20 | 1.0 (fly 1.0) | — | — | — | — | apéndice del jefe, reaparece | bossfight (carrion parts) | no |
| condenser | condensador (add de overcharge) | 1000 | **800** | 20 | 1.0 | — | — | — | — | apéndice del jefe, reaparece | bossfight (overcharge parts) | no |
| mirror | reflejo (clone de polymorph) | 1300 | **1040** | 20 | 1.0 | — | — | — | melee | clon del jefe (`spawnPart("mirror")`) | bossfight (polymorph) | no |
| coremod | módulo de núcleo | 700 | **560** | 18 | 1.0 (fly 1.8) | — | — | — | — | add del core de raid | raid (`spawnAt("coremod")`) | no |
| guardian | guardián con escudo | 1800 | **1440** | 14 | 1.25 | 24 | 1.5 | melee | melee | **escudo frontal físico**, variante “shield” | elitevariants, raid adds, hackgen (elite) | no |
| gunner | artillero | 360 | **288** | 11 | 1.0 | 5 | 2.6 | 16 rango | ballistic | **ráfaga de 3 balas** (rifle), fusil | roomEnemies (x<0.73), PERCHERS, defensa | no |
| sniper | francotirador | 240 | **192** | 12 | 0.97 | 28 | 2.2 | 42 rango | ballistic | **láser de mira** + disparo rápido, busca LOS | roomEnemies (x<0.76), PERCHERS, HUNTERS, shaft | no |
| medic | médico | 320 | **256** | 11 | 1.0 | 6 | 2.6 | 11 curación | — | **cura aliados** (`healBeam`), sin LOS | roomEnemies (x<0.79), defensa | no |
| commander | comandante | 1600 | **1280** | 15 | 1.12 | 20 | 2.4 | melee | melee | **auras**: anillo + buff a aliados <10 m | raidgen (sala ≥9), campaign “eliminate”, THROWERS | no |
| glitch | fallo de código | 420 | **336** | 13 | 1.0 | 14 | 3.0 | melee | melee | parpadeo/fragmentos, teleport visual | roomEnemies (x<0.82), HUNTERS, shaft (`mirrorGlitches`) | no |

Notas:
- **“alerta” no es un estado implementado.** No hay transición reposo→alerta con animación propia; la
  “detección” son banderas `spotT`/`charge` y ojos encendidos (`dummies.ts:1571-1585`). Ver §2 y §4-D5.
- Los `boss:true` (boss, warden, mech, core, carrion, butcher, overcharge, polymorph) conservan vida sin
  escalar y usan barra de jefe. `boss` pone `alwaysBar=true` (`waves.ts:205-209`).
- Variante de élite: `applyEliteMix` (`elitevariants.ts:48-50`) **solo sustituye la clave `"elite"`** en la
  lista de la sala por guardian/hound/repairer/gunroller según `(roomIndex+at)%mix`. Los demás tipos no se
  re-rolan a élite.

---

## 2. Animaciones por estado (fuente y defectos)

Todo es **procedural** sobre nodos del GLB (`mov_*`) o geometría construida por código. **No hay clips de
animación (skinning/KeyframeTrack) en ningún GLB de personaje**: los `.glb` aportan esqueleto de *nodos* y
el código posa esos nodos cada frame (`dummies.ts:1059-1394` es el corazón de la animación). Estados reales
en el motor de update (`dummies.ts:1477-1601`):

| Estado | Motor / variable | Fuente (línea) | Humanoides | Robots/otros |
|---|---|---|---|---|
| **reposo (idle)** | `walkT`, `bobY` senoidal; pose base por clave | `dummies.ts:1107-1143` | respiración+balanceo leve | flotan/orbitan; fijos (turret/pylon) casi inmóviles |
| **caminar** | `walkT` por `speedNow`; pierna/brazo alternos | `dummies.ts:1107-1143,1252-1266` | ciclo 2 pierna + braceo | 4 pata (spider/hound), rueda (roller/gunroller), hélice (flyers) |
| **correr** | *no existe como ciclo propio* | — | mismo `walkT` más rápido (`speedNow`) | igual; no hay galope/salto separado |
| **alerta** | *no existe como animación* | `dummies.ts:1571-1585` (`spotT`/`charge`) | solo ojos + giro | solo ojos |
| **ataque melee** | `attackT`, `meleeWind`, `windT/windDur/windDmg` | `dummies.ts:1107-1143`, `waves.ts:186-209` | envite con arma/brazo | zarpazo/choque; roller se abalanza |
| **ataque rango** | `shotWind`, disparo de orbe/bala; `aimAt` (láser) | `waves.ts:196-209`, `dummies.ts:1107-1112` | alzamiento de arma | turret/sentinel/mech giro de cañón |
| **recibir daño** | `react(zone,point,dir,dmg,crit,fx)`→`flinch`,`headKick`,`hitArmT`,`hitTwist` | `dummies.ts:227-...` | sacudida por zona (cabeza/torso/brazo) | igual por zonas; blindados menos |
| **aturdido** | `staggerT`,`stunT`,`holdT`,`liftT`,`stasisB` | `dummies.ts:1477-1601` | tropiezo/inclinación | se detiene/tembla; fijos “hold” |
| **muerte (humanoide)** | ragdoll **rígido** propio (`ragdoll.ts`), no física real | `dummies.ts:1676` (`topples`) | cae con `topple` según peso | — |
| **muerte (robot)** | `deathTilt`+`deathDir`; `deathCut("fire"/"shock")` | `dummies.ts:1468-1476` | — | vuelco/explosión; no desmembran salvo `dismemberNear` |
| **desmembramiento** | `dismember`/`dismemberNear` (corte de extremidad) | `dummies.ts:297-324` | solo si `!noRagdoll && !boss` | bosses **no** desmembran |

**Por familia (resumen de defectos de animación):**
- **Humanoides (9 siluetas GLB compartidas):** reposo/caminar correctos pero **el mismo ciclo para todos**;
  sin clip de carrera ni de alerta; al morir usan **ragdoll rígido determinista** (no simulación física real).
- **Cuadrúpedos (hound/spider):** ciclo de patas procedural; `spider` añade `pounceT` (salto) pero `hound`
  no tiene galope diferenciado pese a ser el tipo más rápido (5.6 m/s): **parece que camina igual que un
  infante, solo más deprisa**.
- **Rodantes (roller/gunroller):** la rueda gira (`rollBall.position.y`) pero el cuerpo no inclina al girar;
  roller “ataca” = explota (no hay golpe), lo que visualmente es un estado ausente.
- **Voladores (drone/repairer/sentinel/bomber/coremod/overcharge):** solo bobbing + hélice/orbit; **no hay
  pose de aproximación/aterrizaje**; bombardeo (bomber) se ve como parpadeo, no como acción legible.
- **Fijos (turret/pylon):** solo giro de cabeza/cañón; `pylon` no tiene **ningún** estado animado más allá
  de luz (es estructura, no combate).
- **Jefes de etapa (carrion/butcher/overcharge/polymorph/mech/core):** patrones propios en
  `bossfight.ts`/`stageboss.ts`; butcher cambia de pose al trepar (`flyY`), pero **no hay clips de fase**
  (transiciones brusas entre modos).

---

## 3. Modelo y materiales

**Conteo real de triángulos** (parseo de accessors POSITION/indices de cada GLB; ver §0):

| GLB | Triángulos | Primitivas | Vértices | Nodos | Mats | Texturas/Imágenes |
|---|---|---|---|---|---|---|
| soldado_base | 3 931 | 47 | 5 001 | 11 | 5 | **0 / 0** |
| soldado_pesado | 3 922 | 61 | 6 096 | 14 | 5 | **0 / 0** |
| soldado_comandante | 3 923 | 61 | 6 026 | 14 | 5 | **0 / 0** |
| soldado_francotirador | 3 929 | 61 | 6 221 | 14 | 5 | **0 / 0** |
| humanoide_berserker | 3 938 | 71 | 6 076 | 17 | 5 | **0 / 0** |
| humanoide_asesino | 3 880 | 65 | 5 751 | 15 | 5 | **0 / 0** |
| humanoide_granadero | 3 874 | 63 | 6 003 | 15 | 5 | **0 / 0** |
| humanoide_incinerador | 3 883 | 59 | 5 948 | 14 | 5 | **0 / 0** |
| humanoide_invocador | 3 866 | 74 | 6 277 | 17 | 5 | **0 / 0** |
| enemigo_mech_pesado | 5 824 | 33 | 6 711 | 5 | 10 | **0 / 0** |
| enemigo_nucleo | 5 872 | 46 | 5 990 | 9 | 8 | **0 / 0** |
| enemigo_nucleo_modulo | 1 126 | 21 | 1 201 | 16 | 8 | **0 / 0** |
| enemigo_rodante | 3 956 | 65 | 5 073 | 41 | 9 | **0 / 0** |
| enemigo_dron_bombardero | 3 464 | 145 | 4 776 | 123 | 10 | **0 / 0** |
| enemigo_centinela_flotante | 3 476 | 87 | 4 427 | 63 | 9 | **0 / 0** |
| enemigo_sabueso | 3 424 | 84 | 4 203 | 64 | 8 | **0 / 0** |
| enemigo_dron_reparador | 2 628 | 102 | 3 581 | 84 | 12 | **0 / 0** |
| enemigo_aranita | 1 404 | 65 | 2 000 | 38 | 7 | **0 / 0** |

Conclusiones de modelo:
- **Todos los GLB van sin texturas (`images:0, textures:0`).** El color viene de materiales `MeshStandard`
  con **color plano + tinte `paint`/`HUMANOID_TINT`** por clonado. Es barato (0 carga de texturas, bien para
  8 GB) pero **todos los humanoides comparten la misma silueta y se distinguen solo por recolor y adornos
  procedurales** (`dummies.ts:1351-1401`: hombreras, cresta, capucha, cruces, penacho…). Riesgo: a distancia
  y en pantalla, **clones visuales** (ver §4-D2).
- **Reutilización de rig:** `soldado_base` (una sola malla, 11 nodos) alimenta **basic, gunner, medic** y
  otros; `soldado_pesado` → large/sturdy/guardian; `soldado_comandante` → elite/commander;
  `humanoide_berserker` → boss/warden/butcher; `humanoide_asesino` → polymorph/mirror/glitch/small;
  `humanoide_incinerador` → carrion; `humanoide_invocador` → caster; `soldado_francotirador` → sniper
  (mapa `HUMANOID_FOR_KIND`). Es **eficiente** pero **pobre en variedad de silueta**.
- **Robots con GLB propio (9 archivos):** `enemigo_sabueso`→hound, `enemigo_dron_reparador`→repairer,
  `enemigo_centinela_flotante`→sentinel, `enemigo_rodante`→gunroller, `enemigo_dron_bombardero`→bomber,
  `enemigo_aranita`→swarmling, `enemigo_mech_pesado`→mech, `enemigo_nucleo`→core+overcharge,
  `enemigo_nucleo_modulo`→coremod+nodule+condenser (`FILE`/`MODEL_SCALE` en `enemymodels.ts:9-37`).
  Los robots GLB tienen silueta propia y son los mejor diferenciados del pack.
- **Sin GLB (geometría 100 % procedural, `buildShape` `dummies.ts:1185-1252`):** **solo 5 tipos**:
  drone, spider, roller, turret, pylon. Son primitivas (octaedros/cajas/esferas/cilindros). Ojo: `spider`
  (el tipo de oleada) es procedural; `aranita` (GLB) es **swarmling**, otro tipo distinto.
- **Peso en disco:** `assets/enemigos` = 18 GLB, **4,13 MB en total** (59–279 KB por archivo). Barato.
- `humanoide_granadero` está en `assets/enemigos` pero **no aparece en `HUMANOID_FOR_KIND`** → silueta
  **no usada** (candidata a reasignar o eliminar, ver §4-D6).
- Coste poligonal: humanoides ~3.9k tris; jefes ~5.8k. Con 9+ enemigos en sala, ~35-50k tris de enemigos
  por frame → asumible, pero el cuello real es **swiftshader sin GPU** (ver §4 y límite de la tanda de
  capturas).

---

## 4. Defectos por impacto

Ordenados de mayor a menor. `S` = cambio pequeño, `M` = medio, `L` = grande.

| # | Defecto | Evidencia (archivo:línea) | Impacto | Arreglo |
|---|---|---|---|---|
| **D1** | **Vida efectiva engaña**: la tabla del doc de diseño y `waves.json` dicen “300” pero el juego instaura **×0.8** (240). Cualquier ajuste de balance hecho sobre los valores base queda **desfasado un 20 %** en todos los normales (no en jefes). | `dummies.ts:38,654-655,292` | Alto (balance) | S: documentar/normalizar; o M: mover la escala al dato y retirar el factor oculto |
| **D2** | **Clones visuales por recolor**: 30 de 35 tipos van con GLB, pero solo 8 mallas humanoides cubren 18 tipos (soldado_base = 3 tipos, humanoide_asesino = 4, berserker = 3, pesado = 3) y 9 robots cubren 12; todo con color plano sin textura. A distancia, medic/gunner/basic, elite/commander y large/sturdy/guardian se confunden. | §3 + `dummies.ts:652,1351-1401` | Alto (legibilidad/jugabilidad) | M: reutilizar `humanoide_granadero`/siluetas nuevas; o S: más contraste de adornos + silueta |
| **D3** | **Sin estado “alerta” animado**: detección solo cambia `spotT`/ojos, no hay pose de alerta (levantar guardia/giro). El jugador no lee “me han visto”. | `dummies.ts:1571-1585` | Medio-alto (feedback) | M: pose + animación de alerta reutilizando `react`/`aimAt` |
| **D4** | **Ragdoll no es física real** en humanoides: muerte determinista (`topples`), mismo patrón por peso → muertecillas repetidas y poco creíbles en masa. | `dummies.ts:1676`, `ragdoll.ts` | Medio (qualité) | L: física real (choca con 8 GB/swiftshader) o M: variety de topples + deathCut |
| **D5** | **Carrera sin ciclo propio**: hound (5.6) y spider (5.0) y roller (6.5) solo aceleran el `walkT`; a máxima velocidad el paso “bailotea” (sampling del ciclo a alta freq.). | `dummies.ts:1107-1143,1252` | Medio (qualité) | M: pose de carrera con amplitud dependiente de `speedNow` (barato) |
| **D6** | **GLB no usado**: `humanoide_granadero` (3.874 tris) está en el repo pero fuera de `HUMANOID_FOR_KIND` → recurso muerto. | §3 | Bajo (limpieza) | S: asignar a bomber/turret humanoide o eliminarlo |
| **D7** | **applyEliteMix solo toca `"elite"`**: las “variantes de élite” nunca salen si la sala no generó un `elite`; en salas tempranas (pocas élites) el sistema de élite está casi inerte. | `elitevariants.ts:48-50` | Medio (variedad) | M: permitir élite sobre cualquier base con probabilidad por etapa |
| **D8** | **Daño/vida no calibrado con nivel**: `level` está en la tabla pero no se usa para escalar daño real en `chase` (se fija en waves). Tipos con nivel alto (warden 25, mech 18) no pegan más que la constante dura. | `waves.ts:194`, `data/waves.json` | Medio (balance) | M: derivar daño/vida de `level` o retirar `level` del modelo |
| **D9** | **Sin animación de ataque legible para ranged**: shotWind mínimo; sniper usa láser (`aimAt`) pero gunner/gunner-like disparan sin clara pre-pose → difícil esquivar “a ojo”. | `waves.ts:196-205`, `dummies.ts:1107-1112` | Medio (fairness) | S/M: telegrafía corta antes del disparo |
| **D10** | **Fijos sin presencia**: `pylon` (vida 720, daño 0) no tiene ningún estado de amenaza ni animación; es “pared con vida”. `turret` solo gira cabeza. | `dummies.ts:1254-1255` | Bajo-Medio (diseño) | S: glow/pulso de carga antes de disparar |

---

## 5. Rastreador / Valentón / Oteador como RASGO sobre enemigos existentes

Las tres particularidades (ver `PARTICULARIDADES-ENEMIGOS.md`) **no existen hoy en el código** como
capa reutilizable. Hoy el único mecanismo de “rasgo sobre base” es `elitevariants.ts`, que **sustituye el
tipo entero** (elite → guardian/hound/…), **no** añade un rasgo. Falta el hook real.

**Dónde encajar el hook (mínimo cambio):**
1. **Modelo de datos**: añadir `traits?: Rastro[]` al `Kind`/`Dummy` (paralelo a `shield`/`gun`). Donde hoy
   `applyEliteMix` reemplaza una clave, que además **anexe rasgos** al enemigo ya generado.
2. **Rastreador** (no pierde el rastro, te sigue entre salas): hook en `chase.target`/`needsLos`.
   Hoy `waves.ts:186` fija `d.needsLos = !!rg && ...` (los rango exigen línea de visión) y `enemyai.ts`
   recorta el objetivo. Un Rastreador impondría `d.needsLos=false` + retención de última posición mayor.
   **Qué falta:** flag `trait`, y que la IA use última posición conocida con tolerancia alta (existe
   `d.chase.target`; falta persistencia al perder LOS).
3. **Valentón** (no huye, no se desanima): hook sobre `staggerT`/`holdT`/moral. Hoy no hay “huida” como tal,
   pero sí `stagger`/`stun` que interrumpen. Un Valentón ignoraría `staggerT` (o lo reduciría) y seguiría la
   carga. **Qué falta:** multiplicador de control de masas por rasgo y lectura en `dummies.ts:1477-1601`.
4. **Oteador** (te ve antes / mayor rango de detección): hook sobre `spotT`/alcance de avistamiento.
   Hoy la detección vive en `enemyai.ts` y `waves.ts:186` (`needsLos`) con rangos fijos. Un Oteador ampliaría
   el radio/área de visión y reduciría `spotT` (avisa antes). **Qué falta:** exponer “distancia/área de
   avistamiento” como dato del tipo (hoy está implícito en `ranged.range`) y una señal de “avisó” que
   propague alerta a la squad (`squad.ts` ya tiene comandante que buffea, reutilizable).

**Enganche recomendado (reutilizar, no crear subsistema nuevo):** extender `elitevariants.ts` con una tabla
`TRAITS = {rastreador, valenton, oteador}` que, en lugar de cambiar `kind`, fije banderas leídas por
`waves.ts`/`enemyai.ts`/`dummies.ts`. El `commander` ya demuestra el patrón “aura que afecta a otros”
(`waves.ts:387`), reutilizable para que el Oteador **comparta detección** con la squad. Coste estimado: **M**
(un campo + 3 lecturas condicionales), sin romper ninguna regla dura.

---

## 6. Entrega B — hoja de contactos (ESTADO FINAL: completa)

- Tanda cerrada: **210/210 PNG válidos** (matriz 35 tipos × 6 estados), `ok=false`: **0**.
  - Estados: `reposo, caminar, ataque, impacto, aturdido, muerte`. **No se captura "alerta" porque no
    existe animación** (D3) — se documenta en su lugar.
  - Imágenes en `C:\Github\PP-enemigos\capturas\enemigos\<tipo>_<estado>.png` (1280×720, luz del hall,
    ninguno por debajo de 10 KB).
  - Manifiesto versionado: `capturas/enemigos/manifiesto-captura.json` (210 filas, con pose y notas).
- **6 notas benignas del manifiesto** (no son fallos): `pylon/turret/repairer_caminar` → "sin
  desplazamiento: quieto por diseño" (velocidad 0 o vuelo estacionario); `pylon/roller/warden_ataque` →
  "ataque forzado: la IA no disparó en 300 pasos" (se posó el gesto manualmente para la foto).
- **Hoja de contactos compuesta** (filas = tipo, columnas = estado, etiquetas legibles):
  - `C:\Github\PP-enemigos\capturas\enemigos\contactos-enemigos.png` — **2160×6568 px**, ~20 MB (≤2400 px
    de ancho ✓).
  - Copia en la galería: `C:\Github\Misc\galeria\enemigos\capturas\contactos-enemigos-15-12.png`.
- Control de repo: los 210 PNG y la hoja **no se versionan** (pesarían ~190 MB en git); se añadió
  `capturas/enemigos/*.png` a `.gitignore`. Solo quedan versionados el manifiesto JSON, el driver CDP
  y este informe.
- Limpieza del entorno de captura: servidor `vite:5211` y Chrome CDP `:9355` parados, tareas programadas
  de esta tanda eliminadas; no queda ningún proceso ni puerto de la auditoría abierto.
- `tsc --noEmit -p tsconfig.json` re-ejecutado tras el commit final: **0 errores**.
