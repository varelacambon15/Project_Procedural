# Inventario de miras nativas — auditoría en lectura (19/12/2026)

- Base ejecutada: commit `ee3469e` en el PC, repo `[ruta local quitada]` (HEAD = `ee3469e`).
  Verificado antes de medir: `git diff --name-only ee3469e -- assets/weapons` = **0 ficheros**
  (solo hay 1 entrada sucia ajena: `?? vite.antes.config.ts`). Todo lo leído en el árbol
  de trabajo de `assets/weapons/` es, por tanto, contenido de `ee3469e`.
- Método: solo lecturas y conteos (`git ls-tree/show/grep`, JSON del chunk inicial de cada
  GLB, script Node de solo lectura). Sin tests, sin Chrome, sin tocar el PC.
- Fuente local: `[ruta local quitada]` (sección «Hecho» para no recontar lo
  cerrado y no reencargar lo regenerado en ramas esta noche).

---

## 1) Qué significa exactamente «Miras nativas (63)»

**El 63 no se deriva de ningún conteo ejecutable en el repo.** Solo aparece en dos sitios,
ambos históricos:

| Fuente | Texto |
|---|---|
| `ee3469e:.delegaciones/LISTA_PENDIENTES.md:60` | «10. Miras nativas (63)» dentro de la lista histórica del 22/11 (prioridades actualizadas 29/11) |
| `ee3469e:docs/ESTADO_02-12.md:35` | «✅ miras nativas (63): **ya estaban resueltas con el commit 86**. Ninguna base con la mira fundida sale en las armas largas. Dos detalles de encaje pasan a la 4c: el punto de mira sobre el freno de boca de la `x-p5-esc1` y el bloque del lomo de la `x-p5-lpm4`» |
| `seguimiento.html:202` (local) | «Miras nativas (63)» sigue en «Por hacer» → **copia obsoleta** de la lista histórica, contradicha por `ESTADO_02-12.md:35` |

Conteos probados y **ninguno da 63** (ejecutados sobre el manifest; ver §7):

| Filtro | En `8e14a6d` (29/11, cuando se fijó la lista) | En `ee3469e` |
|---|---:|---:|
| Entradas con pieza `scope` en manifest | 76 | 53 |
| Con `ownSight` | 54 | 31 |
| Con pieza `scope`, ni excluded ni donor | 59 | 36 |
| Armas largas (rifle/sniper/smg/shotgun/lmg/bullpup) con `scope` | 56 | 33 |
| Armas largas con `scope`, ni excluded ni donor | 41 | 18 |
| Cuerpos usable (body/receiver, ni excluded ni donor) | 230 | 287 (de 376) |

Conclusión: «(63)» era la etiqueta de un encargo de la lista del 22/11, resuelta según
`ESTADO_02-12.md:35` por el encargo 86 (`c989834`, «cuerpos sin la mira del modelo»,
`tools/sinmiras86.mjs`). El número no corresponde a una población actual medible.

**Conteo propio usado en este informe (criterio explícito):** población = entradas
`weapons[]` del manifest de `ee3469e` **usable** (no `excluded`, no `donor`): **300 de 376**.
Estado de mira por prioridad: **b1** (GLB con nodo `scope*` de 1 tri) > **a** (pieza
`scope` en manifest y nodo `scope*` >1 tri) > **a2** (nodo `scope*` >1 tri sin pieza
en manifest: «resto») > **c** (sin nodo `scope`, pero alza/punto fundidos según catálogo
de pack o código) > **sin** (sin mira nativa: hierro de serie del juego o banco de ópticas).

---

## 2) Inventario ejecutado sobre `ee3469e`

### 2.0 Población y método de medida

- `assets/weapons/manifest.json` @ `ee3469e`: **376 armas** (pack: kit39 181, quaternius 48,
  wp2 34, modern 29, cosmo 29, pmw 21, zsky 18, misc 8, asimov 7, pulidas 1).
  Excluded 40, donor 36 → **usable 300**.
- Por tipo: rifle 103, smg 66, pistol 60, sniper 46, shotgun 42, revolver 25, lmg 13,
  bullpup 11, accessory 8, flamethrower 1, launcher 1.
- Tris de mira medidos leyendo **solo el chunk JSON** de cada GLB
  (`assets/weapons/<file>`): suma, sobre nodos `^scope` con mesh, de
  `floor(accessor.count/3)` (índices o POSITION). 376/376 GLB leídos sin error.
  Resultado global: con nodo `scope` 76 · a 1 tri 15 · >1 tri 61 · pieza `scope` 53 ·
  `ownSight` 31 · socket `optic` 51.
- GLB en crudo (`git ls-tree -r ee3469e`): total repo 1.182 GLB; en `assets/weapons` 543;
  en `raw/kit39` 94, `raw/pack2` 48, `raw/pack3` 25, `raw/pack4` 154, `raw/pack5` 86,
  `raw/pack6` 28. Catálogos de pack (`raw/*/catalogo.json`): 88 entradas; con
  `mira.tipo_mira` 38 (alza 20, punto_rojo 5, holografica 5, visor 5, visor_largo 1,
  prisma 1, acog 1) y con `mira_integrada='alza'` 51.

### 2a) Nativa real con geometría propia (pieza `scope` en manifest, nodo >1 tri)

**34 usable** (+17 fuera por excluded, ver abajo). De las 34, 31 con `ownSight`
(kind: alza 24, punto_rojo 2, holografica 3, visor 2) y 3 accesorios ópticos sueltos
(`q-acc-scope-1/2/3`, 796/822/780 tris, sin `ownSight`).

Usable (id: tris del nodo scope): `x-ar70` 360 · `x-lev-12` 120 · `x-rev-h` 44 ·
`x-tar-21` 3543 · `x-zc57` 118 · `x-fusil-4` 1062 · `x-fusil-7` 769 · `x-pistol-1` 44 ·
`x-pistol-3` 65 · `x-pistol-5` 2769 · `x-sniper-0` 659 · `x-subfusil-6` 1525 ·
`x-subfusil-7` 2727 · `x-p3-gl-18s` 149 · `x-p4-mk23` 72 · `x-p4-hk45` 62 ·
`x-p4-cz75` 68 · `x-p4-m9` 24 · `x-p4-cp33` 61 · `x-p4-apb` 44 · `x-p4-welrod` 36 ·
`x-p4-mosin` 628 · `x-p4-vector` 393 · `x-p4-m82` 96 · `x-p2-rb-454` 56 ·
`x-p2-sg-226` 56 · `x-p2-vk-45` 132 · `x-p2-rd-556` 162 · `x-p2-ls-556` 244 ·
`x-p2-sr-1216` 170 · `x-p5-lpm4` 538 · `q-acc-scope-1` 796 · `q-acc-scope-2` 822 ·
`q-acc-scope-3` 780.

Fuera (excluded, pack cosmo, 17): `c-pistol-5` 402, `c-smg-1` 372, `c-smg-2` 220,
`c-smg-5` 470, `c-smg-6` 208, `c-smg-7` 300, `c-smg-8` 276, `c-smg-10` 444,
`c-flamethrower` 234, `c-rifle-1` 136, `c-rifle-2` 203, `c-rifle-4` 306, `c-rifle-5` 206,
`c-rifle-7` 300, `c-sniper-0` 286, `c-sniper-1` 364, `c-sniper-2` 448. Geometría real,
pero sin `ownSight` y fuera del juego mientras sigan excluded.

Subestado **a2 «resto»** (nodo `scope` real en el GLB pero **sin pieza en el manifest**:
geometría muerta en el fichero, 10, todas usable):
`x-mp9` 145 · `x-smg-w` 326 · `x-smg45` 184 · `x-sniper-1` 341 · `x-subfusil-10` 274 ·
`x-subfusil-2` 757 · `x-p3-m4a4` 32 · `x-p4-g36c` 592 · `x-p4-evo3` 134 · `x-p2-dv-762` 216.
(Los tris de m4a4/evo3/g36c/smg45/mp9 coinciden al tri con lo que cuenta seguimiento
—«resto (32/134/592/184/145 tris)»—, ver §5.)

### 2b) Vaciada a 1 tri por sinmiras86 (medible hoy: nodo `scope` = 1 tri)

**15** en `ee3469e`. Criterio del propio script (`tools/sinmiras86.mjs:1-11,165-175`):
adopta los cuerpos con `estado='limpia'` en `raw/sin_miras/informe_total.json`
(no excluded/donor, con body/receiver, GLB limpio subconjunto del original);
en kit39 además retira la pieza `scope` del alta (`dropScope`: la mira queda
vaciada a 1 tri en el GLB y fuera del manifest, sin `ownSight` ni socket optic).

- Sin pieza en manifest (kit39, 13): `x-ak12`, `x-arx-160`, `x-mgp7`, `x-fusil-1`,
  `x-fusil-2`, `x-fusil-5`, `x-fusil-6`, `x-sniper-2`, `x-subfusil-1`, `x-subfusil-5`,
  `x-subfusil-8`, `x-subfusil-9`, `x-p5-lpm1`.
- Con pieza retenida (no kit39: el script solo quita la pieza en kit39, 2):
  `u-fusil-a` (modern), `u-bullpup-b` (pulidas).

**b2 (contexto, no medible por el nodo):** en los demás packs sinmiras86 quitó la mira
fundida de la malla del cuerpo, sin dejar nodo `scope`. El commit `c989834` tocó
**110 GLB** de armas, los 110 siguen en el manifest actual. Lista completa en el apéndice.
El patrón «scope vaciado respetado, 1 tri» al regenerar bases está confirmado en
seguimiento para 7 de los 15 (ver §5). `raw/sin_miras/` **no existe** en este árbol del PC
(`Test-Path raw\sin_miras` = False): no se pudo leer `informe_total.json`; la lista b2 se
reconstruye del commit, no de una corrida del script.

### 2c) Fundida en receiver/front/corredera sin pieza propia

**16 usable** = 15 de catálogo (`mira_integrada='alza'` con nodo scope a 0 tris) + 1 por código:

- Catálogo, tris 0: `x-fusil-3`, `x-pistol-2`, `x-pistol-4`, `x-pistol-6`, `x-shotgun-1`,
  `x-shotgun-2`, `x-subfusil-3`, `x-subfusil-4`, `x-p3-toz-106`, `x-p3-rev-45lc`,
  `x-p6-automag44`, `x-p6-mauser`, `x-p6-mp412rex`, `x-p6-gseries`, `x-p6-fx05`.
  (Otros 7 con `mira_integrada='alza'` están en b1: ak12, arx-160, mgp7, fusil-2, fusil-5,
  subfusil-5, lpm1; el resto de las 51 alzas integradas sí tienen pieza scope real → van en a.)
- Por código: `x-k-kestrel-9` — `REAR_IN_BODY` en `src/weapons/assembler.ts:85`
  (único id del Set; suprime el hierro por defecto en `:671` porque el alza en U va
  fundida en el cajón; `docs/ESTADO_02-12.md:69`).
- `BAKED_SCOPE` (`src/weapons/generator.ts:271`) está **vacía** desde el 86: los 11 cuerpos
  fundidos del encargo 84 (`tests/doblemira.test.ts:34`) ya son cuerpos sin mira (b2).

Ojo: `c` se infiere de texto de catálogo/código, no de escaneo geométrico de la malla
del cuerpo (sin capturas en esta auditoría).

### 2d) Donante / aplicada por acabado o por combos

No es mira nativa del cuerpo; es el banco que el juego monta encima:

- **Banco kit del manifest** (`man.kit`, slot `Sights_Rear*`): **39 piezas** en 124 del kit
  (36 `Sights_Rear` + 1 `Sights_Rear_Welded` + 1 `Sights_Front` + 1 `Sights_Front_Welded`):
  raíles (122/104 tris), punto rojo e/w (440/436), holográfica e/w (432/408), reflex e/w
  (190/278), aumentada e/w + prisma/acog/térmica (410–2274, zoom 2–4), visores
  (910–3818, zoom 4–12), más piezas de pack4/5 (pr_mini_qb 98 … pr_mg338 4569).
  Lista completa ejecutada en §7 (salida `KITSIGHT`).
- **Hierros del juego** (`man.iron`): **13** (`hi_abatible, hi_ak, hi_tambor, hi_compacta,
  hi_tangente, hi_competicion, hi_scifi, hi_fantasma, hi_bola, hi_tres_puntos,
  hi_fibra_pistola, hi_revolver, hi_rustica`) — se montan por defecto cuando no hay
  `ownSight` ni óptica (`assembler.ts:671`).
- **Accesorios donantes con GLB propio**: `q-acc-scope-1/2/3` (en 2a; son la óptica, no
  el cuerpo). Los 36 `donor` del manifest (`x-lib-*` guardamanos/culatas) no tienen
  pieza `scope` (0/36).
- **Retícula dibujada**: seguimiento «Hecho» l.126 — «quitar retícula dibujada en
  10 GLB y unificar retículas» = **cerrado**, no recontar. Herramienta: `tools/audit-reticles.mjs`.

---

## 3) Conteos por estado y categoría (usable = 300)

| Tipo | a real | a2 resto | b1 1-tri | c fundida | sin mira | Total usable |
|---|---:|---:|---:|---:|---:|---:|
| rifle | 4 | 2 | 8 | 2 | 43 | 59 |
| smg | 4 | 6 | 5 | 4 | 35 | 54 |
| sniper | 3 | 2 | 1 | 0 | 37 | 43 |
| pistol | 13 | 0 | 0 | 5 | 35 | 53 |
| shotgun | 2 | 0 | 0 | 3 | 33 | 38 |
| bullpup | 2 | 0 | 1 | 0 | 5 | 8 |
| revolver | 2 | 0 | 0 | 2 | 19 | 23 |
| lmg | 1 | 0 | 0 | 0 | 12 | 13 |
| accessory | 3 | 0 | 0 | 0 | 5 | 8 |
| launcher | 0 | 0 | 0 | 0 | 1 | 1 |
| **Total** | **34** | **10** | **15** | **16** | **225** | **300** |

(`flamethrower` cosmo: 1 real pero excluded → fuera de esta tabla; a-fuera total = 17 cosmo.)

Huecos por tipo nombrados en las fuentes, con evidencia de pérdida en el 86:
catálogo con `tipo_mira` = 38, pero `ownSight` en manifest = 31. Faltan 3 kinds porque
su pieza se vació/retiró: `x-sniper-2` (visor_largo, b1), `x-subfusil-1` (prisma, b1),
`x-subfusil-10` (acog, a2 sin alta).

---

## 4) Qué falta para cerrar el tema (y tandas propuestas)

Con el criterio de §1, el trabajo real pendiente en `ee3469e` es **10 a2 + 15 b1 + verificar 16 c**,
no 63. Tras descontar lo ya hecho en ramas esta noche (§5), queda:

| Tanda | Ids | Acción | Aceptación medible |
|---|---|---|---|
| **T1 · resto sin alta (5)** | `x-smg-w` 326, `x-sniper-1` 341, `x-subfusil-10` 274 (acog), `x-subfusil-2` 757, `x-p2-dv-762` 216 | Captura lateral de cada uno: si el nodo es mira real → dar de alta pieza `scope` + `ownSight.kind`; si es resto/astilla → borrar el nodo en el GLB | Manifest: pieza `scope` presente ⇔ tris GLB >50 y tris manifest = tris nodo (±0); si se borra el nodo, tris = 0; resto de piezas y sockets intactos; arma ≤6.000 tris |
| **T2 · vaciadas sin constancia (3)** | `x-arx-160`, `x-fusil-2`, `x-subfusil-1` (prisma) | Captura lateral; restaurar como real **o** declarar «vacía por diseño» (sinmiras) y cerrar | O bien scope >50 tris con pieza+`ownSight`, o bien 1 tri documentado y fuera de pendientes; nunca pieza con 1 tri sin anotar |
| **T3 · vaciadas confirmadas (7)** | fusil_1, fusil_6, u-fusil-a, ak12, lpm1, sniper-2, u-bullpup-b (§5) | **No reencargar.** Solo comprobar tras integrar ramas que la regeneración conservó el 1 tri | Nodo `scope` = 1 tri en el GLB integrado (comando §7); si una base regenerada devolvió la mira, revertir ese nodo a la versión sinmiras |
| **T4 · fundidas (16)** | 15 de catálogo + `x-k-kestrel-9` | Sin geometría nueva: verificar en captura ADS que no se duplica con hierro del juego | `REAR_IN_BODY`/lógica `assembler.ts:671` sin montar segundo alza; `BAKED_SCOPE` sigue vacía; línea de mira por el lomo (`sightY` presente) |
| **T5 · decisión cosmo (17)** | 17 `c-*` excluded con scope real 136–470 tris | Decisión de producto, no de geometría: si se reactivan, darles `ownSight` (hoy 0/17) | kind asignado por captura desde catálogo; tris ya reales, no tocar GLB |

Objetivos de tris por mira para restauraciones (de lo ya real en uso): alza/punto
piezas de pack van 24–170 tris (techo propuesto **≤300**); punto rojo/holográfica/
reflex **≤800**; visor/prisma/acog **≤1.500**. Fuera de objetivo hoy: `x-tar-21` 3543,
`x-pistol-5` 2769, `x-subfusil-7` 2727 (reales y usable: no tocar salvo que T1 abra esas bases).
Detalles de encaje ya anotados en `ESTADO_02-12.md:35` (no son ausencia de mira):
punto sobre el freno de `x-p5-esc1` y bloque del lomo de `x-p5-lpm4` (esta última ya es a-real, 538 tris).

---

## 5) Solapes a evitar: ya real / ya vacío en las ramas de esta noche

Según seguimiento «Hecho» (ramas **no** integradas en `ee3469e`; al integrar, no reencargar):

**Pasaron de vacía/resto a real (10) — no reasignar como pendientes:**
- De vacía (b1) a real: `x-subfusil-5` (l.73), `x-subfusil-9` holográfica (l.75),
  `x-subfusil-8` punto rojo, `x-mgp7` alza (l.81), `x-fusil-5` alza (l.82).
- De resto (a2) a real: `x-p3-m4a4` 32→alza (l.83), `x-p4-evo3` 134→alza (l.87),
  `x-p4-g36c` 592→asa-alza (l.89), `x-smg45` 184→alza (l.91), `x-mp9` 145→punto rojo (l.93).

**Se quedaron vacías a propósito, 1 tri respetado (7) — no reencargar como «poner mira»:**
`x-fusil-1` (l.88), `x-fusil-6` (l.92), `u-fusil-a` (l.94), `x-ak12` (l.103),
`x-p5-lpm1` (l.105), `x-sniper-2` (l.117), `u-bullpup-b` (l.118).

**Fundidas conservadas al rehacer (no tocar):** `m-m4a1` «miras reales fundidas
conservadas» (l.96), `x-k-pioneer-4` alza/punto fundidos (l.104), `x-k-kestrel-9`
alza/punto fundidos (l.107). Y ya reales antes: `x-pistol-1` alza 44 tris, `a-sniper`
scope real conservado.

Sin mención nocturna en seguimiento: los 5 a2 de T1 y los 3 b1 de T2 (búsqueda
`smg-w|sniper_1|subfusil_10|dv-762|arx|subfusil_1` = 0 coincidencias). `x-fusil-2` y
`x-subfusil-2/3/4` sí se regeneraron (l.68, 70–72) pero sin decir qué pasó con su mira.

---

## 6) Riesgos / no visto

- `raw/sin_miras/informe_total.json` no está en este árbol del PC: los estados
  `limpia/sin_mira/fundida/dudosa` del script no se pudieron leer; b2 se reconstruye
  de la lista de ficheros del commit `c989834`. Si el informe reaparece, cruzar contra él.
- Tris medidos solo para nodos `^scope`. Una mira fundida en `receiver/front/slide`
  (estado c) no se puede contar por tris sin captura/escaneo; c = 16 por texto de
  catálogo + código, no por geometría.
- Sin capturas (auditoría de solo lectura, sin Chrome): no se ha verificado a ojo que
  los 5 a2 de T1 sean mira completa y no restos parciales. Esa es justo la decisión de T1.
- Lo de las ramas de esta noche se toma de seguimiento, no medido sobre sus GLB
  (las ramas no están en `ee3469e`). Al integrar hay que re-medir con el comando de §7.
- `seguimiento.html` se está editando en paralelo: los números de línea de §5 son los
  del momento de la lectura; el texto citado es la referencia estable.

---

## 7) Comandos clave (repetibles desde el PC, repo `[ruta local quitada]`)

```powershell
# Base y limpieza respecto a ee3469e
git rev-parse --short HEAD                                  # ee3469e
git diff --name-only ee3469e -- assets/weapons              # 0
git status --porcelain                                      # solo ?? vite.antes.config.ts

# Conteos de población (manifest @ ee3469e)
$man = (git show ee3469e:assets/weapons/manifest.json | Out-String) | ConvertFrom-Json
$man.weapons.Count                                           # 376
@($man.weapons | Where-Object { @($_.parts | Where-Object {$_.role -eq 'scope'}).Count -gt 0 }).Count   # 53
@($man.weapons | Where-Object {$null -ne $_.ownSight}).Count                                          # 31

# Mismo conteo antes/después del 86 (el 63 no sale en ninguna)
foreach($rev in @('8e14a6d','c989834^','c989834','ee3469e')){ ... scope/ownSight ... }
# -> 8e14a6d: 76/54 · c989834^: 76/54 · c989834: 45/23 · ee3469e: 53/31

# Lista b2 (GLB tocados por sinmiras86) y su cruce con el manifest actual
git show --name-only --pretty=format: c989834 | Where-Object {$_ -match '\.glb$'}   # 110

# Catálogos de pack
git grep -h 'tipo_mira' ee3469e -- 'raw/*/catalogo.json'    # alza20 punto_rojo5 holo5 visor5 visor_largo1 prisma1 acog1

# Tris del nodo scope en los 376 GLB (Node, solo chunk JSON de cada GLB)
# gist: por cada weapon, leer header (jsonLen en offset 12), parsear JSON,
# sumar floor(accessor.count/3) de primitivas de nodos /^scope/i con mesh.
# Salidas: scopePart 53 · tris==1 15 · tris>1 61 · resto sin pieza (a2) 10 · ownSight 31 con tris==1: 0

# Origen del 63
git grep -n -i 'miras nativas' ee3469e -- ':!assets/weapons/manifest.json'
# -> .delegaciones/LISTA_PENDIENTES.md:60 · docs/ESTADO_02-12.md:35 (resuelto con el 86)
```

## Apéndice — lista b2: GLB de `c989834` (sin_miras86) presentes en el manifest actual (110)

`q-revolver-3, q-revolver-4, q-submachinegun-2, q-submachinegun-5, q-assaultrifle2-1,
q-assaultrifle2-2, q-assaultrifle2-3, q-assaultrifle2-4, q-shotgun-1, q-shotgun-2,
q-shotgun-3, q-sniperrifle-1..6, a-sniper, a-shotgun, w-vss, w-l115, w-barrett, w-m249,
w-m60, w-ppsh, w-xm8, w-scarh, w-m16a4, w-aa12, w-uzi, w-p90, w-mp5k, w-vector, w-f2000,
w-famas, w-spas12, v-boltaction-rifles-a-long, v-boltaction-rifles-a-medium,
v-lever-rifles-long, v-lever-rifles-medium, v-lever-rifles-short, v-revolver-rifles-long,
v-revolver-rifles-medium, v-revolver-rifles-short, v-carabine-shotgun-long,
v-hunter-shotgun-mini, v-lever-shotgun, v-pump-shotgun-long, v-pump-shotgun-short,
v-semiautomati-schotgun, v-revolver-a-short, v-revolver-b-short, z-assaultrifle-02,
z-assaultrifle-03, z-submachinegun-01, z-submachinegun-02, z-submachinegun-04,
z-sniperrifle-01, z-sniperrifle-02, p-machine-gun-1, p-machine-gun-2, p-machine-gun-7,
p-submachine-gun-3, p-submachine-gun-5, u-fusil-a, u-bullpup-b, x-ak12, x-arx-160,
x-mgp7, x-mp9, x-smg-w, x-smg45, x-tar-21, x-fusil-1, x-fusil-2, x-fusil-3, x-fusil-4,
x-fusil-5, x-fusil-6, x-fusil-7, x-shotgun-1, x-shotgun-2, x-sniper-1, x-sniper-2,
x-subfusil-1, x-subfusil-10, x-subfusil-2, x-subfusil-3, x-subfusil-5, x-subfusil-6,
x-subfusil-7, x-subfusil-8, x-subfusil-9, x-p3-m4a4, x-p4-lvoa-c, x-p4-mosin, x-p4-g36c,
x-p4-evo3, x-p2-rb-454, x-p2-dv-762, x-p2-ls-556, x-p5-mg338, x-p5-mg4hk, x-p5-lpm1,
x-p5-vsv, x-p5-duplet, x-p5-sr410, x-p5-esc1, x-p6-gseries, x-p6-fx05`
