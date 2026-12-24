# Estado del proyecto · 24-12-2026 (instantánea)

Base de esta foto: `origin/claude/enemigos-tripo` = `08354af1` (24-12), versión `0.27.0` (`cfbf290b`).
`docs/ESTADO.md` sigue vigente como mapa general (último toque `40a671c6`, 24-12); esto no lo sustituye.
«Hecho» = commit en esta base o informe en `docs/`. Lo demás está marcado como pendiente o no visto.
Rama paralela por integrar en esta base: `origin/claude/reloj` (`49e9068d`, +4 commits: reloj con ranura de software `daed732f`, su menú al pulsar el icono `49e9068d`, armadura holográfica 3D `8c75ce2f`, animaciones de súperes pendientes `712cf346`).

## Resumen en 30 segundos

- 1.716 commits en el historial local, 289 ficheros de test, 294 de `src/` (conteo 24-12 en esta base).
- Lo más pesado ya no es el manifiesto: es el suelo. `assets/` = 245,51 MB servidos tal cual (`publicDir: "assets"`) + 5,64 MB de `public/` (KTX2/basis copiados a `dist/` por `vite.config.ts`).
- La suite tiene microcomponentes lentos medidos el 24-12: `objetivos-sala` 922,2 s (41/41) y `salas-secretas` 749,4 s (24/24); el resto de la línea base sigue en curso (tarea `suite-rapida`).
- El frente de modelos Tripo está integrado en esta base (humanoides 8.000 tris / 1.800 de lejos; pesado con traje antiexplosivos en `08354af1`).
- Quedan dos mundos por casar: esta línea (`claude/enemigos-tripo`) y `sonnet/integra-20-12` (v0.26.0, 22-12), con trabajo de E24/E28 aún sin integrar según `puente/registro.md`.

## Armas (Claude)

- Hecho: generador procedural y manifiesto de 407 armas (124 kit, 13 miras de hierro) en `assets/weapons/manifest.json`; informes `docs/armas-*-informe.md`, `docs/e35-armas-rotas-informe.md`, `docs/e31-piezas-informe.md`.
- Hecho 24-12: pistolas separan encaje/corredera (`38f37da3`), revólver con tambor inspeccionable (`1387622e`), martillo de acción simple como pieza móvil (`1820835c`), fusil/subfusil y ametralladora/bullpup con ritmos propios (`14fc6de`, `4b0b1231`), escopetas de tubo/caja/báscula (`a8f86b3b`).
- A medias: sin lanzador ni lanzallamas generables (`docs/partes/astra.md`); el lanzaarpones salió del juego como arma propia (`21645890`); BL-762 oculta parte del cargador (`docs/partes/astra.md`).
- Pendiente según `.delegaciones/LISTA_PENDIENTES.md`: SPAS-12 sin variación, GB3, 3KB, Basilisk, K79-RB (#12); montura de rail instalable (#17). 40 armas del manifiesto están `excluded` (no salen en botín, `generator.ts:432`).

## Enemigos (Claude)

- Hecho: modelos Tripo integrados — soldado base y seis humanoides a 8.000 tris con versión de lejos a 1.800 (`77818977`, `80e85521`, `afb748d0`); pesado/jefe con proporciones de persona y pesado con traje antiexplosivos, 8.000 → 1.800 de lejos (`e87e361d`, `08354af1`). Informes: `docs/tripo-informe.md`, `docs/enemigos-*-informe.md`.
- Hecho: IA de escuadra fases 2-3 y enemigos en altura llegaron vía `sonnet/e22` → integración del 22-12 (registro); en esta base constan `docs/ia-fase3-informe.md` y el merge `c73f9d20` (claude/union-mundo).
- A medias / no visto: jugar a mano los enemigos nuevos, las salas pobladas y el desmembramiento (pendientes #2); caída hacia atrás de los enemigos grandes (#13, solo tambaleo); rendimiento en móvil con ~50 enemigos dormidos (#1, sin medir).

## Animación en primera persona (Astra)

- Hecho: rama `astra/animaciones` unida el 24-12 (`a55e3ecd`: el martillo gira con su pulgar, 155 → 220 ms; `c09464d9` merge). Diagnóstico de 38 armas en 298 secuencias (`5ec5a16`); retorno al reposo ≤1,26 mm en las ocho clases habituales.
- Hecho: doble inspección por arma (`6f0974f8`), retorno de muñeca y pulgar de acción simple (`91d47dfa`), francotirador con elevación de la manilla (`bf4f51da`).
- A medias: sin certificar contacto de todas las falanges, latencia sonora ni rendimiento GPU (`docs/partes/astra.md`); fallos abiertos AST-015 (Harrier 373) y encuadre del cargador trasero. «El balanceo al andar y la respiración gustan: no tocar» (`CLAUDE.md`).

## Niveles, modos y hall

- Hecho: placas de puerta por nivel (`f2f18cf4`: Arena 0→18 de 26, Azoteas 8→25 de 26); polvo del hall cambiado (`cfd1f00c`); informes `docs/niveles-variedad-informe.md`, `docs/salas-secretas-informe.md`, `docs/musica-entradas-informe.md`, `docs/campo-tiro-informe.md`.
- A medias: variedad de generación — «que no parezca todo el mismo pasillo» (#31, informe previo sin aplicar del todo); mobiliario del hall con radio/TV (#9) y detalle por sala (ver encargo bloque F).
- En camino (fuera de esta base): reloj inteligente con seis salvapantallas y software instalable (`claude/reloj`, `daed732f`); sus animaciones de súper están por rehacer (`712cf346`).

## Sonido y música (efectos: Claude)

- Hecho: disparos/acciones en OGG por manifiesto (`assets/sonidos/manifest.json`); granada de tiempo recortada a lo que suena, 1,65 MB → 0,19 MB (`0a596b39`); informes `docs/audio-enemigos-informe.md`, `docs/audio-ambiente-informe.md`.
- A medias: «la música dinámica entra cortada a veces» (#29, `docs/musica-entradas-informe.md`); conectar los ~70 sonidos de pasos/puños/rebotes (#21); voces de IA y de enemigo en WAV (235 ficheros, 24,0 MB) cargadas tal cual.

## Guardado, economía y progreso

- Hecho: guardado con informe propio (`docs/guardado-informe.md`); simulación económica (`docs/economia-sim-informe.md`, `tools/sim-economia.ts`); fichas de súper cada 5 niveles presentes en esta base (`supers.ts:96`, integrado antes en `9f5e7d38` según registro del 22-12).
- A medias: robustez del guardado ante partidas dañadas/cortadas (sin prueba dedicada: ver tarea A3 del encargo en curso); economía de 100 h sin simular por perfiles.

## Textos e idiomas

- Hecho: 2.563 claves por idioma (núcleo + menús), 0 ausentes y 0 huecos descuadrados (auditoría 24-12, rama `kimi/textos-idiomas`, commits `6d320945` y `8e941329`, con `tests/idiomas.test.ts` nuevo: idénticas EN=ES no vacías 52 → 45).
- Solo listado: 81 claves sin referencia en `src/` más textos a mano (avisos de tema y del banco `bench.html`) en `docs/textos-idiomas-informe.md` de esa rama. Pendiente de integrar en esta base.

## Rendimiento, recursos y pruebas

- Hecho: auditoría de presupuestos del 17-12 (`docs/AUDITORIA-PRESUPUESTOS-17-12.md`, `tools/auditoria-presupuestos.mjs`): entonces 336,8 MB servidos frente al tope de 80 MB; `kit39` era el 191 %.
- Ahora (conteo 24-12): `weapons/` = 149,6 MB, de los que `kit39` = 106,1 MB (212 ficheros); `music/` 40,74 MB (con `ambient-03.ogg` de 10,53 MB, 78 kbps, en la lista del hall); `sonidos/` 28,05 MB. Reauditoría en curso: tarea `recursos-peso`.
- Pruebas: 289 ficheros; los cinco lentos medidos a mano el 24-12 suman ya >1.670 s solo dos de ellos. Sin robot de juego automático ni prueba de fugas todavía (tareas A1/A2 del encargo en curso).

## Integración y ramas (a 24-12)

- Tronco de trabajo actual: `claude/enemigos-tripo` (último merge grande `c73f9d20` claude/union-mundo + `6294cb29` claude/martillo).
- Paralela: `sonnet/integra-20-12` quedó en v0.26.0 el 22-12 con APK y CI verde (registro); E24 (texturas/salas) y E28 (paso a paso) seguían sin integrar en GitHub según el mismo registro.
- El PC de pruebas (192.168.0.145) consta sin respuesta desde el 20-12; lo que solo exista allí no se ve desde este clon.
- Encargo en curso (24-12, ramas `kimi/*`): `suite-rapida` (línea base midiendo), `textos-idiomas` (entregada), `recursos-peso`, `codigo-muerto`, `estado-al-dia` (esta), y `dificultad` (informe). Bloques A-G del encargo grande quedan por abrir.

## Qué falta / decisiones pendientes

- Integrar o descartar: `claude/reloj` sobre esta base; rama `kimi/textos-idiomas`; E24/E28 de la línea de integración.
- Recortar servido: meshopt/Draco en `weapons/**` (estimado 60-70 % sin medir), no servir excluidos ni hojas `_hoja*.png`, voces WAV→OGG (ver `recursos-peso`).
- Medir en móvil y jugar a mano lo nuevo (pendientes #1/#2) antes de dar por pulidos enemigos y desmembramiento.
- Completar el encargo por bloques: robot jugador (A1) y fugas (A2) primero; el resto por orden del encargo, sin tocar los ficheros vedados de Claude y Astra.
