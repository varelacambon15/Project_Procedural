# RELEVO: dirección de Proving Grounds

**Si acabas de llegar para llevar el proyecto, empieza por aquí.** Escrito el 25/12/2026, con la versión 0.35.0 entregada; el 27/12 se compiló la 0.36.0 (compilada en `ac95942a`). Este documento manda sobre los traspasos anteriores (`docs/HANDOFF-CLAUDE.md`, `docs/PROMPT_RELEVO.md`, `docs/TRASPASO_OPUS.md`, `.delegaciones/TRASPASO_*`), que quedan como historia. Si algo de aquí contradice al código o a git, mandan ellos.

Mantenlo al día: quien dirija actualiza §2, §4 y §5 al cerrar cada bloque de trabajo.

## 1. Los primeros diez minutos

1. `git fetch origin claude/version-0.30 && git switch kimi/direccion`. **La rama de dirección es `kimi/direccion`**; une en ella `origin/claude/version-0.30` y lo que valides de `deepseek/*` y `claude/*`. La rama por defecto del repositorio y `trabajo-24-11` están muy atrasadas.
2. Lee `CLAUDE.md` (reglas) y este documento. Donde choquen en estado o ramas, vale este.
3. `npm ci`, `npx tsc --noEmit -p .` y `npx vite --port 5199 --strictPort`.
4. Abre el juego y mira una captura del título y otra del hall antes de tocar nada.
5. Elige trabajo en §5, por orden.

Mensaje para arrancar otro chat:

> Llevas la dirección de Proving Grounds. Cambia a la rama `kimi/direccion`, lee `RELEVO.md` entero y sigue por el primer punto de §5. Háblame en español de España, de tú.

## 2. Ramas

| Rama | Qué es | Qué hacer |
|---|---|---|
| `kimi/direccion` | Rama de dirección: aquí se integra y empuja el trabajo validado | Trabajar desde ella |
| `claude/version-0.30` | Base que mantiene el otro chat de Claude | Unirla en `kimi/direccion`; no empujarla |
| `claude/procnet-niveles` | Niveles hechos a mano. Los diez de la etapa 1, unidos con su pasada final | Consulta |
| `astra/animaciones-2` | Animaciones en primera persona, ya unidas en parte (§4.2) | Consulta |
| `claude/publicar-0.34.0` | Notas de la última versión entregada | Consulta |
| `kimi/rescate-*` | Lo que solo estaba en local. Cribado en `docs/criba-rescate-informe.md` | Consulta |
| `kimi/b-*` | Un informe de rendimiento por rama | Consulta para optimizar |
| `sonnet/*`, `opus/*`, `main`, `ccr-*`, `trabajo-24-11` | Históricas o ajenas | No empujar a ellas |

**Reglas de git del usuario:** dirección empuja solo a `kimi/direccion`; DeepSeek, a `deepseek/<tarea>`; el otro chat de Claude, a `claude/*`. Nada de empujar ni unir en `main`, `sonnet/*` o `astra/*`; no abrir PR si no lo pide. Un commit por cambio, con los números de antes y después. Rutas concretas en `git add`, nunca `-A`. No pongas en los commits el enlace de la sesión.

**El repositorio es PÚBLICO**, aunque `CLAUDE.md` diga otra cosa. No subas:
- rutas de equipos, direcciones IP, correos, gastos, claves ni enlaces firmados;
- `docs/SINCRONIZACION-DIRECTOR.md` (orden expresa del usuario) ni `raw/pack19_kermet/`;
- fotos de referencia de terceros;
- el nombre antiguo de la familia de armas que se lanzan al recargar. Ahora es Throwaway. El anterior no debe salir en ningún sitio.

## 3. Qué quiere el usuario

### Cómo trabajar
- Español de España, de tú. Respuestas claras, sin jerga.
- Delega las decisiones: decide con criterio, sigue sin parar y enséñale resultados. Suele probar una versión cuando hay mucho hecho.
- **Pero hay mucho hecho sin su supervisión, y avisa de que gran parte se quitará o cambiará.** La lista está en `docs/POR-REVISAR.md`: no la amplíes ni construyas encima hasta que la vea.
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

### 4.1 SHAFT//: lo que falta del diseño

Hecho y probado en el juego: módulos y combinaciones, cofres con llave, santuarios con tratos, condiciones de planta, enemigos con afijos, cinco tiendas, diez eventos de planta, tres salas especiales (tragaperras, doble o nada y cofres cebo), la llegada del Purgador, armas inestables y corruptas y el pozo diario (`src/game/torre*.ts`; los textos llevan el prefijo `to.`). Falta, según `docs/DISENO_SHAFT_TORRE.md`: taller, arsenal de bolsillo, máquina expendedora, robar y tienda corrupta, 33 salas especiales, eventos de sala, de planta y de viaje, Archivista, Fundidor y un acabado propio para las armas inestables. Peso, Ofrenda y el módulo legendario ya están comprobados en juego con sus efectos antes/después y capturas a 1280×720 y 960×470 (25/12): sin pendientes de ver en esos tres. Ojo: el modo se abre al superar el 1-10; para probarlo antes, Ajustes → desarrollo → abrir todo.

### 4.2 Animaciones de Astra (`astra/animaciones-2`)

Unidas, pero no enteras. Entran la caída y el rebote del arma según la altura, las inspecciones nuevas y la corrección de carga al cambiar rápido de arma. Se descartan, tras compararlas en capturas: la carrera con puños (apenas se movían), el lanzamiento de granada (mano abierta y sin granada) y el golpe por clase (se queda el de `golpe.ts`).

### 4.3 Etapa 1 de ProcNet

Terminada y unida: diez niveles, cámaras que se rompen, cabina de curación con usos contados y mezcla de enemigos. El robot de pruebas acaba los diez. Falta mirar: rutas alternativas en 1-1 y de 1-5 a 1-10, y bajones de rendimiento del 1-6 y del 1-10. En el 1-3 algún paso es justo (menos de 1 m).

### 4.4 Etapas 2 a 10 (generador)

`tools/relevo/andar.mjs` comprueba con todo colocado que se llega andando a cada sala. Con tres sorteos por nivel (semillas 7, 101 y 202), los 270 bien.

### 4.5 Torretas desplegables con vida

Implementado y comprobado: mini torreta 12→9 s y 180 PV, supresión 10→8 s y 220 PV, remota 17→12 s y 260 PV, súper 600 PV sin cambiar sus 20 s. Las tres de equipamiento escalan con rareza; drones, reconocimiento y coche no cambian. Los enemigos cercanos pueden elegirlas, los impactos y el área les quitan vida y a cero se retiran con chispas/humo. Se conserva la prioridad de señuelos y núcleo, se limpian las órdenes viejas de escuadra y la elección usa una caché de 0,2 s. La expectativa de migración de una remota guardada cambió de 18 a 12,7 s por la reducción pedida, avisado al usuario.

Evidencia: `npx tsc --noEmit -p .` limpio; 79 pruebas verdes en los ficheros afectados, incluidas 11 nuevas de `tests/torretas-vida.test.ts`. Está en `5b06c741`; su mensaje heredado dice «no visto en juego», pero quedó desactualizado: después sí se ejecutó y miró la prueba real. En ella, mini común 180→140→0 PV, 9,1 s en la semilla usada, cero blancos y cero torretas vivas al destruirla. Capturas miradas a 1280×720 y 960×470: impacto ámbar, explosión y humo posterior, sin malla residual. No se comprobaron sonidos, rendimiento con oleada densa, jefes de núcleo/etapa ni una pelea larga con todas las clases de enemigo. Revisión independiente inicial corregida (escuadra, núcleo, rendimiento y restos tras destruir); segunda pasada cerrada **sin hallazgos bloqueantes**, con `tsc`, 11/11, 5/5 y 59/59 repetidos por el revisor.

### 4.6 Parpadeo contado por el usuario

No hay causa confirmada ni corrección aplicada: falta saber qué parpadea y en qué modo. La exploración descartó la caducidad de aparatos como causa general. Candidatos para reproducir, no para cambiar a ciegas: profundidad/Z-fighting, cambio de LOD al variar FOV y sustitución del modelo provisional por GLB. Las titilaciones de lámparas, señuelo, botín, Purgador y corrupción son intencionadas; no confundirlas con el fallo.

### 4.7 A1: exploración estática de 1-8 y 1-10

**Resuelto el 27/12.** El 1-10 tenía un atasco real (la puerta norte se cerraba con el jugador fuera) y el 1-5 otro (subido a un palé, el montacargas no arrancaba); los dos arreglados. `tools/relevo/juega-nivel.mjs <url> [niveles] [semilla]` camina con las teclas y usa los aparatos con E: los diez niveles de la etapa 1 se terminan sin atascos. No prueba la dificultad: el robot no pierde vida. Lo de abajo queda como estaba.

Solo lectura, sin geometría cambiada. El explorador ejecutó `niveles-mano` 70/70 y `niveles-pasos` 20/20; esas pruebas no simulan vida real, caídas ni los aguantes con su tiempo real, así que no bastan para cerrar A1.

- **1-8:** las tres rutas a la tarjeta miden 30,7/38,8/60,2 m; mantenimiento tiene retorno por `trasera`, el puente elevado es transitable en ambos sentidos según `Red` y hay dos retornos del rehén a la salida (58,5/62,1 m). Holguras estáticas mínimas: `control` 1,40 m, `trasera` 1,65 m y escaleras 1,50 m. Riesgos pendientes: «Suelta al rehén» no explica que hay que permanecer 7 s dentro de 2,4 m (`e1n8.ts:178,184,190`); el rehén puede llegar a una salida que no abre hasta eliminar al élite (`:99,192`) y hay que ver en juego si espera sin empujar la puerta; faltan caídas reales desde el puente y vuelta por cualquiera de las dos escaleras.
- **1-10:** el exterior es una secuencia forzada por `on1/on2/on3`; el atajo abierto deja un retorno terminal→llegada de 30,7 m. En la arena, cada corte vuelve al núcleo (22,7/31,2/23,4 m) y, tras `limpio:jefe`, todos llegan a la salida (18,2–49,4 m). Puertas al menos de 1,60 m y escaleras de 1,50 m. Riesgos: el objetivo señala `corte2/corte3` antes de que el jefe baje a 68 %/36 % y la palanca no explica esa condición (`e1n10.ts:167-169,249,255-256`); **caso físico prioritario**, cruzar de vuelta por `norte` durante sus 2,2 s de cierre tras `dentro`, alejarse y comprobar que no se queda fuera sin ruta al jefe (`:180-186,272`; `lugar.ts:400-415`); faltan caídes reales desde las dos pasarelas elevadas de control.

No se comprobaron colisionadores/animación de puertas, gravedad, desplazamiento real del rehén, daño real del jefe ni claridad visual en capturas. Estos hallazgos son candidatos de prueba, no defectos físicos ya confirmados salvo el guiado incompleto visible en datos.

## 5. Qué toca, por orden

1. **Lo que cuente el usuario de sus pruebas va siempre primero.** Después, A1: atascos, rutas alternativas, segunda semilla y cargas en otro orden en los diez niveles manuales; pasos del 1-3, rendimiento del 1-6/1-10 y dificultad del 1-10. El montacargas del 1-5 ya entró desde `origin/claude/version-0.30`; no repetirlo. Hay tres encargos listos en `docs/COLA-DEEPSEEK.md`: 1-1–1-4, 1-5–1-7 y cargas del 1-9. Al preparar el relevo quedaban por recoger las exploraciones de 1-8/1-10 y rendimiento 1-6/1-10; si no constan resultados abajo, no se han validado.
2. A2: **optimización Android**, con medidas antes→después, carga de armas y recorte de unos 13,8 MB; informes en `kimi/b-*`.
3. A3: mando completo en Android, también menús e inventario, conservando cursor y arrastre.
4. A4: ver en juego y corregir soltar/romper remota, facciones, jefe `core`, HUD táctil, déjà vu con salas libres, súper/salto del Purgador y Throwaway.
5. A5: dedos/contacto y recargas con muelle, codo cruzado, miras NEGEV-B, revólveres, cargadores CIERZO/BRISA y piezas flojas del kit. No tocar balanceo, respiración, dispersión ni `REAL_PATHS_OFF`.
6. A6: recorrer a la vista etapas 2 y 3 y arreglar solo lo roto o feo.
7. A7: suite completa verde y 0.36.0 (exe y APK 3600, firma del usuario, exe arrancado y mirado). No publicar la release.

**B, propuesta previa de dos líneas y esperar el sí:** etapa 2 hecha a mano, enemigo orgánico y todo el resto de SHAFT// de §4.1. Los borradores de Arsenal de bolsillo y acabado inestable están **detenidos y no unidos**; no continuarlos ni integrarlos. **C, preguntar de una en una cuando toque:** §3 y `docs/POR-REVISAR.md` por bloques, empezando por etapa 1. No hacer las otras seis súperes, historia, nombres, voces ni registros.

**Hecho pero sin ver en el juego:** facciones por etapa, jefe `core`; las torretas con vida (§4.5, guardadas en `5b06c741`) quedan **pendientes de decisión del usuario** antes de darlas por buenas;
 la remota tiene pruebas lógicas y capturas de destrucción de la mini, pero aún falta la comprobación manual completa de soltar y romper pedida en A4. APK de la 0.35.0: compilada, sin probar en un dispositivo. Suite completa sobre la 0.35.0 (`df79a9cd`): 2.780 en verde y uno en rojo por cinco textos iguales en los dos idiomas, ya resuelto.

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
| `src/game/hud.css`, `hudcalma.ts` | HUD: aspecto y qué se atenúa cuando no cambia |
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

**Navegador.** Playwright no está en `package.json`; en un equipo nuevo: `npm install --no-save playwright` y `npx playwright install chromium` (pide permiso, es una instalación). Playwright y Chromium con `--use-gl=angle --use-angle=swiftshader`. Partida nueva: `g.newGame(); g.start.close(); g.state = "play"`. Con `g.debug.manual = true` avanzas tú con `g.step(1/60)`; con `g.debug.noDraw = true` va mucho más rápido. `g.guard.parts` lista los fallos tragados. Un solo navegador a la vez: con la máquina cargada salen capturas en blanco.

**Herramientas en `tools/relevo/`** (con el servidor en marcha):
- `pint.mjs url salida.jpg columnas calidad arma:pintura …`: lámina de armas.
- `hud.mjs`, `pozo.mjs`, `tien.mjs`, `cond.mjs`, `ev.mjs`, `sala.mjs`, `llega.mjs`, `armapozo.mjs`: HUD en cada modo y plantas de SHAFT// con cofres, santuario, tiendas y condiciones. Sin tarjeta gráfica tardan mucho si hay tests corriendo a la vez.
- `titulo.mjs url salida ancho alto arma pintura`: título con otra arma; deja la ficha para `showcase-weapon.json`.
- `monta.mjs`: montacargas del 1-5; tirarse a media subida y volver a montarse.
- `andar.mjs`: ¿se llega andando a todas las salas? `SEM` semilla, `N` un solo nivel, `MAPA=1` dibuja el corte.
- `mods.mjs`, `jefes.mjs`, `muere.mjs`: módulos de SHAFT//, jefes y muertes. Son guiones rápidos: léelos antes de usarlos.

**Compilar.** `node tools/compila.mjs pc` y `node tools/compila.mjs apk 3600`; el resultado queda en `release/`. Hace lo mismo que `.github/workflows/release.yml`: Electron 33.2.1 con `electron-builder` y Capacitor 6.2.0. El `.exe` sale lanzándolo en Windows. La APK pide Java 17 o 21 y el SDK de Android 34.
- **Clave de la APK.** Las entregadas se firmaron con un `debug.keystore` que no está en el repositorio; el usuario tiene copia. Pásalo en `PG_KEYSTORE`. Con otra clave Android obliga a desinstalar y **se pierde la partida**: en ese caso, avísale antes para que la exporte (Partidas → Exportar).
- Sube la versión en `package.json`. El `versionCode` de Android tiene que crecer: la 0.36.0 usó 3600; la siguiente, 3700.
- Desde el chat en la nube el exe pesaba demasiado para enviarlo entero. Se entrega en dos partes: Electron y `juego.asar`. Mientras no cambie Electron, basta con la segunda.
- **Arranca el exe y mira la pantalla antes de entregarlo**: una versión se entregó sin que abriera.
- Publicar la release: la sesión recibe un 403. No lo rodees; la puede lanzar el usuario desde la pestaña Actions.

## 8. Otros ayudantes

**Reparto desde el 25/12 por la noche, decidido por el usuario:** dirige **Muse Ember 1.1**, con el esfuerzo al máximo, en `kimi/direccion` (la rama conserva el nombre para no liar a los demás), y es quien une. Relevó a Kimi K3.1 Pro el 25/12; Kimi queda como segundo revisor en lo importante o visual. **DeepSeek V4.1 Flash 1214**, con el esfuerzo al máximo, le complementa en `deepseek/<tarea>`: sube su trabajo y dirección lo valida. Un chat de **Claude** sigue lo que el usuario le pida en `claude/version-0.30` o en `claude/<tarea>`. Los encargos de DeepSeek están en `docs/COLA-DEEPSEEK.md`, en la rama de dirección.

**Cómo repartir el trabajo entre subagentes de otros modelos, con el encargo tipo y la revisión: [`docs/DELEGAR.md`](docs/DELEGAR.md).**

El usuario usa a la vez varios chats y programas: Astra para animaciones y OpenCode para informes y tareas acotadas. Funciona bien darles un encargo cerrado, su propia rama, qué ficheros no pueden tocar y cómo se comprueba. Revisa siempre el resultado en el juego antes de unirlo, y comprueba con `git rev-list --count` que de verdad se ha unido.

## 9. Lo que no está en el repositorio

- La clave de firma de la APK (§7).
- `docs/SINCRONIZACION-DIRECTOR.md`, por orden del usuario.
- La conexión con Tripo: cada herramienta tiene que conectar su servidor MCP con la cuenta del usuario. Sin ella se puede importar un GLB que él descargue.
- Las notas de prueba del usuario (`Documentos/ProvingGrounds/sesiones/`), en su equipo.
- Los sonidos no los ha escuchado ningún chat: solo se han medido.
