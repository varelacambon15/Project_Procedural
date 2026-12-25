# Fallos de Proving Grounds

Pruebas [01](01.md) y 12 en `0cbeeb84050a84f9844fb97e533c3237a15b0d6b`. Los tiempos se refieren a inicio.webm salvo indicación expresa.

## Agente A

### Molesta mucho
#### AST-017 · El giro del culatazo experimental invade la cámara · A

#### AST-026 · Una carga tardía cambia el zoom del arma equipada · A · Corregido

- Visor aislado, sin sala, base 7d365c7. Retrasar la carga del francotirador 409 con visor 4× simulado. Equipar V7309-RCGP 1, Sentry 24 o RNHX-34W 87 y completar la primera carga a los 0,167 s del tramo en reposo.
- En 6/6 casos el arma conservaba su modelo pero pasaba de alza 1,1× a visor 4×. Debía conservar el alza. Tras la corrección, 0/6 fallos.
- [Fotogramas de control](animaciones/serie2/lateA960.webp). El cambio se detectó en los datos del visor. HTTP 404 sin relación establecida. Sospecha confirmada en gun.ts:942–953 de la base al adelantar la comprobación de la carga.

#### AST-021 · El arma desaparece al cambiar de modelo · A

- Visor 18c9d40. Alternar V7309-RCGP 1, RNHX-34W 87, Sentry 24 y volver a pistola. En 6/6 cambios faltó el modelo durante uno o dos pasos. Mantener la saliente mientras entra la otra. [Base](animaciones/serie2/swA960.webp), tercera fila a 0,15 s. HTTP 404 sin relación establecida.
- Sospecha en gun.ts:922. doEquip vacía el grupo antes de esperar el modelo nuevo. El primer solapamiento separa el arma del guante. El segundo reduce el salto pero supera 2 mm.

#### AST-020 · El arma oculta los gestos de mando · A

- Visor sobre 426e4e7, prototipos descartados. Con RNHX-34W 87 activar minitorreta y con EX-20 Mk II 13 activar dron. A los 0,17 s no se distingue el índice o el pulgar en 4/4 combinaciones por intento. Debería verse qué control se pulsa. [Primer intento](animaciones/serie2/eq8B1280.webp) y [segundo](animaciones/serie2/eq8C1280.webp), filas 3 y 4. HTTP 404 sin relación establecida.
- Sospecha en gestureHand de gun.ts. El pivote sobre la muñeca mantiene la palma detrás del guardamanos.

#### AST-019 · Granada separada de los dedos durante el lanzamiento · A

Revisión posterior sobre 15443e0. Se retiró la copia en mano. Pendiente comprobar la salida física en partida.

- Visor sobre 957743c. Sentry 24 y EX-20 Mk II 13. Lanzar desde cadera y observar 0,65 s. En 4/4 casos se ve la esfera sin mano antes de la suelta. [Base](animaciones/serie2/granA1280.webp), columna 7. Debería seguir en la palma hasta que se abran los dedos. HTTP 404 sin relación establecida.
- Sospecha en gun.ts:435, posición independiente del esqueleto. Además main.ts:3417 lanza al pulsar y gun.ts:433 oculta el objeto al 65 % del gesto. Desfase deducido del código, pendiente de verificar en partida.

#### AST-017 · El giro del culatazo experimental invade la cámara · A

Revisión sobre 9da1498. El pivote de empuñadura mantiene visibles Sentry y EX-20. Longshot 409 aún tapa parte del lado izquierdo a 0,10 s en ambas resoluciones. [Segundo ajuste](animaciones/serie2/snipF1280.webp).

- Prototipo local sobre 3d21627, descartado. Visor Gun, Sentry 24 y EX-20 Mk II 13. Desde cadera pulsa cuerpo a cuerpo y observa a 0,15–0,23 s. Dos resoluciones, 4/4 casos. El segundo giro deja el fusil fuera del campo de visión y apenas se ve la escopeta. Debería entrar la culata sin atravesar la cámara. [Primer intento](animaciones/serie2/golB1280.webp) y [segundo](animaciones/serie2/golC1280.webp), columnas 4–7. Sin excepción asociada.
- Sospecha en el prototipo junto a gun.ts:2045. El giro alrededor del origen del grupo sway desplaza la culata según la longitud del modelo. Probar un pivote en la empuñadura. La base conserva la patada.


#### AST-012 · La mano ocupa el centro de la mira del Raven 7 · A

**Molesta mucho.** Banco de armas, sin sala. `662b36898e67c02cedf6d511f4fdfb5f3450a8db`. Generar sniper 12, Raven 7, cinco cartuchos, alza de hierro, apoyo frontal. Cámara del arma a 640 × 360, VM_FOV y VM_BACK del juego. Equipar, esperar 350 pasos de 1/60 s y mantener apuntado. Dos de dos repeticiones largas, además del caso inicial.

[A 0,750 y 4,083 s de apuntado](03/03-raven.webp). El centro queda sobre el guante incluso con aimT prácticamente 1. Se esperaba ver el blanco entre las referencias de hierro. En el banco hubo 404 sin relación demostrada. **Sospecha** en `src/game/gun.ts:3314-3325`, selección de postura y penalización por cruzar la línea de tiro. Comprobar la pose final tras el ajuste. No se midió dónde impacta la bala.

#### AST-013 · El revólver dispara con el índice separado del gatillo · A

**Molesta mucho.** Mismo banco y commit de AST-012. Generar revolver, equipar lleno, esperar 360 pasos a 60 Hz en reposo y activar fire un paso. Vista de control desde el lateral del guardamonte. 6/6 con hueco visible y consumo de una bala. Se esperaba que la yema llegase al gatillo al disparar. Sin excepción asociada, hubo un 404 de origen sin confirmar.

[Primer paso de disparo, +0,017 s](03/03-tiro.webp). En orden de lectura, Bushwhack 1, Gravedigger 357 Mk II 12, Bushwhack 23, Sheriff 34, Rattler 57 Mk III 45 y Bushwhack Mk III 56. [En reposo](03/03-indices.webp) también se aprecia en las pistolas M-674H O Mk III 67 y P72 Wasp 100. No sumo estas últimas como disparos comprobados.

**Sospecha** en `src/game/gun.ts:2971-2973`. El objetivo se calcula con un desplazamiento fijo desde el guardamonte. Comparar contra la posición de cada gatillo.

### Se nota
#### AST-025 · La entrada de manos supera el límite de desplazamiento · A

- Visor a 60 Hz sin efectos. Invocar en reposo con V7309-RCGP 1, Sentry 24 y RNHX-34W 87. Dos resoluciones. En cada fila el máximo de la base supera 2 mm fuera de ±85 ms del efecto en las 6 combinaciones. HTTP 404 sin relación establecida. Sospecha en las distancias y tiempos de las claves de manos de supers.json y el temblor de SuperFx.pose. [Control con poses fijas](animaciones/serie2/super13.md). Los ensayos no sustituyen las animaciones del juego.

|Súper|Base|Instante del pico inicial (s)|Máximo de base y ensayos (mm)|
|---|---|---:|---|
|[aegis](animaciones/serie2/aegis_A1280.webp)|7830dd8|0.633|91,765 → 42,664 → 23,98|
|[inferno](animaciones/serie2/inferno_A1280.webp)|c4d225e|0.183|34,273 → 32,407 → 25,362|
|[vortex](animaciones/serie2/vortex_A1280.webp)|fa2e9ff|0.750|44,923 → 39,741 → 31,913|
|[seekers](animaciones/serie2/seekers_A1280.webp)|2cd0048|1.367|35,67 → 33,02 → 26,257|
|[dome](animaciones/serie2/dome_A1280.webp)|440f317|0.017|38,238 → 36,268 → 20,49|
|[orbital](animaciones/serie2/orbital_A1280.webp)|1a09a14|0.633|44,784 → 43,387 → 34,821|
|[overload](animaciones/serie2/overload_A1280.webp)|ef08afc|0.400|42,712 → 38,874 → 28,638|
|[stasis](animaciones/serie2/stasis_A1280.webp)|ad631d9|1.333|37,589 → 35,463 → 28,409|
|[railgun](animaciones/serie2/railgun_A1280.webp)|19611d6|1.767|36,499 → 36,015 → 28,678|
|[core](animaciones/serie2/core_A1280.webp)|92ff441|1.233|43,958 → 34,683 → 23,768|
|[spirit](animaciones/serie2/spirit_A1280.webp)|1011a90|11.000|24,29 → 24,865 → 19,736|
|[decoy](animaciones/serie2/decoy_A1280.webp)|0b1f1dd|0.217|28,17 → 26,419 → 23,005|
|[zerog](animaciones/serie2/zerog_A1280.webp)|9fe8c70|1.633|38,362 → 36,695 → 28,893|
|[shards](animaciones/serie2/shards_A1280.webp)|419383f|0.183|34,61 → 35,426 → 28,253|
|[storm](animaciones/serie2/storm_A1280.webp)|21b2104|0.417|27,439 → 21,634 → 16,974|

#### AST-024 · Las manos se pierden por debajo del encuadre al invocar · A

- Visor 29706fe, V7309-RCGP 1, Sentry 24, RNHX-34W 87. Invocar dash y observar a 0,17 s. En 6 de 6 casos solo asoma la mano derecha. Debería verse la extensión. [Base](animaciones/serie2/dash_A960.webp), columna 3. HTTP 404 sin relación establecida. Sospecha en supers.json, clave derecha a 0,18 s.
- 981603b, sentry, mismas armas y resoluciones. Al colocar a 0,7 s se recortan las manos. Sospecha en las claves bajas de supers.json. [Hoja](animaciones/serie2/sentry_A1280.webp). 6 de 6 casos. HTTP 404 sin relación establecida.
- a1bbfa5, shockwave, mismas armas y resoluciones. A 0,88 s tras la bajada solo se ven los nudillos. Sospecha en las posiciones de impacto de supers.json. [Hoja](animaciones/serie2/shockwave_A1280.webp). 6 de 6 casos. HTTP 404 sin relación establecida.
- 1d5f2a0, torrent, mismas armas y resoluciones. Durante el canal a 1,7 s se solapan las dos manos. Sospecha en la posición izquierda de supers.json. [Hoja](animaciones/serie2/torrent_A1280.webp). 6 de 6 casos. HTTP 404 sin relación establecida.
- 6242cc0, leech, mismas armas y resoluciones. Al primer paso de leech las manos avanzan 71,31 mm. En el segundo prototipo desaparecen. Ver el control de temblor de la hoja 13. [Hoja](animaciones/serie2/leech_A1280.webp). 6 de 6 casos. HTTP 404 sin relación establecida.
- c4592e7, deadeye, mismas armas y resoluciones. En el segundo prototipo de deadeye no se ve el dedo al señalar a 0,6 s. [Segundo intento](animaciones/serie2/deadeye_C1280.webp). [Hoja](animaciones/serie2/deadeye_A1280.webp). 6 de 6 casos. HTTP 404 sin relación establecida.


#### AST-023 · El pulgar se queda corto en C987-KF · A

- Visor bccc229. C987-KF 17 en cadera, disparar con más de una bala. Alrededor de 0,217 s la separación estimada a la cresta es de 20,88–29,64 mm en 2 de 2 resoluciones. Se espera contacto hasta el clic. [Segunda fila](animaciones/serie2/martA1280.webp). La hoja no permite confirmar la distancia a ojo. HTTP 404 sin relación establecida.
- Sospecha en vmhammer.ts, cockThumb. La cresta estimada usa un desplazamiento fijo respecto al pivote. Contrastar la geometría con la trayectoria antes de retocar el agarre.
#### AST-022 · El dedo no llega al módulo lateral · A

- Visor ad076e2, prototipos descartados. En cadera activar el módulo de Ripsaw 57 (6) o Kestrel (25). A 0,10 s en 4 de 4 casos por intento la yema estimada queda a más de 24 mm del centro de la cara trasera. Debería tocar el interruptor. [Primer intento](animaciones/serie2/devB1280.webp) y [segundo](animaciones/serie2/devC1280.webp), filas 2 y 3. HTTP 404 sin relación establecida.
- Sospecha en buildDeviceFx de gun.ts. Falta un anclaje del interruptor y la caja del modelo incluye la montura. No se puede verificar el contacto con estas miniaturas.
#### AST-018 · Reloj oculto al consultar el inventario · A

- Visor sobre 015eba0. V7309-RCGP 1, Sentry 24, EX-20 Mk II 13 y RNHX-34W 87. En reposo abrir inventario y observar a los 0,28 s. El reloj no se distingue en 8/8 combinaciones por intento. Debería quedar de cara al jugador. [Primer intento](animaciones/serie2/invB1280.webp) y [segundo](animaciones/serie2/invC1280.webp), columna 5. El visor registró HTTP 404 sin relación establecida.
- Sospecha en gun.ts, helmetLeft del prototipo. Al pivotar sobre el apoyo sin desplazar el arma, la muñeca queda demasiado baja. Ambos intentos descartados.


#### AST-015 · La palma pasa por encima del cerrojo del Harrier 373 · A

- Se nota. Visor aislado, sin sala. Base `d414ac1e67b6483e6129ec1b4b261df5ac63ecb1`. Harrier 373 (`sniper:1`), 1 de 1. Comparación con Raven 7 (`sniper:12`).
- Equipa el arma, espera en cadera y dispara una vez. Avanza a 60 Hz. En [el fotograma 8, a 0,367 s](animaciones/antes/cerrojo.webp), el gesto está en su fase de retroceso y la palma queda abierta por encima. Se debería ver cómo los dedos arrastran la pieza y la acompañan de vuelta. Sin excepción asociada. Hubo respuestas HTTP 404 sin atribución en el visor.
- Sospecha en `src/game/gun.ts`, líneas 2007 y 3332–3333. El canal de animación pide 60 mm sin giro y el objetivo de la derecha retrocede 75 mm con una elevación de 18 mm. Es una diferencia de recorridos, no una distancia medida entre superficies. Revisar el ancla respecto a la pieza animada. La expulsión usa un temporizador real (línea 3721), por lo que su instante en el visor a paso fijo no sirve para juzgar el juego.
- Revisión tras 4b0b123. [Vídeo desglosado](animaciones/retorno/nota.md). La pieza marcada era una decoración. Resuelto el gesto de la derecha, falta separar la manilla del cajón.

#### AST-016 · El lanzaarpones salta al terminar de sacarlo · A

- Se nota. Visor aislado en `d414ac1e67b6483e6129ec1b4b261df5ac63ecb1`. Clase fuera del sorteo. Forzar harpoon con semillas 1, 10, 11 y 12, equipar y activar equipT = equipDur. A 60 Hz medir handles.grip en coordenadas mundiales al pasar equipT a cero.
- [Sacar, primera fila de cada arma](animaciones/antes/harpoon.webp), 8/8 en ambos tamaños. Barb O Mk II (1) a 0,55 s, 9,43 mm. Mínimo del lote 4,08 mm, objetivo inferior a 3 mm. Sin excepción asociada.
- Corregido sobre 91d47df. [Repetición](animaciones/08/harpoon.webp) máximo al sacar de 0,62 mm en los ocho casos.
- Sospecha en `src/game/anim.ts` líneas 360–364. Esta clase no tiene pista draw y usa la transición procedural. Pendiente de la tarea 8.

#### AST-014 · En el primer equipamiento la mano tarda en alcanzar el guardamonte · A

**Se nota.** Mismo banco y commit, V7309-RCGP, pistol 1, partida aislada sin escena de mundo. Crear Gun y equipar directamente como primera arma con caché fría. Dejarla quieta. [A 1,667 s y 11,667 s simulados](03/03-ajuste.webp). A los 100 pasos el índice queda detrás del guardamonte, 2/2. En la repetición larga ya está dentro a los 340 pasos y mantiene la postura a los 700. Se esperaba conservar un apoyo aproximado desde el primer encuadre. Sin error atribuible.

**Sospecha** en `src/game/gun.ts:3495-3500`. La búsqueda seguía activa a los 100 pasos. Usa un presupuesto de reloj real, por lo que la duración en una partida normal puede variar. No se ha medido en GPU física.

#### AST-011 · La comprobación de apoyo rechaza un ancla separada del cargador · A

**Se nota en la suite.** Unión local `022f2d59c52b6dfaf9a5a2a91157383d7b617169`, sin sala. Ejecuta `npx vitest run tests/grip_support.test.ts --testTimeout=120000`. Subfusil Jackal O, semilla 518, apoyo envolvente. Falla 2/2. Consola, «el ancla de apoyo cae sobre el cargador (x=-0.006, mag -0.026..0.064)».

[Proyección de la comprobación estática](01/jackal.webp). A partir de la geometría ensamblada, el triángulo más próximo de los 1584 del cargador dista 31,40 mm del ancla. El punto está en la caja, en el hueco que deja la curva. La prueba debería distinguir esa situación del contacto real. No prueba dónde están los dedos.

**Sospecha** en `tests/grip_support.test.ts:92-94`. Solo contrasta las coordenadas contra la caja. Comprobar la sección a la altura de la mano antes de dar por mala la postura.

## Agente B

### Bloquea

#### AST-008 · La primera escritura del registro cierra Vite · B

**Bloquea el servidor de desarrollo.** Hall, puños, sin semilla. Node 24.22.3. Activa el registro, inicia partida y pulsa F8 antes del primer volcado. 1/1. En bajo.webm, F8 a 00:56,440, [registro activo a 00:59,185](01/registro.webp), `net::ERR_CONNECTION_REFUSED` a 01:05,120. La pestaña sigue funcionando, pero recargar falla. F10 recuperó una captura y, al repetir tras el volcado, también eventos desde memoria.

Aislado 1/1 sin juego. Tras GET / con 200, POST JSON a `/__session/write` con `{"rel":"prueba-astra/eventos.jsonl","b64":"e30K"}` cierra la conexión y el proceso sale con código 1. Se esperaba guardar tres bytes y mantener el servidor. Terminal, `TypeError [ERR_INVALID_ARG_TYPE]: The "cb" argument must be of type function. Received undefined` en `mkdir`.

Sospecha en `vite.config.ts:2,31-32`. El código usa promesas con dos funciones de callbacks. Revisar la importación de `mkdir` y `writeFile` desde `node:fs/promises`.

### Se nota

#### AST-001 · El cambio de idioma deja rótulos del hall y la carga en inglés · B

**Se nota.** 1/1 cambio de idioma. Inicio y hall, puños, sin semilla. Arranca con perfil vacío en inglés, pulsa «Language», elige «Nueva partida» y mira al frente y a la izquierda. En la misma sesión, «INITIALISING» y «INICIALIZANDO» conviven. El HUD y el aviso están en español, pero siguen «FIRING RANGE», «MISSION CONTROL» y «CONTRACTS». Deberían leerse «CAMPO DE TIRO», «SALA DE MANDO» y «CONTRATOS» al cambiar el idioma. Sin error de consola asociado.

En `inicio.webm`, [carga a 02:56,330](01/fase.webp), [entrada a 03:11,210](01/entrada.webp) y [lateral a 03:45,365](01/lateral.webp). Sospecha en `src/game/loading.ts:83` y `src/game/world.ts:350,501,585`. Se construyen con el idioma inicial. Revisar la actualización de `src/game/main.ts:886`.

#### AST-002 · Se ve el destino antes de su pantalla de carga · B

**Se nota.** 2/2 entradas. Menú inicial → Nueva partida → hall, puños, sin semilla. En `inicio.webm` se ven [manos y HUD a 02:53,422](01/carga.webp), [carga al 16 % a 02:56,330](01/fase.webp) y el hall de nuevo a 03:03,391. La carga debería cubrir la transición desde el menú hasta el primer fotograma jugable. Sin excepción asociada al cambio de pantalla. La duración está condicionada por el renderizado por software. Sospecha en `src/game/main.ts:842,1074,1605-1610`, por el orden de reanudación, montaje y presentación.

#### AST-003 · La copia de prueba pide texturas KTX2 ausentes · B

**Se nota.** 2/2 arranques. Arranque limpio y hall, antes de equipar arma. Arranca Vite desde la mezcla indicada en [01](01.md) y abre sin parámetros. En consola, `materiales PBR: M03 no disponible, se mantiene el anterior Error: Missing KTX 2.0 identifier.` También M01, M02, M04, M05, M08, M09 y M11. [Hall con materiales de reserva, 03:11,210](01/entrada.webp). El primer aviso precede al vídeo. La presencia del fallo se comprueba por consola y árbol de Git. La imagen sola no identifica qué mapa ha fallado.

Se esperaría cargar los mapas o elegir directamente la alternativa prevista. Sospecha en `.gitignore:17` y `src/game/pbrmaterials.ts:45,173-179`. Hay 0 KTX2 en la mezcla y 36 en `claude/e24-graficos` (28405633ff7708de75bc065fd905376a02afa7e3). Comprobar inclusión antes de atribuirlo al cargador.

#### AST-006 · El terminal tapa su propio rótulo y su pantalla · B

**Se nota.** Hall, puños, sin semilla. Desde el centro, acércate al terminal entre la forja y el taller. Al aparecer «E Terminal expendedor», el copete oculta el texto del cartel y la pantalla queda gris. [Vídeo inicio, 09:57,677](01/terminal.webp). Deberían leerse el rótulo y la pantalla desde el punto de uso. Sin aviso de consola relacionado. 1/1.

Sospecha en `src/game/world.ts:416-418,428,431,491-501`. El plano de la pantalla está a 0,41 m y la caja del marco alcanza 0,42 m, un centímetro por delante. El cartel está en la pared detrás del copete.

#### AST-007 · La primera cápsula anuncia 120 CR cuando es gratis · B

**Se nota.** Hall → tienda, puños, sin semilla, primera apertura de una partida nueva a 960 × 540. Desplázate hasta ver la cápsula común. Indica [120 CR a 10:31,321](01/precio.webp). Sigue bajando hasta [«Abrir · Gratis» a 11:26,823](01/gratis.webp) y abre. [Saldo de 150 CR a 11:45,140](01/revolver.webp). 1/1. El cobro es correcto. El precio visible debería indicar «Primera gratis / First one free» mientras se aplique. Sin error de consola asociado. Sospecha en `src/game/ui/shop.ts:122,131`. Solo el botón consulta `isFree`.

#### AST-010 · Las capas de música dejan de estar sincronizadas cerca del final · B

**Se nota.** Director musical aislado, sin sala, arma ni semilla. Precargar los OGG de jefe en Chromium. Activar fase 1, situar j1 en 116,500 s, esperar a seeked y cambiar a fase 2. Repetir en incursión de exploración a alerta. [Captura de los relojes en el cambio y 160 ms después](01/desfase.webp). Sin error en consola.

j2 entra a 115,026 en vez de 116,500 s (3/3), igual que i2 (1/1). A los 60 s ambas parejas coinciden (2/2). El desfase medido no demuestra un corte audible.

**Sospecha** en `src/game/music.ts:171`. Limita el inicio a duración menos cinco segundos aunque la capa anterior aún no haya empezado el bucle.

### Detalle

#### AST-004 · La limpieza del muñeco de precarga deja un cuerpo activo · B

**Detalle.** 2/2 entradas. Nueva partida, carga del hall, puños, sin semilla. Abre consola y entra con física predeterminada. A los 176,18 s del registro, `precalentado del ragdoll TypeError: Cannot read properties of null (reading 'add')`. [Escena durante el aviso, 02:56,114](01/carga.webp). El juego continúa. No he medido un coste atribuible a este cuerpo.

Reproducción aislada en 3/3 instancias nuevas de `PhysicsLayer` con escena y lista de blancos vacías, cámara nueva y objetos de prueba desactivados. Tras cargar Rapier quedan 1 cuerpo dinámico, 1 nodo y 0 muñecos registrados. Se esperan 0 dinámicos y 0 nodos. Sospecha en `src/game/physworld.ts:64-73` y `src/game/ragdoll.ts:195,453-454`. El grupo raíz nace sin padre y la restitución llama a `n.parent.add` antes de retirar el último cuerpo.

#### AST-005 · La ayuda del nombre se corta en mitad de una palabra · B

**Detalle.** 1/1 cambio de idioma. Menú inicial, sin sala, arma ni semilla. A 960 × 540 cambia inglés a español, abre Ajustes y deja «Tu nombre» vacío. Se ve «¿Cómo quieres que te llame el asist…» sin llegar a «del hall?». [Vídeo inicio, 00:31,815](01/ajustes.webp). Sin error de consola. Debería caber completo. Propuesta ES «¿Cómo te llamo?», EN «What should I call you?», o usar texto auxiliar con salto de línea. Sospecha en `src/game/ui/start.ts:85` y `src/i18n-menus.ts:183`.

#### AST-009 · REC se superpone al contador de triángulos · B

**Detalle.** 1/1. Activa contador de FPS y registro a la vez. Entra al hall a 960 × 540 con los puños, sin semilla. En [bajo.webm a 00:59,185](01/registro.webp) las letras rojas de REC tapan la última cifra y la unidad en la esquina superior derecha. Deberían ocupar líneas distintas. Sin aviso de consola relacionado. Sospecha en `src/game/main.ts:201,269` y `src/game/game.css:420`. Ambos elementos tienen posición fija a 6 y 10 px del borde superior.
