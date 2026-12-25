# Lista de pendientes (22/11/2026, noche; prioridades actualizadas 29/11)

## Ôÿà ORDEN ACTUAL (29/11/2026, decidido con el usuario)
1. Brazos v2 en ADS (68d) ┬À 2. ProcNet 5├ù5 (74) ┬À 3. Sala de mando (75a/75b) ┬À 4. **Pantallas de carga** (78) ┬À
4b. **Muerte y Zonas de tensi├│n** (82, el usuario: importante) ┬À 5. Accesorios nuevos (77a/77b) ┬À 6. **Taller estilo Gunsmith** (punto 30) ┬À 6b. **Redise├▒o del hall** (80) ┬À 6c. **Mobiliario del hall** (79) ┬À 7. **Lanzadores bajo el ca├▒├│n** (punto 17) ┬À
8. IA de enemigos fase 1 ┬À 9. Voces en el juego ┬À 10. Miras nativas (63). Despu├®s: resto de ProcNet (objetivos,
escenarios, jefes), IA fases 2-3, brazos al 100 %, y el resto de la lista.
81 = modo Ascensor (formato tipo Elevator: Source, dise├▒o propio): sin fin, tono del juego, bot├│n de vuelta al hall cada 5 plantas; AL FINAL de la cola (el usuario: hay cosas m├ís importantes).
79 = en la tienda de mobiliario existente: comprar, almac├®n y bot├│n ┬½Colocar┬╗ (vista previa libre); radio/MP3 por
internet y m├║sica local, TV con v├¡deo local y YouTube. L.
Objetivo intermedio: ProcNet jugable de principio a fin + brazos bien (Ôëê4-5 semanas).
Escala de trabajo: S = una tanda corta (Ôëñ0,5 % del mes de Go); M = 1ÔÇô3 tandas (0,5ÔÇô2 %); L = 3ÔÇô8 tandas (2ÔÇô6 %); XL = muchas fases. Qui├®n: Yo (director, mis tokens), Go (ejecutores), T├║ (decisi├│n o prueba). Ritmo objetivo de Go: ~10ÔÇô12 % del mes por semana; semanal se reinicia el lunes 01:00 (Madrid).

## Ôÿà PRIORIDAD (28/11, del usuario): brazos y manos en primera persona
68f hecho (29/11): mano v2 algo mejor (yemas, falanges, 3.222 tri/brazo), aprobada por el usuario como paso intermedio; ┬½hay que pulirlo┬╗. Pendiente en la sesi├│n de brazos: mano con volumen y suavizado reales (no retoque de piezas) + agarres con `referencias_fps/POSES_OBJETIVO.md`.
┬½Lo de los brazos es un tema importante. Quiero algo que encaje con lo que hay y futuras nuevas armas, pero que no
desentone como desentona lo que tenemos, algo mejor hecho.┬╗ Nada de parches caso a caso: modelo de brazos/manos en
Blender con la calidad de `_comun.py` (manga `#4b5462`, guante `#43392f`, parche naranja, sin verde) + colocaci├│n de
manos que se adapte a cualquier arma por sus anclajes. Casos de sus notas: Sparrow 57-A (┬½palos┬╗, desentonan), Patriot
556-B3 SD (brazo torcido), 488G (mano que no rodea la empu├▒adura). Validar con sus armas exactas (`vmcap --specs`). XL.

## 0. Hecho sin commit (esperando tu OK para subir)
Ruleta de armas; 6 legendarias nuevas con contador (22 firmas); taller estilo Gunsmith (equipar al instante, apilado, desguazar duplicados por cr├®ditos, ranura M├│dulo); ├│pticas de rev├│lver y ├│ptica en francotiradores; correcci├│n de la distancia al apuntar con ├│ptica; registro de sesi├│n; opciones de desarrollador (granadas+equipamiento y todos los accesorios); 70 sonidos nuevos; herramientas de lectura de .mdl y bibliotecas de poses; auditor├¡a de miras; planes y encargos.

## 1. Feedback de la sesi├│n 1
1. Miras que siguen mal: telesc├│pica metida en la malla (Sentry, Longshot, ED-16), torcidas o descentradas, ┬½trozo raro┬╗ (T-5J). Yo diagn├│stico + Go bases. M.
2. Agarre y posici├│n en primera persona (Ôëê14 notas). Depende de las poses reales (punto 8) y del encargo 11. L.
3. Recarga de escopetas de doble ca├▒├│n. M.
4. Ca├¡da hacia atr├ís y movimiento de los grandes (rompe la inmersi├│n): necesita animaci├│n de personaje (ya hay 3 candidatos, ver punto 14). L.
5. Gancho: mantener para engancharse y quedar colgado (Just Cause / Agent Under Fire). MÔÇôL.
6. Dise├▒o de armas: SPAS-12 sin variaci├│n, GB3 y 3KB feas, Basilisk y K79-RB a pulir. M.
7. Cara del bot del hall m├ís grande y centrada; haz de la linterna. S.

## 2. Combate y modos
8. Efectos de combate (paso 14, retomar): fogonazo, casquillos, trazadoras, marcadores, impactos por material. L.
9. Ritmo de combate: roles de enemigo, ritmo por encuentro, bot├¡n y racha, movimiento. LÔÇôXL.
10. Campa├▒a Hack: 5 niveles, cadena de objetivos, estrellas, guardado, jefe del nivel 5 con legendaria garantizada. XL (por fases).
11. Enemigos y jefes nuevos para todos los modos. L.
12. Nuevos modos (cacer├¡a con clon, asalto a jefes, desaf├¡o diario): sin decidir. L cada uno.

## 3. Progresi├│n y econom├¡a
13. Fichas de s├║per cada 5 niveles + Spirit Nova secreta (campa├▒a + supervivencia + defensa) + migraci├│n de partidas. M.
14. Forja digital (piezas por clase, subir de nivel, reforjar efecto, fabricar accesorios). L.
15. Tienda y c├ípsulas: calibrar con la simulaci├│n econ├│mica y a├▒adir c├ípsulas nuevas. M (yo la simulaci├│n; Go los datos).

## 4. Armas, accesorios y efectos
16. M├│dulos: cat├ílogo, exclusividad con lanzadores, cargador r├ípido y ampliado, selector de disparo (T recorre modos), tel├®metro, l├íser, estabilizador. L (3 tandas).
17. Lanzadores bajo el ca├▒├│n (lanzagranadas, masterkey, lanzabolas), legendarios, con recarga propia. L.
18. Accesorios nuevos (~11: bocas de rev├│lver, pistola y escopeta, chokes, b├¡pode) y quitar los duplicados de ┬½Bajo el ca├▒├│n┬╗. M. **En cola (29/11): encargos 77a (Blender) y 77b (integraci├│n).**
19. Variedad real de ├│pticas (hoy 5 perfiles de estad├¡sticas) y montura de ra├¡l instalable (m├ís adelante). M.
20. Efectos de arma: ~38 efectos A/B/L nuevos + las 4 legendarias que faltan (Tediore ├ù3 y cargador creciente; esta familia es mec├ínica nueva). LÔÇôXL.
21. Armas donantes y accesorios de los duplicados (M4A1, AK15, AR-15 Hera; LAM y silenciador del MK23; supresor y hologr├ífica del SMGSUPP). M.
22. Auditor├¡a de armas deformes (continuaci├│n) y revisi├│n de las bases. M.

## 5. Animaciones y sonido
23. Poses reales de manos: piloto en la recarga de fusil (encargo 23) y luego el resto de clases, sacar, inspecci├│n y dedos. L.
24. **Reclasificar** 5 tipos (orbe, cuchillo, mina, cargas en cadena, arp├│n) de Equipamiento a Granadas (criterio: granada = fin de da├▒o; equipamiento = efecto o utilidad) (+ migraci├│n de partidas): M, y hacerlo antes de lo siguiente. Granadas y equipamiento: animaciones de lanzar, lanzar suave y activar + cuarto slot en Gear con im├ígenes 2D. MÔÇôL. Referencia de movimiento del usuario (29/11): `.delegaciones/referencias_fps/videos/lanzar_equipo/LEEME.md`.
25. Pu├▒os con combo de 3 golpes y animaciones de brazos al moverse. M.
26. Conectar los 70 sonidos (pasos, salto, pu├▒os, rebotes) ÔÇö encargo 24 ÔÇö y calibrar tiempos de recarga por clase. SÔÇôM.

## 6. Escenarios y personajes (material de ┬½Dise├▒os┬╗)
27. Personajes con esqueleto y animaci├│n (bot mecha warrior, bot blast R-325, soldado azul acorazado), mechas y robots est├íticos para jefes y enemigos, y pasillos/estaciones sci-fi para los niveles de Hack: elegir, adaptar y generar. L.

## 7. Cola nocturna original a├║n sin hacer
Pasos 15 (HUD), 16 (animaci├│n y sensaci├│n), 06 (campo de tiro), 17 (atm├│sfera), 07 (ambientaci├│n de la incursi├│n), 18 (enemigos: aspecto), 09 (manos y brazos), 05 (miras reducido), 04 (melee), 08 (recarga rev├│lver), 11 (auditor├¡a de posicionamiento), 19 (revisi├│n visual). Muchos se solapan con lo de arriba.

## 8. Cierre
28. Commit de lo pendiente y versi├│n 0.21 (notas, exe local, subida): con tu OK. S.
29. Documentar la noche como ┬½Ronda┬╗ en `docs/ESTADO.md`. S.

## Decisiones tuyas pendientes
Umbrales de Spirit Nova (propuesta: oleada 15 en defensa y 20 en supervivencia); el desaf├¡o y la ficha 21; qu├® c├ípsulas a├▒adir; si hay modo cacer├¡a y de qu├® tipo; cu├índo hacer commit y versi├│n.

## 6. Calidad visual con el m├®todo Blender (pedido del usuario, 23/11/2026)
23. Extender el modelado de calidad de `.delegaciones/blender/equipo/` (biseles, detalle, emisi├│n) a: enemigos y jefes, props del hall y escenarios, y brazos y piernas del protagonista. Primero un piloto de cada uno (1 enemigo, 3 props, brazos) y el usuario valida antes de hacer lotes. LÔÇôXL.

## 7. Ideas aparcadas (decisi├│n del usuario, 23/11/2026: ┬½de momento lo dejamos como est├í┬╗)
24. Munici├│n de reserva limitada por clase de arma (hoy infinita; solo se cuenta el cargador). Idea: topes por clase, reposici├│n con bot├¡n y cajas, infinita en campo de tiro y zona de pruebas, y la caja de munici├│n del equipamiento dejar├¡a una caja en el suelo que repone reserva. Sin decidir: topes por clase o por arma, y si afecta al modo Hack. MÔÇôL.

## 8. Decisi├│n del usuario (23/11/2026): poses reales para TODAS las clases si el piloto de fusil sale bien
25. Tras validar el piloto del encargo 23 (fusil), extender el sistema `handPathAt` + `poses.json` con variaci├│n por arma a pistola/rev├│lver, escopeta (incl. doble ca├▒├│n), subfusil, francotirador y ametralladora; luego sacar arma, inspecci├│n y dedos. Una clase por tanda, con revisi├│n m├¡a (tests + capturas); si una clase sale mal, queda con el procedural actual. Etiquetar antes las poses ┬½otro┬╗ por clase. L.

## 9. Pedido del usuario (23/11/2026, tarde)
26. Ret├¡culas unificadas: quitar la ret├¡cula dibujada en los modelos de las ├│pticas (ACOG y otras), guardar su forma en un cat├ílogo y dibujar UNA ret├¡cula desde el juego con esa forma y el color de punto rojo/holo; ampliar el cat├ílogo de formas. Paso 1 (encargo 29, inventario) lanzado. M.
27. Equipamiento en el mundo con los modelos nuevos: exportar GLB desde `.delegaciones/blender/equipo/*.py` (Ôëñ4.000 tri├íngulos, piezas m├│viles aparte) y cargarlos en el juego en lugar de las primitivas de `gadgetfx`. Por lotes (torreta, escudo, c├║pula, mina, gancho primero). L.
28. Agarres: encuadre de la mano de apoyo (mano casi fuera de pantalla en armas largas), anclajes que faltan (pistola con culata ┬½frame┬╗, escopeta de bombeo y vgrip), coordenadas inv├ílidas. Medido; pendiente de arreglar. M.
29. Registro de sesi├│n en navegador: F10 descarga un .json con notas y capturas (hecho, falta probarlo).
30. Taller (workbench) a lo Modern Warfare Gunsmith: auditar `src/game/ui/workshop.ts` frente a Gunsmith (vista 3D rotable, ranuras alrededor, lista de accesorios con efecto en estad├¡sticas, comparaci├│n en vivo, ajustes, guardado de configuraciones) y proponer piezas por tama├▒o. Encargo de auditor├¡a sin tocar c├│digo tras el 31. M para la auditor├¡a, L para el resultado.
31. Barrido de armas por categor├¡a y arreglo por tandas (encargo 38).
32. Plantel de enemigos: pulir todos y a├▒adir variedad (ver .delegaciones/PLAN_ENEMIGOS.md; encargos 40, 39, 42, 43 y de integraci├│n en src).
