# Tablero Kimi · Project Procedural (24/12)

Coordinador: Kimi (director). 4 subagentes, un carril cada uno. Base de ramas nuevas: `origin/claude/reloj` (`49e9068d`).
Se actualiza tras cada tarea; cada fila enlaza rama, commit, pruebas y lo no comprobado.

| Carril | Tarea | Estado | Rama | Commit | Pruebas | Sin comprobar |
|---|---|---|---|---|---|---|
| A | suite-rapida | en curso (director, clon PP-kimi) | `kimi/suite-rapida` | base `08354af1` | pass1 5/5: objetivos-sala 922,2s 41/41 · salas-secretas 749,4s 24/24 · miras_ads 444,8s 4/4 · ubgl 121,3s 10/10 · loadouts 198,6s 7/7 | pass2; replanteo tras ver perfiles |
| A | recursos-peso | entregada (revisada por el coordinador) | `kimi/recursos-peso` | `cd6a0650` | script repetido OK: assets 245,51 MB, dist 251,16 MB, medido 13,84 MB; informe 341 palabras | navegador/carga por escena; tsc/tests no ejecutados |
| A | robot-jugador (turno 2) | en curso (subagente A, relevo Ember) | `kimi/a-robot-jugador` | — | herramienta pendiente (sin Playwright: Chrome del sistema vía CDP) | — |
| D | codigo-muerto | entregada (revisada por el coordinador) | `kimi/codigo-muerto` | `15d35886` | solo informe: 345 palabras; 652 exports sin uso, 0 ficheros TS muertos, 82 claves | usos dinámicos; tsc/tests diferidos |
| B | niveles-sanos (turno 1) | entregada (revisada por el coordinador) | `kimi/b-niveles-sanos` | `160fa5c7` | herramienta 2000/gen: fallos/1000 a 0 en los 5 generadores (raid puerta invadida 100,5→0, hack 311,5→0); coordinator `tsc` 0 + muestra verde (raidvariedad 9, puertas-libres 11) | sin captura en juego (solo datos, sin Three); suite completa no ejecutada |
| B | aparicion-justa (turno 2) | entregada (revisada por el coordinador) | `kimi/b-aparicion-justa` | `8653329c` | coordinator repeat: `tsc` 0, 9/9 (`aparicion-justa` 8 + `waves` 1); violaciones/1000 → 0 en 2000 semillas (cobertura 5,0→0, origen 1,4→0) | partida real sin captura; peticiones: defensa en `main.ts:2507`, `roomPoint` de SHAFT |
| B | escuadra (turno 3) | entregada (revisada por el coordinador) | `kimi/b-escuadra` | `42976073` | coordinator repeat: `tsc` 0, 10/10 (`escuadra` 9 + `waves` 1); cobertura en caja solapada 43,1→0/1000; `spawnIn` recorta destinos a la sala | partida real sin captura (datos puros) |
| B | jefes-pulido (turno 4) | entregada (revisada por el coordinador) | `kimi/b-jefes-pulido` | `af9b202a` | coordinator repeat: `tsc` 0, 7/7; altura boss 107,5→0/1000 (fix de 1 línea en `verticalRoom` verificado); informe 218 palabras | combate real sin captura |
| B | coleccionables-spawn (turno 5, coordinador) | en curso (subagente B, Ember vía Go por límite free) | `kimi/b-coleccionables-spawn` | — | spawn en incursión de los 12 coleccionables de ★3 (desde `kimi/d-coleccionables`): colocación pura medida + prop + hook opcional; guardado/historia quedan de A/D y `main.ts` como petición | recoger en partida |
| C | navegacion-coherente (turno 1) | entregada con pendientes | `kimi/c-navegacion-coherente` | `950c8b21` | coordinator repeat: `tsc` 0, 58/58 en muestra UI; inconsistencias 10→0; commit solo-`main.ts` de 29 líneas tocadas; CDP del carril C con capturas 1280×720 y 960×470 | mando físico y dedo en móvil real no verificados (solo simulación DOM/CDP); peticiones en su informe |
| C | hud-lectura (turno 2) | en curso (subagente C, Ember OpenCode) | `kimi/c-hud-lectura` | — | lectura del HUD medible: tamaños, solapes y contraste a 1280×720 y 960×470 (CDP propio) | dispositivo real |
| D | musica-transiciones (turno 1) | entregada (revisada por el coordinador) | `kimi/d-musica-transiciones` | `2244887e` | coordinator repeat: 32/32 (`musica-entradas` 18 + `music` 8 + `tension` 6), `tsc` 0; carga lenta 10 s −40 → 0 dB | escucha real, Android, navegador en partida, red lenta real; final audible de `ambient-03.ogg` |
| D | economia-100h (turno 2) | entregada (revisada por el coordinador) | `kimi/d-economia-100h` | `acda81f6` | solo docs/datos: corrida n=200 horizonte 100 h (59,4 s) contrastada con JSON; informe 375 palabras; `src/` intacto | cola larga real no medida (parada temprana de `trayecto()`); jugador humano; hack |
| D | hall-detalle (turno 3) | entregada con revisión visual pendiente (no aceptada visualmente) | `kimi/d-hall-detalle` | `868d2401` | coordinator repeat: 9/9 (`hallkit` 4 + `hallatrezo` 5), `tsc` 0; bandas 16→22, total 176→176, colisiones 55→55 | **después no visto**: sin captura posterior, fps ni móvil |
| D | volumen-igualado (turno 4) | entregada (revisada por el coordinador) | `kimi/d-volumen-igualado` | `020c115f` | solo docs: informe 284 palabras + datos; mapa de buses y picos teóricos; LUFS nuevo no verificado (sin navegador libre ni ffmpeg) | escucha real, altavoces/móvil/Android, partida completa |
| D | dificultad (E1) | entregada (revisada por el coordinador) | `kimi/d-dificultad` | `a178494e` | solo docs: informe 266 palabras + datos; fórmulas contrastadas en `progress.ts`/`main.ts`; CR/min reutilizada de la sim | jugador humano/partida real |
| D | precio-con-sentido (★1, Encargo 2) | entregada (revisada por el coordinador) | `kimi/d-precio-con-sentido` | `7e57bead` | solo docs: informe 265 palabras + datos; EV contrastados con `shop.json` (28/8/4,5 %); ingreso 10 min estimado declarado | jugador humano; valor de uso (solo venta) |
| D | forja-comprensible (★2, Encargo 2) | entregada (revisada por el coordinador) | `kimi/d-forja-comprensible` | `5bb6de41` | solo docs: informe 281 palabras + datos; clics y líneas contrastados en `main.ts:1041-1103` | sin capturas (navegador ocupado): legibilidad/móvil/mando no vistos |
| D | coleccionables (★3, Encargo 2) | entregada con pendientes (no aceptada en partida) | `kimi/d-coleccionables` | `30dcdcad` | coordinator repeat: 12/12 (`hallcollect` 3 + `hallkit` 4 + `hallatrezo` 5), `tsc` 0; vitrina 0→50 mallas sin collider | vitrina no vista; historias en datos sin mostrar en pantalla; recoger pendiente de B (spawn) y A (guardado) |
| D | hall-que-reacciona (★4, Encargo 2) | entregada con pendientes (no aceptada en partida) | `kimi/d-hall-que-reacciona` | `890286a3` | coordinator repeat: 19/19 (`hallreact` 7 + `hallbot` 3 + `hallkit` 4 + `hallatrezo` 5), `tsc` 0; panel 0→33 mallas sin collider | panel no visto; sin estado cableado todo sale apagado (peticiones exactas en el informe) |
| D | hall-cableado (turno 6, coordinador) | entregada con pendientes (no vista en partida) | `kimi/d-hall-cableado` | `981cb8c4` | coordinator repeat: 21/21, `tsc` 0; commit solo-`main.ts` +11/−4 verificado; informe 299 palabras | en partida no visto; supervivencia/defensa/SHAFT/galería siguen sin resumen (petición renovada) |
| D | historias-vitrina (turno 7, coordinador) | entregada con pendientes (no vista en partida) | `kimi/d-historias-vitrina` | `063a0ba1` | coordinator repeat: 25/25, `tsc` 0; placa +2 mallas y rotación automática 12 s (prompt de uso vive en `main.ts`); informe 331 palabras | placa no vista; recoger sigue pendiente de B (spawn) y A (guardado) |
| D | modos-resumen (turno 8, coordinador) | entregada con pendientes (no vista en partida) | `kimi/d-modos-resumen` | `f3527f37` | coordinator repeat: 21/21, `tsc` 0; commit solo-`main.ts` +14/−3 (17 tocadas) verificado; 4 modos cableados, galería `kills: 0` declarado; informe 386 palabras | asistente/panel no vistos en juego |
| D | radio-completa (turno 9, coordinador) | entregada (revisada por el coordinador) | `kimi/d-radio-completa` | `4b7de827` | coordinator repeat: `tsc` 0, 4/4; 140/140 WAV correctos sin tocar código del juego (la «radio» es de voces, no musical); informe 303 palabras | escucha real en navegador |
| D | surtido-tienda (turno 10, coordinador) | entregada (revisada por el coordinador) | `kimi/d-surtido-tienda` | `4411444f` | coordinator repeat: `tsc` 0, 18/18; único defecto `_doc` obsoleto corregido en 1 línea; informe 336 palabras | compra en partida |
| D | desguace-justo (turno 11, coordinador) | en curso (subagente D, Ember vía Go por límite free) | `kimi/d-desguace-justo` | — | sin arbitraje tienda↔desguace: vender/desguazar nunca rinde más que comprar, por rareza y tipo, medible en datos | desguace en partida |
| — | union-1 | subida (suite completa pendiente) | `kimi/union-1` | `90d9fc8e` | 14 ramas terminadas unidas; conflictos resueltos (hallprops: trofeos desplazados a x −17,5; i18n: `wt.*` del reloj + `ar.short`/`cp.lv.h4` de textos; `hr.shaft` a idénticas); `tsc` 0, 26/26 en hall+idiomas | suite completa sin ejecutar (baseline de `suite-rapida` ocupando la máquina) |
| — | estado-al-dia (previa) | entregada | `kimi/estado-al-dia` | `66cfa560` | solo docs (74 líneas) | tsc/tests diferidos por línea base |
| — | textos-idiomas (previa) | entregada | `kimi/textos-idiomas` | `8e941329` | 13/13 tests, tsc 0 | navegador en juego |

## Carriles

- **A · Solidez y rendimiento.** Orden: suite-rapida → robot-jugador → fugas → guardado-a-prueba → … (perfil de `PP-kimi/t3` por reusar; ver `decisiones-pendientes.md`).
- **B · Niveles, modos y enemigos.** Orden: niveles-sanos → aparicion-justa → escuadra → jefes-pulido → … (worktree `PP-kimi-t6`).
- **C · Interfaz, manejo y textos.** Orden: navegacion-coherente → hud-lectura → mando-completo → movil → … (worktree `PP-kimi-t5`).
- **D · Economía, sonido ambiente, hall.** Orden: musica-transiciones → economia-100h → hall-detalle → volumen-igualado → … (subagente que hoy cierra `codigo-muerto` en `PP-kimi-t4`).

## Reglas de coordinación

- Una rama por tarea `kimi/<carril>-<tarea>`, salvo las previas `kimi/<tarea>` ya subidas.
- Nunca más de una suite completa ni un navegador de pruebas a la vez. Medidas de rendimiento con los otros parados.
- Cada 4 tareas terminadas: unión `kimi/union-<n>` + `tsc` + suite + aviso con tabla.
- Decisiones del coordinador (prudentes y reversibles): `docs/decisiones-pendientes.md`.
