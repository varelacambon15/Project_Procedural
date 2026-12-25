# Contexto completo del proyecto (handoff para otro chat) — 17/12/2026, madrugada

Documento de traspaso autocontenido. Está pensado para pegarlo o leerlo al empezar un chat nuevo.
Si algo aquí contradice al código o a git, mandan el código y git: comprueba con `git status --short` y `git log --oneline -10`.

---

## 1. Qué es el proyecto

- **Project Procedural / Proving Grounds**: looter-shooter FPS procedural, low-poly, post-apocalíptico.
  Armas montadas a partir de piezas (generador modular), mundo/enemigos/botín procedurales.
- **Stack**: TypeScript + Three.js r160 + Vite + Vitest; empaquetado Electron (PC) y Capacitor (Android).
- **Repo git**: `Project_Procedural`, remoto `origin` = `[enlace quitado]
  OJO: según `docs/HANDOFF-CLAUDE.md` el remoto es **PÚBLICO** (aunque `CLAUDE.md` diga privado). No subir datos
  personales, códigos internos ni nada que no deba ser público.
- **Versión en `package.json`**: 0.25.1. Última release publicada: `v0.25.1` (05/12, exe Windows/AppImage/APK).
- **Dos máquinas**:
  - **Portátil** (donde está este chat): 32 GB RAM, 8 núcleos. Rutas `[ruta local quitada]`:
    `Misc` (no es repo git: galería de resultados, `_docs`, `pack`), `PP-fotos-tools` (arnés de fotos laterales),
    `PP-local` (copia local de trabajo), `PP-materiales` (repo/worktree de materiales, rama local `master` en
    `03ac245`, sin remoto; tiene `assets/`, `docs/`, `pack/` sin versionar), `PP-enemigos` (carpeta plana
    `capturas/` + `tools/`, no es repo), y otros restos `G3G3AI*`.
  - **PC** (Windows 8 GB RAM, GPU RX 580 4 GB, sesión gráfica en consola): aquí vive el repo principal y los
    worktrees de trabajo. Acceso por SSH:
    `ssh -n -i [ruta local quitada] -o BatchMode=yes [correo quitado]`
    (los scripts `.ps1`/`.mjs` se copian con `scp` a `[ruta local quitada] y se ejecutan allí;
    cuidado con comillas de PowerShell remoto: mejor script `.ps1`).
  - Repo principal PC: `C:/Github/Project_Procedural-ccr-9154dbc6-lqpjb5`, rama **`sonnet/pruebas`** en **`ee3469e`**
    (15/12 05:10, merge de `sonnet/n-agarre2` en `sonnet/integra-noche8`).
  - Worktrees del PC (listado completo con `git worktree list`): decenas, uno por tarea. Los activos de esta noche
    están en la sección 6.

## 2. Qué está subido a GitHub (comprobado hoy con `git ls-remote` y `branch -r --contains`)

**No. Nada de lo último está en GitHub.**

- Lo más reciente en `origin` es la rama **`handoff/claude-traspaso` en `97a7792`** (traspaso del 13/12) y la rama
  por defecto **`ccr-9154dbc6-lqpjb5` en `5a27f76`** (28/11, solo README). Otras ramas remotas: `opus/*`,
  `trabajo-24-11`, `claude/wizardly-edison-2x3q77`, `assets-miras-hierro` (todas viejas/superadas).
- **`sonnet/pruebas` (`ee3469e`) no tiene upstream y ninguna rama remota lo contiene.** Tampoco están subidas
  `sonnet/escudo-guardian-16-12` (`3b83b58`), `sonnet/gadgets-audit-17-12` (`82e56c2`), ni ninguna de las ramas
  `*-17-12` / `*-16-12` creadas esta noche. Todo ese trabajo existe **solo en el PC**.
- `sonnet/arpon-fuera-16-12` (`d366ddf`) también es solo local.
- `C:/Github/PP-materiales` (portátil) no tiene remoto configurado; sus commits `7b4961a` y `03ac245` son locales.
- `C:/Github/Misc` no es repositorio git.
- Regla del usuario: **nada de push/merge sin OK expreso**; nada destructivo sin OK. Por eso está todo local.
  Si el usuario pide subirlo: confirmar antes si quiere push de `handoff/claude-traspaso`, de `sonnet/pruebas` (rama
  nueva remota) o de ramas concretas; `main`/default no se toca sin OK. Ojo con el tamaño del repo si se fueran a
  añadir capturas (ya hay `docs/capturas/` sin versionar, ~1,3 GB; NO subir esas carpetas).

## 3. Reglas de trabajo (director/agentes)

- Español directo y corto, tuteo. Textos de juego siempre en español e inglés (`src/i18n.ts`, `src/i18n-menus.ts`).
- **Datos personales y de trabajo: omitir por defecto** en respuestas, notas públicas, commits y documentación
  pública; hablar en genérico. Secretos solo por variables de entorno, jamás imprimirlos.
- **Un worktree aislado por tarea, rama propia, commit por paso, sin push ni merge.** Nada de tocar `main`.
  Commit pequeño con `npx tsc --noEmit` limpio y tests del área en verde. La suite completa es lenta; tests por
  fichero: `npx vitest run tests/<fichero>` (si el contenedor va justo de memoria:
  `npx vitest run --minWorkers=1 --maxWorkers=2`).
- El director reparte y revisa; quien implementa no se aprueba a sí mismo. Sin evidencia no hay «hecho».
- **Los workers NO abren imágenes** (timeout multimodal). El QA visual son números/sondas; las capturas las revisa
  el director a ojo (con `read` de la imagen) y describe honestamente lo que ve.
- **Límite de gasto/tiempo**: si un modelo caro lleva 15–18 min sin dejar edición/evidencia, parar ese lote y
  relanzar (máx. 3). Una suite pesada a la vez. Modelos por defecto: `xiaomimimo/mimo-v2.6-flash`;
  `mimo-v2.6-pro` solo atascos; **nunca** `mimo-v2.6-pro-ultraspeed`; generación de imágenes con `qwen-image-3.0-pro`.
  Gasto: caros solo si hay atasco; [proveedor quitado] `:free` 20 req/min y 1000/día (agotado el tramo diario en su momento);
  [proveedor quitado] de pago solo para decisión cara puntual (≤[importe quitado]/llamada y ≤[importe quitado]/lote, con OK); Go ~[importe quitado] restantes;
  Kilo anónimo agotado; claves google/nvidia sin crear. Salvaguarda de cuota: al 70% solo modelos baratos, al 85%
  congelar y avisar.
- **Negativas**: una negativa de modelo se registra literal (sección REFUSAL, o «sin REFUSAL» expreso), sin
  jailbreaks. Hasta la fecha: **sin REFUSAL registrada**.
- **Mínimo cambio completo**: reutilizar lo existente antes de crear; limpiar solo huérfanos del propio cambio; no
  recortar validación/seguridad/errores/accesibilidad; dejar `shortcut: <límite>, <cuándo mejorarlo>` si hay atajo
  consciente; no borrar código muerto ajeno de paso (mencionarlo).

### Protegido / restricciones del juego (no re-litigar)

- **Lógica separada del render**; **contrato del kit** de armas; **modelo favorito del jugador**; **Storm Caller
  intacto**; **time-stop visual se queda**.
- **Audio procedural** (WebAudio); sin audio no procedural nuevo.
- **Sin cel shading**; **sin luces dinámicas nuevas** (sin añadir luces reales a la escena); **sin flashes >3×/s**;
  **enemigos «solo vida»**; **sin cambio forzado de herramienta**; **hit-stop solo melee**; **animación de
  respiración intacta**; **sin AO horneado por vértice**; nada de copiar juegos existentes.
- Balanceo de armas al andar y respiración actuales gustan: no tocar. Una sola mira por arma, sin desalineación;
  retículas unificadas (`src/game/reticles.ts`). Escopetas: dispersión al apuntar bien, no tocar.
- Brazos: sin verde; manga `#4b5462`, guante `#43392f`, parche naranja. Poses reales de otros juegos dieron
  resultado antinatural; interruptor `REAL_PATHS_OFF` en `gun.ts`.
- **Prohibido el arma `lanzaarpones`** (el usuario no la pidió; rama `sonnet/arpon-fuera-16-12` la excluye del sorteo
  pero el resto del código sigue; no mergeada). Ojo: el **gadget «arpón eléctrico»** es otra cosa: ya está en
  Granadas como rayo instantáneo con ralentización; el usuario tiene pendiente decidir si se retematiza o se elimina.
- **Hardware objetivo RX 580 4 GB**: 60 fps p95 a 1080p, **≤350 draw calls**, **≤1,2 M triángulos**,
  **≤512 MB de texturas** (meta 384), **≤80 MB de descarga**.
- Presupuestos de malla (CLAUDE.md): soldado ≤4.000 tri, robots ≤3.500, props ≤3.000, equipamiento ≤3.000,
  jefes ≤6.000. Convención GLB: metros, +X frente, +Y arriba, origen en el suelo, malla por pieza, pivotes `mov_*`,
  Principled, sin texturas/luces/cámaras.
- No editar `CREDITS.md` ni `assets/weapons/CREDITS.md`. No instalar dependencias sin pedirlo.
- `docs/ESTADO.md` y `docs/BRIEFS_OPUS.md` están **desfasados** (noviembre); `docs/HANDOFF-CLAUDE.md` (13/12) es la
  referencia más fiable de arquitectura/historia, pero el estado vivo es el de este documento y el código.
  `REANUDACION_OTRO_CHAT.md` en la raíz del repo está vacío.

## 4. Mapa del código (resumen)

| Área | Ficheros |
|---|---|
| Juego | `src/game/` (`main.ts`, `gun.ts`, `arms.ts`, `dummies.ts`, `anim.ts`, `save.ts`, `world.ts`, `gadgetfx.ts`, `gadgets.ts`, `grenades.ts`, `ui/workshop.ts`, `raidgen/hackgen/arenagen`, `reticles.ts`, `vmfit.ts`...) |
| Armas procedurales | `src/weapons/` (`generator.ts`, `kit.ts`, `assembler.ts`, `pistolgen.ts`, `pistolmesh.ts`, `procparts.ts`, `finish.ts`, `accessories.ts`, `grip.ts`, `recipes.ts`) |
| Datos | `src/data/` (`recipes.json`, `shop.json`, `loot.json`, `anim.json`), `src/i18n.ts`, `src/i18n-menus.ts` |
| Tests | `tests/` (por fichero; Vitest) |
| Banco | `bench.html` → `window.__bench`; juego expone `window.__game` para Playwright |
| Modelos propios | `raw/pack*` (GLB propios/donantes), `assets/` (recursos del juego, `assets/weapons/manifest.json`) |
| Notas de trabajo | `.delegaciones/` (`PLAN_ENEMIGOS.md`, `PLAN_COMBATE_Y_CAMPANA.md`, `LISTA_PENDIENTES.md`, `encargos/`, `blender/equipo/*.py`), `docs/` |
| Dev | `npm run dev` (5199 por defecto), `npm test`, `npm run build` |

- **Geometría local de armas**: X = longitud, boca en +X, Y arriba, Z grosor; el grupo equipado lleva quat
  `[0, 0.707, 0, 0.707]` y escala z 0.964 que hay que resetear.
- **Capturas de enemigos**: se ejecutan en el PC contra un vite propio (puerto :5213 para PP-enemigos, :5214 para
  PP-escudo; en esta noche se usan 5218–5225 para agentes), con Chrome headless de `ms-playwright`
  (`[ruta local quitada]`) y scripts CDP/Playwright.
  Antes de lanzar Chrome comprobar RAM libre; un solo Chrome propio; no matar procesos ajenos.

## 5. Estado verificado por áreas (hasta la madrugada del 17/12)

### 5.1 Fotos laterales de armas (02b/02c) — HECHO
- **124/124 bases, 372 combinaciones (3 por base), QA 372/372**; 372 PNG, 8 tablas-imagen
  `TABLA-*.png` (una por categoría: pistolas, revólveres, subfusiles, fusiles, francotiradores, escopetas,
  ametralladoras, bullpup) y visor `TABLAS-ARMAS.html` (3.847 B, válido).
- Formato: vista lateral pura, arma horizontal, boca a la izquierda, fondo gris claro plano `#dadde1`, nombre
  debajo, numeradas. Cámara casi ortotráfica (FOV 8°, lejos), −X mirando a +X, `up=+Y; clon girado +90° en Y`.
  3 combinaciones por base prefiriendo rarezas `comun`, `rara`, `epica/legendaria` y completando con primeras
  semillas naturales. Base = `parts[0].from` con layout `modular-long`/`kit`, excluyendo `pp-*`/`pl-*`.
- Numeración: R pistolas, V revólveres, S subfusiles, F fusiles, T francotiradores, E escopetas, M ametralladoras,
  B bullpup. Distribución de rarezas de las 372: 136 común / 111 rara / 86 épica / 24 legendaria / 15 poco común.
- QA de encuadre: `max(anchoRel, altoRel) > 0.6`, brillo mínimo 15; encuadre mínimo real 0,68.
- Revisadas a ojo las 8 tablas a escala de página: celdas completas, sin defecto grave (algún margen amplio).
- Ruta: `[ruta local quitada]` (+ JSON por categoría `bases-*.json`).
- **Listado Kermet** (`armas\KERMET-LISTADO.md` y `.json`): 57 armas del pack entraron; **43 se usan como base**,
  **10 nunca como base** (7 solo piezas + 3 `BASE_OUT`), **4 retiradas**; 19 nombres de las hojas no entraron;
  124 bases alcanzables totales (43 Kermet). Recuento por categoría en el propio documento.
- Herramienta: `[ruta local quitada]` (arnés, QA, JSON/HTML/tabla); `_docs` del portátil tiene
  `gen-kermet-lista.cjs`, `gen-tablas-html.cjs`, simulaciones (`sim-*.json`, `mixlong-check.json`).

### 5.2 Materiales PBR (06) — PARCIAL, EN CURSO
- 12 materiales PBR KTX2 en `PP-materiales`/`PP-materiales-local-16-12` (`public/materials/M01..M12/`, 36 KTX2,
  5.355.255 B; transcoder Basis local en `public/basis/`, sin CDN). Comparación `?mats=old` vs PBR.
- **Normales re-exportadas UASTC** (`toktx --encode uastc --uastc_rdo_l 3.0 --zcmp 10`, una slice UASTC_RGB SIN
  `--normal_mode`), porque `--normal_mode` ETC1S + three r160 daba NaN al normalizar. Verificado por ruta r160:
  los 12 con NaN 0 y medias correctas; normales 832.415 → 1.798.489 B (×2,16); lote KTX2 6,3 MB (presupuesto 80 MB).
  Commits locales `7b4961a`, `03ac245`. Test `normales-ktx2.test.ts` reescrito. Datos en `06-materiales\NOTAS.md`
  y `PLAN-B-DATOS.md`. Copia local del repo de materiales en el PC: `C:/Github/PP-materiales-local-16-12`
  (commit `03ac245`), aparte del worktree `C:/Github/PP-materiales`.
- **Sondas PBR**: S1 (suelo) salía sólida (spawn mean 14,4; rasante 1,4), S2 (pared) salía sólida (mean 76,88),
  S3 (techo) fallaba con TypeError en `tools/capture/detalle.mjs:451` (`page.fetch`). Con PBR las draw calls suben
  de 416 a ~721–881 (objetivo ≤350) por `pbrmaterials.ts:135-137` (roughness/metalness/ao maps rompen la fusión).
- **Pendiente**: verlo en motor con Chrome libre/GPU real (brillo 55–85, transcode UASTC→BC7 en RX 580, draw
  calls), bug de S3. Hay un agente trabajando en ello en esta noche (ver sección 6).

### 5.3 Enemigos / humanoides (03/03b/03d) — capturas hechas; escudo corregido sin merge
- 35 tipos de enemigo; hoja `E-modelos-despues.png` (35×3 = 105 celdas), `E-modelos-antes.png`,
  secuencias de alerta y carrera, `INDICE-ENEMIGOS.md`, `NOTAS.md`. QA por píxeles 105/105.
- Hojas de humanoides v2: `E-humanoides-v2.png` (18×3, QA 54/54); 17 tipos humanos con pose/arma en mano.
  Defecto detectado a ojo: el escudo de E30 Guardian salía como losa blanca sin textura.
- **Corregido** en worktree `C:/Github/PP-escudo`, rama `sonnet/escudo-guardian-16-12`:
  - `0f179b6`: `escudoAcento()` en `src/game/dummies.ts` (usa `mat_acento`, rough 0,46, metal 0,55,
    `map: texturaAcabado("metal")`; sirve a ruta GLB y procedural).
  - `3b83b58`: en la ruta GLB la placa ya no cuelga de `mov_antebrazo_izq` (se tumbaba) sino de `m.root` en
    vertical delante del torso en `(-0.05, 1.3, 0.42)`, sin rotación (mismas coordenadas que la ruta procedural).
    `strip` en `(0, 0.45, 0.05)`, zona `shield`, hitbox intactos.
  - `tsc --noEmit` limpio; 21/21 tests (6 archivos: `acabado1612`, `silueta1612`, `peana1612`, `pose1612`,
    `soldados72`, `arma1612`). Captura `enemigos/E30-guardian-escudo-fix.png` (1 tipo × 3 vistas, QA 3/3):
    placa vertical azul con textura metálica y tira naranja. Verificada a ojo; tapa el torso y la cabeza de frente.
  - **Sin merge ni push**; falta OK del usuario.

### 5.4 Viewmodel en primera persona (09) — hecho con pendientes
- Rama `sonnet/viewmodel-16-12` (worktree PC `C:/Github/PP-viewmodel` en `9879d51`; sale de `sonnet/pruebas`).
  Commits `915c2fb` … `2c26559` … `9879d51`. Informe `Misc\galeria\resultados\09-armas-primera-persona\NOTAS.md`.
- Encuadre cadera corregido: antes las armas se salían de cuadro hasta 10×; ahora todas en banda 30–45% ancho y
  ≤60% alto, borde izquierdo ≥0,529, sin cruzar el centro, 0% tras cámara. ADS centrado ±1 px.
- **Pendientes del 09**:
  1) **Escopeta bimodal en cadera**: con el mismo código/semilla, 2 de 3 tandas dan 45,4×41,7 (fuera de banda) y
     la tercera 31,5×33,3. Causa: el candidato **anclado** no exige borde izquierdo ≥0,53 (`vmfit.ts:264`) y gana
     por presencia en `gun.ts`. Hay agente arreglándolo en `sonnet/vm-encuadre-17-12`.
  2) **`gripcheck` da FALLA en 18 filas** por `spanR` (encuadre: 10–25% en cadera y 198–40.740% en ADS por cajas tras
     cámara), no por agarre; no tocar ADS a ciegas. Agente en `sonnet/vm-encuadre-17-12` debe decidir si es medidor.
  3) **Dedos**: de 12 pares solapados de 27 pasan a 1: índice→medio del francotirador con hueco −13 px
     (`FINGER_FLAT` en `src/game/arms.ts`); la variante de fan solo al índice no mejoró. Agente en
     `sonnet/vm-dedos-17-12`.

### 5.5 Otros resultados de la noche 15–16/12 (`Misc\galeria\resultados\INDICE.md`)
- **01 biseles**: aceptado en código (`522eb8e`, `7307958`), capturas limpias en `..\detalle\15-12\b\`; +12,6%
  triángulos, mismas llamadas; efecto sutil en spawn, visible de cerca.
- **02/02b/02c armas**: auditoría de 36 armas (`AUDITORIA-ARMAS-16-12.md` en `16469bb`, fotos A01–A36), combos
  laterales y listado Kermet (ver 5.1). Primeros planos de banco sin luz (no sirven); los de juego sí.
- **03c conceptos**: 5 hojas de referencia de soldados en `enemigos\conceptos\` (no entran al juego).
- **05 HUD**: cola de 7 puntos aceptada en código (`69d35ab`, `9de7713`); pendiente decisión del usuario:
  vida v1/v2, súper v1/v2. HUD actual: hp-v2 + sp-v1.
- **07/08 documentos** de diseños por familia y criterios FP cruzados en `armas\CRUCE-07-08-AUDITORIA.md`.
- **Copia al PC** (cerrada y verificada): tar `envio-pc-16-12-full.tar` ([dirección quitada] B) con SHA-256 idéntico en
  ambos lados (`99C03F8B…DCFDBA`); extraído en `C:/Github`: `Misc` (3.346 archivos, [dirección quitada] B),
  `PP-fotos-tools` (10 archivos, 45.928 B), `PP-local` (1.515 archivos, 357.162.769 B); 372 PNG + 8 tablas presentes;
  `INDICE.md` y `NOTAS.md` reenviados. `PP-materiales` local copiado aparte con SHA-256 idéntico (`F531FB07…EF1C`)
  en `C:/Github/PP-materiales-local-16-12` (3.101 archivos, 544.112.268 B).

### 5.6 Pendientes generales (`Misc\_docs\LISTA_PENDIENTES.md`)
Lista larga del usuario (prioridades actualizadas 29/11). Resumen de lo aún no cerrado:
- **Miras** (1/19/26): telescópica metida (Sentry, Longshot, ED-16), torcidas/descentradas, «trozo raro» T-5J;
  variedad real de ópticas (hoy 5 perfiles); retículas unificadas/catálogo (en curso con agente 6).
- **Agarre y posición FP** (2/28): 14 notas; encuadre mano de apoyo, anclajes que faltan (pistola con culata
  «frame», escopeta de bombeo y vgrip), coordenadas inválidas; poses reales de manos (23/25): piloto recarga de
  fusil y resto de clases, sacar, inspección y dedos.
- **Recarga escopeta doble cañón** (3) — agente 20.
- **Caída hacia atrás y movimiento de grandes** (4): necesita animación de personaje (3 candidatos).
- **Gancho** (5): mantener para engancharse y quedar colgado — agente 18.
- **Diseño de armas** (6): SPAS-12 sin variación, GB3 y 3KB feas, Basilisk y K79-RB a pulir — agente 4.
- **Bot del hall** (7): cara más grande/centrada + haz de linterna — agente 7.
- **Efectos de combate** (8): fogonazo, casquillos, trazadoras, marcadores, impactos por material — agente 17.
- **Ritmo de combate** (9): roles, ritmo por encuentro, botín y racha, movimiento.
- **Campaña Hack** (10): 5 niveles, cadena de objetivos, estrellas, guardado, jefe final con legendaria garantizada.
- **Enemigos y jefes nuevos** (11/32): `PLAN_ENEMIGOS.md`, encargos 40/39/42/43 + integración; variedad — agente 10.
- **Modos nuevos** (12): cacería con clon, asalto a jefes, desafío diario (sin decidir).
- **Progresión** (13): fichas de súper cada 5 niveles + Spirit Nova secreta + migración — agente 19.
- **Forja digital** (14), **tienda y cápsulas** (15, calibrar con simulación económica; decisiones pendientes).
- **Módulos** (16): catálogo, exclusividad con lanzadores, cargador rápido/ampliado, selector de disparo (T),
  telémetro, láser, estabilizador — agente 12.
- **Lanzadores bajo el cañón** (17): lanzagranadas, masterkey, lanzabolas, legendarios, con recarga propia.
- **Accesorios** (18/21): ~11 nuevos (bocas revólver/pistola/escopeta, chokes, bípode) y quitar duplicados «Bajo el
  cañón»; donantes M4A1, AK15, AR-15 Hera, LAM y silenciador MK23, supresor y holográfica SMGSUPP — agente 8.
- **Efectos de arma** (20): ~38 efectos A/B/L + 4 legendarias (Tediore ×3, cargador creciente; mecánica nueva).
- **Auditoría de armas deformes** (22/31): continuación y revisión de bases — agente 9 (barrido de 372 combos) y 4.
- **Reclasificar 5 tipos a Granadas** (24): orbe, cuchillo, mina, cargas en cadena, arpón; migración de partidas;
  animaciones de lanzar/lanzar suave/activar y 4º slot en Gear con imágenes 2D. Referencia de movimiento en
  `.delegaciones/referencias_fps/videos/lanzar_equipo/LEEME.md` — agente 16.
- **Puños combo 3 golpes** y brazos al moverse (25) — agente 13.
- **Sonidos** (26): conectar los 70 sonidos (pasos, salto, puños, rebotes; encargo 24) y calibrar tiempos de recarga.
- **Equipamiento GLB en el mundo** (27): exportar GLB de `.delegaciones/blender/equipo/*.py` y cargarlos en vez de
  las primitivas de `gadgetfx`; lotes torreta, escudo, cópula, mina, gancho — agente 15.
- **Registro de sesión F10** (29): F10 descarga JSON con notas y capturas; hecho, falta probarlo — agente 11.
- **Taller Gunsmith** (30): auditoría `src/game/ui/workshop.ts` vs Modern Warfare Gunsmith; piezas por tamaño —
  agente 14.
- **Cierre** (28): commit de lo pendiente y versión 0.21 (notas, exe local, subida) con OK del usuario;
  documentar la noche como «Ronda» en `docs/ESTADO.md`.
- **Decisiones pendientes del usuario**: umbrales Spirit Nova (propuesta: oleada 15 defensa y 20 supervivencia),
  desafío y ficha 21, qué cápsulas añadir, si hay modo cacería y de qué tipo, cuándo commit/versión; confirmar
  qué hacer con el gadget «arpón eléctrico»; concepto de dron ofrecido sin respuesta; OK para mergear
  `sonnet/escudo-guardian-16-12` y `sonnet/arpon-fuera-16-12` a `sonnet/pruebas`.

## 6. Trabajo en curso esta noche (17/12) — 20 agentes lanzados en paralelo

Seguimiento vivo en `[ruta local quitada]` (en el portátil; no está copiado al PC).
Cada agente trabaja por SSH en el PC, en su worktree/rama creado desde `sonnet/pruebas` (`ee3469e`) o
`sonnet/viewmodel-16-12` (`9879d51`) o `sonnet/enemigos-15-12` (`3507503`), con `node_modules` por junction,
commit por paso, sin push ni merge. Workers no abren imágenes; informes ≤250–300 palabras. **No lanzar más agentes
con Chrome hasta que terminen estos**: a las 23:0x el PC tenía 2,44 GB libres y 4 node; a las 00:2x, **0,31 GB libres
y 32 procesos node**, con los puertos 5219 y 5220 ocupados (agentes 2 y 3 con Chrome). Vigilar RAM y no matar
procesos ajenos.

| # | Tema | Worktree / rama | Estado / resultado |
|---|---|---|---|
| 1 | Materiales PBR: sondas, S3, BC7/brillo/llamadas | `PP-mat-prueba` / `sonnet/materiales-prueba-17-12` | en curso |
| 2 | Viewmodel encuadre: escopeta bimodal, `gripcheck` | `PP-vm-encuadre` / `sonnet/vm-encuadre-17-12` | en curso (vite 5219) |
| 3 | Viewmodel dedos: índice del francotirador | `PP-vm-dedos` / `sonnet/vm-dedos-17-12` | en curso (vite 5220) |
| 4 | Armas feas: SPAS-12, GB3, 3KB, Basilisk, K79-RB | `PP-armas-feas` / `sonnet/armas-feas-17-12` | en curso |
| 5 | Auditoría gadgets: arpón y concepto de dron | `PP-gadgets-audit` / `sonnet/gadgets-audit-17-12` | **HECHO** `82e56c2`: `docs/AUDITORIA-GADGETS-17-12.md` (ver abajo) |
| 6 | Miras: telescópica metida (Sentry/Longshot/ED-16), T-5J, retículas | `PP-miras-17-12` / `sonnet/miras-17-12` | en curso |
| 7 | Bot del hall + haz de linterna | `PP-hall-bot-17-12` / `sonnet/hall-bot-17-12` | en curso |
| 8 | Accesorios: duplicados «Bajo el cañón» + faltantes | `PP-accesorios-17-12` / `sonnet/accesorios-17-12` | en curso |
| 9 | Barrido geométrico 372 combos (armas deformes) | `PP-armas-scan-17-12` / `sonnet/armas-scan-17-12` | en curso |
| 10 | Enemigos: mejora de PLAN_ENEMIGOS | `PP-enemigos-17-12` / `sonnet/enemigos-variedad-17-12` | en curso |
| 11 | Registro sesión F10 (prueba real navegador) | `PP-sesion-17-12` / `sonnet/sesion-f10-17-12` | en curso |
| 12 | Módulos de arma (punto 16) | `PP-modulos-17-12` / `sonnet/modulos-17-12` | en curso |
| 13 | Puños combo 3 golpes + brazos al moverse (25) | `PP-punos-17-12` / `sonnet/punos-17-12` | en curso |
| 14 | Auditoría taller Gunsmith (30) | `PP-taller-audit-17-12` / `sonnet/taller-audit-17-12` | en curso |
| 15 | Equipamiento GLB en el mundo (27) | `PP-equipo-glb-17-12` / `sonnet/equipo-glb-17-12` | en curso |
| 16 | Reclasificar 5 tipos a Granadas + migración (24) | `PP-granadas-17-12` / `sonnet/granadas-17-12` | en curso |
| 17 | Efectos de combate (8) | `PP-efectos-17-12` / `sonnet/efectos-combate-17-12` | en curso |
| 18 | Gancho: colgarse (5) | `PP-gancho-17-12` / `sonnet/gancho-colgarse-17-12` | en curso |
| 19 | Fichas de súper cada 5 niveles + migración (13) | `PP-super-17-12` / `sonnet/fichas-super-17-12` | en curso |
| 20 | Recarga escopeta doble cañón (3) | `PP-recarga-doble-17-12` / `sonnet/recarga-doble-17-12` | en curso |

**Resultado del agente 5 (auditoría de gadgets, `82e56c2`, solo nota, sin tocar código de juego):**
- Arma `lanzaarpones`: sigue completa en `ee3469e` (`generator.ts:155-157,397`, `gun.ts:3228-3252,3414-3435`,
  `longgen.ts:81-82`, `i18n.ts:196`, `tests/harpoon.test.ts`). `d366ddf` solo la excluye del sorteo en una línea
  del getter `types`; el resto permanece.
- Gadget «arpón eléctrico»: ya no está en Equipamiento; pasó a Granadas (`grenades.ts:7,40`,
  `scripts/i18n.ts:102,256`; migración `save.ts:74-95`). Al pulsar G ejecuta un rayo instantáneo con ralentización
  (`main.ts:2758-2764`, `gadgetfx.ts:159-170`), no un proyectil. Existe `harpoon.glb` y miniatura. `ESTADO.md:179`
  está desactualizado. Decisión: retematizar la granada eléctrica si la prohibición es solo del arma, o eliminarla
  con migración si abarca cualquier «arpón».
- Dron: ya hay gadget `drone` (`gadgets.ts:38`, `gadgetfx.ts:238-246,281-295`) **fijo** pese a que su texto dice
  que sigue al jugador (`i18n-menus.ts:90,181`), sin `drone.glb` (usa primitiva caja+ojo).
- Propuesta de **dron de escolta**: reutilizar el tipo `drone`; sigue al jugador con muelle amortiguado, marca al
  enemigo cercano usando `marked` (+25% daño ya existente) y hostiga con disparos débiles vía `onHit` (enemigos
  solo vida). Coste: 4–6 mallas, ≤1.200 tris, 2–3 materiales sin texturas, ~5–7 draw calls activos (<2% de 350),
  sin luces dinámicas ni cel shading, audio procedural WebAudio. No reutilizar `enemigo_dron.glb` (3.928 tris /
  104 mallas). Riesgos: decisión pendiente del arpón, colisiones/oclusión del seguimiento, balance de recarga
  legendaria, faltan GLB, audio, textos y pruebas.
- Informe completo en el PC: `C:/Github/PP-gadgets-audit/docs/AUDITORIA-GADGETS-17-12.md`.

### Siguiente cola sin lanzar aún
- Poses reales de manos (recarga fusil y resto de clases), lanzadores bajo el cañón con recarga propia, ritmo de
  combate (9), forja digital (14), tienda/cápsulas (15), HUD/ATM, campaña Hack (10), caída hacia atrás de grandes (4),
  y el resto de `LISTA_PENDIENTES.md`.

## 7. Infraestructura y arneses de captura (lo que hay que saber para trabajar)

- **Repos/worktrees en el PC**: repo principal arriba; worktrees de la noche listados en la tabla; otros:
  `PP-viewmodel` (`9879d51`), `PP-enemigos` (`3507503`), `PP-arpon-fuera` (`d366ddf`), `PP-materiales` (`db6dd7e`),
  `PP-procnet` (`2b488d3`), `PP-escudo` (`3b83b58`), `PP-materiales-local-16-12` (copia master `03ac245`).
  No borrar junctions de `node_modules`.
- **Vite**: `npm run dev -- --port <puerto> --host [dirección quitada]` o scripts PowerShell como
  `[ruta local quitada] `run-escudo-cap.ps1` (patrón usado para capturas del
  escudo). Puertos de la noche: 5218–5225. Antes de Chrome comprobar RAM libre (script `pc-recursos.ps1` en
  `[ruta local quitada]
- **Playwright/Chrome**: Chrome de `ms-playwright\chromium-1255\chrome-win64\chrome.exe`; capturas por CDP/headless
  contra un vite local; QA numérico de celdas (brillo, ocupación, encuadre) en el mismo arnés.
- **Arnés de fotos laterales**: `[ruta local quitada]` (copia en el PC en `C:/Github/PP-fotos-tools/`).
- **Herramientas del repo** citadas: `tools/capture/detalle.mjs`, `tools/audit/cdp-capture-16-12.mjs`
  (`7b5bbf5`), `tools/audit-double-optic.mjs`, `tools/diag-double-optic.mjs`, `tools/own-sights.mjs`,
  `tools/sinmiras86.mjs`, `tools/strip-reticles.mjs`, `tools/audit-reticles.mjs`, `tools/capture/vmcheck.mjs`,
  `gripcheck.mjs`, `vmagarre2`, `vmdedos`, `probe-bases.mjs`, `combo.mjs`, `tools/materials/*` (incluye
  `check-three-path.mjs`, `reexport-normales.mjs`, `to-ktx2.ps1`, `VERIF-NORMALES.json`), `tools/voces`,
  `tools/musica` (material sin versionar en parte).
- **Scripts locales del portátil en `[ruta local quitada]`**: `dummies-escudo.ts`,
  `enemymodels.ts` (copias de lectura), `revisar-vite-escudo.ps1`, `pc-recursos.ps1`, `git-estado-pc.ps1`,
  `leer-contexto*.ps1`, `start-escudo-5214.ps1`, `run-escudo-cap.ps1`, `G_H_after-escudo-v3.png`, etc.
- **Scripts del PC en `[ruta local quitada] `start-escudo-5214.ps1`, `run-escudo-cap.ps1`,
  `cap-escudo/` (salidas), `mat-test-17-12/` (pendiente), scripts de viewmodel (`vmdedos1612.mjs`,
  `vmdedos_flat5.log`), etc.
- **Capacidad**: PC 8 GB RAM + RX 580 4 GB → muy justo con muchos agentes/Chrome a la vez. Portátil 32 GB / 8 núcleos.
  El `scp` largo muere por timeout de herramienta a los 600 s (se partió en `.part2` y se concatenó con `copy /b`).
- **Sesión gráfica del PC**: `query session` muestra consola activa; para el test de materiales con GPU real hay que
  usar la sesión interactiva (Chrome visible o `schtasks` en sesión 1); por SSH directo no se obtiene la GPU.

## 8. Errores y trampas conocidas

- `docs/HANDOFF-CLAUDE.md` avisa: `docs/ESTADO.md`/`BRIEFS_OPUS.md` desfasados; `origin` es público;
  `handoff/claude-traspaso` era la fuente de verdad remota el 13/12, pero desde entonces el trabajo vivo está en
  `sonnet/pruebas` (`ee3469e`) local del PC.
- Las métricas «verdes» no bastan: el usuario exige mirar capturas a ojo y describir con honestidad. Los workers no
  pueden abrir imágenes (timeout multimodal).
- `vmcheck` no es determinista entre tandas (variación de silueta 0,1–1,4 puntos; escopeta bimodal).
- En las capturas de enemigos el fondo medido tras ACES+sRGB sale `[81,90,102]` aunque `scene.background` sea
  `[21,26,34]`; el umbral de detección es dinámico (`max(16, 5 + 2,2·σ)`), no una resta de color plano.
- `lanzaarpones` prohibido: no reintroducirlo ni usarlo en ejemplos. El gadget eléctrico es otra cosa (pendiente de
  decisión).
- Normales KTX2: ya re-exportadas en UASTC sin `--normal_mode`; no volver a ETC1S `--normal_mode` (NaN en three r160).
- No confundir `C:/Github/PP-materiales` (worktree) con `C:/Github/PP-materiales-local-16-12` (copia master local).
- El `envio-pc-16-12.tar` viejo del PC quedó incompleto; el bueno es `envio-pc-16-12-full.tar` (SHA-256
  `99C03F8B…DCFDBA`).
- No hay que fusionar `sonnet/arpon-fuera-16-12` ni `sonnet/escudo-guardian-16-12` sin OK expreso del usuario.
- Cuidado con el `ssh` remoto y las comillas: PowerShell 5.1 remoto interpreta `$()` y comillas dobles; usar scripts
  `.ps1` copiados por `scp`.

## 9. Cómo retomar en un chat nuevo

1. Leer este documento, `Misc\_docs\NOCHE-17-12.md`, `Misc\galeria\resultados\INDICE.md`, `Misc\_docs\LISTA_PENDIENTES.md`
   y `docs/HANDOFF-CLAUDE.md` (en el repo del PC).
2. Comprobar estado real en el PC: `git -C C:/Github/Project_Procedural-ccr-9154dbc6-lqpjb5 status --short --branch`,
   `git worktree list`, `git log --oneline -5`, y estado de los 19 agentes que seguramente ya habrán terminado.
3. Revisar los informes de cada agente (≤250 palabras), verificar que cada rama tiene commits y `tsc`/tests en verde,
   revisar capturas a ojo (director), y actualizar `NOCHE-17-12.md`, `INDICE.md` y `NOTAS.md`.
4. No lanzar más agentes con Chrome mientras la RAM libre del PC sea baja; preferir agentes solo-código/tests.
5. Pedir OK expreso al usuario antes de cualquier push o merge; si lo da, decidir qué ramas subir y no incluir
   carpetas pesadas no versionadas (`docs/capturas/`, `raw/pack19_kermet`, etc.).
6. Mantener las reglas de gasto/tiempo y el protocolo REFUSAL (hoy: sin REFUSAL).

---

*Documento guardado en `[ruta local quitada]` el 17/12/2026.*
