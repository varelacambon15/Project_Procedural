# RELEVO: dirección de Proving Grounds

**Si acabas de llegar para llevar el proyecto, empieza por aquí.** Escrito el 25/12/2026, con la versión 0.34.0 entregada y la 0.35 en marcha. Este documento manda sobre los traspasos anteriores (`docs/HANDOFF-CLAUDE.md`, `docs/PROMPT_RELEVO.md`, `docs/TRASPASO_OPUS.md`, `.delegaciones/TRASPASO_*`), que quedan como historia. Si algo de aquí contradice al código o a git, mandan ellos.

Mantenlo al día: quien dirija actualiza §2, §4 y §5 al cerrar cada bloque de trabajo.

## 1. Los primeros diez minutos

1. `git fetch origin claude/version-0.30 && git switch claude/version-0.30`. **Es la rama buena**, aunque el nombre diga 0.30. La rama por defecto del repositorio y `trabajo-24-11` están muy atrasadas.
2. Lee `CLAUDE.md` (reglas) y este documento. Donde choquen en estado o ramas, vale este.
3. `npm ci`, `npx tsc --noEmit -p .` y `npx vite --port 5199 --strictPort`.
4. Abre el juego y mira una captura del título y otra del hall antes de tocar nada.
5. Elige trabajo en §5, por orden.

Mensaje para arrancar otro chat:

> Llevas la dirección de Proving Grounds. Cambia a la rama `claude/version-0.30`, lee `RELEVO.md` entero y sigue por el primer punto de §5. Háblame en español de España, de tú.

## 2. Ramas

| Rama | Qué es | Qué hacer |
|---|---|---|
| `claude/version-0.30` | El juego al día. Todo se une aquí | Trabajar desde ella |
| `claude/shaft-tanda-2` | Segunda tanda de SHAFT//, **a medias y sin compilar** (§4.1) | Terminar y unir |
| `claude/procnet-niveles` | Niveles de Into the ProcNet hechos a mano. El 1-10 está en curso | Terminar, probar y unir |
| `astra/animaciones-2` | **41 commits de animaciones en primera persona que no están en el juego** (§4.2) | Revisar y unir |
| `claude/publicar-0.34.0` | Notas de la última versión entregada | Consulta |
| `kimi/rescate-*` | Lo que solo estaba en local. Cribado en `docs/criba-rescate-informe.md` | Consulta |
| `kimi/b-*` | Un informe de rendimiento por rama | Consulta para optimizar |
| `sonnet/*`, `opus/*`, `main`, `ccr-*`, `trabajo-24-11` | Históricas o ajenas | No empujar a ellas |

**Reglas de git del usuario:** empujar solo a ramas `claude/<tarea>`; nada de empujar ni unir en `main`, `sonnet/*`, `astra/*` o `kimi/*`; no abrir PR si no lo pide. Un commit por cambio, con los números de antes y después. Rutas concretas en `git add`, nunca `-A`. No pongas en los commits el enlace de la sesión.

**El repositorio es PÚBLICO**, aunque `CLAUDE.md` diga otra cosa. No subas:
- rutas de equipos, direcciones IP, correos, gastos, claves ni enlaces firmados;
- `docs/SINCRONIZACION-DIRECTOR.md` (orden expresa del usuario) ni `raw/pack19_kermet/`;
- fotos de referencia de terceros;
- el nombre antiguo de la familia de armas que se lanzan al recargar. Ahora es Throwaway. El anterior no debe salir en ningún sitio.

## 3. Qué quiere el usuario

### Cómo trabajar
- Español de España, de tú. Respuestas claras, sin jerga.
- Delega las decisiones: decide con criterio, sigue sin parar y enséñale resultados. Suele probar una versión cuando hay mucho hecho.
- **Mira tú las capturas antes de dar nada por bueno**, a 960×470 y 1280×720. Si se ve feo, no está hecho, aunque los tests pasen.
- Di lo que no has comprobado. Los sonidos no los puedes oír: dilo.
- Los valores esperados de los tests no se cambian sin avisarle.
- La propuesta grande de contenido se le cuenta antes de hacerla. Varias cosas hechas sin preguntar se han tenido que quitar.

### Gusto
- Ciencia ficción cercana y realista, a lo *Coded Arms*. Todo detallado y, dentro de lo posible, realista. «Parece de juguete» es la crítica que más ha repetido.
- Efectos espectaculares, a lo *Sparking Zero* o *Jump Force*, «con un toque anime pero sin ser anime anime». El Coloso y el disco cortante son la referencia: le encantan.
- Sonidos contundentes y serios. **Nada de pitidos sintéticos**: solo mezclas de grabaciones (`tools/mezcla-sonidos.py`).
- Armas basadas en reales, con cambios suficientes para que no sean copia.
- Guiar al jugador con luz, espacio y sonido, no con marcadores flotantes.

### Decisiones cerradas (no reabrir)
- **La historia la escribe el usuario**, y se contará por el escenario. Nada de voces, registros, nombres, personajes ni textos de ficción.
- **Into the ProcNet**, el modo principal, son niveles hechos a mano. Cada etapa, un único edificio y una única temática: 1 centro de datos, 2 fundición, 3 biolaboratorio, 4 laberinto, 5 núcleo. Las referencias son *System Shock* y *Coded Arms* (`docs/REFERENCIAS-DISENO.md`). Los niveles por generador se quedan en Incursión y los demás modos.
- El 1-1 gusta mucho. Azoteas: de noche y como un plató, a lo *El show de Truman*.
- Enemigos solo con vida. Desmembramiento en píxeles. Los enemigos no salen en el mapa si no se marcan.
- La parada del tiempo se queda como está. Tampoco se tocan el balanceo del arma, la respiración, la dispersión de escopetas ni la munición de reserva.
- `REAL_PATHS_OFF` sigue puesto: las animaciones remapeadas de otros juegos se veían antinaturales.
- Súperes: seis ideas más quedan aparcadas; ni empezarlas ni preguntar.
- Aparatos desplegables: 30 s como mucho. Torreta remota: pulsar suelta o recoge el mando, mantener la rompe.
- Bullpup es una disposición, no una categoría. El lanzaarpones no existe como arma.
- El hall empieza casi vacío: el mobiliario se compra en Intendencia. El campo de tiro va aparte, con ascensor.
- Arma del título: LINCE-7 en tierra oscura, sin texto descriptivo.
- Hay presupuesto de Tripo para modelos (skill `importar-modelo`, guía `docs/TRIPO.md`). Úsalo con criterio y no publiques sus enlaces.

### Preguntas abiertas (de una en una y sin insistir)
- ¿Rehacer granadero e incinerador?
- ¿Qué irá en las tres ranuras Misc del inventario?
- ¿El transportador de SHAFT// vuelve a su sala propia, una de cada tres plantas, o se queda en la cabina?
- ¿Frases de la vitrina (`hc.*.story`): se quitan o las escribe el usuario?
- Once decisiones de mundo y economía. **No se aplican sin su aprobación:** legendaria en Pesadilla 15/30/50 %; datos de forja 15/25/40; Defensa a unos 108 CR/min; +50 % al salir del ascensor; campaña ×1,5 la primera vez y −25 % las demás; gancho doble sin cargas; nombre «Hackear»; asistente del hall neutro; retirar `raidmissions.ts`; botón del modo Hack; premios de logros.
- Economía medida y sin aprobar: Pesadilla da 56 CR/min y Normal 60–69. Propuesta de precios: tienda de élite 2600→900, avanzada 850→450, épica de escaparate 1500→700; venta de legendaria 200→500.

## 4. Trabajo a medias

### 4.1 SHAFT//, segunda tanda (`claude/shaft-tanda-2`)
Diseño completo en `docs/DISENO_SHAFT_TORRE.md`. Comparación con el juego en `docs/criba-rescate-informe.md`.

**Escrito:** cofres por calidad y con llave, tres santuarios, condiciones de planta, módulos inestables, afijos de élite y ecos. Lógica pura en `torrecosas.ts`; escena en `torreescena.ts`; modelos en `props/torreparts.ts`; cambios en `torre.ts`, `torreplanta.ts`, `torremods.ts`, `raid.ts`, `raidgen.ts` y `dummies.ts` (todo en `src/game/`).

**Falta, casi todo en `main.ts`:**
1. Los ganchos `escena` y `nivel` al crear `Torre`. Es el único error de `tsc`. `lista` → `mobs.list`; `cofre` → `raid.ponCofre`; `explota` → explosión del arma y daño al jugador; `esElite` → `ELITE_KINDS`; `nombre` → `prefijo` y `relabel()`; `suena` → `fxSounds`.
2. Aviso y tecla para cofres con llave y santuarios, junto a `torreEn`.
3. Panel de tratos, y elegir módulo sin bajar de planta.
4. `onChest` → `torre.premio(at)`; `openTorre` → `torre.cartas(fin)`; `applyPerks` → `vidaTrato`.
5. Efecto de las condiciones: enemigos rápidos o letales, sin regeneración, oscuridad.
6. HUD con llaves y condición; iconos; textos `to.*` en español e inglés.
7. `tests/torrecosas.test.ts`, repasar los tests de torre, capturas y partida completa.

**Después:** tiendas (hay 1 de 8), 36 salas especiales, 17 eventos convertidos en sala, 20 eventos de planta, 8 de viaje, llegada del Purgador, jefes Archivista y Fundidor, 17 módulos y 10 combinaciones más, armas inestables y pozo diario.

### 4.2 Animaciones de Astra (`astra/animaciones-2`)
Cuatro puñetazos alternos, carrera con puños, deslizamiento, muerte en 1,6 s con tres direcciones, golpes por clase de arma, dos lanzamientos de granada, segunda inspección e invocaciones de las súperes. Unas partes son código y otras solo pruebas descartadas, con capturas.

Al unir chocan tres ficheros: `src/game/gun.ts`, `docs/astra/FALLOS.md` y `docs/astra/animaciones.md`. En `gun.ts` el golpe con el arma ya tiene versión propia (`golpe.ts`): compara las dos y quédate con la mejor, no con ambas. Prueba también recargas, carrera y muerte en el juego.

### 4.3 Nivel 1-10 y pasada final de la etapa 1 (`claude/procnet-niveles`)
Es la base del mismo edificio, con vistas al pozo, atajo abierto y un jefe con ataque anunciado y punto débil visible. Luego: cámaras rompibles, cabinas de curación con usos contados, enemigos cuerpo a cuerpo mezclados, bajones de 1-4 y 1-6, el nodo del 1-6 que tapa la compuerta, pantallas del 1-2, monitor del 1-8, las cargas del 1-9 en otro orden, y el robot de pruebas en los diez.

## 5. Qué toca, por orden

1. **HUD menos intrusivo y más pequeño, con la barra de vida rehecha.** Petición directa del usuario. Respeta el ajuste de tamaño que ya hay.
2. Cerrar SHAFT// segunda tanda (§4.1).
3. Terminar y unir el 1-10 (§4.3).
4. Unir las animaciones de Astra (§4.2).
5. **Versión 0.35.0**: suite completa, exe y APK (§7). Trae la nueva pintura de armas, los aparatos y las facciones.
6. **Optimización**, sobre todo en Android. El usuario juega en una consola portátil Android con mando, donde va mal y tarda mucho al cargar cada arma.
7. Mando en Android: juego y menús completos. Nunca se ha probado con un mando físico.
8. Repasar los niveles de las etapas 2 y 3 y después hacer a mano la etapa 2.
9. Manos: dedos ajustados por contacto con el arma, y recargas con muelles e impulsos al asentar el cargador. Ideas tomadas de `github.com/Serion89/gamedev` (MIT): encaja el método, no el código, que es para otros motores.
10. Resto: Throwaway que explota y se rehace en la mano (comprobar), cilindros y cachas de los revólveres más pobres, un enemigo «bicho» más orgánico, miras altas de la NEGEV-B, codo en el golpe cruzado, y súper y salto del Purgador (sin comprobar).

**Hecho pero sin ver en el juego:** facciones por etapa, soltar y romper la torreta remota, jefe `core`. APK de la 0.34.0: compilada, sin probar en un dispositivo. Suite completa en verde en la 0.33.0; desde entonces, solo por ficheros.

## 6. Mapa del código

| Sitio | Qué hay |
|---|---|
| `src/game/main.ts` | Une todo. Expone `window.__game` para pruebas |
| `src/game/gun.ts`, `arms.ts`, `armmodel.ts`, `vm*.ts`, `gunpose.ts` | Arma y brazos en primera persona |
| `src/weapons/` | Generador: `assembler.ts` monta, `finish.ts` y `finish-data.ts` pintan, `zonas.ts` marca qué es metal, `ligera.ts` hace la versión de los enemigos |
| `src/data/finishes.json`, `eras.json` | Familias de acabado y pinturas por época |
| `src/game/dummies.ts`, `enemymodels.ts`, `foedefs.ts`, `squad*.ts`, `facciones.ts` | Enemigos, su IA y qué gente hay en cada etapa |
| `src/game/lugar/`, `src/data/niveles/` | Niveles a mano: piezas, luz, guion y un fichero por nivel |
| `src/game/raidgen.ts`, `hackgen.ts`, `arenagen.ts`, `districtgen.ts` | Niveles por generador |
| `src/game/torre*.ts` | SHAFT// |
| `src/game/gadgets.ts`, `remote.ts` | Equipamiento y aparatos a distancia |
| `src/game/super*.ts`, `coloso.ts`, `discocorte.ts`, `animefx.ts` | Súperes y efectos |
| `src/game/mezclas.ts`, `materia.ts`, `src/data/mezclas.json` | Sonido por mezclas |
| `src/game/hall*.ts`, `ocio.ts` | Hall e Intendencia |
| `src/i18n.ts`, `src/i18n-menus.ts` | Textos en inglés y español |
| `tools/importar-modelo.mjs`, `raw/tripo/` | Entrada de modelos de fuera |
| `docs/version-0.3x-informe.md` | Qué cambió en cada versión |

Dos avisos sobre las armas:
- El color de vértice lleva la oclusión en rojo y verde, y en azul además la marca de metal. Todo lo que lo lea tiene que pasar por `marcaDe` (`zonas.ts`).
- Las armas guardadas llevan su pintura dentro: `VIGENTE` en `finish.ts` les pone el tono actual por su `id`.

## 7. Probar y compilar

**Tests.** La suite completa es lenta: por ficheros, `bash tools/relevo/tests-sueltos.sh salida.txt finish21 zonas i18n` (dos a la vez). `tsc` no revisa los tests.

**Navegador.** Playwright y Chromium con `--use-gl=angle --use-angle=swiftshader`. Partida nueva: `g.newGame(); g.start.close(); g.state = "play"`. Con `g.debug.manual = true` avanzas tú con `g.step(1/60)`; con `g.debug.noDraw = true` va mucho más rápido. `g.guard.parts` lista los fallos tragados. Un solo navegador a la vez: con la máquina cargada salen capturas en blanco.

**Herramientas en `tools/relevo/`** (con el servidor en marcha):
- `pint.mjs url salida.jpg columnas calidad arma:pintura …`: lámina de armas.
- `titulo.mjs url salida ancho alto arma pintura`: título con otra arma; deja la ficha para `showcase-weapon.json`.
- `mods.mjs`, `jefes.mjs`, `muere.mjs`: módulos de SHAFT//, jefes y muertes. Son guiones rápidos: léelos antes de usarlos.

**Compilar.** La receta que vale es `.github/workflows/release.yml`: Electron 33.2.1 con `electron-builder` para el exe y Capacitor 6.2.0 para la APK. Desde una sesión en la nube se hace a mano con esos mismos pasos.
- Sube la versión en `package.json`. El `versionCode` de Android tiene que crecer: usa 3500 o más para la 0.35.0.
- El exe pesa demasiado para enviarlo entero. Se entrega en dos partes: Electron y `juego.asar`. Mientras no cambie Electron, basta con la segunda.
- **Arranca el exe y mira la pantalla antes de entregarlo**: una versión se entregó sin que abriera.
- Publicar la release: la sesión recibe un 403. No lo rodees; la puede lanzar el usuario desde la pestaña Actions.

## 8. Otros ayudantes

El usuario usa a la vez varios chats y programas: Astra para animaciones y OpenCode para informes y tareas acotadas. Funciona bien darles un encargo cerrado, su propia rama, qué ficheros no pueden tocar y cómo se comprueba. Revisa siempre el resultado en el juego antes de unirlo, y comprueba con `git rev-list --count` que de verdad se ha unido.
