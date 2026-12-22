# Estado del trabajo — 02/12/2026

Rama: `opus/campana`. Todo lo hecho está en commits locales; no se ha subido nada.

## ✅ Hecho

| Qué | Commit |
|---|---|
| **Música (plan):** banda sonora variada por modo y situación (22 pistas en dos familias, luz y sombra) y las etiquetas para generarla | `2f407d3` |
| **Música (director):** 20 pistas nuevas. Cambia por sitio (título, carga, hall, campo, sala de mando, incursión, ProcNet, jefe, defensa), por modo y por intensidad (calma, alerta, combate). Las capas se enlazan sin cortes y hay remates para subir de nivel, victoria, derrota, legendaria y nivel superado. La radio del hall silencia la música | `a51562e` |
| **Controles:** la acción de linterna/láser pasa a llamarse «Activar módulo» (T / cruceta arriba) | `6cf57e3` |
| **Encargos escritos:** 30k (ajuste fino) y 93 (lanzadores bajo el cañón, con tu diseño: ranura Módulo + bloquea bajo el cañón + botón de módulo) | `6cf57e3` |
| **Hall:** relleno aprobado (comprable donde toca; pieza central = simulación estilo Coded Arms) | `497bfe0` |
| **Taller, tanda 4:** ajuste fino por copia de accesorio (distancia ocular, ajuste de boca, cierre del choke, posición) | `ee68969` |
| **Taller, tanda 5:** configuraciones con nombre (guardar, aplicar con plan previo y deshacer, sobrescribir, borrar; máx. 12). Incluye un arreglo: la barra espaciadora ya escribe espacios en los campos de texto | `cb8ba15` |
| **ProcNet 10×5 (04/12):** 10 etapas (nuevas: archivo vertical, reactor, azoteas, nexo y ciudadela; la legendaria pasa al jefe de e10). Salas de varias alturas: atrio con balcones y puente, plaza con edificios escalables, foso que quema con puente y pasos; impulsores, puertas anchas y enemigos apostados en alto | `f3b98ee` |
| **SHAFT// más dinámico (04/12):** en las plantas de combate la cabina se abre dentro de la sala (atrio, plaza o foso), y la pelea empieza al abrirse las puertas | `ce57396` |
| **Notas 04/12:** franjas y zócalos ya no cruzan las puertas; las líneas del suelo no parpadean | `59b24b6` |

## 🔄 En marcha ahora (agentes trabajando)

- **Kit del hangar (80b):** hechas las paredes A y B y el pilar. Faltan la viga del techo, el suelo y el contenedor. Las fotos salen muy claras por la luz de estudio; la paleta es la correcta y se comprobará dentro del juego.
- **Lanzadores, código (93b):** datos, montaje (ocupa Módulo y bloquea bajo el cañón), munición, recarga, alternancia con el botón de módulo y guardado. Usa una pieza provisional hasta que lleguen los modelos.

## ⏳ Pendiente, en orden

1. ✅ **Modelos de los lanzadores (93a)** (`8e55fbd`): lanzagranadas, escopeta auxiliar y lanzabolas en Blender. De paso se arregló la ruta de los accesorios con GLB propio: los frenos, chokes y el bípode del 77a no se montaban nunca.
2. ✅ **Montar el hall (80c)** (`74ad787`): kit del hangar colocado e instanciado; sigue a 60 fps en PC.
   - ✅ puestos repartidos por zonas (03/12): armería en la pared izquierda (armero, banco y terminal de la tienda), almacén junto a la entrada y contratos junto a la puerta del campo de tiro; el centro queda libre para decorar.
   - falta: medir en el móvil (el kit suma unos 300.000 triángulos) y el relleno del hall.
   - ✅ **entreplanta en L comprable (03/12):** 5.000 CR y nivel 6 en la tienda de mobiliario. Va sobre la armería y la pared del fondo, con la pisada a 3,4 m, escalera de 10 peldaños junto a la puerta del campo de tiro y barandilla. Modelo en Blender con 1.920 triángulos. Se sube andando y la barandilla no deja caer.
     - pendiente: colocar muebles arriba (hoy el modo colocar solo usa el suelo).
   - ✅ **contenido 03/12** (`docs/PLAN_CONTENIDO_03-12.md`): galería de tiro, retos diario y semanal, forja digital y gancho colgado y la legendaria Núcleo de Plasma (esferas que se sobrecalientan) hechos. Siguen las tandas de efectos de arma y la cacería del clon.
3. **Bloque 6:**
   - ✅ miras nativas (63): ya estaban resueltas con el commit 86. Ninguna base con la mira fundida sale en las armas largas. Dos detalles de encaje pasan a la 4c: el punto de mira sobre el freno de boca de la x-p5-esc1 y el bloque del lomo de la x-p5-lpm4;
   - modo ascensor **SHAFT//** (81), aprobado el 03/12:
     - ✅ lógica pura (81c, commit 95a89aa);
     - ✅ cabina y marco de planta en Blender (81b, commit e5b9859);
     - ✅ en el juego (81c, commit bb94305): puesto en la sala de mando, cabina que viaja y abre sus puertas, plantas de combate, botín y guardián, salida cada 5 plantas, récord y HUD;
     - 81d y lo demás:
       - ✅ 81d 1.ª tanda (commit 8e08391): Asalto a la cabina, Armería perdida, Cápsula de suministros, Fuga de gas, Eco de la simulación, Dos puertas y Contrato relámpago con su mecánica (Pelotón ya era combate normal);
       - ✅ 81d 2.ª tanda (commit 39d2f92): Pasillo largo, Enjambre, Torretas despiertas (hackeables), Alijo en llamas, Rejilla láser, Apagón y Trato con el proxy;
       - ✅ Tu propio hall (commit 76fcbd5): copias de los muebles del hall torcidos, hundidos o flotando y tus armas deformadas en el centro (los 17 eventos tienen ya su mecánica);
       - ✅ música de la escena `shaft` (pistas existentes: s1 en el viaje, capas de la incursión en la planta) y radio de la IA cada 3 plantas en texto;
       - voz de la radio y música propia: descartado por ahora (03/12, sin gastar créditos de ElevenLabs);
       - un armero de verdad (modelo) para la Armería perdida; hoy las armas están en el suelo;
       - el marco de planta aún no está colocado;
       - revisar con partida real los tiempos de las plantas de botín (la sala del evento queda a unos 40 m).
   - armadura (22b), aprobada el 03/12:
    - ✅ datos, textos y ficha (22c, commit 095f9d4);
    - ✅ 1.ª tanda de enganches (commit bd70e5f): 9 épicos, 4 legendarias y los bonus de 2 y 3 piezas;
    - dos efectos adaptados, porque el juego no tenía lo que suponía el diseño:
      - *Recarga en carrera*: esprintar nunca frenaba la recarga, así que ahora recargas un 25 % más rápido al esprintar;
      - *Disipador*: el jugador no se quema, así que las explosiones te recargan una granada;
    - ✅ 2.ª tanda (commit c40c56a): Ojo de halcón, Radar pasivo, Paso fantasma, Ojo del Pozo y Corona del Arquitecto. Ya funcionan los 18 efectos;
      - el contorno de los marcados es un rombo naranja sobre el enemigo;
      - el Ojo del Pozo enseña la vida, pero aún no hace brillar los puntos débiles;
      - Paso fantasma: agachado, el enemigo tiene que verte 0,5 s antes de disparar (hasta ahora disparaba al instante);
    - ✅ sonidos de los efectos, texto la primera vez, brillo de las piezas épicas y legendarias en el suelo y puntos débiles del Ojo del Pozo (commit 900729b);
    - ✅ piloto en Blender de la variante Mediana (commit 7acb1da + ajuste de tamaño): casco facetado con visera, rendija de visor y monocular; peto con portacargadores y hombreras; grebas con rodilleras y pistolera. El visor toma el color de la rareza; se ve en el suelo, la ficha y el inventario;
    - pendiente: ligera, pesada y las 6 legendarias con modelo propio (hoy, piezas por código).
4. **Bloque 7, pulido:**
   - **Granada de tiempo:** sonido sin escuchar, lente apenas visible, y el dron y los robots se quedan dentro de la cúpula.
     - ✅ (04/12, como pidió el usuario, al estilo de Garry's Mod) Explota con algo de daño y congela en el sitio 2,5 s, sin elevar (la que suspende es la súper); al acabar se vuelven a mover, sin daño ni aturdimiento. Quien muere dentro se queda suspendido: el ragdoll, sin gravedad y frenado, en la postura en la que murió; los robots y drones, a su altura. Al reanudarse el tiempo caen con el impulso que llevaban. Pendiente: el sonido y la lente (en el hall la cúpula ya se ve bien).
   - El tirón al morir la primera vez en el móvil.
   - **Detalles de armas conocidos:**
     - ✅ varilla bajo el cañón: era el cañón fino y largo de la propia whisper-6, que solo tapa su corredera; whisper-6 fuera como base (04/12);
     - helvet-5 con el frente de escopeta inclinado;
     - ✅ kestrel-9 con el alza muy grande al apuntar: lleva el alza en U fundida en el cajón y además se le montaba la mirilla de serie (dos alzas; la mirilla, pegada al ojo, tapaba media pantalla). Ya no lleva miras de serie y se apunta por el lomo (04/12, `REAR_IN_BODY` en `assembler.ts`);
     - mpk con un cargador de 3.400 triángulos y el cañón de la sako: no aplica, solo existen en `raw/pack19_kermet` (sin integrar);
     - ✅ el bípode plegable revisado en primera persona (04/12): patas abiertas bajo el guardamanos, sin atravesar arma ni mano;
     - el pulgar izquierdo del ML-308: no aplica, también es de `raw/pack19_kermet`.
   - **Mano derecha muy alta al apuntar** (puede tapar la mira) en 8 armas: x-pistol-1, x-p3-gl-18s, x-k-whisper-6, x-k-judge-44, x-p2-vk-45, x-mp9, x-subfusil-2 y x-subfusil-1.
     - ✅ (04/12) Regla general en `gun.ts` (`palmCap`): el centro de la palma de disparo queda como mínimo 2 cm bajo el cajón o la corredera, medido en la columna de la empuñadura (la Sparrow, que estaba bien, ya iba así). Las 8 quedan entre 1,5 y 2,1 cm; la C-7746H ya enseña la mira. La Ratchet (whisper-6, pistola muy pequeña) mejora poco: el puño sigue casi a la altura del punto de mira.
   - El punto 16 de la lista: los módulos que faltan del catálogo aprobado.
   - El test `save-migration`, que ya fallaba antes (espera 12 tipos de granada y hay 11).
4b. **Añadido de la lista larga (factible en esta ronda, antes del bloque 8):**
   - ✅ **Recarga de escopetas de doble cañón** (M): ya estaba con poses clave (`1fd2cda`, `c9a2f47`): abre, expulsa las vainas, carga y cierra. Revisada el 04/12; se ha añadido su sonido (antes era muda).
   - ✅ **Tiempos de recarga por clase** (S, 04/12): cada paso del pack suena en su fase de la animación (cargador fuera, dentro, montar, tapa), sin montaje en la táctica; francotirador 2,9 → 2,6 s y ametralladora 3,4 → 3,0 s de base (en vacío se iban a 4,2 y 5 s).
   - ✅ **Diseño de armas flojas** (M): no aplica ya (04/12). La SPAS-12 era un modelo entero (`w-spas12`, sin piezas) y con la regla «ninguna arma entera» no sale: 0 de unas 5.000 armas generadas, y ninguna sale con todas las piezas del mismo modelo. GB3, 3KB, Basilisk y K79-RB eran nombres de la sesión 1 que el generador actual ya no produce.
   - ✅ **Accesorios de las armas donantes** (M, 04/12): los silenciadores del MK23 (pistolas, «Silenciador SOCOM») y del SMGSUPP (subfusiles, «Silenciador compacto») son bocachas con GLB propio, recolocados en la boca y en el eje; créditos en `assets/weapons/CREDITS.md`. El SMGSUPP no trae holográfica suelta y la LAM pide una ruta de linterna con GLB que aún no existe: quedan fuera.
   - ✅ **Variedad real de ópticas** (M, 04/12): las 35 miras de la biblioteca parten del perfil de su familia y se ajustan por su aumento (ACOG y visores: de un prisma ×2 con PRE +7 / ALC +9 / MAN −1 a un visor ×12 con PRE +15 / ALC +26 / MAN −12) y por su largo (las grandes pesan más). El zoom al apuntar ya era el de cada mira. El taller enseña las cifras reales (`accMods` en `accessories.ts`).
   - ✅ **Calibrar la tienda y las cápsulas** (M, 04/12): la simulación ya cuenta lo que paga cada modo. La campaña daba la primera morada a los 13 min (oleadas: 30); con sus créditos al 60 % llega hacia los 18–19 min. Tienda, cajas y munición sin cambios; tabla en `docs/ECONOMIA.md`. Cápsulas (04/12, decisión del usuario): cinco, común, avanzada, élite (2.600, morada o legendaria, garantía a la 5.ª), equipo (300: granada, equipamiento o armadura) y piezas (250: 3 accesorios o módulos nuevos).

   ✅ El test `save-migration` ya espera 12 tipos de granada, como pediste, y pasa. La reclasificación estaba hecha.

4c. **Auditoría de agarres, posición y encaje de piezas (pedida el 02/12):**
   - **Muestra amplia por familia**, incluidas las `x-k-*`, a 960×470 y 1280×720: cadera, apuntando y recarga.
   - **Agarres y posición:** se mide y se mira:
     - mano de apoyo en el guardamanos o la empuñadura;
     - mano derecha en el pistolete, sin tapar la mira;
     - codos;
     - encuadre;
     - arma demasiado grande o demasiado cerca.
   - **Encaje entre piezas:** se busca en cada arma:
     - huecos o solapes entre cuerpo, cañón, guardamanos, culata y cargador;
     - escalas que no casan, como un cajón enorme con un cañón fino;
     - raíles que flotan;
     - miras que no apoyan en el raíl;
     - accesorios que atraviesan la malla.
   - **Salida:** hoja de capturas y lista priorizada. Primero se arreglan las reglas generales de montaje y encaje, que afectan a todas las armas, y después los casos sueltos. Lo que no encaje se omite (regla: ninguna arma entera).
   - **Incluye** las 8 armas con la mano derecha alta y los detalles de armas del bloque 7.
   - ✅ **Auditoría hecha (04/12):** 51 armas de todas las familias (`muestra4c`), cadera y apuntando a 960×470 y 1280×720, más el encaje medido pieza a pieza (separación entre cajas, sin calcomanías).
     - **Encaje (commit ecf3492):** el punto de mira se asienta sobre lo que hay debajo y los raíles que flotaban se recortan o se quitan. Las armas con alguna pieza flotando bajan de 9 a 4, y las que quedan son de menos de 1 cm: el láser del k-platform, la culata fina del pl-bdmr, el guardamanos de la x-k-mauler-b y el alza trasera de la x-k-borgia-f.
     - **Bullpup al apuntar (regla general):**
       - las largas por código con lomo liso, y los bullpup con banda, no tenían alza ni punto y se apuntaba por encima del cajón; ahora montan las miras de hierro de serie;
       - el ojo va como mínimo a 20 cm de la empuñadura (`adsGrip`); antes iba a 10 cm y la mano derecha tapaba media vista;
       - la mano de apoyo ya no retrocede hacia la cámara para salir del cono de la mira: solo baja la palma;
       - la carrillera termina detrás del ojo, para que no quede como una artesa de madera bajo la mira.
     - **Plano cercano al apuntar con miras de hierro:** antes estaba fijo a 12 cm y cortaba el cajón bajo el ojo, que se veía hueco y con la mano dentro. Ahora llega justo hasta delante del alza, y no corta nada si el alza está a más de 12 cm. Además, las mallas del arma se dibujan por las dos caras, así que cualquier corte se ve macizo.
     - **Empuñadura vertical sin sección medida** (V-69 SD): el brazo no llegaba y la mano izquierda se quedaba junto a la derecha. Ahora se ancla como las demás.
     - **Revisado sin cambios:**
       - pistolas, revólveres, fusiles, subfusiles y francotiradores se ven bien en cadera;
       - con miras telescópicas, al apuntar se oculta el arma (vista de la mira), como estaba previsto.
     - **Pendiente menor:** en cadera, los bullpup y las ametralladoras se ven grandes y cerca; se deja porque el encuadre de cadera tiene sus propios tests. La placa oscura de la 505WD queda anotada.
     - El objetivo de la mano izquierda en `gripcheck.mjs` está desfasado: no aplica los topes del segmento y marca 13–24 cm en fusiles que se ven bien. Para la mano izquierda solo valen las capturas.
   - ✅ **Regla de altura del guardamanos donante (03/12, commit 626f411):** el frente prestado alinea su boca con la del cajón (corrección de ±3,5 cm como máximo, solo si se desvía más de 1,2 cm). La x-p5-esc1 queda bien y el sniper:565 no cambia. Antes se probaron alinear la cara superior y medir con rayos, pero rompían los cerrojos con cajón escalonado.

4d. **Fluidez y sensación de juego (pedida el 02/12):** que se sienta mejor hecho, sin tocar lo que ya gusta (balanceo al andar, respiración y dispersión de escopetas).
   - **Menús:**
     - transiciones cortas al abrir y cerrar (desvanecido o deslizamiento de unos 120–180 ms);
     - respuesta inmediata al pulsar: brillo del foco y sonido de navegación y confirmación;
     - navegación con mando sin saltos raros, con repetición al mantener la cruceta;
     - sin tirones al abrir el taller, el inventario o la tienda (medir y precargar lo pesado);
     - pantallas de carga sin parones visibles.
   - **Movimiento:**
     - aceleración y frenado suaves;
     - entrada y salida de sprint, salto y aterrizaje con pequeño golpe de cámara;
     - agacharse y deslizarse con transición;
     - ajuste del FOV al esprintar;
     - sin enganches en esquinas ni escalones.
   - **Jugabilidad y gunplay:**
     - respuesta del disparo: retroceso con recuperación, fogonazo y sonido sin retardo;
     - marcadores de impacto y de baja claros, con sonido;
     - tiempos de apuntar y desenfundar coherentes;
     - cambio de arma y recarga sin cortes;
     - vibración del mando;
     - ritmo de las peleas.
   - **Rendimiento percibido:** cazar los tirones de fotogramas (picos de p95/p99), sobre todo la primera vez que aparece algo: shaders, enemigos o efectos sin precompilar.
   - ✅ **Primera tanda (04/12):**
     - **Ya existía y se deja como está:**
       - aceleración y frenado (14 en el suelo, 3 en el aire);
       - FOV +7° al esprintar y +9° al deslizarse;
       - el arma baja al aterrizar;
       - temblor de pantalla en impactos y explosiones;
       - el arma se precompila al sacarla.
     - **Menús:**
       - las pantallas se funden en 140 ms y su contenido sube 6 px (se desactiva con «reducir movimiento»);
       - sonidos sintetizados al mover el foco, al confirmar y al volver;
       - la cruceta repite al mantenerla: primera repetición a 0,36 s y luego cada 0,085 s.
     - **Movimiento:** golpe de cámara al aterrizar desde más de 0,9 m. Baja 1–6 cm y cabecea un poco en 0,28 s; sin temblor de pantalla, a la mitad.
     - **Mando:** vibración, con su ajuste «Vibración del mando» (encendido de serie):
       - un pulso por disparo, según la clase (la escopeta y el francotirador, fuertes; el subfusil, suave);
       - sigue al temblor de pantalla (impactos, explosiones, jefes);
       - en los aterrizajes fuertes.
     - Los valores están juntos en `main.ts` (`SHOT_RUMBLE`, `landKick`) y en `input.ts` (`padRepeat`).
     - **Medida de tirones** (sonda `carga78` sobre GPU, 7 transiciones):
       - el JavaScript no los causa: el bucle cuesta 6–17 ms en los picos y el trabajo síncrono más largo es de 47 ms (entrar en incursión);
       - los picos grandes son de presentación y compilación en el navegador sin ventana, que ya va lento hasta en reposo: 6,4 s la primera vez que se entra al hall y 0,7 s al volver tras morir;
       - queda medirlo en el juego real con «Mostrar FPS», sobre todo la primera entrada al hall.
   - ✅ **Segunda tanda, gunplay (04/12):**
     - **Revisado y se deja:**
       - el retroceso se recupera según el manejo;
       - el fogonazo y el disparo salen en el mismo fotograma;
       - los tiempos de apuntar y sacar ya están por clase y manejo en `gunfeel.ts`, medidos contra referencias.
     - **Marcador de impacto:** al apuntar la retícula se oculta, así que los impactos y las bajas no se veían.
       - Ahora una X propia (`#hitmark`) aparece siempre sobre el centro: blanca al impactar, amarilla en crítico y roja y más grande en baja.
       - Sale al instante y se funde en 0,1 s. Comprobado en capturas a 1280×720 y 960×470, en cadera y con miras de hierro.
     - **Sonidos de manejo:** se usan las muestras del pack que estaban sin usar.
       - Al sacar el arma: la de hombro para francotirador, ametralladora y lanzador; las pistolas, más agudas y bajas.
       - Al subir y bajar la mira (bajar, más suave). Con visor de aumento suma el clic del zoom.
       - Los valores están en `gun.ts` (`drawSound`, `aimSound`).
   - ✅ **Tercera tanda, cambio y recarga (04/12):**
     - **Tirón de ~1 s al sacar armas con óptica:** el vidrio (material físico) se compilaba de golpe hasta tres veces tras sacarla.
       - La precompilación se hacía como si se dibujara directo en pantalla, con la cámara del mundo y antes del ajuste de transparencias.
       - Ahora se precompila con la cámara del arma, contra el destino real del dibujo y con ese ajuste ya puesto. Escopeta con óptica: el peor fotograma pasa de 922 ms a 54 ms.
     - **Primer cambio a un arma nueva:** el gesto de sacar corría mientras el arma aún se montaba, y aparecía a medio subir (o ya subida, de golpe).
       - Ahora el gesto empieza cuando el arma está en la mano.
       - La otra arma equipada se monta en segundo plano al recogerla. Medido: el gesto completo en las 5 armas probadas; solo la escopeta con óptica deja la mano vacía unos 12 fotogramas en el navegador de pruebas, mientras compila en paralelo.
     - **Recarga:** se midió el salto por fotograma del arma en 7 clases; la mayoría va suave, con saltos de 1–4 mm.
       - La escopeta por cartuchos sin bombear volvía de golpe desde el arma rolada (55°).
       - La fase de asentar tiene ahora el doble de peso, con el mismo tiempo total; la salida deja de ser el peor salto.
     - **Sin tocar:** el ritmo del combate (necesita tu prueba) y la medida de tirones con «Mostrar FPS» en el juego real.
   - **Método:**
     1. medir antes y después (tiempos de fotograma, latencia de entrada a disparo);
     2. pasar una lista de comprobación por sistema;
     3. hacer ajustes pequeños y reversibles, con valores en un solo sitio para afinarlos.
     Te enseño vídeos o capturas antes de cambios grandes de sensación.

4e. **Inventario (pedido el 02/12):** está bien, pero se puede mejorar cómo funciona.
   - **Primero, auditoría de lo que hay:** recorrer el inventario, el almacén, el banco de accesorios, el equipamiento y las armaduras con ratón, teclado, mando y táctil, y apuntar fricciones: pulsaciones de más, acciones escondidas, información que falta.
   - **Mejoras candidatas** (se aplican las que la auditoría confirme):
     - comparación con el arma equipada al pasar por encima (flechas y colores con las clases `up`/`down` que ya existen);
     - ordenar y filtrar por tipo, rareza, nivel, poder o lo más reciente;
     - marca de «nuevo» en lo recién conseguido;
     - **bloquear como favorito** para que no se desguace ni se venda por error;
     - selección múltiple para desguazar, vender o mover al almacén;
     - mover con una pulsación entre mochila, almacén y equipo (con arrastrar y soltar con ratón);
     - botones del mando visibles en cada acción y atajos coherentes con el taller;
     - avisos claros cuando la mochila está llena, con opción de desguazar lo peor;
     - ficha del objeto más legible: efectos, accesorios montados y valor de desguace.
   - **Reglas:** sin migraciones (partidas desechables), textos en ES y EN, tests de la lógica pura y capturas a 960×470 y 1280×720.
   - ✅ **Hecho (04/12):**
     - **Auditoría:** ya existían la comparación con el arma equipada (flechas y marcas en las barras), el orden y los filtros, mover con una pulsación (clic derecho, 1/2, LT/RT), arrastrar y soltar y los glifos del mando en el pie.
     - **Favorita con candado** (botón, <kbd>F</kbd> / LS): ★ en la loseta. No se puede desguazar, soltar ni vender, ni con atajos, ni arrastrándola al suelo, ni en la tienda. Se guarda con el arma, sin migración.
     - **«Nueva»:** lo que entra por primera vez lleva una etiqueta que late hasta que la miras. Orden nuevo «Reciente», por fecha de llegada.
     - **Ficha:** accesorios montados por nombre y valor de desguace; los botones de acción muestran su tecla o su botón del mando, según lo que uses.
     - Test de la lógica pura (`tests/inventory4e.test.ts`). Capturas a 1280×720 y 960×470.
     - **Queda:** selección múltiple, y desguazar lo peor desde el aviso de mochila llena (hoy el botín sobrante va al almacén sin perderse).

   Los demás puntos (gancho, forja, efectos de arma, mechas, modos nuevos, poses reales de todas las clases) son grandes o necesitan decisiones de diseño tuyas, así que se quedan en la lista larga.

5. **Bloque 8:** fusionar ramas, tests por fichero, ejecutable y prueba completa. **Se te preguntará antes.** El ejecutable arranca y llega al menú, pero nunca se ha jugado una partida con él.

### Ya hecho de bloques anteriores (antes de hoy)
- **Bloque 1, armas en mano:**
  - agarres y empuñadura vertical;
  - granada con preparación;
  - miras de hierro y visores de tubo;
  - recarga de ametralladoras y bullpups;
  - puños;
  - fuera x-fusil-2 y albion-m como base.
- **Bloque 2, IA de escuadra y voces:** flancos, coberturas, granadas telegrafiadas y avisos por radio en inglés.
- **Bloque 3, hall:**
  - diagnóstico (80a);
  - almacén y colocación libre (79b);
  - holograma de la IA con voz;
  - rendimiento: de 3.842 a 926 llamadas de dibujo.
- **Miras fundidas:** se unió `opus/armas-notas` (84–86), con miras centradas.
- **Calidad gráfica en 4 niveles** y enemigos fundidos en una malla: de 3.787 a 1.938 llamadas de dibujo en combate.

### Lista larga (fuera de este traspaso; está en `.delegaciones/LISTA_PENDIENTES.md`)
Son ideas y sistemas grandes, sin orden fijado para después de esta ronda:
- gancho para quedar colgado;
- forja digital;
- unos 38 efectos de arma y las legendarias que faltan, incluida la de esferas que se sobrecalienta;
- fichas de súper y Spirit Nova;
- calibrar la tienda y las cápsulas;
- variedad real de ópticas;
- armas donantes;
- poses reales de manos para todas las clases;
- reclasificar 5 equipamientos como granadas;
- conectar los 70 sonidos (encargo 24);
- personajes con esqueleto y mechas;
- modelado de calidad para enemigos, props y brazos;
- modos nuevos (cacería con clon, asalto a jefes, desafío diario).

## 🅿️ Aparcado o esperando por ti

- **Música del hall con referencia (H2/H3):** aparcada por decisión tuya. Quedan unos 1.800 créditos en ElevenLabs.
- **Escuchar las pistas nuevas:** el análisis de tempo no es fiable en algunas (D1, I1); tu oído decide.
- **Test `save-migration`:** ya fallaba antes (espera 12 tipos de granada y hay 11). No es de estas tandas; queda para el pulido.

## ❌ Descartado o para el futuro (decisiones tuyas)

- **Lanzagranadas y lanzallamas como arma propia:** futuro. Ahora solo van como accesorio bajo el cañón.
- **Migrar de motor:** no por ahora. three.js sirve; solo tendría sentido para una secuela o consolas.
- **Munición de reserva:** se queda como está.
