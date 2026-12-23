# HANDOFF-CLAUDE — Traspaso de la dirección de Project Procedural (13/12/2026)

Traspaso del director Claude (Opus, app de escritorio) a un nuevo director (Sonnet en el portátil, que delega en el
OpenCode del PC). Todo lo que hay aquí se verificó el 13/12/2026 contra git y el código. Si algo contradice el código
o git, mandan ellos: comprueba con `git status --short` y `git log --oneline -10` antes de fiarte.

Rutas relativas a la raíz del repo. Sin secretos (las claves de los proveedores de OpenCode las mete siempre el usuario
y nunca se leen ni se imprimen).

---

## 0. Cómo leer este documento

| Si quieres… | Ve a |
|---|---|
| Saber qué rama usar | §1 |
| Saber cómo está cada sistema | §2 |
| Contar armas, piezas y efectos | §3 |
| Elegir trabajo | §4 (pendientes con criterio de aceptación) |
| No reabrir debates | §5 |
| Lanzar tests, capturas o el juego | §6 |
| Saber qué puede salir mal | §7 |
| Saber cómo dirigir a OpenCode y gastar poco | §8 |

Documentos complementarios (más antiguos; este manda si discrepan):
- `.delegaciones/TRASPASO_05-12.md`: desmembramiento, releases y reglas de commits (05/12).
- `REANUDACION_OTRO_CHAT.md` (sin versionar, 12/12): otro resumen del estado; coincide con este en lo esencial.
- `docs/ESTADO.md` y `docs/BRIEFS_OPUS.md`: de noviembre (ronda 38, 0.18.0). **Desfasados**; útiles solo como mapa.
- `G3G3AI.md`: tareas acotadas para un agente con modelo local.

---

## 1. Ramas y worktrees: fuente de verdad

- **Remoto:** `origin` = `github.com/varelacambon15/Project_Procedural` (**PÚBLICO**, aunque `CLAUDE.md` diga privado).
- **Fuente de verdad a partir de ahora: `handoff/claude-traspaso`** = `opus/campana` (05c2ecd) + este documento.
  - `opus/campana` local lleva 3 commits que no están en `origin/opus/campana` (b41878b, 90ecf13, 05c2ecd: G3G3AI.md al
    día y dos mejoras de física). Al subir `handoff/claude-traspaso` esos commits quedan en GitHub dentro de esta rama.
  - Recomendado: seguir trabajando en `opus/campana` (o en ramas cortas que salgan de ella) y, con el OK del usuario,
    avanzar `opus/campana` hasta `handoff/claude-traspaso`.
- **Rama por defecto** `ccr-9154dbc6-lqpjb5` (y `main`/`origin`): en la 0.20.0 del 22/11. **Nada de `opus/campana` está
  fusionado allí.** No fusionar sin el OK del usuario.
- **Última versión publicada:** `v0.25.1` (05/12; exe portátil de Windows, AppImage y APK en GitHub Releases).

| Rama / worktree | Estado | Qué hacer |
|---|---|---|
| `opus/campana` (worktree principal) | Viva; todo el trabajo de 0.21–0.25.1 + física del 06/12 | Base de trabajo |
| `handoff/claude-traspaso` | `opus/campana` + este documento | Fuente de verdad remota |
| `opus/brazos` (worktree hermano `PP-brazos`) | Ya fusionada en `opus/campana` (unión efdfe7a) | Retirar el worktree cuando el usuario quiera |
| `opus/armas-notas` (worktree hermano `PP-armas`) | Ya fusionada en `opus/campana` | Ídem |
| `.claude/worktrees/antes86` (HEAD suelto) y `claude/delegaciones-traspaso-completo-3f7e8c` | Restos de sesiones viejas | No usar |
| `origin/opus/integracion`, `origin/opus/{armas,enemigos,rapier,sonidos,reticulas,tests}` | Superadas el 27/11 («la versión viva está en opus/integracion», que a su vez quedó superada por `opus/campana`) | No usar |
| `trabajo-24-11` | Base antigua que cita `CLAUDE.md` | Desfasada: no partir de ella |

**Hitos 06/07/08:** no hay ninguna referencia a «hito 06/07/08» en el repo (ni en `docs/` ni en `.delegaciones/`).
Si existen, viven en la memoria de otro chat; hay que traerlos al repo antes de darlos por buenos.

**Trabajo sin commitear en el worktree principal (no es de este traspaso; no lo toques sin leer su diff):**
- `src/game/dummies.ts` (practiceShadows / applyPracticeShadows / rangePractice), `src/game/world.ts`
  (`salaShootables`) y `src/game/main.ts` (`rangeDummyLos` / `inRaid`): sombras y línea de visión de los blancos del
  campo de tiro, de otro chat. +31/−10 líneas en total.
- `.delegaciones/LISTA_PENDIENTES.md`: la cabecera «ESTADO AL 05/12» con anotaciones del 06/12.
- Sin versionar (no subir: pesan mucho o son material de trabajo): `docs/capturas/` (1,3 GB), `raw/pack19_kermet`
  (773 MB), `raw/pack18_soldados_seg`, `raw/pack7`, `raw/sin_miras`, `raw/pack17_brazos_v2/*.png`,
  «Armas separadas/», «Armas simplificadas/», `test-results/`, `tools/musica/{entrada,referencia}`,
  `tools/voces/muestras`, `blender.crash.txt`, `REANUDACION_OTRO_CHAT.md`.

---

## 2. Estado por sistema

### Armas (generador procedural, `src/weapons/`)
- **Generador:** `generator.ts`. Base del manifiesto + piezas de donantes del mismo pack y era (`partAllowed`,
  `approved`, `RETIRED`, `excluded`, `quarantine`). Regla de oro: **ninguna arma entera**; siempre mezcla de piezas, y
  si una pieza no encaja se omite (no se sustituye por la de la base).
- **Kit modular** (`kit.ts`): armas montadas pieza a pieza por sockets con nombre y calibre (`556`, `9mm`, `12ga`,
  `any`); `KIT_RETIRED` y `LENS_Y_FIX` son las listas de excepciones.
- **Pack 95/Kermet** (último gran pack, unido el 05/12): «no todas tienen que tener culata» (tests admiten `noStock` y
  `noGrip`).
- **Miras:** una sola por arma, las del modelo se extraen como accesorio (`raw/sin_miras`, encargo 86); retículas
  unificadas en `src/game/reticles.ts`.
- **Efectos de rareza:** `effects.ts` + `src/data/effects.json` (niveles A/B/L) y recetas en `src/data/recipes.json`.
- **Estado:** estable. Pendientes concretos en §4 (agarres de subfusiles, L-1B, SD 45, miras metidas en la malla).

### Arma en primera persona y brazos (`src/game/gun.ts`, `arms.ts`, `armmodel.ts`, `vmpose.ts`, `vmtracks.ts`, `hipframe.ts`, `gunfeel.ts`, `gripclear.ts`)
- `gun.ts` (~3.000 líneas): encuadre, agarres (mano de apoyo por tipo: `front`, `vgrip`, `mag`, `frame`, `pump`…),
  ADS, recargas. `REAL_PATHS_OFF` (no tocar). Brazos de Blender `equipo3d/brazo_fps.glb` con respaldo procedural.
- 06/12: `elbowBelow` en `arms.ts` (la manga derecha ya no tapa la pantalla).
- **Problema abierto:** subfusiles con la mano izquierda que no toca el arma en ~la mitad de los casos (§4-P1).

### Mapas y modos (`src/game/`)
- Incursión (`raidgen.ts`, `raid.ts`: salas pobladas al generar, salas de encierro con oleadas), campaña ProcNet
  (`hackgen.ts`, `campaign.ts`, `campaignrun.ts`; 5×5 etapas), distrito procedural (`districtgen.ts`), arena
  (`arenagen.ts`), ascensor SHAFT// (`shaft*.ts`), hall con sala de mando y galería de tiro.
- Estado: jugable; **nadie lo ha jugado a mano** desde las salas pobladas y los enemigos nuevos (§4-P2).

### Enemigos, física y desmembramiento
- 13 enemigos aprobados (`.delegaciones/PLAN_ENEMIGOS.md`), humanoides de GLB con pivotes `mov_*` (`enemymodels.ts`),
  IA fase 1 (amago, tambaleo, ráfagas laterales, granadas).
- Física Rapier (`physics.ts`, `physworld.ts`, `ragdoll.ts`), encendida por defecto. Medido en PC (ProcNet e8-l2,
  49 enemigos): revisión de mallas 2 → 0,55 ms; primera racha de muertes 20 → 12 ms; primer ragdoll 7 → 4 ms. El pico
  restante de esa racha son los efectos de muerte, no la física. **Móvil sin medir.**
- Desmembramiento (`gore.ts`): pool instanciado, piezas con física, muñones, manchas, corte por plano
  (`sliceKill`). Primer corte 27 ms; 9–14 ms por fotograma con el pool lleno (PC). Móvil sin medir.

### Efectos y balance
- `src/data/effects.json` (75 efectos), `recipes.json`, `waves.json`, `loot.json`, `shop.json`, `progress.json`.
- Tests de balance existentes; **no cambiar valores esperados sin avisar**.
- Pendiente de decisión del usuario: umbrales de Spirit Nova, desafío y ficha 21.

### Guardado (`src/game/save.ts`)
- `SAVE_VERSION = 4`, con migraciones 1→2→3→4 y `migrateDeviceLights`.
- **Decisión del usuario:** las partidas son desechables; no hacen falta migraciones nuevas (si cambias el formato,
  sube la versión y deja que las viejas se descarten limpiamente).

### Audio (`src/game/audio.ts`, `sounds.ts`, `music.ts`; `assets/sonidos/`)
- Sonidos por categoría (disparo, impactos, explosión, acción…), voces de enemigos por radio (Kokoro, en inglés) y de la
  IA del hall, versionadas desde 67b1e9d. Música por capas.
- Pendiente: conectar ~70 sonidos (pasos, salto, puños, rebotes). No proponer ElevenLabs para SHAFT//.

### UI y render (`src/game/ui/`, `menus.css`, `post.ts`, `world.ts`)
- Menús, taller de armas (`ui/workshop.ts`), tienda, pantallas de carga, retículas; textos siempre en
  `src/i18n.ts` / `src/i18n-menus.ts` (español e inglés).
- Render: Three.js r160, posproceso en `post.ts`. **Sin luces reales nuevas.** Sin cel shading.

---

## 3. Catálogo real y cómo contarlo

Cifras del 13/12/2026, sacadas de `assets/weapons/manifest.json` (lo genera `npm run assets` desde `raw/`) y de
`src/data/`:

| Concepto | Cifra |
|---|---|
| Bases en el manifiesto | **376** (rifle 103, smg 66, pistol 60, sniper 46, shotgun 42, revolver 25, lmg 13, bullpup 11, accessory 8, flamethrower 1, launcher 1) |
| Bases excluidas (`excluded`) | 40 |
| En cuarentena (`quarantine`) | 3 |
| Retiradas en código (`RETIRED` de `generator.ts` y `KIT_RETIRED` de `kit.ts`) | ver las dos listas |
| Bases modulares (donan piezas) | 223 |
| Piezas de kit (`manifest.kit`) | **124** |
| Efectos (`effects.json`) | **75** (A 31 · B 26 · L 18) |
| Recetas (`recipes.json`) | 26 pares de nivel A, 39 especiales |
| Eras | 4: classic, modern, scifi, rustic (`src/data/eras.json`) |
| Rarezas | `RARITIES` en `src/weapons/generator.ts` (línea ~84) |
| Arquetipos | `archetypes` por tipo en `TYPE_INFO` de `generator.ts` (línea ~103) |
| Tests | 99 ficheros `tests/*.test.ts` |

Comando (no hay script propio; esta línea da las cifras de la tabla):

```bash
node -e 'const fs=require("fs");const m=JSON.parse(fs.readFileSync("assets/weapons/manifest.json"));const w=m.weapons,by={};for(const x of w)by[x.type]=(by[x.type]||0)+1;const c=f=>w.filter(f).length;const e=JSON.parse(fs.readFileSync("src/data/effects.json")).effects,t={};for(const x of e)t[x.tier]=(t[x.tier]||0)+1;console.log({bases:w.length,porTipo:by,excluidas:c(x=>x.excluded),cuarentena:c(x=>x.quarantine),modulares:c(x=>x.modular),kit:(m.kit||[]).length,efectos:e.length,porNivel:t})'
```

«Utilizables» = no `excluded`, no `quarantine`, no en `RETIRED`. El total exacto de utilizables por tipo no está
calculado en ningún script: si hace falta, añadir un test que lo imprima (no hay uno todavía).

---

## 4. Pendientes ordenados (verificados el 13/12) con criterio de aceptación

Sustituyen a la lista vieja de la memoria. Fuente: cabecera «ESTADO AL 05/12» de `.delegaciones/LISTA_PENDIENTES.md`,
cruzada con commits hasta 05c2ecd.

| # | Pendiente | Criterio de aceptación |
|---|---|---|
| P1 | **Agarres de subfusiles y pistolas ametralladoras.** Hoja del 06/12 (`docs/capturas/agarres_smg/smg.jpg`, sin versionar): en ~6 de 12 la mano izquierda no toca el arma (Hound, 729D…). Referencias del usuario: derecha en la empuñadura; izquierda en la empuñadura delantera o, sin ella, bajo el guardamanos/cajón; arma alta y centrada. | Sonda `.delegaciones/pack_kermet/hojas/smg.mjs smg 12 <salida> 1` a 960×470 y 1280×720: la mano izquierda toca el arma en cadera y ADS en 12/12; sin regresión en fusiles, escopetas y pistolas (misma sonda con `rifle`, `shotgun`, `pistol`); `npx tsc --noEmit` limpio; tests de armas en verde. Lo valida el director mirando las capturas. |
| P2 | **Medir en móvil** (APK): física, ~50 enemigos dormidos y desmembramiento. | Cifras por fotograma (media, p95, máximo) en ProcNet e8-l2 con 16 muertes seguidas; si el máximo pasa de 33 ms, proponer topes (ya hay `maxRags` 6 y `GORE_CAPS` en táctil). |
| P3 | **Partida a mano** de enemigos nuevos, salas pobladas y desmembramiento. | La hace el usuario; el director prepara una lista de qué mirar y recoge las notas de F10. |
| P4 | Agarre de la L-1B (no se encontró semilla que la saque) y SD 45 duplicada. | L-1B localizable por semilla y con agarre correcto en captura; SD 45 una sola vez en el manifiesto. |
| P5 | Cortar un cadáver que ya es ragdoll. | `sliceKill` sobre un ragdoll separa segmento y cuerpo físico sin errores; captura bien encuadrada. |
| P6 | Mano con volumen y suavizado reales (la 68f sigue «por pulir»; la lisa del 87 se descartó). | Aprobación visual del usuario. |
| P7 | Miras telescópicas metidas en la malla (Sentry, Longshot, ED-16, T-5J). | Una sola mira visible por arma en captura ADS. |
| P8 | Efectos de combate (fogonazo, casquillos, trazadoras, impactos por material) y conectar ~70 sonidos. | Cada evento suena/se ve en una captura o sonda; sin luces reales nuevas. |
| P9 | Resto de la cabecera del 05/12 (recarga de doble cañón, caída de enemigos grandes, fichas de súper, legendarias de mecánica nueva, montura de raíl, donantes M4A1/AK15/Hera/LAM, granadas y 4.º slot de Gear, combo de puños, equipamiento y armaduras de Blender, personajes con esqueleto, IA fases 2–3). | Uno por lote, con su criterio en el encargo. |
| P10 | Fusionar `opus/campana` en la rama por defecto. | Solo con el OK del usuario; `npm test` completo en verde antes. |

Para G3G3AI o un modelo local (tareas cortas y seguras): `auditoria-i18n`, `tests-logica`, `blender-rodante`
(3.956 → ≤3.500 tri), `blender-mech` (cabina separada). Detalle en `G3G3AI.md`.

---

## 5. Decisiones cerradas (no reabrir)

Verificadas en `CLAUDE.md`, `docs/ESTADO.md`, `.delegaciones/` y la memoria del director:

- **Diseño:** enemigos solo con vida; **elementos: fuego, eléctrico y explosivo**; **sin escudos**; sin ranuras de
  inventario, audio procedural ni semillas visibles (`docs/ESTADO.md`).
- **Rarezas y economía:** no tocar balance base, economía ni rarezas fuera de lo que se pida.
- **Eras:** 4 (clásica, moderna, rústica, sci-fi realista = «arma moderna de última generación»; nada de celdas,
  aletas ni pantallas). Sin fabricantes reales en los nombres visibles. **Sin cel shading.**
- **Armas:** ninguna arma entera, siempre mezcla de piezas; si no encaja, se omite. Una sola mira por arma; la del
  modelo se extrae como accesorio. **Miras de hierro como accesorios desmontables.** Tritio solo en eras scifi/modern.
  Retículas unificadas. Dispersión de escopetas al apuntar: no tocar. Luces de color solo en legendarias.
- **Storm Caller:** legendaria de referencia, congelada en `src/data/showcase-weapon.json` (`main.ts` ~653). Intocable.
- **Apuntado estilo Black (arma a un lado + zoom): descartado**; ahora se apunta por el eje de la mira (`docs/ESTADO.md`).
- **Armaduras: SÍ existen** (casco, torso, parte inferior; las de Blender por categoría se aprobaron el 03/12). Si
  alguien dice «sin armadura», se refiere a los enemigos (solo vida), no al jugador.
- **Gunplay:** el balanceo al andar y la respiración gustan (no tocar); recorridos remapeados de otros juegos
  descartados (`REAL_PATHS_OFF`); pistolas: unas a una mano y otras a dos (cerrado).
- **Brazos:** manga `#2f2f30`, guante `#2a2520`, parche naranja `#c2601e`, sin verde ni azul (grafito, 23/12); mano 68f.
- **Campaña:** ProcNet (antes Hack) por niveles con jefe y legendaria garantizada; asalto a jefes descartado.
  SHAFT// sin caída libre y sin ElevenLabs.
- **Otros:** munición de reserva aparcada; lanzagranadas/lanzallamas no necesarios como armas (lanzadores bajo el
  cañón sí, en el futuro); motor sin migrar (Rapier dentro); desmembramiento en píxeles se mantiene.
- **Límites técnicos:** presupuestos de triángulos (soldado ≤4.000, robots ≤3.500, props y equipamiento ≤3.000, jefes
  ≤6.000); convención GLB (metros, +X frente, +Y arriba, origen en el suelo, pivotes `mov_*`, sin texturas/luces/
  cámaras); no editar `CREDITS.md` (en `assets/weapons/CREDITS.md` solo añadir filas al integrar).

---

## 6. Comandos exactos

```bash
npm install                      # solo si falta node_modules (no instalar dependencias nuevas sin permiso)
npm run dev                      # juego en http://localhost:5199 (expone window.__game y window.__phys)
npx tsc --noEmit                 # tipos: debe salir limpio
npx vitest run tests/<fichero>.test.ts --exclude ".claude/**"   # tests por fichero (la suite completa es lenta)
npm test                         # suite completa (la que pasa la release de GitHub)
npm run build                    # tsc + build de Vite
npm run assets                   # regenera assets/weapons/manifest.json desde raw/
```

**Capturas y hojas de contacto** (Playwright; si está fuera del proyecto, añade su carpeta a `NODE_PATH`):
- Arma en primera persona por clase y acción: `node tools/capture/vmcap.mjs --classes smg,pistol --actions idle,ads,reload`
  (salida en hojas a 960×470 y 1280×720; ver `tools/capture/README.md`).
- Hoja rápida de agarres de una clase: `node .delegaciones/pack_kermet/hojas/smg.mjs <tipo> <n> <salida.jpg> <semilla0>`
  (apunta a `http://localhost:5206/`: cambia el puerto a 5199 si usas `npm run dev`).
- Todas las armas del manifiesto en vista lateral: `node tools/contact-sheet.mjs [salida.png] [filtro]`.
- Física: `node .delegaciones/pack_kermet/hojas/fis.mjs` (mide ProcNet e8-l2 matando 16 enemigos).
- Otras sondas en `tools/capture/` (enemigos, jefe, proyectiles, gripcheck, adscheck…).

**Release:** etiqueta `vX.Y.Z` → `.github/workflows/release.yml` (pasa `npm test`, publica exe, AppImage y APK). Local:
`powershell -ExecutionPolicy Bypass -File tools/release.ps1 [-SoloExe]`. **Siempre con el OK del usuario.**

**Commits:** `git -c user.name=Claude -c user.email="$(git log -1 --format=%ae)" commit -q -F -`, nunca `-a`; preparar
solo los trozos propios (`git add -p`) y revisar con `git diff --cached`.

---

## 7. Riesgos y bloqueos conocidos

- **Repositorio público:** cuidado con lo que se sube (nada de claves, ni packs de terceros pesados, ni capturas
  masivas). `docs/capturas/` pesa 1,3 GB y `raw/pack19_kermet` 773 MB sin versionar.
- **`gun.ts` (~3.000 líneas) y `main.ts` enormes:** los modelos locales y los flash se pierden si leen el archivo
  entero; dar líneas concretas en los encargos.
- **Cambios ajenos sin commit** en `dummies.ts`, `main.ts`, `world.ts` (§1): cualquier commit en esos archivos debe
  separar los trozos.
- **Móvil sin medir** (física, salas pobladas, desmembramiento): puede ir mal en el APK.
- **Cuota de Go casi agotada** este mes (~4,73 $ de 5 $ al 06/12, por un lote lanzado con `mimo-v2.6-pro`).
- **OpenCode se cuelga** si no se le cierra la entrada estándar (`</dev/null`); dos `artist-3d` a la vez se cuelgan.
- **`.github/workflows/release.yml` pasa la suite completa:** un test roto bloquea el exe y el AppImage (pasó en 0.25.0).
- **Servidores de desarrollo viejos** pueden seguir abiertos (5206, 5173) en el PC del usuario.
- **La IA local del PC** (`pc/local`) está reservada para el propio PC: no lanzar trabajadores en ella salvo que el
  usuario lo cambie.

---

## 8. Cómo dirigir a OpenCode (resumen de las normas vigentes)

- Director: decide, divide, redacta encargos autocontenidos (objetivo, rutas, qué no tocar, criterio de aceptación,
  comando de verificación, tope de 45–90 min) y revisa `git status --short` + `git diff` + capturas. Lo mecánico, a
  los agentes `coder` y `artist-3d`.
- Lanzar: `opencode run --auto --agent coder --model <modelo> -f <encargo.md> "Ejecuta el encargo adjunto." </dev/null > <log> 2>&1`
  y comprobar al minuto y medio que el log no está vacío.
- **Orden de modelos:** gratuitos (`opencode/*-free`, AMD `radeon/*`, NVIDIA Kimi) → portátil local (cuando el usuario
  lo confirme y se haya medido) → GLM (`zai-coding-plan/glm-5.3-flash`; `glm-5.4` solo lo difícil, de uno en uno; ver
  el registro compartido `glm_en_uso.md` de la configuración de OpenCode) → Go.
- **Go con autonomía pero con topes:** mirar `opencode stats --days 7 --models` antes de cada encargo; máximo 1,10 $
  por semana, 0,50 $ por sesión y 0,25 $ por encargo; flash por defecto; `mimo-v2.6-pro` solo tras un fallo real con
  flash y con el encargo ya arreglado, como mucho uno por semana y nunca desatendido; `gemini-4-argon` y `step-5`,
  nunca. Informar del gasto al cerrar cada tanda.
- Cuenta o proveedor nuevo: mensaje mínimo, el usuario confirma en su panel, y solo entonces un encargo grande.
- Al terminar cada encargo: resumen al usuario (qué se hizo, qué se verificó, qué falta, modelo y esfuerzo, gasto).
  Español de España, tuteo, y «Modelo y esfuerzo: …» al final de cada respuesta.
