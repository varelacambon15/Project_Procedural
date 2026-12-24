# Lista de pendientes

## ★★ ESTADO AL 05/12/2026 (lista de referencia; lo de debajo es histórico)
Cruce de esta lista, `.delegaciones/TRASPASO_05-12.md` y los commits hasta e63314e (v0.25.1). «Sin rastro» = no hay
commit que lo haga; no está comprobado en el juego.

**Del traspaso del 05/12**
1. Rendimiento en móvil con ~50 enemigos dormidos (salas pobladas) y el desmembramiento: sin medir.
2. Jugar a mano los enemigos nuevos, las salas pobladas y el desmembramiento: nadie lo ha hecho.
3. Brazos: deformación; agarres de subfusiles y pistolas ametralladoras con las referencias del usuario. 06/12: hoja `docs/capturas/agarres_smg/smg.jpg` (12 subfusiles): en la mitad la mano izquierda no toca el arma (cadera y ADS). Sonda: `.delegaciones/pack_kermet/hojas/smg.mjs <tipo> <n> <salida> <semilla0>`.
4. Agarre de la L-1B (no se encontró semilla que la saque); SD 45 duplicada.
5. Cortar un cadáver que ya es ragdoll. Captura del robot cortado mal encuadrada.
6. Fusionar `opus/campana` en la rama por defecto (preguntar al usuario).

**Pedido por el usuario y sin hacer**
7. Física de cuerpos (05/12, commit siguiente a b41878b): revisión de mallas 2 -> 0,55 ms cada 0,5 s y primera racha de muertes 20 -> 12 ms; con 16 ragdolls ~1-2 ms por fotograma. 06/12 (05c2ecd): precalentado del código de Ragdoll, primer ragdoll 7 -> 4 ms. El pico de ~12 ms de esa racha ya no es física (ph < 1 ms): son los efectos de muerte. Queda medir en móvil. Medidor: `.delegaciones/pack_kermet/hojas/fis.mjs`.
8. Mano con volumen y suavizado reales (la 68f sigue «por pulir»).

**De esta lista, sin rastro en commits**
9. Mobiliario del hall (79): radio/MP3 por internet, música local, TV con vídeo local y YouTube (almacén y colocar, hechos).
10. Miras telescópicas metidas en la malla (Sentry, Longshot, ED-16, T-5J).
11. Recarga de escopetas de doble cañón.
12. Diseño de armas: SPAS-12 sin variación, GB3, 3KB, Basilisk, K79-RB.
13. Caída hacia atrás de los enemigos grandes (hay tambaleo, no caída).
14. Efectos de combate: fogonazo, casquillos, trazadoras, impactos por material.
15. Fichas de súper cada 5 niveles y Spirit Nova secreta (con sus umbrales: decisión del usuario).
16. Las 4 legendarias de mecánica nueva (lanzables ×3, cargador creciente); efectos A/B: ~21 de ~38.
17. Montura de raíl instalable.
18. Donantes M4A1, AK15, AR-15 Hera y el LAM del MK23 (los silenciadores ya están).
19. Reclasificar 5 tipos de equipamiento a granadas; cuarto slot de Gear; animaciones de lanzar y activar equipamiento.
20. Combo de puños de 3 golpes.
21. Conectar los 70 sonidos (pasos, salto, puños, rebotes).
22. Equipamiento con modelos de Blender (dron, torreta, pilón, escudo, cúpula, mina, gancho).
23. Personajes con esqueleto (mechas, soldado azul) y pasillos sci-fi.
24. Armaduras de Blender por categoría y rareza (solo está el piloto de la mediana).
25. Encuadre de la mano de apoyo y anclajes de pistola con culata, bombeo y vgrip (en parte con la auditoría 4c).
26. Barrido de armas por categoría (en parte con 4c).
27. Probar el registro de sesión (F10).
28. IA de enemigos fases 2 y 3; jefes y escenarios de la ProcNet más allá de las 10 etapas.

**Añadido por el usuario el 13/12**
29. La música dinámica entra cortada a veces: revisar entradas y transiciones.
30. Pulir los enemigos actuales en comportamiento y diseño.
31. Más variedad en la generación de niveles: que no parezca todo el mismo pasillo.
32. Mejora gráfica importante: que parezca un juego profesional y serio, no plano. PRIORIDAD.
33. Mejorar las animaciones de correr y de la patada.
34. Diseño y gráficos del hall y de las distintas salas.
35. Auditar y pulir todos los apartados del juego: subida importante de calidad y solidez.
36. Más contenido y diversión en los modos de juego que ya existen.

**Decisiones del usuario pendientes:** umbrales de Spirit Nova, el desafío y la ficha 21. Munición de reserva: aparcada.
**Descartado o cerrado:** asalto a jefes, poses reales remapeadas de otros juegos, retículas (ya unificadas), Steam Deck (no lo lleva el agente).

---
# (Histórico) Lista de pendientes (22/11/2026, noche; prioridades actualizadas 29/11)

## ★ ORDEN ACTUAL (29/11/2026, decidido con el usuario)
1. Brazos v2 en ADS (68d) · 2. ProcNet 5×5 (74) · 3. Sala de mando (75a/75b) · 4. **Pantallas de carga** (78) ·
4b. **Muerte y Zonas de tensión** (82, el usuario: importante) · 5. Accesorios nuevos (77a/77b) · 6. **Taller estilo Gunsmith** (punto 30) · 6b. **Rediseño del hall** (80) · 6c. **Mobiliario del hall** (79) · 7. **Lanzadores bajo el cañón** (punto 17) ·
8. IA de enemigos fase 1 · 9. Voces en el juego · 10. Miras nativas (63). Después: resto de ProcNet (objetivos,
escenarios, jefes), IA fases 2-3, brazos al 100 %, y el resto de la lista.
81 = modo Ascensor (formato tipo Elevator: Source, diseño propio): sin fin, tono del juego, botón de vuelta al hall cada 5 plantas; AL FINAL de la cola (el usuario: hay cosas más importantes).
79 = en la tienda de mobiliario existente: comprar, almacén y botón «Colocar» (vista previa libre); radio/MP3 por
internet y música local, TV con vídeo local y YouTube. L.
Objetivo intermedio: ProcNet jugable de principio a fin + brazos bien (≈4-5 semanas).
Escala de trabajo: S = una tanda corta (≤0,5 % del mes de Go); M = 1–3 tandas (0,5–2 %); L = 3–8 tandas (2–6 %); XL = muchas fases. Quién: Yo (director, mis tokens), Go (ejecutores), Tú (decisión o prueba). Ritmo objetivo de Go: ~10–12 % del mes por semana; semanal se reinicia el lunes 01:00 (Madrid).

## ★ PRIORIDAD (28/11, del usuario): brazos y manos en primera persona
68f hecho (29/11): mano v2 algo mejor (yemas, falanges, 3.222 tri/brazo), aprobada por el usuario como paso intermedio; «hay que pulirlo». Pendiente en la sesión de brazos: mano con volumen y suavizado reales (no retoque de piezas) + agarres con `referencias_fps/POSES_OBJETIVO.md`.
«Lo de los brazos es un tema importante. Quiero algo que encaje con lo que hay y futuras nuevas armas, pero que no
desentone como desentona lo que tenemos, algo mejor hecho.» Nada de parches caso a caso: modelo de brazos/manos en
Blender con la calidad de `_comun.py` (manga `#4b5462`, guante `#43392f`, parche naranja, sin verde) + colocación de
manos que se adapte a cualquier arma por sus anclajes. Casos de sus notas: Sparrow 57-A («palos», desentonan), Patriot
556-B3 SD (brazo torcido), 488G (mano que no rodea la empuñadura). Validar con sus armas exactas (`vmcap --specs`). XL.

## 0. Hecho sin commit (esperando tu OK para subir)
Ruleta de armas; 6 legendarias nuevas con contador (22 firmas); taller estilo Gunsmith (equipar al instante, apilado, desguazar duplicados por créditos, ranura Módulo); ópticas de revólver y óptica en francotiradores; corrección de la distancia al apuntar con óptica; registro de sesión; opciones de desarrollador (granadas+equipamiento y todos los accesorios); 70 sonidos nuevos; herramientas de lectura de .mdl y bibliotecas de poses; auditoría de miras; planes y encargos.

## 1. Feedback de la sesión 1
1. Miras que siguen mal: telescópica metida en la malla (Sentry, Longshot, ED-16), torcidas o descentradas, «trozo raro» (T-5J). Yo diagnóstico + Go bases. M.
2. Agarre y posición en primera persona (≈14 notas). Depende de las poses reales (punto 8) y del encargo 11. L.
3. Recarga de escopetas de doble cañón. M.
4. Caída hacia atrás y movimiento de los grandes (rompe la inmersión): necesita animación de personaje (ya hay 3 candidatos, ver punto 14). L.
5. Gancho: mantener para engancharse y quedar colgado (Just Cause / Agent Under Fire). M–L.
6. Diseño de armas: SPAS-12 sin variación, GB3 y 3KB feas, Basilisk y K79-RB a pulir. M.
7. Cara del bot del hall más grande y centrada; haz de la linterna. S.

## 2. Combate y modos
8. Efectos de combate (paso 14, retomar): fogonazo, casquillos, trazadoras, marcadores, impactos por material. L.
9. Ritmo de combate: roles de enemigo, ritmo por encuentro, botín y racha, movimiento. L–XL.
10. Campaña Hack: 5 niveles, cadena de objetivos, estrellas, guardado, jefe del nivel 5 con legendaria garantizada. XL (por fases).
11. Enemigos y jefes nuevos para todos los modos. L.
12. Nuevos modos (cacería con clon, asalto a jefes, desafío diario): sin decidir. L cada uno.

## 3. Progresión y economía
13. Fichas de súper cada 5 niveles + Spirit Nova secreta (campaña + supervivencia + defensa) + migración de partidas. M.
14. Forja digital (piezas por clase, subir de nivel, reforjar efecto, fabricar accesorios). L.
15. Tienda y cápsulas: calibrar con la simulación económica y añadir cápsulas nuevas. M (yo la simulación; Go los datos).

## 4. Armas, accesorios y efectos
16. Módulos: catálogo, exclusividad con lanzadores, cargador rápido y ampliado, selector de disparo (T recorre modos), telémetro, láser, estabilizador. L (3 tandas). **29/11, el usuario: la ranura Módulo en TODAS las armas** (no solo láser/linterna). 83a en marcha (zona en todas + cargador ampliado/rápido, estabilizador, telémetro). 83b: selectores de disparo como TRES módulos fijos al estilo Sulfur (no un botón; el usuario, 29/11): «Selector ráfaga», «Selector semi» y «Selector auto», cada uno convierte el arma a ese modo mientras está montado; contador de bajas (pantallita en el arma), sensor de latidos, marcador de objetivo. Aprobado también (29/11): indicador digital de munición. La batería de sobrecarga NO es módulo: pasa a legendaria (punto 20). Descartado: inyector de munición especial. Más módulos aprobados (29/11): cerrojo ligero (+cadencia, +retroceso), amortiguador de retroceso (−retroceso vertical, −daño leve), gatillo de pelo (1.er disparo tras pausa más preciso), alerta de flanco (pitido + flecha si te atacan por detrás/lado), cambio rápido (sacar/apuntar más rápido, −alcance). Las demás ideas (recarga táctica, racha, último cartucho, recuperación, calor, escáner, supresor de firma, subsónica, rebote, doble gatillo, núcleo inestable) van como HABILIDADES/EFECTOS DE ARMA (punto 20), no como módulos. Ajustes del usuario (29/11, noche): el CARGADOR RÁPIDO solo sube la velocidad de recarga (como en 83a; NADA de cargador doble); el SENSOR DE LATIDOS se basa en el de MW2 (pantallita en el arma con pulsos periódicos de enemigos cercanos, atraviesa paredes, no muestra a los silenciosos/quietos); escáner de ondas descartado (redundante); ASA DE DESENFUNDE aprobada (sacar y apuntar mucho más rápido) y absorbe al «cambio rápido». Ventajas tipo CoD como munición perforante/fragmentaria/disruptora, golpe pesado, calibre alto, reconocimiento, rastreador, culatazo rápido, botín extra y ejecutor = HABILIDADES DE ARMA (punto 20), no módulos (el usuario, 29/11). UN SOLO MÓDULO POR ARMA (confirmado, 29/11). **83c: los accesorios SIN rarezas** (el usuario, 29/11): una sola versión por accesorio; migrar bancos y armas guardadas (fusionar duplicados), valor fijo de desguace, quitar colores de rareza en el taller; después de 83a. **Auditado 17/12: punto 16 cerrado; cobertura y decisiones en `docs/informes/CIERRE_16_MODULOS.md`.**
17. Lanzadores bajo el cañón (lanzagranadas, masterkey, lanzabolas), legendarios, con recarga propia. L.
18. Accesorios nuevos (~11: bocas de revólver, pistola y escopeta, chokes, bípode) y quitar los duplicados de «Bajo el cañón». M. **En cola (29/11): encargos 77a (Blender) y 77b (integración).**
19. Variedad real de ópticas (hoy 5 perfiles de estadísticas) y montura de raíl instalable (más adelante). M.
20. Efectos de arma (29/11, legendaria nueva pedida por el usuario: arma que dispara esferas de energía de mucho daño y se sobrecalienta; ver también las ideas de habilidades del punto 16): ~38 efectos A/B/L nuevos + las 4 legendarias que faltan (lanzables ×3 y cargador creciente; esta familia es mecánica nueva). L–XL.
21. Armas donantes y accesorios de los duplicados (M4A1, AK15, AR-15 Hera; LAM y silenciador del MK23; supresor y holográfica del SMGSUPP). M.
22. Auditoría de armas deformes (continuación) y revisión de las bases. M.

## 4b. Armaduras (pedido del usuario, 29/11)
22b. **Pulir muchísimo las armaduras:** (1) diseños mucho mejores, modelados en Blender con la calidad de `_comun.py` (casco, torso y piernas, variantes ligera/pesada, por rareza); (2) efectos: las piezas violetas (épicas) y legendarias dan efectos únicos y divertidos (no solo +estadísticas), con bonus de conjunto si encaja; (3) efectos visuales al activarse. Primero catálogo de efectos propuesto al usuario, luego piloto de 1 conjunto en Blender. L–XL. **Listón de calidad (el usuario):** como las armaduras de nuestros soldados de Blender (`raw/pack18_soldados_seg/`, capturas `docs/capturas/soldados72/`). Referencias de diseño (solo inspiración, no copiar): `Aportes propios/Animaciones y fotos de inspiracion/Diseños/` → `futuristic_blue_soldier_armored_sci-fi_character.glb`, `sci-fi_soldier__futuristic_combat_trooper.glb`, `scifi_soldier_character_low-poly.glb` (y mechas para piezas pesadas). Presupuesto equipamiento ≤3.000 tri por pieza. **Tres categorías: ligera, mediana y pesada** (hoy solo ligera/pesada: añadir mediana en código, botín y guardado con migración). Guía de diseño por categoría: `.delegaciones/referencias_armaduras/GUIA_DISENO.md`.

## 5. Animaciones y sonido
23. Poses reales de manos: piloto en la recarga de fusil (encargo 23) y luego el resto de clases, sacar, inspección y dedos. L.
24. **Reclasificar** 5 tipos (orbe, cuchillo, mina, cargas en cadena, arpón) de Equipamiento a Granadas (criterio: granada = fin de daño; equipamiento = efecto o utilidad) (+ migración de partidas): M, y hacerlo antes de lo siguiente. Granadas y equipamiento: animaciones de lanzar, lanzar suave y activar + cuarto slot en Gear con imágenes 2D. M–L. Referencia de movimiento del usuario (29/11): `.delegaciones/referencias_fps/videos/lanzar_equipo/LEEME.md`.
25. Puños con combo de 3 golpes y animaciones de brazos al moverse. M.
26. Conectar los 70 sonidos (pasos, salto, puños, rebotes) — encargo 24 — y calibrar tiempos de recarga por clase. S–M.

## 6. Escenarios y personajes (material de «Diseños»)
27. Personajes con esqueleto y animación (bot mecha warrior, bot blast R-325, soldado azul acorazado), mechas y robots estáticos para jefes y enemigos, y pasillos/estaciones sci-fi para los niveles de Hack: elegir, adaptar y generar. L.

## 7. Cola nocturna original aún sin hacer
Pasos 15 (HUD), 16 (animación y sensación), 06 (campo de tiro), 17 (atmósfera), 07 (ambientación de la incursión), 18 (enemigos: aspecto), 09 (manos y brazos), 05 (miras reducido), 04 (melee), 08 (recarga revólver), 11 (auditoría de posicionamiento), 19 (revisión visual). Muchos se solapan con lo de arriba.

## 8. Cierre
28. Commit de lo pendiente y versión 0.21 (notas, exe local, subida): con tu OK. S.
29. Documentar la noche como «Ronda» en `docs/ESTADO.md`. S.

## Ideas a largo plazo (el usuario, 29/11)
Ensamblar armas por piezas (y con ello kits de conversión tipo MW3: fusil→bullpup, pistola→carabina): «para cuando el juego esté mucho más evolucionado». No proponerlo antes.

## Decisiones tuyas pendientes
Umbrales de Spirit Nova (propuesta: oleada 15 en defensa y 20 en supervivencia); el desafío y la ficha 21; qué cápsulas añadir; si hay modo cacería y de qué tipo; cuándo hacer commit y versión.

## 6. Calidad visual con el método Blender (pedido del usuario, 23/11/2026)
23. Extender el modelado de calidad de `.delegaciones/blender/equipo/` (biseles, detalle, emisión) a: enemigos y jefes, props del hall y escenarios, y brazos y piernas del protagonista. Primero un piloto de cada uno (1 enemigo, 3 props, brazos) y el usuario valida antes de hacer lotes. L–XL.

## 7. Ideas aparcadas (decisión del usuario, 23/11/2026: «de momento lo dejamos como está»)
24. Munición de reserva limitada por clase de arma (hoy infinita; solo se cuenta el cargador). Idea: topes por clase, reposición con botín y cajas, infinita en campo de tiro y zona de pruebas, y la caja de munición del equipamiento dejaría una caja en el suelo que repone reserva. Sin decidir: topes por clase o por arma, y si afecta al modo Hack. M–L.

## 8. Decisión del usuario (23/11/2026): poses reales para TODAS las clases si el piloto de fusil sale bien
25. Tras validar el piloto del encargo 23 (fusil), extender el sistema `handPathAt` + `poses.json` con variación por arma a pistola/revólver, escopeta (incl. doble cañón), subfusil, francotirador y ametralladora; luego sacar arma, inspección y dedos. Una clase por tanda, con revisión mía (tests + capturas); si una clase sale mal, queda con el procedural actual. Etiquetar antes las poses «otro» por clase. L.

## 9. Pedido del usuario (23/11/2026, tarde)
26. Retículas unificadas: quitar la retícula dibujada en los modelos de las ópticas (ACOG y otras), guardar su forma en un catálogo y dibujar UNA retícula desde el juego con esa forma y el color de punto rojo/holo; ampliar el catálogo de formas. Paso 1 (encargo 29, inventario) lanzado. M.
27. Equipamiento en el mundo con los modelos nuevos: exportar GLB desde `.delegaciones/blender/equipo/*.py` (≤4.000 triángulos, piezas móviles aparte) y cargarlos en el juego en lugar de las primitivas de `gadgetfx`. Por lotes (torreta, escudo, cúpula, mina, gancho primero). L.
28. Agarres: encuadre de la mano de apoyo (mano casi fuera de pantalla en armas largas), anclajes que faltan (pistola con culata «frame», escopeta de bombeo y vgrip), coordenadas inválidas. Medido; pendiente de arreglar. M.
29. Registro de sesión en navegador: F10 descarga un .json con notas y capturas (hecho, falta probarlo).
30. Taller (workbench) a lo Modern Warfare Gunsmith: auditar `src/game/ui/workshop.ts` frente a Gunsmith (vista 3D rotable, ranuras alrededor, lista de accesorios con efecto en estadísticas, comparación en vivo, ajustes, guardado de configuraciones) y proponer piezas por tamaño. Encargo de auditoría sin tocar código tras el 31. M para la auditoría, L para el resultado.
31. Barrido de armas por categoría y arreglo por tandas (encargo 38).
32. Plantel de enemigos: pulir todos y añadir variedad (ver .delegaciones/PLAN_ENEMIGOS.md; encargos 40, 39, 42, 43 y de integración en src).
33. Mejorar las animaciones de correr y de la patada.
34. Diseño y gráficos del hall y de las distintas salas.
35. Auditar y pulir todos los apartados del juego: subida importante de calidad y solidez.
36. Más contenido y diversión en los modos de juego que ya existen.

## 10. Pedido del usuario (24/12/2026): súperes
37. ✅ (hecho 24/12) **Rehacer las animaciones de TODAS las súperes** (las 22 de `SUPER_IDS`: `overload`, `shockwave`, `storm`, `inferno`, `stasis`, `orbital`, `seekers`, `aegis`, `deadeye`, `vortex`, `sentry`, `zerog`, `timestop`, `leech`, `decoy`, `spirit`, `railgun`, `dash`, `dome`, `shards`, `core`, `torrent`). Cada una con su gesto propio de manos y dedos, cámara y arma; hoy salen todas de las claves de `src/game/supers.json` (`SuperFx.cast` → `Gun.superPose` / `Arms.override`). Hay que verlas con los brazos tácticos actuales. L.
38. ✅ (hecho 24/12) **Efectos espectaculares en TODO el juego** (aclarado por el usuario el 24/12): explosiones, rayos, bolas de plasma, efectos de las súperes y de las armas, «parecidos a Dragon Ball Sparking Zero o Jump Force, espectaculares y bonitos de ver», pero «sin ser 100 % anime, que encaje con la estética del juego». Lenguaje visual: la energía y los tiempos del anime (núcleo blanco, onda de choque, anillo, líneas de velocidad, rayos con ramas, estelas, escombros) con materia realista (fuego y humo con volumen, sin contornos ni tonos planos) y brasas en píxeles del simulador; tiempos marcados (carga → golpe → disipación). Diseños propios, sin copiar. Sin luces reales nuevas, respetando «reducir destellos» y midiendo el rendimiento. L.
- Los efectos están en `src/game/superfx.ts` y la torreta en `sentrymodel.ts`, que `CLAUDE.md` reserva al director: confirmar quién lo hace antes de tocarlos.
- Orden propuesto: dos súperes de muestra (gesto y efecto juntos), las ve el usuario y después el resto por tandas.

38b. ✅ (hecho 24/12) **Sonido de todos esos efectos** («que vayan acompañados de sonidos muy punchy y también espectaculares»): `fxsynth.ts` (recetas) y `fxsound.ts` (reparto). Hecho el 24/12; falta que el usuario lo oiga.
38c. ✅ (hecho 24/12) **Las animaciones de invocación de las súperes** (gesto de manos): repetido por el usuario el 24/12. Va detrás de los efectos.

## 11. Pedido del usuario (24/12/2026): repaso de TODO el juego
39. **Repasar uno a uno los apartados que aún no se han mirado y apuntar qué se puede mejorar** («aún hay muchísimas cosas»). Por cada uno: jugarlo, mirar capturas a 1280×720 y 960×470, lista de fallos y mejoras ordenada por impacto, y arreglar lo claro. L.
   - Mundo: hall y sus salas, campo de tiro, Arena, defensa, supervivencia, incursión, hack, campaña (5 niveles y jefe final), salas secretas, noche/temas oscuros.
   - Combate: jefes (cada uno), robots y drones, torretas y equipamiento desplegado, granadas (las siete), súperes (las 22), patada, correr, deslizar, daño recibido y muerte.
   - Interfaz: menú principal, ajustes, inventario (cuatro pestañas), taller, tienda, forja, almacén, mapa, logros, tutorial, resultados, HUD, avisos y textos en los dos idiomas.
   - Manejo: teclado y ratón, mando, táctil en Android.
   - Sonido y música: cada arma, enemigos, menús y ambientes.
   - Solidez: rendimiento por nivel de calidad, tiempos de carga, guardado, versión de PC y de Android.

## 12. Pedido del usuario (24/12/2026): puños
40. ✅ (hecho 24/12) **Repasar las animaciones de los puños**: al pegar (los golpes del combo, impacto y vuelta a la guardia) y al correr con las manos vacías. M.
41. ✅ (hecho 24/12) **Parada del tiempo, al estilo de «The World»** (JoJo): el gesto de manos se queda como estaba (le gusta); lo que se pule es el efecto (esfera de colores invertidos que se abre y se recoge, mundo en gris) y, sobre todo, el sonido. Sin copiar audio de la serie: sintetizado aquí. M.
42. ✅ (hecho 24/12) **Repasar otras animaciones**: deslizarse, la muerte y abrir el menú de inventario. M.

## 13. Pedido del usuario (24/12/2026, tarde): enemigos, dificultad, mapa e inventario
43. ✅ **Inventario por categorías** (armas, granadas, equipamiento): sale todo separado y se puede filtrar.
44. ✅ **El mapa solo enseña enemigos marcados** (habilidad, súper, granada, equipamiento o arma) o captados por el sensor de latidos.
45. ✅ **Tiradores al estilo de Half-Life 2 y F.E.A.R.**: se plantan, disparan por turnos, van de cobertura en cobertura (`tiroteo.ts`). De paso, arreglado el empujón que hacía patinar a todos.
46. ✅ **Dificultad que escala**: pistolas y cuerpo a cuerpo al principio; subfusiles, puntería y cadencia después. Los niveles a mano usan por fin su propia tropa.
47. ✅ **Cuatro soldados cuerpo a cuerpo**: machete, porra que aturde, mazo blindado y hacha láser (`cqc.ts`).
48. ✅ **Rediseño de los robots** (dron, araña, rodante, torreta, sabueso, reparador, centinela, rodante artillero, bombardero, mech y arañita). Hecho.
49. ✅ **Destruibles** al estilo de Battlefield (rotura por trozos) en coberturas, columnas y barreras de la incursión. Falta: Arena.
50. ✅ **Equipamiento controlable**: mini torreta, dron de reconocimiento y coche explosivo.
51. ✅ **Tres ranuras «Misc»** (vacías: el usuario dirá qué llevan) y el reloj aparte.
52. ✅ **Sonidos de muerte** de soldados y robots, y **mech con voz amenazante**.
53. ✅ **Ocho súperes nuevas** (30 en total): Disco segador, Permuta, Motín, Escuadra eco y las supremas Puño del titán, Leviatán, Corte final y Ascensión. Nova espiritual pasa a suprema.
54. ✅ Unión del trabajo del otro chat (24 ramas `kimi/*`) en `claude/version-0.30`.
55. ✅ Hall: coleccionables y medallas de jefe con modelo propio; paneles fuera de las columnas.
56. Pendiente del punto 39: jefes en pelea real, Arena (placas y destruibles), defensa, supervivencia, hack y salas secretas.
