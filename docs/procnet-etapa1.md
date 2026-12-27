# Into the ProcNet · Etapa 1: centro de datos

**La historia la escribe el usuario.** Aquí no hay título de nivel, ni nombres de sitios, personas o sistemas, ni notas, registros o voces. En la interfaz, «Nivel 1-1». En el escenario solo hay rótulos de edificio de verdad (SALIDA, ENFERMERÍA, flechas, números de planta). Lo que se cuente irá en el entorno.

**Reglas de los diez niveles.** Un lugar con función, no una fila de salas. Se ve la meta antes de poder llegar. Una idea nueva por nivel. Al menos un bucle que se cierra abriendo un atajo desde dentro. Una sala de calma. Un secreto con pista visual. Combate principal siempre con dos alturas o dos entradas. Objetivos variados (llave, corriente, código, torretas) con texto corto y funcional.

**Cómo se guía sin marcador.** Rayas gastadas en el suelo, como las de un hospital, del color del sitio al que llevan (`rayas`). La luz que sigue encendida está sobre la puerta que toca. El piloto de cada puerta: verde, abre; rojo, no. Rótulos con flecha donde hay que elegir. La meta, detrás de un cristal. Las claves están escritas en el sitio donde alguien las habría apuntado y el teclado las acepta cuando has pasado por delante.

| Nivel | Lugar | Idea nueva | Objetivo | Encuentro final | Historia |
|---|---|---|---|---|---|
| 1-1 (hecho) | Vestíbulo, enfermería, seguridad, máquinas y núcleo | Llave y puerta; volver a dar la luz cambia el nivel entero | Restablecer la corriente y copiar los datos | Baja el ascensor con refuerzos, y tú estás arriba | pendiente del usuario |
| 1-2 (hecho) | Oficinas de noche en torno a un patio con lucernario; los servidores, tras cristal en las salas | Torretas que se apagan o se ponen de tu lado desde vigilancia | Cegar al tirador que cubre el patio | Tirador en la pasarela del patio, dos caminos cubiertos | pendiente del usuario |
| 1-3 (hecho) | Anillo de armarios y fibra en torno a un pozo, con la columna en medio | Se ve el otro lado del anillo: eliges sentido y te cruzas con lo que dejas vivo | Cortar tres alimentadores en cualquier orden: seccionadores, tarjeta y cerrojo por dentro | Al cortar el tercero se va la luz: vienen por la escalera y por la galería mientras bajas | pendiente del usuario |
| 1-4 (hecho) | Refrigeración líquida: armarios sumergidos y encendidos en una balsa, bombas y tuberías | El suelo se inunda por fases y obliga a subir | Aguantar en el puente de válvulas y vaciar la balsa | Oleada desde los tres brazos con el puente a ras de agua | pendiente del usuario |
| 1-5 (hecho) | Cintoteca: las copias en cartucho, unidades de disco, brazos robot que las cambian de sitio, cintas y montacargas | Cintas que te llevan (la única entrada a la jaula) y un montacargas que baja con ellos dentro | Tres cuadros en orden, con dos tarjetas encadenadas | Emboscada en el montacargas, a media altura | pendiente del usuario |
| 1-6 (hecho) | Almacén frío de datos, bajo cero | El frío no deja recuperar vida lejos de una estufa, y solo hay calor para un ala: una palanca elige cuál, y la otra se vuelve a helar con su puerta | Deshelar la compuerta de la sala limpia y conseguir la tarjeta (en el orden que se quiera), abrirla, coger la batería y ponerla en el nodo | El nodo, a oscuras: el calor va saltando entre tres estufas y hay que moverse con él | pendiente del usuario |
| 1-7 (hecho) | Galería de fibra: 170 m de haces cian y raíl de mantenimiento entre dos edificios, partidos por cuatro compuertas | La cobertura rueda: la vagoneta solo anda contigo encima, y donde una compuerta corta la vía hay que rodearla a pie | Abrir las compuertas desde sus cabinas, alcanzar al que huye, quitarle el pase y reventar tres repetidores | La vagoneta arde contigo encima: disparar desde ella o saltar y buscarlos por el suelo y las galerías | pendiente del usuario |
| 1-8 (hecho) | Laberinto de servidores, casi a oscuras, con un puente por encima | Un solo enemigo que te sigue por todo el nivel: se le oye, se le ve la linterna y se le engaña con ruido o escondido en un armario técnico vacío | Tarjeta, cizalla y cadena para sacar al rehén de su jaula | Se corta la luz al soltarlo: duelo con el élite, a oscuras | pendiente del usuario |
| 1-9 (hecho) | Baterías y alimentación | Lo que destruyes cambia el camino de vuelta | Tres cargas en el orden que se quiera, detonador en la cabina y salir con la escolta | Revienta la nave a la vista; la entrada queda hundida y se vuelve por el vestíbulo del 1-1, ardiendo | pendiente del usuario |
| 1-10 (hecho) | Base del núcleo: sala redonda al pie de la columna, con el pozo encima y las salas que la alimentan alrededor | El jefe usa contra ti los tres circuitos que has conectado: arcos, vapor y torretas | Conectar los tres dando la vuelta a la sala, arrancar desde control y, dentro, cortarlos a mano uno a uno | Con un circuito vivo no le entra nada; al cortarlo se abre el nodo del pecho. El tercero deja la sala a oscuras | pendiente del usuario |

**Cómo se conectan.**

```
 1-1 acceso ──ascensor──> 1-2 oficinas ──> 1-3 anillo ──> 1-4 balsa
     ^                                        │              │
     │ (1-9 vuelve al vestíbulo)              pozo           v
 1-9 baterías   <── 1-8 laberinto  <── 1-7 fibra      1-5 cintas  ──> 1-6 frío  
     │                                        ^                          │
     └──> 1-10 sala del jefe                └────────vagoneta──────────┘
```

El núcleo del 1-1 baja por el pozo del 1-3 y termina en el techo del 1-10: la columna azul es la misma en los tres.

**Etapa 2, la fundición.** Una acería que no para: calor y colada; lo nuevo es el terreno que se mueve (grúas, moldes, vagonetas).

**Orden de la campaña (27/12).** Centro de datos, fundición, archivo, azoteas, laboratorio, reactor, nexo y ciudadela. El laberinto y la arena se han quitado. Se juegan la 1, la 2 y la 5; las cerradas se saltan (`OPEN_THEMES` en campaign.ts).

**Etapa 5, el laboratorio.** Un invernadero de investigación; lo nuevo es el entorno vivo (esporas, puertas que se cierran solas, muestras que te siguen).

## Identidad visual de la etapa 1: centro de datos

Los diez niveles son el mismo edificio. En todos: armarios de servidores con sus pilotos (se ven desde cualquier sala principal), suelo técnico de losas, bandejas de cable y haces de fibra cian, mamparas y compuertas de cristal, metal gris azulado. La luz es fría y el cian manda; el ámbar y el rojo marcan avería, calor o emergencia, y no bañan una sala entera. Donde se pelea hay focos blancos neutros, para que los enemigos se recorten contra el azul, y algún aplique cálido pequeño. La columna azul, o un ramal suyo, queda a la vista donde la planta lo permite. Los rótulos dicen para qué sirve el sitio y nada más.

Piezas comunes: `rack`, `armarioFrio`, `criobancada`, `nodo`, `ramal`, `cubierta` (techo de cristal de un pasillo frío), puerta `estanca` y tramo `fibra`. Un mueble con `con` solo está cuando se cumple su marca (las fibras del nodo, por ejemplo).

## Cómo se hace un nivel a mano

Los datos van en `src/data/niveles/` (formato comentado en `tipos.ts`; ejemplo completo, `e1n1.ts`) y se apuntan en `index.ts` con el mismo id que la campaña (`e1-l1`). Un nivel que esté ahí sustituye al del generador; los demás siguen igual. La planta se dibuja con letras, una por metro. `src/game/lugar/` lo levanta, cuece su luz (dos estados: emergencia y con corriente), lo viste y lo pone en marcha. `npx vitest run tests/niveles-mano.test.ts` comprueba que nada esté metido en un muro, que los enemigos nazcan de pie, que no queden rincones cerrados y que un robot lo termine con las llaves en su orden.

Agua: `aguas` en los datos dice dónde hay balsas y a qué altura; el efecto `agua` las sube o baja por fases y `mantener.vacia` las vacía mientras se aguanta. Hasta 1,15 m se vadea despacio; si cubre, daña, y las máquinas se cortocircuitan.

Máquinas: `cintas` arrastran a quien las pisa y llevan bultos que tapan; `plataformas` son montacargas con sus paradas, vienen a buscar a quien espera y suben a quien se monta (`auto`). `ventanas` con `malla` dejan ver y disparar.

Frío: `estufas` (fijas, por marcas o por turnos) dicen dónde se recupera vida y dónde se funde la escarcha; `bruma` es niebla a ras de suelo que tapa a lo que anda por él. Una puerta con cierre `hielo` está abierta mientras se cumpla alguna marca de `con`. Un aparato con `repite` se usa cuantas veces se quiera y el efecto `turna` pasa de una marca a la siguiente. `mantener2` es un segundo rato que aguantar.

Persecución: `caza` nombra el encuentro (de uno) que ronda por `puntos`, oye puertas, carreras y tiros, y malherido se retira a sus `refugios`. Un `ropero` es un armario técnico vacío donde esconderse; los `reclamos` (un monitor, una bomba) hacen ruido y lo atraen; `rehen` es a quien se suelta. El efecto `duelo` hace que deje de huir. Los cristales le tapan la vista y las mallas no.

Ruina y compañía (1-9): una puerta con `sin` está abierta hasta que se cumple la marca (aspecto `escombros`: cae el techo y la tapa); la de aspecto `muro` revienta al abrirse. Los efectos `tras` (con segundos) y `revienta` encadenan explosiones. `peligros` son fuegos y arcos eléctricos que hieren mientras se cumpla `con` y no `sin`. Un mueble con `hasta` se ve hasta esa marca y su sitio lo ocupa otro con `con`. `acompana` es quien va contigo: te sigue por la red de caminos, dispara a lo que ve, nadie puede matarla y se la espera en `hasta`.

Jefe (1-10): `jefe` nombra su encuentro, el círculo del que no sale y sus `circuitos`: marca que pide (`vivo`), marca que lo corta (`corte`), de dónde sale el arco que lo alimenta y hasta qué vida aguanta sin pedir el siguiente. Siempre le entra el daño; cortar un circuito lo aturde 4 s y le hace el doble durante 8 s (`CORTE`). El nodo del pecho es su punto débil (azul, cerrado; ámbar, abierto). Cada pocos segundos se planta y marca un círculo rojo en el suelo que se llena: es la descarga, y se esquiva saliéndose. Si te vas de la sala vuelve hacia la columna, no te espera en la puerta. Un peligro de tipo `vapor` es un chorro que sale de una rejilla. Una puerta con `sin` y `vuelve` se cierra con una marca y se vuelve a abrir con la otra.

Vigilancia (1-2, 1-5 y 1-7): cada grupo de `vigilancia` tiene sus cámaras, un encuentro de `refuerzo` y un armario. La cámara barre un cono que se ve (cian: vigila; ámbar: te está viendo; rojo: ya ha avisado). Dentro del cono y sin nada en medio, a los 2,2 s da la alarma y el refuerzo llega una sola vez. Se rompen a tiros; rotas todas las del grupo se cumple la marca `id` y se abre la `reserva` (un cofre con `con`). En el 1-2, la rota deja sin imagen su monitor.

Cabina de curación: mueble `cabina` y aparato con `usos` (3 de 40 de vida). Hay una por nivel, del 1-2 al 1-10, en la sala de calma; los pilotos junto a la cruz dicen cuántos usos quedan, y no se gastan con la vida al máximo.

Quién hay (1-2 a 1-9): seguridad de la etapa. Fusileros, los cuatro de cuerpo a cuerpo (`cyberblade`, `cybershock`, `cyberbreacher`, `cyberaxe`), drones, sabuesos, arañas de servicio y torretas. Los de cuerpo a cuerpo van donde hay esquinas y camino corto; las líneas largas quedan para los de pistola y fusil. Además, `Reparto` (tiroteo.ts) pasa a cuerpo a cuerpo parte de los `cyberpistol` que quedan.

Brazos: `brazos` cuelgan de un raíl y van de estante en estante cambiando cartuchos (adorno; con `con`, desde que se cumple la marca). Vagonetas: `vagonetas` ruedan por su vía hasta el último tope cuya marca se cumpla; con `monta` solo si alguien va encima, y con `tras` guardan distancia con otra. Llevan `carga` que tapa y `faro`, que es lo único que alumbra a oscuras. Se paran ante el jugador, pero atropellan a los enemigos. Un enemigo con `en` va subido; con `huye` se baja donde la vagoneta se para, a los 10 s va a por quien juega y a los 28 s suelta lo que lleva aunque siga vivo. La carga va en medio: por los lados y por el estribo de atrás se sube andando. `saltos` apunta los sitios a los que solo se llega saltando (en el 1-7, el nicho con el cofre, desde la carga en marcha).
