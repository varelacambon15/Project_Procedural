# Inventario Blender pendiente — enemigos, animaciones y bases de la lista base (19/12/2026)

Auditoría en solo lectura. Sin captura en esta tanda: **sin evaluar visualmente** ningún modelo; todo juicio es por medida (tris/piezas/materiales del GLB o del manifest) o por doc citado. En el PC no se modificó nada: solo `git ls-tree/show/grep`, lectura de cabeceras JSON de GLB y conteos. `HEAD` del repo al empezar y al acabar: `ee3469ed2f357bd8418eed08554a8f237d374267` (= `ee3469e`); `git status --porcelain` final: 1 línea (no ejecuté escrituras; no inspeccioné qué es).

Repo PC: `[ruta local quitada]` (`_docs/CONTEXTO-PROYECTO-OTRO-CHAT.md:28`). Árbol `ee3469e`: 4.727 ficheros, 1.182 GLB.

## 1) Dónde viven los modelos de enemigos

Runtime (lo que carga el juego), 18 GLB en `assets/enemigos/` (de `git ls-tree -r --name-only ee3469e`):

- Robots/jefes (9): `enemigo_sabueso`, `enemigo_dron_reparador`, `enemigo_centinela_flotante`, `enemigo_rodante`, `enemigo_dron_bombardero`, `enemigo_aranita`, `enemigo_mech_pesado`, `enemigo_nucleo`, `enemigo_nucleo_modulo`.
- Humanoides (9): `soldado_base`, `soldado_comandante`, `soldado_francotirador`, `soldado_pesado`, `humanoide_asesino`, `humanoide_berserker`, `humanoide_granadero`, `humanoide_incinerador`, `humanoide_invocador`.

Carga y reparto tipo→modelo: `src/game/enemymodels.ts` en `ee3469e` (`MODEL_SHAPES` 7 + `CORE_SHAPES` 2 + `HUMANOID_SHAPES` 9; `FILE`/`enemyModelUrl`, `HUMANOID_FOR_KIND` 18 kinds → 8 shapes). Tipos en `src/game/dummies.ts:39-90` (`KINDS`, 35 kinds, 15 shapes).

Fuentes crudas en `raw/` (mismo árbol): `pack8_pilotos` 3 GLB, `pack10_lote2` 6, `pack11_soldado` 15 (4 soldados + piezas), `pack13_robots` 6, `pack14_humanoides` 26 (5 humanoides + 21 piezas sueltas). Total escaneado para animaciones: 74 GLB.

No hay manifest de enemigos en `ee3469e` (búsqueda `manifest|catalog` en ls-tree: solo armas/sonidos). Por eso tris/piezas/materiales de enemigos vienen del conteo GLB primitiva a primitiva (script §6), no de manifest. El manifest sí existe para armas: `assets/weapons/manifest.json` (§4).

## 2) Por modelo: tris, piezas, materiales y peores candidatos

Fuente por modelo: JSON del GLB (chunk 0) en el árbol `HEAD=ee3469e` del PC. Tris = Σ primitivas (índices/3 si hay índices). Piezas ≈ meshes (= nodos en todos los runtime: cada mesh es su nodo). Materiales = del GLB y usados.

| Modelo (`assets/enemigos/`) | Tris | Meshes | Prims | Mats | Tris/mesh |
|---|---|---|---|---|---|
| enemigo_dron_bombardero | 3464 | 123 | 145 | 10 | 28 |
| enemigo_dron_reparador | 2628 | 84 | 102 | 12 | 31 |
| enemigo_aranita | 1404 | 38 | 65 | 7 | 37 |
| enemigo_sabueso | 3424 | 64 | 84 | 8 | 54 |
| enemigo_centinela_flotante | 3476 | 63 | 87 | 9 | 55 |
| enemigo_rodante | 3956 | 41 | 65 | 9 | 96 |
| enemigo_nucleo_modulo | 1126 | 16 | 21 | 8 | 70 |
| enemigo_mech_pesado | 5824 | 5 | 33 | 10 | 1165 |
| enemigo_nucleo | 5872 | 9 | 46 | 8 | 652 |
| soldado_base | 3931 | 11 | 47 | 5 | 357 |
| soldado_comandante | 3923 | 14 | 61 | 5 | 280 |
| soldado_francotirador | 3929 | 14 | 61 | 5 | 281 |
| soldado_pesado | 3922 | 14 | 61 | 5 | 280 |
| humanoide_asesino | 3880 | 15 | 65 | 5 | 259 |
| humanoide_berserker | 3938 | 17 | 71 | 5 | 232 |
| humanoide_granadero | 3874 | 15 | 63 | 5 | 258 |
| humanoide_incinerador | 3883 | 14 | 59 | 5 | 277 |
| humanoide_invocador | 3866 | 17 | 74 | 5 | 227 |

Crudos sin meter en runtime (misma medida GLB): `raw/pack8_pilotos/enemigo_dron.glb` 3928 tris/104 meshes/9 mats; `enemigo_torreta.glb` 3768/37/9; `raw/pack10_lote2/enemigo_rodante_explosivo.glb` 3924/70/10; `enemigo_arana.glb` 3952/79/9; `enemigo_rodante.glb` (raw) idéntico en tamaño al runtime (230084 bytes, 3956 tris).

**Peores candidatos a rediseño (motivo medido, sin juicio visual):**

1. `enemigo_dron_bombardero` — 123 meshes y 145 primitivas para 3464 tris (28 tris/mesh, el mínimo): máximo sospechoso de «amalgama de piezas» y de draw calls.
2. `enemigo_dron_reparador` — 84 meshes/102 prims en 2628 tris (31/mesh) y el máximo de materiales (12).
3. `enemigo_aranita` — 65 primitivas para solo 1404 tris (22 tris/primitiva): piezas diminutas.
4. `enemigo_sabueso` (64 meshes, 54/mesh) y `enemigo_centinela_flotante` (63, 55/mesh): segunda fila de fragmentación.
5. `enemigo_mech_pesado` (5824 tris) y `enemigo_nucleo` (5872): pocas piezas pero los mayores tris entre enemigos; cerca del tope ≤6000 que `seguimiento.html:170` fija para jefes nuevos.

Los 9 humanoides salen al revés: 11–17 meshes, 5 materiales, 227–357 tris/mesh (conjuntos grandes), pero todos apelotonados en 3866–3938 tris (satura el presupuesto ~4000 que las ramas citan en `_docs/NOCHE-17-12.md:23,69`): su problema medible no es fragmentación sino falta de margen de detalle. Materiales no discriminan (5–12 en todos); el proxy útil es meshes/primitivas por tri.

Reutilización medida en código (siluetas repetidas): `soldado_base` sirve a 3 kinds (`basic`, `gunner`, `medic`); `soldado_pesado` a `large/sturdy/guardian`; `humanoide_asesino` a `small/polymorph/mirror/glitch`. `humanoide_granadero` (3874 tris) no está asignado a ningún kind en `ee3469e`: GLB muerto en esta rama (las ramas `enemigos-variedad/enemigos2` lo dan a `gunner`, `_docs/NOCHE-17-12.md:23,69`, sin integrar). `overcharge` reutiliza `shape:"core"` (mismo GLB que el jefe final) y `nodule/condenser` reutilizan `coremod`.

## 3) Animaciones

- **Clips en GLB: 0.** Escaneados los 74 GLB de `assets/enemigos` + `raw/pack8/10/11/13/14`: 0 con `animations`, 0 con `skins`/`joints`. Todos los runtime: `anims=` vacío, `skins=0`, `joints=0`.
- **En código tampoco hay clips:** `AnimationClip|AnimationMixer|.animations` en `src/` solo devuelve `GLTFLoader` (carga) y `hallbot.ts:208` (`this.clips`, bot del hall); en `enemymodels.ts:131` el GLTF se usa solo por `g.scene`.
- **Lo que hay hoy es animación procedural por pivotes `mov_*`** en `dummies.ts`: `animRobot` (l.1410), pose de robots GLB (~l.977-1056), andar humanoide (l.1601, 1644), `meleeWind` (l.1065) y en `enemyai.ts` (`chargeLevel`, `shotWind`, `pounceState`, `gaitRate`, importadas en `dummies.ts:9`). Es decir: andar/atacar/caer se aproximan girando pivotes por código, sin clips de autor.

Conteo separado (35 kinds de `dummies.ts:39-90`):

- **Con modelo GLB pero sin animación (clip): 30 kinds** — 18 humanoides (8 GLB) + 12 de robot (`hound, repairer, sentinel, gunroller, bomber, swarmling, mech, core, overcharge, nodule, condenser, coremod`).
- **Sin modelo GLB (solo procedural en código): 5 kinds/shapes** — `drone, spider, roller, turret, pylon` (`buildRobot`, `dummies.ts:1178-1254`). De estos, 4 tienen GLB crudo sin cablear en `raw/` (`enemigo_dron`, `enemigo_torreta`, `enemigo_arana`, `enemigo_rodante_explosivo`) y `pylon` no tiene ningún GLB en el árbol (búsqueda `pylon` en ls-tree: 0; solo la pieza `invocador_antenas`).
- **Sin animación de ningún tipo en clip: 35/35 kinds.**

## 4) Bases de la lista base

«Lista base» no aparece literal en `ee3469e` (`git grep -i 'lista base|bases-objetivo'` = 0 hits). La lista cerrada localizable es `[ruta local quitada]` (fuera del repo, en esta máquina): **124 ids** (pistol 24, revolver 7, smg 22, rifle 26, sniper 20, shotgun 12, lmg 10, bullpup 3), la de las 372 fotos (`_docs/CONTEXTO-PROYECTO-OTRO-CHAT.md:124,138`: «124/124 bases, 372 combinaciones»).

Cruce ejecutado contra `assets/weapons/manifest.json` de `ee3469e` (376 entradas: rifle 103, smg 66, pistol 60, sniper 46, shotgun 42, revolver 25, lmg 13, bullpup 11, accessory 8, flamethrower 1, launcher 1):

- **120 de 124 ids están en el manifest.** Ausentes: `k-platform-9-01`, `k-platform-9-02`, `k-platform-556-01`, `k-platform-12ga-01` (mapeo pendiente, mismo patrón que SK-256).
- **En `ee3469e`, >6000 tris (`triangles` del manifest): 48 de 376**; de ellos, **36 están en la lista de 124** (tope `x-fusil-3` 13894). Los otros 12 (`w-barrett`, `x-subfusil-9`, `a-sniper`, `x-fusil-2`, `a-shotgun`, `u-fusil-a`, `m-m4a1`, `x-k-borgia-12`, `x-subfusil-5`, `x-k-krone-5k`, `w-m249`, `u-bullpup-b`) no están en la lista objetivo.

Estado según `seguimiento.html` (líneas 33, 50-119, 116-117, 177) y `_docs/ENCARGOS-OPUS-19-12.md:3,46`: el **barrido >6000 está completo al 100 % en ramas locales `sonnet/*-17-12`, verificadas y SIN integrar**; en `ee3469e` esas bases siguen >6000. En «Hecho esta noche» conté 61 líneas «Rehacer» + «Pulir QB327/AA-12» + «Rellenar TOZ-106» (+ corredera proc-long): incluye bases cuyo manifest decía ≤6000 pero el juego real pasaba (p. ej. `fusil_4` 5191→12007 tris de juego, l.71).

Qué queda en el bloque «Pulir… TODAS las bases de la lista base» (`seguimiento.html:174`): el alcance declarado es las 124 enteras, no solo las no rehechas. Medidas en `ee3469e` (manifest, pre-ramas) para candidatos concretos **no** aparecidos en «Hecho» —ojo: `thickmm` es la envolvente Z total (incluye tambor/bípode), no el grosor de la caja; el motivo fino es **pendiente de juicio visual** con las fotos laterales ya existentes:

- Muy sencillas (proxy tris+piezas): `x-k-cobb-500` 815 tris/3 piezas, `x-k-titan-50` 1666/3, `x-p5-rpd` 1396/4, `x-p4-smg-s` 1569/5, `x-k-morava-52` 2347/4.
- Envolvente ancha: `x-p5-mg4hk` 254,4 mm (2523 tris/5), `x-k-nordlys` 220,4 mm (3030/4), `x-k-bastion-l` 204,2 mm (5760/5), `x-p5-rpd` 184,2 mm.

## 5) Propuesta de tandas (impacto/esfuerzo) y decisiones previas

Orden: primero lo que desbloquea todo, luego lo barato-medible, luego el arte. Criterios medibles reutilizan topes ya citados por el proyecto (humanoides/robots ≲4000 tris, jefes ≤6000, `seguimiento.html:170`).

0. **Decisión de integración (bloquea bases y el GLB granadero):** cuándo fusionar `sonnet/*-17-12` en `sonnet/pruebas` (`seguimiento.html:213`) y el mapeo `k-platform-*`/SK-256 (l.206). Sin esto, pulir en Blender sobre `ee3469e` rehace trabajo ya hecho en ramas.
1. **Enemigos fragmentados (E1):** `dron_bombardero`, `dron_reparador`, `aranita` (y segunda fila `sabueso/centinela`). Aceptación: ≤4000 tris (aranita ≤2000), ≤45 meshes, ≤10 materiales, mismos pivotes `mov_*` y zonas de impacto. Piloto 1 modelo + captura antes del lote (criterio piloto de `_docs/LISTA_PENDIENTES.md:75`).
2. **Animación piloto (A1):** 1 shape (p. ej. `hound` o `soldado_base`) con clips de autor andar/atacar/recibir/caer. Aceptación: clips nombrados reproducibles en juego (hoy 0/74 GLB). Decisión previa del usuario: ¿clips en GLB con AnimationMixer sobre `mov_*`, o seguir procedural mejorado? Sin esa decisión, no hay criterio de aceptación posible.
3. **Sin-modelo (E/A):** cablear o rehacer `drone/spider/roller/turret` desde los crudos de `raw/pack8/10` (ya existen, pero fragmentados: 104/79/70 meshes → aceptar solo tras reducir piezas) y modelo nuevo para `pylon`. Aceptación: kinds sin GLB de 5 → 0.
4. **Bases piloto (B1):** `x-k-cobb-500`, `x-p5-mg4hk`, `x-k-nordlys` con las fotos laterales 372 ya generadas como referencia. Aceptación: envolvente y anclas del manifest conservadas, ≤6000 tris y juego real ≤6000, sin perder sockets.
5. **Humanoides (E2):** detalle redistribuido dentro de ≤4000 tris (hoy todos en 3866-3938); asignar `humanoide_granadero` a `gunner` al integrar. Decisión: ¿silueta propia por kind o se mantiene reutilización con color?
6. **Jefes (E3):** diferenciar `overcharge`≠`core` y `nodule/condenser`≠`coremod`; `mech/nucleo` ≤6000. Enlaza con T13 (Archivista/Fundidor ≤6000, `seguimiento.html:170`).
7. **Resto de animaciones (A2) y resto de la lista base (B2):** lote completo solo tras validar A1/B1 con captura. Aceptación A2: 35/35 kinds con clip o pose procedural documentada; B2: 124/124 con ≤6000 tris de juego real o exención medida.

## 6) Comandos clave (repetibles)

SSH (PC, shell remota cmd; scripts por `powershell -EncodedCommand`, reintentos x8 a 5 s):

```text
ssh -n -i [ruta local quitada] -o BatchMode=yes -o ConnectTimeout=25 [correo quitado] "cd /d [ruta local quitada] && git rev-parse --short ee3469e && git ls-tree -r --name-only ee3469e"
# conteo GLB enemigos y manifest ausente:
git ls-tree -r --name-only ee3469e | Select-String 'enem|boss|manifest'
git grep -n -E 'AnimationClip|AnimationMixer|\.animations' ee3469e -- src
git show ee3469e:src/game/enemymodels.ts ; git show ee3469e:src/game/dummies.ts (KINDS l.39-90)
```

Conteo GLB (núcleo del script ejecutado en el PC; lee solo el chunk JSON de cada GLB):

```powershell
$fs=[IO.File]::OpenRead($full); $br=New-Object IO.BinaryReader($fs)
$null=$br.ReadBytes(12); $jlen=$br.ReadInt32(); $null=$br.ReadBytes(4); $jb=$br.ReadBytes($jlen)
$j=[Text.Encoding]::UTF8.GetString($jb) | ConvertFrom-Json
foreach($m in $j.meshes){ foreach($p in $m.primitives){
  if($p.indices){ $tris += [int]($j.accessors[$p.indices].count/3) } } }
# + $j.meshes.Count, $j.nodes.Count, $j.materials.Count, $j.animations, $j.skins
```

Local: conteo de `bases-objetivo.json` (124) y cruce con las líneas `id type tris=… parts=… thickmm=…` exportadas del manifest del PC; conteo «Rehacer» en `seguimiento.html` (61).

## Riesgos / no visto

Sin captura: no se juzga estética ni «desentona» en bases; los candidatos B1 son proxy medido. Las cifras de bases son del manifest de `ee3469e` (pre-ramas): tras integrar `sonnet/*-17-12` hay que recalcular, porque el manifest cambiará. La definición de «lista base» es inferida (no literal en el repo): si el usuario se refiere a otra lista, §4 cambia de alcance. `git status` del PC tenía 1 línea sin inspeccionar. Nada modificado en el PC.
