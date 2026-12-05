# Traspaso 05/12 — sesión «opus/campana» (0.23.0 → 0.25.1)

Rama de trabajo: `opus/campana` (subida a GitHub, al día con `origin/opus/campana`). **No está fusionada** en la rama
por defecto `ccr-9154dbc6-lqpjb5`. Si se quiere fusionar o abrir un PR, hay que preguntar antes al usuario.
Última versión publicada: **v0.25.1** (GitHub Releases: exe portátil de Windows, AppImage de Linux y APK).

## Commits de la sesión (del más antiguo al más nuevo)

| Commit | Qué hace |
|---|---|
| 9e978db | **Sacar el arma**: sube directa a la postura buena (antes pasaba por una postura torcida); la mano izquierda espera en el bolsillo hasta 0,5 y entra al final (`vmtracks.ts`: pistolDraw, leftDraw, longDraw). |
| 073942b | **Enemigos**: brazos y piernas unidos (`enemymodels.ts` cuelga `mov_antebrazo_*`→`mov_brazo_*` y `mov_espinilla_*`→`mov_muslo_*`), fusil encarado (pivote `gunWrist`, el cañón va por +X del arma), amago antes del cuerpo a cuerpo (`meleeWind`), tambaleo con golpes fuertes, retroceso por impacto, ráfagas laterales, giro suave (`turnToward`). |
| e118336 | **Salas pobladas al generar el nivel** (`raid.ts`: `populate`, `wake`, `roomLiving`, `sleepers`). Las salas de encierro (`lockdown()`) y los jefes siguen con barreras y oleadas. |
| cd268c9 | Versión 0.24.0. |
| 6c93761 | `tools/release.ps1`: compila en local el exe (sustituye el `dist` en `release/ProvingGrounds-unida`) y el APK (Capacitor 6.2 en `%TEMP%\pg_apk`). |
| a04d589 | **Desmembramiento nuevo** (detalle abajo). |
| 67b1e9d | Voces de los enemigos (`assets/sonidos/voces`, Kokoro) y de la IA del hall (`assets/sonidos/ia`) en el repositorio, para que las releases de GitHub las lleven. |
| a1e327d | Versión 0.25.0. Su release salió **solo con el APK**: el exe y el AppImage fallaron por tests rotos que venían de antes. |
| 5ee5cd6 | Versión 0.25.1. Arregla esos tests: bucles con tope en `districtgen.ts` (reparto de calles y Dijkstra) y en `gun.ts` (búsqueda del agarre); en `tests/pack6.test.ts` el tope del arma convertida pasa de 6.000 a 7.500 triángulos (G-Series 6.491 y FX-05 6.716 desde la tarea 86, aprobado por el usuario). La release salió completa. |

## Desmembramiento (a04d589), cómo funciona

- **`src/game/gore.ts`** (nuevo, instancia única `gore`):
  - **Pool de cubitos**: dos `InstancedMesh`, uno opaco y uno aditivo (brillo), con tope `GORE_CAPS` (PC 900 / táctil 360). Si se llena, se recicla lo más viejo. Se encogen al morir, sin transparencias.
  - **Manchas**: `InstancedMesh` de cuadraditos en el suelo, unos 20 s, tope 320 / 120.
  - **`chunk()`**: pieza arrancada con cuerpo rígido de Rapier (grupo `RAGDOLL_GROUPS`) si la física está cargada; si no, balística simple. Dura ~6 s y se funde. Tope 24 / 8.
  - **`stump()`**: muñón que gotea píxeles desde un ancla (cian y el color de la pieza; chispas en los robots).
  - **`follow()`**: plano de recorte que sigue a una malla o grupo en movimiento (para las mitades cortadas).
  - **`warm()` / `warmGroup()` / `prewarm()`**: precompila los shaders del corte y del pool dibujándolos una vez, diminutos. Lo hace la pantalla de carga y, si no, un fotograma en la escena. `compileAsync` **no sirve** porque ignora los planos de recorte.
  - **`sideOf(mesh, plane)`**: indica si la malla queda delante (1), detrás (-1) o cortada (0).
- **`Dummy`** (`dummies.ts`):
  - `dismember(zone, at, power)`: una pieza; ahora llama a `sever`.
  - `blowApart(at, n, power)`: las n piezas más cercanas.
  - `derezz(at, power)`: el cuerpo entero estalla en píxeles, sin ragdoll (`noRagdoll`).
  - `slice(origin, normal, push)`: corte por un plano.
    - Las mallas enteras del lado de `normal` se ocultan y se copian a un grupo que sale despedido (`gore.chunk`).
    - Las mallas cortadas reciben materiales clonados: en la parte que se queda, `[this.clip, planoInferior]`; en la parte despedida, `[planoSuperior]`.
    - La cara del corte es una malla hija con `MeshBasicMaterial` `BackSide` en cian (naranja en los robots).
    - Si el corte se lleva el torso, `noRagdoll`.
    - `cutUndo` lo restaura al reaparecer.
  - El enemigo vivo o recién muerto se puede cortar. Un cadáver que ya es ragdoll **no**.
  - Los jefes nunca se desmiembran ni se cortan.
  - Robots (`mech`): chatarra en placas, chispas y sonido de escombros.
- **Disparadores**:
  - Bala (`main.ts`): mismos umbrales que antes; el usuario NO quiere que las armas de daño bajo desmiembren más. Escopeta a menos de 3,5 m: `blowApart(2)`.
  - Explosión (`gun.ts` `explode`): si mata, con `near = dist / radio` y `over = daño / vida máxima`:
    - `derezz` si `near < 0,35` y `over ≥ 1,5`, o si `over ≥ 3`;
    - si no, `blowApart` de 1 a 3 piezas cuando `near < 0,75`.
- **Contundencia**: `punchKill` en `main.ts` añade parón, sacudida y crujido grave (más escombros en los robots, o `bala_carne`).
- **Para las armas futuras** (filo, discos, láser, súpers): llamar a `sliceKill(d, origen, normal, empuje)` (`main.ts`, también en `window.__game`).
- **Medido**: primer corte 27 ms (antes ~950 ms, por la compilación); 9–14 ms por fotograma con el pool lleno (PC). En móvil **sin medir**.
- **Sonda**: `%TEMP%\sonda\gore.mjs [ancho alto]` hace capturas en `docs/capturas/gore/` (sin versionar). `prog.mjs` muestra los shaders que se compilan al cortar.
- **Test nuevo**: `tests/gore.test.ts` (sideOf, tope del pool, manchas).

## Reglas a mantener (del usuario, ver también CLAUDE.md y la memoria)

- Español de España con tuteo. Al final de cada respuesta: «Modelo y esfuerzo: …».
- Commits con `git -c user.name=Claude -c user.email="$(git log -1 --format=%ae)" commit -q -F -`, terminando en la línea Co-Authored-By. Nunca `git commit -a`. Se puede hacer push de `opus/campana`.
- **Cambios ajenos sin commit que NO se suben**:
  - en `dummies.ts`: practiceShadows / applyPracticeShadows / rangePractice;
  - en `world.ts`: `salaShootables`;
  - en `main.ts`: `rangeDummyLos` / `inRaid`.

  Para preparar solo los trozos propios: `stage.sh <archivo>` del scratchpad de la sesión anterior (si ya no existe, usar `git add -p` a mano). Comprobar siempre con `git diff --cached`.
- **Sin versionar**: raw/pack19_kermet, «Armas separadas/», «Armas simplificadas/», raw/pack18_soldados_seg, .delegaciones/LISTA_PENDIENTES.md, «Aportes propios/», tools/musica/entrada|referencia, test-results/ y las capturas sueltas. (Las voces ya SÍ están versionadas desde 67b1e9d.)
- No se toca: REAL_PATHS_OFF, el balanceo al andar y la respiración, la dispersión de las escopetas y la mano 68f. No se añaden luces reales.
- tsc limpio; tests por fichero con `--exclude ".claude/**"`; mirar las capturas a 960×470 y 1280×720. No cambiar los valores esperados de un test sin avisar.
- Las partidas guardadas son desechables (no hacen falta migraciones).
- El agente no puede escribir contraseñas (SSH del Steam Deck incluido): hace falta una clave SSH configurada por el usuario.

## Releases y compilación

- **GitHub**: subir una etiqueta `vX.Y.Z` lanza `.github/workflows/release.yml`, que pasa `npm test` (la suite completa: si un test falla, no sale el exe), compila con electron-builder y Capacitor y publica en Releases. Antes de subir una etiqueta, pedir confirmación al usuario (el repositorio es **PÚBLICO**, aunque CLAUDE.md dice privado).
- **Local**: `powershell -ExecutionPolicy Bypass -File tools\release.ps1 [-SoloExe]`, con los cambios ya en un commit y el juego cerrado.
- `package-lock.json` tiene una versión desfasada (0.20.0); no afecta a `npm ci`.

## Pendiente / sin comprobar

- **Rendimiento** con ~50 enemigos dormidos (salas pobladas) y con el desmembramiento, en el móvil.
- No se ha jugado a mano: enemigos nuevos, salas pobladas ni desmembramiento.
- La captura del robot cortado salió mal encuadrada (el corte funcionó según los contadores).
- Cortar un cadáver que ya es ragdoll (separar el segmento y su cuerpo físico).
- Brazos: deformación; agarres de subfusiles y pistolas ametralladoras con las referencias del usuario (memoria `project-agarre-pistolas-ametralladoras`); agarre de la L-1B (no se encontró semilla); SD 45 duplicada.
- Fusionar `opus/campana` en la rama por defecto (preguntar al usuario).
- Configurar el Steam Deck (SSH por clave, 192.168.0.120, usuario steamos): lo hará el usuario.
- El usuario va a montar un modelo local (Qwen MoE ~35B-A3B) junto a GLM 5.4 en OpenCode para tareas mecánicas.
