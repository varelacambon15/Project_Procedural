# Rescate local — índice (25/12/2026)

Documentos que vivían solo en el PC (fuera de git), copiados a `docs/rescate/`
con su nombre y ruta de origen, tras quitar rutas locales, correos, direcciones,
enlaces y costes. El diseño no se ha resumido ni reescrito: este índice solo lo localiza.

Clave de comparación del juego: rama `claude/version-0.30` (base de esta rama).

## 1. SHAFT// — decisiones del usuario (de `DISENO_SHAFT_TORRE.md`, 18/12/2026)

Lista completa de lo decidido en el documento de diseño (§0 y §2):

- **Formato:** torre infinita de mazmorras; cada planta es una mazmorra de 5–9 salas y la cabina es la «escalera» entre plantas.
- **Arma de entrada híbrida:** entras con **una sola arma propia, obligatoriamente pistola o revólver**; dentro se puede cambiar o soltar, pero al acabar la partida (morir o salir) **vuelve siempre al hall**, marcada como tuya. Las mejoras hechas dentro no se quedan.
- **Reloj — Corrupción:** barra por planta que sube con el tiempo; al **100 % aparece el Purgador**. La Codicia multiplica el botín (1 + corrupción×0,8) y desde el 70 % salen armas corruptas.
- **Purgador:** tu eco corrupto que te caza; **la pieza que más hay que pulir**. No se le mata: se le dispersa (25 s) y da un Fragmento purgado. Aprende una habilidad por aparición.
- **Jefes cada 5 plantas:** estratos de 4 plantas + jefe; tras el jefe, cofre del estrato y decisión de **volver al hall** (extraes 1 objeto) o seguir.
- **Salida y muerte:** solo se sale tras un jefe. Al morir, Zona de tensión: pierdes lo del pozo encima; tu arma de entrada y lo enviado con transportador están a salvo.
- **Moneda:** **Fragmentos (FG)**, propios del modo. Al terminar se convierten en créditos **sin tope por partida** (saliendo 1 CR/FG hasta 4.000 FG y luego 1/2; muriendo la mitad). Ganar se nota también al morir.
- **Tiendas:** 8 tipos; una garantizada en la planta 4 del estrato, antes del jefe. Se puede robar (con castigo) y hay variantes corruptas.
- **Transportador (petición del usuario, 18/12):** desde la planta 2, ~1 de cada 3 plantas; pagando FG envías un arma del pozo al almacén del hall a salvo (120/300/700/1.600 FG por rareza, ×1,15/estrato, ×1,25 por envío; un envío por transportador; variante corrupta desde el estrato 3).
- **Fuera del pozo:** archivo del pozo, supervivientes y atajos. Se empieza siempre en la planta 1.
- **Objetivo de contenido:** 12 salas base, 17 eventos reconvertidos, 36 salas especiales, 20 eventos dinámicos, 8 de viaje, 10 condiciones de planta, 48 módulos, 16 sinergias, 12 afijos de élite y 5→10 jefes. Muy rejugable.
- **Nota literal de sesión de juego (19/12):** «Al volver aparezco siempre donde shaft, me gustaría volver al lobby».

Estado en el juego (inventario de contenido del 25/12): la torre, los estratos, la
corrupción, el Purgador y la economía ya existen en ramas remotas
(`shafttower.ts`, `corruption.ts`, `purger.ts`, `shaftpartida.ts`, `shaftevents.ts` y tests).
Este rescate aporta el **documento de diseño** que no estaba en GitHub.

## 2. Sesiones de juego y chats (apartados f y g)

- `Documentos/ProvingGrounds/sesiones/` (8 sesiones, 19/12 y 24/12): no se suben los
  `eventos.jsonl`. Resumen de lo que dice el usuario en las notas: quejas y peticiones
  sobre armas en primera persona (tamaño, agarres, miras, retroceso), granadas, time-stop,
  desmembramientos, torreta, HUD/minimapa; la nota SHAFT citada arriba; y un crash repetido
  el 24/12 (`Cannot read properties of null (reading 'worldToLocal')` en pose/update).
- Conversaciones guardadas de otros chats: **sin mensajes literales del usuario sobre
  SHAFT** en los almacenes locales revisados (`.claude/projects`, bases de OpenCode);
  las decisiones del usuario sobre SHAFT constan en el propio diseño (§0 y transportador §2).

## 3. Tabla de ficheros rescatados

| Fichero | Fecha | De qué va | ¿Hecho en el juego? | ¿Contradice a otro? |
|---|---|---|---|---|
| `_docs/CONTEXTO-PROYECTO-OTRO-CHAT.md` | 2026-12-17 | Contexto completo del proyecto (handoff para otro chat) — 17/12/2026, madrugada | Sí (34 módulos citados existen, ej. `src/i18n.ts`) | Anterior (17/12 madrugada) al DISENO_SHAFT (18/12): en SHAFT manda el diseño |
| `_docs/DISENO_SHAFT_TORRE.md` | 2026-12-18 | SHAFT// — Torre infinita (rediseño, propuesta del 18/12/2026) | Sí (32 módulos citados existen, ej. `raidgen.ts`) | Sustituye a `DISENO_81_ASCENSOR` en lo que contradiga |
| `_docs/ENCARGOS-ARMAS-17-12.md` | 2026-12-17 | Encargos de armas 17-12 (plan recibido, de Claude) | Sin referencias a módulos comprobables | — |
| `_docs/ENCARGOS-OPUS-19-12.md` | 2026-12-19 | Encargos para Opus — 19/12/2026 | Sí (5 módulos citados existen, ej. `kit.test.ts`) | — |
| `_docs/FOTOS-201f090.md` | 2026-12-17 | Fotos laterales de armas — 201f090 | Sin referencias a módulos comprobables | — |
| `_docs/INVENTARIO-BLENDER-19-12.md` | 2026-12-19 | Inventario Blender pendiente — enemigos, animaciones y bases de la lista base (19/12/2026) | Sí (3 módulos citados existen, ej. `src/game/enemymodels.ts`) | — |
| `_docs/INVENTARIO-MIRAS-19-12.md` | 2026-12-19 | Inventario de miras nativas — auditoría en lectura (19/12/2026) | Sin referencias a módulos comprobables | — |
| `_docs/kermet-docs/procedencia.md` | 2026-12-16 | Procedencia del pack "Armas Kermet" (solo hechos) | Sin referencias a módulos comprobables | — |
| `_docs/kermet-docs/seleccion.md` | 2026-12-16 | Selección propuesta (30/11, director; spb y c7a1s recuperadas por el usuario) — 60 de 127; duales fuera por or | Sin referencias a módulos comprobables | — |
| `_docs/LISTA_PENDIENTES.md` | 2026-12-13 | Ôÿà ORDEN ACTUAL (29/11/2026, decidido con el usuario) | Sí (1 módulos citados existen, ej. `src/game/ui/workshop.ts`) | Lista anterior (13/12); varias órdenes sustituidas por docs posteriores |
| `_docs/NOCHE-17-12.md` | 2026-12-17 | Noche 16–17/12 — seguimiento de trabajos en paralelo | Sí (60 módulos citados existen, ej. `vmfit.ts`) | — |
| `_docs/PENDIENTE-RED-18-12.md` | 2026-12-18 | Pendiente al reconectar al PC (sin ruta desde las 07:45 del 18/12) | Sí (4 módulos citados existen, ej. `src/weapons/longgen.ts`) | — |
| `galeria/aportes-propios/LEEME-REFERENCIA.md` | 2026-12-15 | Referencia de los aportes propios — cómo usarla (noche 15→16/12) | Sin referencias a módulos comprobables | — |
| `galeria/enemigos/LEEME.md` | 2026-12-15 | Hojas de concepto: 3 enemigos nuevos | Sin referencias a módulos comprobables | — |
| `galeria/hud/LEEME.md` | 2026-12-15 | HUD — hojas de concepto (3 direcciones) | Sin referencias a módulos comprobables | — |
| `galeria/resultados/01-biseles/NOTAS.md` | 2026-12-16 | 01-biseles — revisión de las dos notas sobre las capturas b2 (15/12) | Sí (3 módulos citados existen, ej. `tests/detalle-biseles.test.ts`) | — |
| `galeria/resultados/05-hud/NOTAS.md` | 2026-12-16 | 05-HUD — barra de vida sin celdas, mira solo-escopeta, granadas y medidas del súper | Sí (1 módulos citados existen, ej. `main.ts`) | — |
| `galeria/resultados/06-materiales/NOTAS.md` | 2026-12-16 | 06-materiales — PBR KTX2 en el hall (antes/después) — SONDAS | Sí (1 módulos citados existen, ej. `pbrmaterials.ts`) | — |
| `galeria/resultados/06-materiales/PLAN-B-DATOS.md` | 2026-12-16 | PLAN B (DATOS) — Materiales PBR M01–M12 oscuros | Sí (2 módulos citados existen, ej. `src/game/pbrmaterials.ts`) | — |
| `galeria/resultados/09-armas-primera-persona/medidas/gripcheck_a1612.md` | 2026-12-16 | gripcheck_a1612 — agarres por arma (encargo 89) | Sin referencias a módulos comprobables | — |
| `galeria/resultados/09-armas-primera-persona/medidas/gripcheck_flat1612.md` | 2026-12-16 | gripcheck_flat1612 — agarres por arma (encargo 89) | Sin referencias a módulos comprobables | — |
| `galeria/resultados/09-armas-primera-persona/NOTAS.md` | 2026-12-17 | Viewmodel en primera persona: encuadre de armas (16-12) | Sí (7 módulos citados existen, ej. `src/game/arms.ts`) | — |
| `galeria/resultados/armas/CRUCE-07-08-AUDITORIA.md` | 2026-12-16 | Cruce 07 × 08 con la auditoría de armas (16-12) | Sin referencias a módulos comprobables | — |
| `galeria/resultados/armas/DIAGNOSTICO-BASES.md` | 2026-12-16 | Diagnóstico de bases por tipo de arma | Sí (1 módulos citados existen, ej. `src/weapons/generator.ts`) | — |
| `galeria/resultados/armas/INDICE-ARMAS.md` | 2026-12-16 | Índice de armas auditadas (16/12) | Sin referencias a módulos comprobables | — |
| `galeria/resultados/armas/KERMET-LISTADO.md` | 2026-12-16 | Listado Kermet: bases vs piezas | Sí (1 módulos citados existen, ej. `generator.ts`) | — |
| `galeria/resultados/enemigos/INDICE-ENEMIGOS.md` | 2026-12-16 | Índice E01–E35 (hojas de modelos de enemigos) | Sin referencias a módulos comprobables | — |
| `galeria/resultados/enemigos/NOTAS.md` | 2026-12-16 | Notas del lote de enemigos (16-12) | Sí (7 módulos citados existen, ej. `waves.ts`) | — |
| `galeria/resultados/INDICE.md` | 2026-12-17 | Resultados de la noche del 15 al 16 de diciembre — índex numerado para tu revisión | Sin referencias a módulos comprobables | — |
| `puente/encargos/_base.md` | 2026-12-19 | Base común de encargos dirigidos por Claude (lee también [ruta local quitada] | Sí (6 módulos citados existen, ej. `gun.ts`) | — |
| `puente/encargos/_base_local.md` | 2026-12-19 | Base común de encargos LOCALES (en este equipo, sin SSH). Lee también [ruta local quitada] | Sí (8 módulos citados existen, ej. `anim.ts`) | — |
| `puente/encargos/COMUN-subagentes.md` | 2026-12-22 | Reglas comunes para los subagentes de Claude (22/12) | Sí (6 módulos citados existen, ej. `tests/effects.test.ts`) | — |
| `puente/encargos/E01-diagnostico-armas-rotas.md` | 2026-12-19 | Encargo E01 — Diagnóstico de armas rotas (SOLO LECTURA) | Sí (2 módulos citados existen, ej. `src/weapons/generator.ts`) | — |
| `puente/encargos/E02-hud-enemigos-pequenos.md` | 2026-12-19 | E02 — Arreglos pequeños de enemigos y HUD (rama `sonnet/e02-hud-enemigos`) | Sí (1 módulos citados existen, ej. `src/game/dummies.ts`) | — |
| `puente/encargos/E03-inventario-scroll.md` | 2026-12-19 | E03 — Bug: el menú de inventario sube y baja solo (rama `sonnet/e03-inventario`) | Sí (1 módulos citados existen, ej. `src/game/ui/inventory.ts`) | — |
| `puente/encargos/E04-granadas.md` | 2026-12-19 | E04 — Granadas: Gravity Well, incendiaria y arpón (rama `sonnet/e04-granadas`) | Sí (2 módulos citados existen, ej. `gadgetfx.ts`) | — |
| `puente/encargos/E05-balance-y-habilidad-revolver.md` | 2026-12-19 | E05 — Balance de escopetas/revólveres + habilidad «perdigonada» para revólveres (rama `sonnet/e05`) | Sí (1 módulos citados existen, ej. `src/weapons/effects.ts`) | — |
| `puente/encargos/E06-enemigos-cibersoldados.md` | 2026-12-19 | E06 — Cibersoldados con armas de balas (rama `sonnet/e06`) | Sí (2 módulos citados existen, ej. `src/game/dummies.ts`) | — |
| `puente/encargos/E07-procnet-flujo.md` | 2026-12-19 | E07 — ProcNet: marcador, radar y vuelta al lobby (rama `sonnet/e07`) | Sí (2 módulos citados existen, ej. `objspot.ts`) | — |
| `puente/encargos/E08-hud-pulido.md` | 2026-12-19 | E08 — HUD: barra de vida, icono de arma duplicado, heartbeat (rama `sonnet/e08`) | Sin referencias a módulos comprobables | — |
| `puente/encargos/E09-impacto-timestop-torreta.md` | 2026-12-19 | E09 — Feedback de impacto, time stop y torreta Warden (rama `sonnet/e09`) | Sin referencias a módulos comprobables | — |
| `puente/encargos/E10-capsulas-ubgl-granadas.md` | 2026-12-19 | E10 — Cápsulas, iconos de granada y munición del lanzagranadas (rama `sonnet/e10`) | Sí (2 módulos citados existen, ej. `ui/shop.ts`) | — |
| `puente/encargos/E11-menu-carga.md` | 2026-12-19 | E11 — Pulir el menú principal y la pantalla de carga | Sin referencias a módulos comprobables | — |
| `puente/encargos/E12-maniqui-solo-campo.md` | 2026-12-19 | E12 — El maniquí solo en el campo de tiro; en combate, enemigos de verdad | Sí (4 módulos citados existen, ej. `waves.ts`) | — |
| `puente/encargos/E13-ubgl-granada-anim.md` | 2026-12-20 | E13 — Animaciones: lanzagranadas bajo cañón y lanzamiento de granada | Sí (3 módulos citados existen, ej. `gun.ts`) | — |
| `puente/encargos/E14-throwaway.md` | 2026-12-20 | E14 — Throwaway: recarga «lanzar, explotar y rematerializar» | Sin referencias a módulos comprobables | — |
| `puente/encargos/E15-armas-rotas.md` | 2026-12-20 | E15 — Armas rotas (según el informe E01) | Sin referencias a módulos comprobables | — |
| `puente/encargos/E16-revision.md` | 2026-12-20 | E16 — Revisión cruzada de las ramas E02-E10 (SOLO LECTURA, no cambies código) | Sí (1 módulos citados existen, ej. `shop.ts`) | — |
| `puente/encargos/E17.md` | 2026-12-20 | E17 — Conectar los 70 sonidos sin usar | Sí (2 módulos citados existen, ej. `sounds.ts`) | — |
| `puente/encargos/E18.md` | 2026-12-20 | E18 — Efectos de combate: fogonazo, casquillos, trazadoras e impactos por material | Sin referencias a módulos comprobables | — |
| `puente/encargos/E19.md` | 2026-12-20 | E19 — Miras telescópicas y escopetas de doble cañón | Sin referencias a módulos comprobables | — |
| `puente/encargos/E20.md` | 2026-12-20 | E20 — Equipamiento: 5 tipos pasan a granadas, 4.º slot y animación de activar | Sin referencias a módulos comprobables | — |
| `puente/encargos/E21.md` | 2026-12-20 | E21 — Enemigos grandes caen hacia atrás y se pueden cortar los ragdolls | Sin referencias a módulos comprobables | — |
| `puente/encargos/E22.md` | 2026-12-20 | E22 — IA de enemigos, fases 2 y 3 | Sin referencias a módulos comprobables | — |
| `puente/encargos/E23.md` | 2026-12-20 | E23 — Supers espectaculares | Sí (1 módulos citados existen, ej. `superfx.ts`) | — |
| `puente/encargos/E24.md` | 2026-12-20 | E24 — Texturas que parecen de juguete | Sí (4 módulos citados existen, ej. `simtex.ts`) | — |
| `puente/encargos/E25.md` | 2026-12-20 | E25 — ProcNet, etapas 4 a 10: evaluar la rama | Sin referencias a módulos comprobables | — |
| `puente/encargos/E26.md` | 2026-12-20 | E26 — AK866 y armas con piezas mal integradas | Sin referencias a módulos comprobables | — |
| `puente/encargos/E27.md` | 2026-12-20 | E27 — Torreta de supresión: hasta 3 objetivos a la vez | Sí (2 módulos citados existen, ej. `src/game/gadgetfx.ts`) | — |
| `puente/encargos/E28.md` | 2026-12-20 | E28 — Revólveres: la mano derecha no envuelve la cacha | Sí (3 módulos citados existen, ej. `gun.ts`) | — |
| `puente/encargos/E29.md` | 2026-12-20 | E29 — Integración 20-12: todas las mejoras terminadas en una rama | Sí (4 módulos citados existen, ej. `tests/granadero1712.test.ts`) | — |
| `puente/estado-proyecto-19-12.md` | 2026-12-19 | Estado del proyecto — 19-12 (análisis de solo lectura sobre `sonnet/integra-17-12` c036e3ac) | Sin referencias a módulos comprobables | — |
| `puente/informes/auditoria-fp-referencias.md` | 2026-12-19 | Auditoría FP desde la cadera frente a las referencias (2026-12-19) | Sin referencias a módulos comprobables | — |
| `puente/informes/E01.md` | 2026-12-19 | E01 — Diagnóstico de las 7 armas rotas (solo lectura, 2026-12-19) | Sin referencias a módulos comprobables | — |
| `puente/informes/E02-revision.md` | 2026-12-20 | E02 — Revisión (E16, solo lectura) | Sin referencias a módulos comprobables | — |
| `puente/informes/E02.md` | 2026-12-19 | E02 — Arreglos pequeños de enemigos y HUD — informe | Sí (11 módulos citados existen, ej. `src/game/dummies.ts`) | — |
| `puente/informes/E03-revision.md` | 2026-12-20 | E03 — Revisión (E16, solo lectura) | Sin referencias a módulos comprobables | — |
| `puente/informes/E03.md` | 2026-12-19 | E03 — Inventario: el menú subía y bajaba solo | No consta (módulos citados ausentes en esta clave) | — |
| `puente/informes/E04.md` | 2026-12-19 | E04 — Granadas y equipo de control | Sin referencias a módulos comprobables | — |
| `puente/informes/E05-revision.md` | 2026-12-20 | E05 — Revisión (E16, solo lectura) | Sí (9 módulos citados existen, ej. `generator.ts`) | — |
| `puente/informes/E05.md` | 2026-12-19 | E05 — Balance de escopetas/revólveres + habilidad «perdigonada» | Sí (3 módulos citados existen, ej. `tests/balance-e05.test.ts`) | — |
| `puente/informes/E06-revision.md` | 2026-12-20 | E06 — Revisión (E16, solo lectura) | Sí (12 módulos citados existen, ej. `src/game/gunmen.ts`) | — |
| `puente/informes/E06.md` | 2026-12-19 | Commits | Sí (6 módulos citados existen, ej. `src/game/gunmen.ts`) | — |
| `puente/informes/E07-revision.md` | 2026-12-20 | E07 — Revisión (E16, solo lectura) | Sí (7 módulos citados existen, ej. `src/game/radarblips.ts`) | — |
| `puente/informes/E07.md` | 2026-12-19 | E07 — ProcNet: marcador, radar y vuelta al lobby | Sí (1 módulos citados existen, ej. `radarblips.ts`) | — |
| `puente/informes/E08-revision.md` | 2026-12-20 | E08 — Revisión (E16, solo lectura) | Sí (5 módulos citados existen, ej. `modulehud.ts`) | — |
| `puente/informes/E08.md` | 2026-12-19 | E08 — Pulido del HUD | Sí (2 módulos citados existen, ej. `shop.ts`) | — |
| `puente/informes/E09-revision.md` | 2026-12-20 | E09 — Revisión (E16, solo lectura) | Sí (6 módulos citados existen, ej. `audio.ts`) | — |
| `puente/informes/E09.md` | 2026-12-19 | E09 — Impacto, parada del tiempo y torreta enemiga | Sí (9 módulos citados existen, ej. `dummies.ts`) | — |
| `puente/informes/E10-revision.md` | 2026-12-20 | E10 — Revisión (E16, solo lectura) | Sí (6 módulos citados existen, ej. `grenadeicons.ts`) | — |
| `puente/informes/E10.md` | 2026-12-19 | E10 — Cápsulas, iconos de granada y munición del lanzagranadas | Sí (6 módulos citados existen, ej. `ui/shop.ts`) | — |
| `puente/informes/E11-diagnostico.md` | 2026-12-20 | E11 — diagnóstico visual (antes) | Sin referencias a módulos comprobables | — |
| `puente/informes/E11.md` | 2026-12-20 | E11 — Menú principal y pantalla de carga | Sin referencias a módulos comprobables | — |
| `puente/informes/E12.md` | 2026-12-20 | E12 — El maniquí solo en el campo de tiro (informe) | Sí (11 módulos citados existen, ej. `waves.ts`) | — |
| `puente/informes/E13.md` | 2026-12-20 | E13 — Animaciones: lanzagranadas bajo cañón y lanzamiento de granada | Sí (3 módulos citados existen, ej. `ubgl.ts`) | — |
| `puente/informes/E14.md` | 2026-12-20 | E14 — Recarga «digistruct» de la Throwaway | Sí (3 módulos citados existen, ej. `digistruct.ts`) | — |
| `puente/informes/E15.md` | 2026-12-20 | E15 — Armas rotas (2026-12-20) | Sí (5 módulos citados existen, ej. `pistolgen.ts`) | — |
| `puente/informes/E16.md` | 2026-12-20 | E16 — Resumen de revisión de las ramas E02–E10 (solo lectura) | Sí (16 módulos citados existen, ej. `gun.ts`) | — |
| `puente/informes/E17.md` | 2026-12-20 | E17 — Sonidos sin uso del pack (2026-12-20) | Sí (5 módulos citados existen, ej. `sounds.ts`) | — |
| `puente/informes/E18.md` | 2026-12-20 | E18 — Efectos de combate | Sin referencias a módulos comprobables | — |
| `puente/informes/E20.md` | 2026-12-20 | E20 — Equipamiento: 5 tipos a granadas, 4.º hueco de Gear y activar (solo la mano) | Sí (7 módulos citados existen, ej. `save.ts`) | — |
| `puente/informes/E21.md` | 2026-12-20 | E21 — Enemigos grandes caen de espaldas y cadáveres ragdoll cortables | Sí (3 módulos citados existen, ej. `ragdoll.ts`) | — |
| `puente/informes/E22.md` | 2026-12-20 | E22 — IA de enemigos: fases 2 y 3 + cuerpo a cuerpo en altura | Sí (12 módulos citados existen, ej. `enemyai.ts`) | — |
| `puente/informes/E23.md` | 2026-12-20 | E23 — Supers espectaculares (sonnet/e23) | Sí (2 módulos citados existen, ej. `supers.ts`) | — |
| `puente/informes/E27.md` | 2026-12-20 | E27 — Torreta de supresión: hasta 3 objetivos por ráfaga | Sí (1 módulos citados existen, ej. `src/game/gadgetfx.ts`) | — |
| `puente/informes/fp-cortas.md` | 2026-12-19 | fp-cortas: agarres de pistolas y revólveres (2026-12-19, subagente Claude) | Sin referencias a módulos comprobables | — |
| `puente/informes/fp-dedos.md` | 2026-12-20 | fp-dedos: cómo envuelven los dedos los agarres (2026-12-20) | Sí (1 módulos citados existen, ej. `fistpose.test.ts`) | — |
| `puente/informes/fp-largas.md` | 2026-12-19 | fp-largas: encuadre de las armas largas y mano de apoyo (2026-12-19, Claude) | Sin referencias a módulos comprobables | — |
| `puente/informes/mistral-i18n.md` | 2026-12-20 | Auditoría i18n — PP-base @ `sonnet/integra-17-12` | Sí (6 módulos citados existen, ej. `src/i18n.ts`) | — |
| `puente/notas-usuario.md` | 2026-12-22 | Notas del usuario en juego (F9) — seguimiento | Sin referencias a módulos comprobables | — |
| `puente/nube-continuar-22-12.md` | 2026-12-22 | Repositorio varelacambon15/Project_Procedural (GitHub). Escribe en español. Juego FPS «Proving Grounds» (Three | Sin referencias a módulos comprobables | — |
| `puente/nube-E40-efectos.md` | 2026-12-22 | Encargo para Claude en la nube — E40: efectos de arma y legendarias que faltan | Sí (10 módulos citados existen, ej. `src/weapons/effects.ts`) | — |
| `puente/PROMPT-CONTINUAR.md` | 2026-12-19 | Prompt para continuar (pegar tal cual en un chat nuevo de Claude Code o de opencode, abierto en [ruta local qu | Sin referencias a módulos comprobables | — |
| `puente/TRASPASO.md` | 2026-12-20 | TRASPASO — si Claude no está, opencode sigue desde aquí | Sin referencias a módulos comprobables | — |

## 4. Código rescatado en ramas aparte (no en esta)

- `kimi/rescate-robot`: `tools/robot.mjs` (bce83b11) + `robot-matriz2-arena.json`.
- `kimi/rescate-logros-textos`: borrador de logros sin commitear (2 ficheros).
- `kimi/rescate-e28-manos`: commits locales de manos/revólver + diff sin commitear.
- `kimi/rescate-wip-colgantes`: parches de 9 commits colgantes (fsck) con contenido único no remoto.

## 5. No subido (solo queda en el PC)

- `puente/registro.md` y `galeria/ojo/GASTO.md`: registro interno con sesiones, rutas y gastos.
- `_docs/kermet-docs/` (json/csv de clasificación de pack de terceros), `_docs/sim-*.json`,
  `mixlong-check.json`, `gen-*.cjs`, `seguimiento.html`: datos, salidas regenerables y vistas.
- Medios y terceros (nombre, tamaño): `galeria/aportes-propios/.../virtual_city_tilt_brush.glb` (168 MB),
  `bot_mecha_warrior_3d_by_oscar_creativo.glb` (49 MB), `free_character_bot_blast_r-325_by_oscar_creativo.glb` (27 MB),
  `sci-fi_soldier__futuristic_combat_trooper.glb` (27 MB), `sci-fi_corridor_-_revisited_2019.glb` (24 MB),
  `barrett-work/WeaponsOBJ.obj` (4,4 MB) y su `w-barrett.glb`; `PP-materiales/assets` (605 .glb, varios
  «sin confirmar/uso privado» según su CREDITS), música .ogg y `work/ktx.exe|ktx.dll`;
  builds `ProvingGrounds-*` (~600 MB cada uno, 4 copias) y `_bundles/` (1,6 GB);
  `.ktx2` de `PP-e24/public/materials` (33 ficheros, ~6,3 MB, mismas rutas ya en remoto).
  Nada de esto se sube a un repo público sin licencia clara.

## 6. Buscado y NO encontrado

- Nombres exactos sin localizar en Github, worktrees, Misc, Escritorio, Documentos (OneDrive),
  Descargas, ramas, stash (vacío en las 4 familias), reflogs ni `fsck --lost-found`:
  `REANUDACION_OTRO_CHAT.md`, `AUDITORIA_GUNSMITH.md`, `GUIA_DISENO.md`, `POSES_OBJETIVO.md`,
  `MODO_AUTONOMO.md`, `INFORME_80b.md`, `92_restos_agarres.md`, `informe_rapier.md`,
  `project-hack-campana.md`, `project-modelado-blender-calidad.md`, `feedback-director-delegacion.md`, `MEMORY.md`.
  Equivalentes hallados: `CONTEXTO-PROYECTO-OTRO-CHAT.md` (reanudación) y
  `47-prototipo-fisicas-rapier.md` dentro de `.delegaciones/` de los worktrees.
- **Versiones anteriores de `DISENO_SHAFT_TORRE.md`: no encontradas.** Solo existe la del
  18/12/2026 en `Misc/_docs`, fuera de git; tampoco aparece en el historial git.
- Sin commits perdidos adicionales: `fsck` en PP-kimi dio 0 colgantes; en PP-base, 14
  colgantes, de los que 5 ya están en remoto por contenido y 9 van como parches rescatados.
