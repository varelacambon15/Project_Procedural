# PLAN LARGO — dirección de Proving Grounds (Muse Ember 1.1)

> **28/12:** el estado y el orden de trabajo están ahora en `RELEVO.md`. Este plan queda como detalle de las armas (§4 y bloque A, que lleva Astra) y de la auditoría (bloque D).

> Memoria del encargo largo del usuario (25/12/2026). Se lee al empezar cada conversación y se marca al avanzar.
> Si este documento contradice a RELEVO/CLAUDE/DELEGAR en alcance, manda este encargo y después RELEVO.md.
> Este encargo sustituye a los anteriores donde los contradiga. **El usuario aprueba la auditoría completa, la
> remasterización de armas y piezas con Tripo y los enemigos nuevos.**

## 0. La prioridad absoluta: las armas

- [ ] Que todas las armas se sientan, se vean, funcionen, estén animadas, alineadas y con las piezas encajadas como en un juego en primera persona triple A. Si hay duda entre dos tareas, gana la de armas.
- Reparto de esfuerzo mientras queden armas: ~60 % armas; 20 % fallos, auditoría y rendimiento; 20 % enemigos y lo demás.
- [ ] Los fallos que el usuario cuente van por delante de todo.
- [ ] (Pedido del usuario, 27/12) Pasada a los mecanismos de disparo: corredera, cerrojo, bomba, martillo y tambor. Que cada arma mueva la pieza que toca, con su recorrido y su ritmo, que se quede abierta al vaciarse y que el casquillo, la mano y el sonido vayan a la vez.
- [ ] (Pedido del usuario, 27/12) Remasterizar es también más triángulos y formas mejor resueltas: ~22.000 en cortas y ~32.000 en largas.
- [ ] (Pedido del usuario, 27/12) Modo Asalto (el que se llamaba raid): que su generador haga niveles de tanta calidad como los hechos a mano, y añadir desafíos, niveles semanales y todo lo que acompaña. Diseño en `docs/RAID-Y-ASALTO.md`.
- [ ] (Pedido del usuario, 27/12) Modo nuevo Raid: tomar un edificio al azar desde una zona abierta, con entorno destruible. Mismo documento.

## 1. Arranque

- [x] `git fetch`, `git status`, rama `kimi/direccion`; `origin/claude/version-0.30` ya unida (comprobado 25/12).
- [x] Leídos RELEVO.md, CLAUDE.md, docs/DELEGAR.md y docs/POR-REVISAR.md. Por leer en detalle: docs/TRIPO.md (existe).
- [x] `npx tsc --noEmit -p .` limpio (25/12, repetido por dirección).
- [ ] Navegador para capturas: existen tools/capture/vmcap.mjs y vmhoja.mjs; un solo navegador a la vez en toda la máquina.
- [ ] Conexión con Tripo: sin clave en el entorno con los nombres habituales (25/12); revisar docs/TRIPO.md y la skill importar-modelo al montar B2. Si falta, avisar en una línea y seguir con lo que no la necesita.
- [x] `git log --all --grep` consultado antes de repetir trabajo (25/12).

## 2. Cómo dirige el director

El director hace cinco cosas: decidir, escribir encargos, revisar, unir y hablar con el usuario. Además, lo difícil que haya fallado dos veces en otros. No hace: buscar por el código, leer registros largos, resumir documentos, escribir tests repetitivos, pasar textos a dos idiomas ni medir. Eso lo hacen los baratos.

El ciclo, sin parar:

- [ ] Elegir la siguiente tarea de este plan.
- [ ] Mandar a un explorador a traer lo necesario, con `fichero:línea`.
- [ ] Partirla en encargos cerrados que no compartan ficheros.
- [ ] Lanzarlos y, mientras trabajan, revisar lo anterior o escribir lo siguiente.
- [ ] Al volver cada uno: un revisor de otra familia, luego el director lee el cambio entero y repite la comprobación.
- [ ] Lo visual, con capturas miradas de verdad.
- [ ] Unir, subir, marcar la casilla y pasar a la siguiente.

No pararse a esperar al usuario. Si algo depende de él, se apunta en «Preguntas para el usuario» (abajo) y se sigue con otra cosa. Una tarea bloqueada no es motivo para terminar.

Cada pocas horas:

- [ ] RELEVO.md al día y todo subido.
- [ ] Conversación nueva al cerrar un bloque grande.
- [ ] docs/COLA-DEEPSEEK.md con dos o tres encargos listos; validar las ramas `deepseek/*`.

## 3. Los subagentes

Creados en `.opencode/agents/`, siempre con `model` puesto. Todos responden en español, ≤200 palabras, sin pegar ficheros.

| Agente | Qué hace | Escribe | Modelo | Esfuerzo |
|---|---|---|---|---|
| explorador | Busca en el código y resume documentos y salidas | No | El más barato que acierte | Bajo |
| medidor | Lanza guiones de medida y capturas; devuelve números y rutas | Solo guiones | Barato | Bajo |
| ojos | Mira capturas y dice qué está mal, con zona y fotograma | No | Uno que vea imágenes, probado antes | Medio |
| animador | Retoca una familia de armas: agarre, recarga, inspección | Sí, en su lista | Barato bueno programando; si falla, fuerte | Alto |
| armero | Encaje de piezas, miras, bocas, cargadores, importación de Tripo | Sí, en su lista | Igual | Alto |
| modelador | Prepara imágenes, pide a Tripo, separa, importa y corrige recetas | Sí, `raw/tripo/` y herramientas | Barato con imágenes y Tripo | Medio |
| enemigos | Una variante de enemigo cada vez, con sus tests | Sí, en su lista | Barato bueno programando | Medio |
| peón | Textos ES/EN, datos, tests, renombrados | Sí, en su lista | El más barato | Bajo |
| revisor | Lee el cambio de otro y busca fallos | No | De otra familia que quien lo escribió | Medio |
| fuerte | Lo que falló dos veces y la segunda revisión de lo importante | Sí | Kimi K3.1 Pro | Alto |

Exprimir las suscripciones:

- [ ] OpenCode Go, Command Code (GOAT), Vercel, NVIDIA y lo que salga en `/models`. Vercel: el 25/12 ya aparece como proveedor `vercel-tp` (8 modelos, verificado); si en otro equipo no apareciera, mirar su documentación y decirle al usuario qué tiene que hacer.
- [ ] Los modelos baratos trabajando siempre: tres o cuatro que solo leen a la vez, y dos que escriben (subir a tres o cuatro escritores cuando haya tiempo de revisarlos).
- [ ] Gastar primero el cupo que antes se renueva y el que más sobra; si uno se agota, pasar el mismo encargo a otro sin preguntar.
- [ ] En OpenCode Go el cupo es común: un modelo caro se come el de los baratos.
- [ ] Escalones: barato → fuerte → director. Subir tras dos fallos, contando qué se probó.
- [ ] Probar cada modelo con un encargo pequeño y apuntar en docs/DELEGAR.md §7 si acertó; dejar de usar al que falle más de lo que ahorra.
- [ ] No activar pagos por uso ni contratar nada. Solo lo que ya hay contratado.

Cómo se escribe un encargo: plantilla de docs/DELEGAR.md §4. Ejemplo bueno del usuario:

```
OBJETIVO: en las recargas de los revólveres, la mano izquierda toca el tambor cuando lo abre y cuando lo cierra.
CONTEXTO: src/game/anim.ts y src/game/gun.ts (líneas que te indico). Imita la recarga de <arma ya aprobada>.
PUEDES TOCAR: solo <ficheros y zonas>.
NO TOQUES: balanceo, respiración, dispersión, main.ts, valores esperados de tests, CREDITS, package.json.
COMPROBACIÓN: npx tsc --noEmit -p . ; npx vitest run tests/anim.test.ts tests/vmpose.test.ts ;
  node tools/capture/vmcap.mjs --classes revolver --actions reload,reloadEmpty --frames 24
ENTREGA: ≤200 palabras. Qué cambia (fichero:línea), distancia mano-tambor antes y después, rutas de las hojas y qué NO has comprobado.
SI TE ATASCAS: a los dos intentos, para y cuenta qué probaste.
```

Para que no se pisen:

- [ ] Un escritor por carpeta de trabajo (`git worktree`). Dos escritores nunca comparten ficheros.
- [ ] `gun.ts`, `anim.ts`, `arms.ts`, `vmfit.ts` y `main.ts`: un solo escritor a la vez en cada uno. Repartir por familias de armas, unir en serie.
- [ ] `assets/weapons/manifest.json` lo escribe el importador: una importación cada vez.
- [ ] Un solo navegador a la vez en toda la máquina.

## 4. Qué significa «triple A» en un arma

Lista para puntuar cada arma y cada familia, 0 a 3 (0 roto, 1 se nota mal, 2 correcto, 3 excelente). Un arma está terminada cuando no tiene ningún 0 ni 1; las primeras que ve el jugador deben acercarse al 3.

- [ ] 1. Silueta y detalle: se reconoce de un vistazo; cantos biselados, tornillos, ranuras. Nada de cajas lisas ni juguete.
- [ ] 2. Encaje: culata, empuñadura, guardamanos, cañón, cargador, miras y bocacha sin huecos ni solapes, también con piezas prestadas.
- [ ] 3. Alineación: cañón, boca, fogonazo, mira y punto de impacto en la misma línea.
- [ ] 4. Miras: se ve bien a través, retícula centrada, nada tapa el objetivo. Una sola mira por arma.
- [ ] 5. Postura en cadera: encuadre natural en 1280×720 y 960×470.
- [ ] 6. Agarre: palma y dedos rodean la empuñadura; índice en el gatillo o a su lado; mano izquierda sujeta algo real.
- [ ] 7. Brazos: muñecas y codos posibles, sin cortes a la vista.
- [ ] 8. Disparo: culetazo con peso, corredera o cerrojo que se mueve, casquillo por su ventana, fogonazo en la boca.
- [ ] 9. Recarga con munición y en vacío, distintas: coger cargador, sacarlo, traer otro, encajar con golpe y, en vacío, montar.
- [ ] 10. Sacar, guardar, correr, saltar, golpear, trepar y lanzar: transiciones sin saltos bruscos.
- [ ] 11. Inspección con intención y manos bien puestas.
- [ ] 12. Curvas de movimiento: anticipación, acción y asentamiento. Nada lineal ni que tiemble.
- [ ] 13. Coherencia: sonido, movimiento y efecto a la vez; piezas como en su mecanismo real.
- [ ] 14. Materiales: se distinguen metal, polímero y madera, a plena luz y a oscuras.
- [ ] 15. Rendimiento: carga sin tirones y sin bajar fotogramas en Android.

No tocar lo que gusta al usuario: balanceo al andar, respiración, dispersión de escopetas al apuntar y munición de reserva. `REAL_PATHS_OFF` sigue puesto.

## 5. Lo que hay que hacer, por orden

### BLOQUE A. Auditoría de animaciones y armas en primera persona

Hay unas 400 armas y cuerpos en el catálogo, más piezas sueltas. Por capas:

- [x] A1. Inventario: `tools/auditoria-inventario.mjs` genera `docs/auditoria-armas.md` (407 armas; triángulos verificados 407/407 contra GLB; familia = tipo que usa el juego). Unido en `9aad5651`.
- [x] A2. Medida automática de todas las armas: huecos y solapes, distancia de cada mano a su agarre en toda la recarga, eje de boca contra mira, dedos que atraviesan, saltos entre fotogramas, piezas fuera de pantalla. Aprovechar lo que hay: `tools/capture/` (vmcap.mjs, vmhoja.mjs, vmdedos.mjs, agarres.mjs, gripcheck.mjs, manoizq.mjs, adscheck.mjs, solapes.mjs, juntas.ts, inspectlong en tests), `tools/detect-clipping.mjs`, `tools/medir-juntas.mjs`, `tools/audit-reticles.mjs`. Hecho: `tools/capture/a2-medir.mjs`, barrido 407/407 con 0 errores (salidas en `docs/auditoria-a2.json/.md`, fuera del commit). Unido en `4bd38b9c`. Hallazgo para A5: en pistolas el problema común es el asiento de la mano (18 sobre 1,5 cm); piezas, saltos y pantalla limpios.
- [ ] A3. Ojos: hojas de fotogramas de todas las familias (≥2 armas por familia) y de cada arma señalada por la medida. Acciones: reposo, disparo, sacar, recarga, recarga en vacío, inspección, apuntado. Al final, todas miradas al menos en reposo, apuntando y a mitad de recarga.
- [ ] A4. Puntuación con la lista del §4, de peor a mejor.
- [ ] A5. Arreglo familia a familia: pistolas, revólveres, subfusiles, fusiles, bullpup, escopetas, precisión, ametralladoras y Throwaway. Primero la causa común, después las sueltas. Pendientes ya conocidos: dedos al contacto real; recargas con muelle; codo del golpe cruzado; miras altas NEGEV-B; cilindros y cachas pobres de revólveres; cargadores CIERZO/BRISA con cantos abiertos; gatillos, miras y bípodes flojos del kit; Throwaway que explota y se rehace (comprobar); tirón al cargar un arma por primera vez, sobre todo en Android.
- [ ] A6. Antes y después por familia en `docs/capturas/` con la puntuación nueva. Si no está claramente mejor al mirarla, volver a lo de antes.

### BLOQUE B. Remasterizar con Tripo las armas y piezas viejas

- [ ] B1. Elegir del inventario las de menos nota en silueta/detalle (los triángulos ayudan, no deciden). Familias `c-`, `z-`, `w-`, `p-`, `q-`, `v-`, `m-` primero. No tocar las `x-t-…` (ya de Tripo) ni la LINCE-7 del título.
- [ ] B2. Prueba con tres (una pistola, un fusil, una escopeta) hasta el final, montar y comparar, y enseñar las tres imágenes al usuario. Seguir sin esperar respuesta si la mejora es clara.
- [ ] B3. Método por arma (docs/TRIPO.md y la skill importar-modelo mandan): renderizar nuestra arma de perfil limpio como referencia; mejorar la imagen con detalle realista conservando silueta y carácter, sin marcas ni copia exacta; generar en alta definición sin textura y separar en piezas; importar con `node tools/importar-modelo.mjs` y corregir la receta (no editar a mano catálogo ni GLB); montar en el juego y pasar la lista del §4 entera; aprobar solo si gana claramente.
- [ ] B4. No romper partidas: la versión nueva ocupa el sitio de la vieja y conserva su identificador. Si el importador no lo permite, esa es la primera tarea, con un test que cargue una partida antigua. Guardar el original para volver atrás.
- [ ] B5. Piezas del kit (miras, bocachas, silenciadores, cargadores, culatas, empuñaduras, guardamanos, bípodes): mismas medidas de enganche que la vieja o no entra. Pedir varias parecidas de una vez.
- [ ] B6. Créditos: mirar saldo antes de empezar (solo decirlo en el chat, nunca en el repo), tandas de ~10 de peor a mejor, reservar un tercio para enemigos. Un arma que falla dos veces se deja.
- [ ] B7. Peso: topes largos 18.000–20.000 triángulos, cortas 10.000–12.000; versión ligera para enemigos. Medir memoria y carga antes/después de cada tanda.

### BLOQUE C. Enemigos nuevos (variantes)

Muchos, pero variantes de lo existente: misma familia, una sola idea nueva que cambie cómo se juega. Reglas de cada variante: parte de un enemigo existente (cuerpo, andares, sonidos); una idea nueva entendible al verlo, con aviso antes de atacar y forma clara de contrarrestarlo; funciona con vida, sin escudos aparte; se desmembra en píxeles; ciencia ficción cercana y realista; soldados ≤8.000 triángulos de cerca con versión ligera de lejos (robots según CLAUDE.md); sin texturas ni luces reales nuevas; nombre funcional ES/EN, sin historia; sale poco a poco en su etapa/dificultad, sin más tiradores a la vez que ahora; test propio, sonido con grabaciones y prueba en combate real. Tripo solo si hace falta silueta nueva. Aún no tocar granadero ni incinerador.

Ideas de partida (mirar antes foedefs.ts, dummies.ts, elitevariants.ts y facciones.ts; si ya existe, saltarla o mejorarla):

- [x] Soldado → De asalto con placa frontal: hay que rodearlo o tirarle a las piernas.
- [x] Soldado → Marcador con láser: señala tu posición a los demás; quitarlo primero.
- [x] Soldado → Artillero de supresión: ráfagas largas a la cobertura y luego recarga expuesto.
- [x] Soldado → Zapador: deja minas visibles en los pasos.
- [x] Soldado → Técnico: levanta una torreta ligera; se puede interrumpir.
- [x] Cuerpo a cuerpo → Doble cuchilla: rápido y frágil, entra por los lados.
- [x] Cuerpo a cuerpo → Martillo pesado: lento, rompe coberturas.
- [x] Francotirador → Con reposición: dispara y cambia de sitio.
- [x] Dron → De humo: tapa la vista del grupo; frágil.
- [x] Dron → De descarga: baja a dar un calambrazo y vuelve a subir.
- [x] Sabueso → Acechador: espera en alto o tras una esquina y salta.
- [x] Sabueso → Blindado: embiste en línea recta; se estrella si lo esquivas.
- [x] Araña → De techo: se descuelga; se oye antes.
- [x] Araña → Tejedora de cables: deja un cable eléctrico que se puede cortar.
- [x] Arañita → Portadora: al morir suelta unas pocas crías.
- [x] Rodante → Con metralla: frena y dispara en abanico.
- [x] Torreta → De riel: carga a la vista y pega fuerte; se esquiva.
- [x] Centinela → De protección: reduce el daño de los que tiene cerca hasta que cae.
- [x] Reparador → De campo: levanta a un robot caído si lo dejas.
- [x] Mech → Con mortero: marca el suelo antes de disparar; débil de cerca.
- [x] Biolaboratorio → Brote (bicho orgánico): pega con dos látigos desde lejos y se regenera si lo dejas tranquilo; el fuego se lo impide.

- [ ] Orden: tanda de cuatro muy distintas, pulidas del todo, con vídeo corto u hoja de capturas para el usuario. Si funcionan en el juego, seguir en tandas de cuatro.

### BLOQUE D. Auditoría de todo el juego

Un explorador o unos ojos por apartado, informe corto en `docs/auditoria/<apartado>.md`: qué está mal, cómo se repite, gravedad (rompe/molesta/detalle), arreglo propuesto y captura. Primero comprobarlo en el juego; no traer sospechas como fallos.

- [ ] Arranque, título y pantallas de carga
- [ ] Menús, ajustes, textos ES/EN y tamaños de letra
- [ ] Inventario, taller, comparación de armas y accesorios
- [ ] Movimiento, saltos, deslizarse, trepar y golpe
- [ ] Disparo: impacto, asistencia con mando, daño y sensación
- [ ] Granadas, aparatos, drones y torretas
- [ ] Súperes, normales y supremas
- [ ] Armaduras y brazos
- [ ] Cada enemigo: aspecto, animación, puntería, coberturas, muerte y sonido
- [ ] Jefes: ataques legibles, fases y muerte
- [ ] Into the ProcNet: del 1-1 al 1-10 uno a uno, y las etapas 2 a 5
- [ ] SHAFT//, Incursión, Arena, Defensa, caza de clones y azoteas
- [ ] Hall, Intendencia, vitrina y campo de tiro
- [ ] Progresión, desafíos, premios, economía y precios
- [ ] HUD, mapa, avisos y barra de vida
- [ ] Luz, materiales, cielos y efectos
- [ ] Sonido: volumen entre unos y otros, cortes, repeticiones y pitidos (no se puede oír: medir y decirlo)
- [ ] Mando, táctil y teclado
- [ ] Rendimiento, memoria y tiempos de carga, sobre todo Android
- [ ] Guardado: partidas antiguas, cerrar a medias y copia de seguridad
- [ ] Código muerto, tests lentos y avisos de consola

Arreglar sin preguntar lo roto o que se vea mal. Lo que sea cambiar una idea o quitar contenido, a «Preguntas para el usuario».

### BLOQUE E. Lo que quedaba pendiente

Sin preguntar:

- [ ] Niveles 1-1 a 1-10: atascos (montacargas 1-5 ya arreglado), caídas sin vuelta, puertas que se cierran detrás, objetivos confusos, rutas alternativas y segunda semilla. Encargos para DeepSeek en la cola.
- [x] (1-10: atasco de la puerta norte confirmado y arreglado; objetivos aclarados en los dos) Los dos avisos de Kimi en 1-8 y 1-10: guiado confuso del rehén y de los cortes; posible retorno imposible en el cierre norte del 1-10. Confirmarlos jugando.
- [ ] Pasos estrechos del 1-3, bajones del 1-6 y el 1-10, dificultad del 1-10 y cargas del 1-9 en otro orden.
- [ ] Android con mando como en PC, menús e inventario completos, conservando cursor y arrastre.
- [ ] Optimización: informes en `kimi/b-*` y ~13,8 MB de recursos recortables. Hecho: recorte medido sin referencia unido (−8,93 MB, 246,79→237,86 MiB). Queda: no servir las 40 excluidas (exige filtrar en carga, no borrar) y el arranque Android.
- [ ] Parpadeo sin causa clara investigado el 25/12.
- [ ] Ver en el juego: torreta remota, facciones por etapa, jefe `core`, HUD táctil, déjà vu con salas libres, súper y salto del Purgador.
- [ ] Etapas 2 y 3: recorrerlas mirando y arreglar lo roto o feo.
- [ ] `docs/entregas/` y `docs/capturas/` ordenados, sin ficheros enormes.

Proponer antes en dos líneas y seguir con otra cosa mientras el usuario contesta:

- [ ] Etapa 2 (la fundición) hecha a mano: la idea de cada nivel antes de construir ninguno.
- [ ] Resto de SHAFT//: 33 salas especiales, eventos de sala, planta y viaje, taller, arsenal de bolsillo, expendedora, robar, tienda corrupta, jefes Archivista y Fundidor, sonidos del Purgador y acabado de armas inestables.
- [ ] Torretas con vida que los enemigos pueden destruir (`5b06c741`, de Kimi): enseñarlo en el juego y decidir.

Preguntar de una en una cuando venga a cuento: las preguntas abiertas de RELEVO.md §3 y los bloques de docs/POR-REVISAR.md, empezando por los niveles de la etapa 1.

No hacer: las otras seis súperes, historia, nombres, voces, registros, ni publicar la release.

## 6. Visión del usuario (para no desviarse)

- Ciencia ficción cercana y realista, a lo *Coded Arms*. Crítica más repetida: «parece de juguete».
- Efectos espectaculares con toque anime sin ser anime. Referencias: el Coloso y el disco cortante.
- Sonidos contundentes y serios, con grabaciones. Nada de pitidos.
- Se guía al jugador con luz, espacio y sonido, no con marcadores flotantes.
- Cada etapa tiene una sola temática. La historia la escribe el usuario.
- Mucho de lo ya hecho se quitará o cambiará: no defenderlo ni construir encima sin que él lo vea.

## 7. Normas que no se saltan

- Git: solo `kimi/direccion` y ramas `kimi/<tarea>`. Nada a `main`, `claude/*`, `sonnet/*` ni `astra/*`, y sin PR. De `deepseek/*`, solo leer y unir. No forzar subidas.
- Un commit por cambio, con números de antes y después, y `git add` con rutas concretas. Nunca `git add -A`.
- El repositorio es público: nada de rutas de equipos, correos, IP, claves, enlaces firmados, saldos ni gastos. `docs/SINCRONIZACION-DIRECTOR.md`, `raw/pack19_kermet/` y la clave de firma no se suben. Nada de fotos de terceros.
- Sin dependencias nuevas, luces reales nuevas ni cambios en los CREDITS.
- No cambiar el valor esperado de un test sin avisar al usuario explicando por qué. Nunca quitar ni aflojar un test para que pase.
- `npx tsc --noEmit -p .` limpio antes de cada commit y los tests de lo tocado. Suite completa antes de cada versión.
- No borrar nada en bloque: antes de quitar algo que no hizo dirección, mirar qué es.
- Capturas a 1280×720 y 960×470. Alguien que vea imágenes tiene que mirarlas y describirlas con sinceridad.
- Decir siempre qué no se ha comprobado.

## 8. Cuándo y qué contar

Al cerrar cada bloque o cada día, corto: qué está terminado con dos o tres imágenes de antes/después; qué no se ha podido comprobar; qué viene ahora; como mucho tres preguntas, las importantes; y una línea del reparto (encargos hechos por baratos, repetidos y saldo aproximado de cada suscripción).

Versiones para probar: una cuando haya una mejora que se note (una familia de armas terminada o la primera tanda de enemigos). La siguiente es la 0.36.0: suite completa en verde, ejecutable y APK firmada con la clave del usuario (`node tools/compila.mjs apk 3600`); sin esa clave, no hacer la APK y pedirla. Arrancar el ejecutable y mirarlo antes de darlo. En las notas, qué probar primero.

## 9. Para cuando vuelva Claude

Claude puede retomarlo cualquier día. Siempre al día: este `docs/PLAN-LARGO.md` (casillas y lo que está a medias), `RELEVO.md` (estado, ramas, siguiente paso), `docs/auditoria-armas.md` (nota de cada arma antes y ahora) y `docs/DELEGAR.md` §7 (qué modelo sirve para qué).

## 10. Empieza así («Empieza así» del encargo)

- [x] Guardar este plan, ajustar los agentes y unir lo pendiente.
- [ ] Lanzar a la vez: el inventario de armas (A1), dos exploradores para el Bloque D y los encargos de DeepSeek.
- [ ] Montar la medida automática (A2) mientras vuelven.
- [ ] Tener la tabla de armas de peor a mejor y arrancar con la familia de pistolas.
- [ ] En paralelo, la prueba de tres armas con Tripo (B2).

## Preguntas para el usuario

- [ ] ¿Torretas con vida (`5b06c741`)? Guardado y probado con tests; falta enseñarlo en el juego y que decidas.
- [x] Renovación de Vercel (Token Pass): ciclo hasta el 20/01/2027, con ventana corta de 5 horas de reinicio diario (confirmado por el usuario; sin saldos en el repo). Se gasta primero esa ventana.
- [ ] Fechas de renovación de OpenCode Go y Command Code (GOAT), sin saldos: para gastar primero el cupo que antes renueva.
- [ ] Etapas 2 y 3 / resto de SHAFT// y bloques de POR-REVISAR: se proponen por bloques, de dos líneas, cuando llegue su turno.
- [ ] Tu lista de pendientes del encargo anterior no llegó pegada en el chat: este plan la sustituye; si falta algo, dímelo y lo añado.

## Registro de avance

- 2026-12-25: Arranque hecho. Rama `kimi/direccion`, `claude/version-0.30` ya unida. En marcha: recorte de peso (A/E, ~13,8 MB), arrastre táctil de inventario (A3/E), lector de arranque Android (D/E), y la pieza de manos A5 propuesta por lector (pulgar en `arms.ts`). Tripo: servidor MCP añadido en OpenCode (`tripo`), pendiente del inicio de sesión del usuario con `/mcps`.
- 2026-12-25: Inventario A2 hecho por lector barato: existen las 13 herramientas citadas, pero ninguna mide sola lo que sugiere su nombre. Huecos: eje boca↔mira en todas las armas, mano→agarre durante toda la recarga, saltos entre fotogramas, dedos que atraviesan la malla y cobertura completa. Propuesta cerrada: guion nuevo `tools/capture/a2-medir.mjs` reutilizando anclas de vmcap, distancias de gripcheck, juntas y velocidad angular de vmpose; salida `docs/auditoria-a2.json` + `.md`. Lanzamiento pendiente de hueco de escritor (máx. 4) y de navegador libre (uno solo en la máquina).
- 2026-12-26 (noche): Unido y subido: inventario táctil (tocar-coger/soltar, sin verse en juego), arreglo Esc de menús, explosiones sin cruzar paredes (con corte de cadena por salto), enemigos sin golpear/curar a través de coberturas (médico cura sin ver al jugador) y melee del jugador sin cruzar muros. Cada uno: revisor de otra familia + lectura de dirección + pruebas repetidas antes de unir; nada visto en juego todavía.
- 2026-12-26: Auditorías D hechas por lectura: menús/textos (i18n 3.098/3.098 bien), disparo, enemigos, HUD, movimiento y progresión. En arreglo: premio pagado que se perdía con mochila llena y desafíos de tiempo/sigilo regalados en e1 (rompe). Pendiente de lanzar: A2 (guion de medida en escritura), rutas 1-1 a 1-4 (DeepSeek en escritura) y el arranque Android (pieza cerrada: precargar modelos de enemigo tras `openStart`).
- 2026-12-26 (madrugada): Unido y subido: HUD (aviso en riesgo al entrar en Defensa + cronómetro con mapa abierto, `e4f7f86a`); centinela de protección sin ficha nueva (`e1a79531`); torreta de riel, ficha 47 (`a579bf8f`); sabueso blindado con barrido anti-túnel, ficha 48 (`902d034a`); dron de descarga con barrido anti-lag, ficha 49 (`8b708044`); economía: reto diario solo tras cierre válido + gasto/historial en tienda (`d923e0a9`); guion A2 y su barrido completo (`4bd38b9c`). Antes de unir cada uno: revisor de otra familia + lectura del diff + pruebas repetidas; nada visto en juego todavía. En marcha: rodante con abanico (corrección de diseño en curso: ancho constante en metros) y A5 fase 1, pistolas (causa común del asiento de la mano, con capturas antes/después; la hoja se enseña al usuario y se para ahí si no convence). Señalado sin tocar: gasto sin anotar en mobiliario, forja y mercader.
- 2026-12-26 (segunda tanda): Unido y subido: rodante metralla abanico constante en metros (`2e99d793`); gasto anotado también en mobiliario, forja, mercader y hall con etiquetas del historial cerradas (`dd545d42`); granadas/aparatos no persisten entre zonas (`d9f6bbe5`); aparatos con línea de visión real y cadena cancelable (`a7e466fd`); blanco de torreta retenido solo con visión (`aad7cc79`); cargas del pouch persistidas por granada (`c4365f70`); higiene de comentarios de gadgets y claves i18n muertas (`2a8e43f5`). Todo con revisor de otra familia + diff leído + pruebas repetidas; nada visto en juego todavía. En marcha: A5 fase 1 pistolas (navegador ocupado).
- 2026-12-26 (tercera tanda): Unido y subido: robustez del guion A2 (`b281939c`); A5 fase 1 pistolas — la palma pesa en el resolvedor y 18 pistolas dejan de flotar, hoja antes/después enseñada al usuario y familia parada hasta su OK (`67e66718`); súperes con línea de visión en superfx y superplus (`2f4b6208`, `b305205f`); jefes: ángulo relativo al jefe + franja limitada + un respawn de partes, cableado en bossfight y LOS de ataques de etapa (`c518d3ca`, `cd0e7290`); Núcleo: láser/onda con LOS y cola de invocación vaciada al morir (`5b11186b`, `4b178813`); claves i18n muertas de jefes fuera (`a07599e6`). Todo con revisor de otra familia + diff leído + pruebas repetidas; nada visto en juego todavía salvo las capturas A5 comparadas. En revisión: cúpula/cebo de Permuta. En lectura: armaduras/brazos y rendimiento/memoria.
- 2026-12-26 (cuarta tanda): Unido y subido: cúpula y cebo de Permuta según sus textos (el cebo solo come daño enemigo; la cúpula para lo de fuera con el from real del atacante y orbes/AoE sin from sintético) (`060fd1b4`); keepApart sin array por enemigo y frame, empuje idéntico bit a bit (`5a5e7ad2`); defensefx sin búsquedas en cooldown ni clausuras por frame, dispose completo y cabeza que sigue al último objetivo (`95d1b620`); armadura: elemento fire/shock opcional (fireGuard/shockGuard dejan de ser ventajas muertas), heatsink con fuego y fuera el escudo fantasma; `headshotGuard` queda parada como decisión pendiente (quitarla de la tienda o crear la clasificación de golpe a la cabeza) (`6b62f95f`); sonido: impacto de bala una sola vez, choque del RC con muestra real, contexto de audio reanudado en el primer gesto y nodos desconectados al terminar (`41968a1c`). Auditorías nuevas leídas: sonido, guardado (recoger no autosalva en varias rutas y las cargas de gadget no persisten: arreglo en marcha), luz/materiales (fuga en drops del suelo: arreglo en marcha) y mando/táctil/teclado (tres medias; arreglo en cola tras guardado). Todo con revisor de otra familia + diff leído + pruebas repetidas; nada visto en juego todavía salvo las capturas A5 comparadas. La suite completa tiene 4 fallos preexistentes en la base (e04, importar-modelo, torretas-vida, guardado-escritorio por timeout), verificados iguales sin estos cambios.
- 2026-12-26 (quinta tanda): Unido y subido: fuga de drops del suelo cerrada (armadura procedural y materiales clonados de granada/gadget se liberan; lo compartido del GLB no se toca) (`5fac6c7f`); torres de Defensa con línea de visión en gun/beam/chain/cone/frost/splash (beam se corta al perder visión) (`4f6f3e7d`); baja de código muerto: 37 definiciones sin uso verificadas en src/tests/tools/datos (`e7a7d97d`); etiquetas de enemigos sin trabajo DOM por frame y vectores reutilizados (`37c82605`); guardado al recoger en todas las rutas (el inventario entra al despegar el vuelo), cargas de gadget persistidas y flyer sin fuga (`5629a95d`); limpieza entre modos: Defensa no hereda mod/noRegen, el evento de Arena se suelta en las 7 salidas de Supervivencia y la gravedad de campaña se restaura en el hall (`00d307e6`); entrada: clics del modo colocar, Esc sin pausa fantasma, resumen por mando con captura retirada, reasignación que no se escapa, táctil que no se queda pegado, pad desconectado neutro, deadzone del ajuste en el stick y panel F4 solo en dev (`af47a7d2`). Auditorías nuevas leídas: modos (arregladas salvo restos menores documentados: bola aleatoria de gun junto a esquinas y misil homing sin LOS), Hall (arreglo en revisión), ProcNet (tres graves de salas en revisión; el hueco de campaña etapas 2–3 sin llaves/cofres/botín escrito queda como tanda propia de diseño) y código muerto (283 `export` de más quedan como higiene opcional por fichero). Todo con revisor de otra familia + diff leído + pruebas repetidas; nada visto en juego todavía salvo las capturas A5 comparadas.
- 2026-12-26 (sexta tanda): Unido y subido: Hall/Intendencia/vitrina — cerrar Intendencia guarda como tienda/taller, miniaturas de forja y escaparate sin fotos viejas ni colisión de caché (uid del escaparate bajo −1e9), bebidas del hall con autosave, clave muerta `hb.use.furniture` fuera (manda `fs.use`) (`8fe7b790`); enemigos — las minas del francotirador detonan con altura (`MELEE_MAX_DY`) y línea de visión (ya no dañan desde abajo de una pasarela) y las explosiones de strike respetan la cobertura (un solo bucle para bomba/mech/comandante) (`295fef31`); salas — los balcones por fin se montan (losa a 0,6 m del muro, escalera entera o nada, barandilla en el extremo opuesto a la escalera: 0/414 losas selladas), literas de mess alcanzables (348/350) y cabinas de trial (409/412); datahall monta ~12 % determinista, aceptado (`1e63cbd5`); rendimiento HUD — números de daño sin `clone()` por proyección y marcador del núcleo de Defensa sin `innerHTML` por frame (`2c411a8c`); campaña rebanada 1 — la identidad de salas a mano se conserva en etapas 2–3 (objetivo y tropa en su sala autorada, sin huecos al azar en `planLevel`; etapa 1 por `data/niveles` intacta) (`8f31ffa0`); gore — manchas y goteo de muñones sin asignar por fotograma (temporales de módulo; la mancha guardaba solo escalares) (`00e869e4`). Auditorías nuevas leídas: enemigos (arregladas las dos medias; quedan anotadas la deuda de daño a torreta/core sin LOS en blast/strike como tanda propia y el test `torretas-vida` preexistente con firma vieja) y HUD/UI (dos menores de rendimiento arriba; claves i18n latentes sin ruta, informativas, no tocadas). Diseño de campaña etapas 2–3 cerrado en 4 rebanadas (identidad ✓, cofres autorados —en curso—, botín escrito, sala secreta hereda botín); fuera a propósito: llaves/puertas cerradas (exigen topología grafo→pasillos; riesgo de softlock) y style/shape (nadie lo lee en jugable). En curso al cerrar esta nota: orbe LOS (con la corrección de plataforma del revisor) y campaña rebanada 2 (cofres). Todo con revisor de otra familia + diff leído + pruebas repetidas; nada visto en juego todavía salvo las capturas A5 comparadas.
- 2026-12-26 (séptima tanda): Unido y subido: explosiones de orbe en vuelo con línea de visión desde el punto de estallido (posición 3D real con retroceso de 8 cm) y destino a la espinilla (`LOS_SHIN`) también en el strike: ya no se daña a través de paredes ni se bloquea a quien está de pie sobre una plataforma (`62af878c`); daño de blast/strike a torretas y núcleo con línea de visión, y `torretas-vida` verde con la firma de clase (b) — un intento de «arreglar» el test pasando origen en producción rompía la cúpula de Permuta (revisor lo cazó) y se revirtió antes de unir (`97ba4516`); residuales de waves: `cebo-cupula` verde entero (recuento ×3 blast/mina/strike por función, sin números que caducan, guarda de falloff del blast) y material de trazadora compartido por color (`af7150f4`); disparo sin asignar de más en `gun.ts` (una sola lectura de cámara por tiro y blancos en un bucle; sin viewmodel ni balance) (`2a8fadc0`); campaña rebanada 2 — cofres autorados en su sala con su rareza (siempre desbloqueados), offset de extras hacia el centro y `validateLevels` valida la lista (`7b4c726a`); campaña rebanada 3 — la rareza autorada del cofre manda en su botín (banda forzada en `dropLoot`, `loot.json` intacto, sin rareza camino idéntico) y la sala secreta hereda rareza/acento (`f304ba94`). **Hueco visible y declarado**: el botín escrito (HandLoot) se transporta y valida pero aún no se entrega — en combate no hay ninguna pieza en los datos de hoy (infra lista, 0 piezas); en el secreto hay 7 piezas reales (4 registro, 2 créditos, 1 arma) guardadas en `userData.loot` sin consumidor. Su entrega es la rebanada siguiente (créditos/arma por caminos existentes; registro vía `collectRecord`, hoy sin llamadas en runtime; munición/botiquín sin camino de suelo en raid: no inventar economía sin decisión). Bloque D queda así completo en auditorías salvo esta entrega.
- 2026-12-26 (octava tanda): Unido y subido: campaña rebanada 4 — el cofre de la sala secreta entrega su botín escrito al abrirlo (créditos por `earn` con su amount real, arma de su rareza en el suelo, módulo por el camino de `dropLoot`), además del botín normal con banda de rareza; quedan sin conceder con motivo en el sitio registro (el id es derivable vía `level.record`, pero no hay pickup/aviso de registro en raid: falta decisión de presentación), munición y botiquín (sin camino de suelo sin inventar economía); el hueco de la séptima tanda queda así cerrado salvo registro (`387f4873`); HUD de la galería de tiro sin reescribir `innerHTML` por fotograma (firma del último HTML, patrón de la marca del núcleo; el flash que decae no reescribe y `start()` invalida) (`3e9d4fb3`). Misil de Defensa con línea de visión en selección y estallido (`2d488f3e`; el mortero conserva su arco sin LOS de selección, por diseño). Esfera de plasma que nace sobre la línea de mirada (`2bf455c3`; junto a esquinas ya no estalla en el muro al salir de la boca; a bocajarro a menos de la profundidad de la boca sigue pudiendo nacer dentro del muro, límite conocido). Mina del francotirador con la altura de su plataforma (`a6c1b979`; en suelo todo sigue igual salvo el destino de la visión a la espinilla, con el reborde bajo de 0,2 m como tradeoff del strike y la valla de 0,9 m bloqueando). Limpieza de citas en los informes (`acc357ea`; las listas históricas quedan intactas, con nota fechada de lo ya retirado). Higiene de `export` sobrantes, tanda 1 (`6c91f4c3`: tres símbolos sin uso fuera de su fichero). Tanda 2 por script, recursiva en la siguiente (`e43e7e3c`: 15 símbolos en 11 ficheros, 0 apariciones fuera re-verificadas). Tanda 3 recursiva unida (`7616ed57`: 34 símbolos en 25 ficheros de 524 candidatos). Tanda 4 unida (`6850d89c`: 39 símbolos en 25 ficheros; total de las tandas 1-4: 91 símbolos sin uso fuera de su fichero). La higiene restante (~450 candidatos por script) queda como opcional por fichero y no bloquea nada. Pendiente de tu validación visual en juego: hoja de pistolas fase 1, esfera de plasma junto a esquinas, misil de Defensa y mina sobre plataforma. Decisiones tuyas pendientes: `headshotGuard`, presentación del registro coleccionable y Tripo (auth). Todo con revisor de otra familia + diff leído + pruebas repetidas; nada visto en juego todavía salvo las capturas A5 comparadas. Todo con revisor de otra familia + diff leído + pruebas repetidas; nada visto en juego todavía salvo las capturas A5 comparadas.
- 2026-12-26 (reparto Go): por decisión del usuario, en OpenCode Go se usa más Muse y DeepSeek y menos otros modelos para no agotar la cuota común. .opencode/agents/: armero a \opencode-go/deepseek-v4.1-flash\, programador a \opencode-go/deepseek-v4.1-flash-fast\, fuerte a \commandcode/moonshotai/Kimi-K3.1-Pro\ (Kimi reservado fuera de Go para potencia y criterio), peón y revisor a \opencode-go/muse-ember-1.1\ (identificadores verificados con \models\ del CLI). Fuera de Go quedan Kimi (reservado en Command Code, como en ojos), MiMo y GLM. El revisor (Muse) sigue siendo de otra familia que los escritores DeepSeek; lo que escriba peón (Muse) lo revisa fuerte/dirección. Sin cambios de juego.
- 2026-12-27: Dieciséis enemigos nuevos en cuatro tandas (49 → 65 fichas); el 1-10 y el 1-5 tenían un atasco real cada uno, arreglados; un robot que camina con las teclas termina los diez niveles de la etapa 1 (`tools/relevo/juega-nivel.mjs`); escopetas apuntan por su alza; 26 piezas del kit y 15 de la biblioteca de culatas y guardamanos rehechas (`tools/piezas-finas.mjs`).
- 2026-12-27 (final de la noche): versión 0.36.0 (`docs/version-0.36-informe.md`). Granadas, súperes, aparatos y ataques de zona ya respetan paredes y pisos (`a9ca9985`); la mano izquierda llega al cargador, al cerrojo y al cartucho en todas las armas largas (`82a40d65`); recarga por arriba, escopetas sin interior hueco, revólveres a escala; oleadas con un tercio de los triángulos (`86dd1fa6`). Herramientas nuevas: `prueba-armas.mjs`, `prueba-todo.mjs`, `mano-cargador.mjs`, `hueco-al-apuntar.mjs`, `coste-niveles.mjs`. Menús con mando, sin trampas. Queda: bicho orgánico, remasters de Tripo con mejora clara, auditoría de jefes y sonido, y ver el juego en un móvil.
