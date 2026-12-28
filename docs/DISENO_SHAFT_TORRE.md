# SHAFT// — Torre infinita (rediseño, propuesta del 18/12/2026)

Rediseño del modo ascensor (`docs/DISENO_81_ASCENSOR.md`) para convertirlo en una **torre infinita de mazmorras**
inspirada en el formato de *Enter the Gungeon* y *Mystery Dungeon*. Solo se toma el formato (plantas con salas,
botín de partida y sinergias, reloj por planta); el contenido, la ficción y la estética son nuestros, con la temática
SIM//ProcNet.

Este documento sustituye al 81 en todo lo que contradiga. Lo que no se menciona aquí se mantiene: semilla, Zona de
tensión, cabina de Blender, música por escenas, radio de la IA del hall y textos ES/EN.

---

## 0. Decisiones cerradas (18/12/2026)

| Tema | Decisión |
|---|---|
| Formato | Cada planta es una mazmorra de varias salas; la cabina es la «escalera» entre plantas |
| Armas | **Híbrido:** entras con **una sola arma propia, que tiene que ser pistola o revólver**. Dentro la puedes cambiar o soltar como cualquier otra; al terminar la partida (mueras o salgas) **vuelve siempre al hall**. Todo lo demás se consigue dentro |
| Reloj | **Corrupción** por planta: sube con el tiempo. Al **100 % aparece el Purgador** |
| Purgador | Tu eco corrupto que te caza. **Es la pieza que más se tiene que pulir** (§5) |
| Jefes | **Cada 5 plantas** (estratos de 4 plantas + jefe) |
| Fuera | Archivo del pozo, supervivientes y atajos. Se empieza siempre desde la planta 1 |
| Objetivo | Un modo con **muchísimo contenido**, rejugable e interesante cada partida |
| Moneda | **Fragmentos (FG)**, propios del modo. Al terminar se convierten en créditos, sin tope por partida: la ganancia se nota siempre, también al morir |
| Tiendas | 8 tipos de tienda que salen de vez en cuando, y una garantizada antes de cada jefe |
| Contenido objetivo | 12 tipos de sala base, 17 eventos reconvertidos, **36 salas especiales**, **20 eventos dinámicos**, **8 eventos de viaje**, 10 condiciones de planta, 48 módulos, 16 sinergias, 12 afijos de élite y 5 → 10 jefes |

---

## 1. La partida de un vistazo

```
HALL → puesto SHAFT// (eliges tu pistola o revólver) → cabina → PLANTA 1
  PLANTA = mazmorra de 5–9 salas · buscar el pozo de bajada · la corrupción sube
  → cabina (viaje: eliges 1 de 3 módulos, respiro) → PLANTA 2 → 3 → 4 → PLANTA 5: JEFE DEL ESTRATO
  → tras el jefe: cofre del estrato + decides: VOLVER AL HALL (te llevas lo ganado y extraes 1 objeto) o SEGUIR
  → ESTRATO 2 (otro tema) … sin fin
```

- **Estrato:** 5 plantas con un tema de `raidgen` (`datacore`, `foundry`, `labyrinth`, `arena`, `biolab`, `archive`,
  `reactor`, `skyline`, `nexus`, `citadel`). El orden de los temas sale de la semilla: dos partidas no bajan igual.
- **Profundidad:** pasado el estrato 10 vuelven los temas en versión **corrupta** (paleta degradada, glitches
  permanentes, enemigos eco de serie y la corrupción empieza en 20 %). Así el modo no tiene techo.
- **Salir:** solo después de vencer a un jefe (plantas 5, 10, 15…). Es el único momento seguro.
- **Morir:** Zona de tensión. Pierdes todo lo del pozo que lleves encima; los fragmentos que te queden se convierten en
  créditos a la mitad de la tasa de salida (§6.6). Tu pistola o revólver vuelve al hall esté donde esté, y también lo que hayas enviado al hall con un
  **transportador** (§2).

---

## 2. Entrada y armas (el híbrido)

### Lo que llevas
- **Tu arma de entrada:** una pistola o un revólver de tu arsenal, elegida en el puesto. Empieza en la ranura 1;
  la ranura 2 empieza vacía.
- **Dentro es un arma más:** la puedes cambiar por otra que encuentres o soltarla en el suelo. Coger un arma con
  las dos ranuras llenas tira al suelo la que tengas en la mano.
- **Va atada a ti:** al terminar la partida, **mueras o salgas, vuelve al hall** aunque la hayas soltado o
  cambiado. Nunca se pierde. Se marca en el inventario con un icono de «tuya».
- **Lo que sí te juegas:** las mejoras que le hayas hecho dentro (taller, forja del pozo, módulos) son de la partida
  y no se quedan en ella al volver.
- **Armadura y súper:** las tuyas (son el personaje). La súper empieza descargada en cada estrato.
- **Granadas y equipamiento:** **se encuentran dentro**. Entras sin ellos. Así el pozo tiene su propio ritmo.

### Por qué solo pistola o revólver
Es tu seguro: con ella empiezas siempre armado y nunca la pierdes, pero un arma de mano no basta para bajar muy
hondo. Pronto querrás cambiarla por algo mejor del pozo, y esa es la primera decisión de la partida: ¿te quedas tu
pistola de confianza o la sueltas por lo que has encontrado? Elegir cuál llevas (automática, pesada, revólver,
efecto legendario…) marca el principio de la partida.

### Armas del pozo
- Las genera el generador normal, con la rareza según la planta (§10) y la tabla de era del tema del estrato.
- **Arma inestable** (rara, desde el estrato 2): cada vez que bajas de planta vuelve a tirar su efecto A. A veces
  es una joya y a veces no. Se reconoce por el acabado con glitch.
- **Arma corrupta** (solo con la Codicia alta, §4.4): +25 % de daño, pero cada cargador vacío sube la corrupción
  un 1 %.

### Extraer
Al volver al hall tras un jefe, eliges **un objeto del pozo** para llevártelo: cualquier arma del pozo que lleves
(en las ranuras o en la mochila del pozo); tu arma de entrada vuelve aparte y no cuenta. Con eso el modo alimenta tu arsenal sin romper la economía. Los módulos no se
extraen.

### Transportador (petición del usuario, 18/12)
Además de la extracción, **de vez en cuando** sale una sala con un **cofre transportador**: pagando fragmentos, envías
un arma del pozo al **almacén del hall**, y ya está a salvo pase lo que pase.

- **Frecuencia:** desde la planta 2, en una planta de cada 3 de media (peso del mazo de salas especiales). Nunca dos
  en el mismo estrato seguidas, ni en la planta del jefe.
- **Qué se envía:** un arma del pozo (de las ranuras o de la mochila). Tu arma de entrada no hace falta (vuelve
  siempre) y los módulos no se envían.
- **Precio en fragmentos** (la moneda del modo): poco común 120, rara 300, épica 700, legendaria 1.600 (×1,15 por
  estrato), ×1,25 por cada envío en la misma partida. Lo que pagas aquí ya no se convierte en créditos al final
  (§6.6). Así la decisión es de verdad: pagar ahora para asegurar el arma o arriesgarla y guardar los fragmentos.
- **Un envío por transportador.** Después se apaga.
- **Si mueres, pierdes todo lo que llevas encima**, como siempre en la Zona de tensión. Lo que ya enviaste está en
  el almacén y no se toca.
- **Lectura:** cápsula grande con un tubo de luz hacia el techo (emisivo, sin luz real) y la tarifa en una pantalla.
  Al enviar, el arma se desintegra en píxeles hacia arriba y la IA confirma por radio: «Package received. It's safe
  in the hangar.»
- **Variante corrupta** (desde el estrato 3, rara): el transportador está dañado y cuesta la mitad, pero hay un 20 %
  de que el arma llegue **con un efecto A distinto**. El cartel lo avisa.
- Si el almacén del hall está lleno, el arma queda en una cola del puesto de SHAFT// hasta que hagas sitio.

---

## 3. La planta

### 3.1 Forma
- **5–9 salas** unidas por pasillos, generadas con `raidgen.ts` (ya da salas, pasillos, estilos, formas L/T/cruz/U y
  salas de varias alturas). Crece con la profundidad: plantas 1–2 con 5–6 salas, desde el estrato 3 hasta 9.
- **Sala de llegada:** la cabina en la que bajas. Es segura (sin enemigos) y tiene el minimapa de la planta en la
  botonera.
- **Pozo de bajada:** otra cabina en una sala lejana (como mínimo a 2 salas de la llegada). **No está marcado**:
  hay que encontrarlo. Al acercarte a 15 m se ve su haz de luz (emisivo, sin luz real).
- **Minimapa con niebla:** las salas se revelan al entrar; los pasillos, al verlos. Los iconos de sala aparecen al
  descubrirla.

### 3.2 Tipos de sala

| Sala | Qué es | Frecuencia |
|---|---|---|
| **Combate** | Enemigos del estrato; puertas abiertas | La mayoría |
| **Sellada** | Al entrar se cierran las puertas hasta limpiarla. Más botín | 1–2 por planta |
| **Nido** | Sala grande que al entrar suelta 3 oleadas seguidas. Mucho botín y 1 módulo garantizado | 0–1 (desde planta 3) |
| **Cofre** | Cofres de distintas calidades (§6.2); los buenos necesitan llave | 1 |
| **Tienda** | Uno de los 8 tipos de tienda, por fragmentos (§6.3) | 1 cada 1–2 plantas; garantizada en la planta 4 del estrato |
| **Santuario** | Un trato con coste (§6.4) | 0–1 |
| **Terminal** | Estabiliza la corrupción a cambio de datos (DT) o de vida | 0–1 |
| **Transportador** | Pagas fragmentos y envías un arma del pozo al almacén del hall, a salvo (§2) | 1 de cada 3 plantas (desde la 2) |
| **Secreta** | Tras una pared agrietada: se abre con daño explosivo (granada, efecto explosivo, súper). Botín raro o una sala especial | 0–1 |
| **Cámara cerrada** | Puerta que necesita la llave que suelta un élite de la planta. Cofre de rareza alta | 0–1 (desde planta 6) |
| **Evento** | Uno de los 17 eventos actuales, adaptado (§3.3) | 1–2 |
| **Pozo** | La cabina de bajada | 1 |
| **Jefe** | Solo en las plantas 5, 10, 15… (§8) | — |

### 3.3 Los 17 eventos actuales, reconvertidos en salas
Todo lo hecho en `shaftevents.ts` se aprovecha: el mazo con pesos y semilla pasa a sortear **salas de evento**
dentro de la planta en vez de la planta entera.

| Evento | Como sala |
|---|---|
| Pelotón en el rellano | Sala de combate con escuadra coordinada y comandante |
| Asalto a la cabina | Se juega en la **cabina de bajada**: al llamarla, entran por las puertas y la trampilla |
| Francotiradores al fondo | Pasillo largo con tiradores y coberturas |
| Enjambre | Sala sellada de drones, rodantes y arañitas |
| Torretas despiertas | Torretas por fases que se pueden hackear; hackearlas todas da una llave |
| Arsenal olvidado | Elige 1 de 3 armas del pozo en 25 s |
| Cofre en llamas | Cofre al fondo con el suelo incendiándose por tramos |
| Cápsula de suministros | Vida, granadas y munición |
| Fuga de gas | El gas avanza por la sala y se extiende a las vecinas si tardas |
| Rejilla láser | Láseres entre tú y un módulo |
| Apagón | La sala sin luz; enemigos con visor |
| Eco de la simulación | Sala vacía con voces; un objeto raro escondido |
| Tu propio hall | Copia rota del hall con tus armas deformadas; puedes coger una como arma del pozo |
| Dos puertas | Izquierda segura, derecha con élite y mucho botín |
| Trato del proxy | Pasa a ser el Santuario (§6.4) |
| Contrato relámpago | Objetivo cronometrado con premio |
| Guardián | Pasa a ser uno de los jefes de estrato (§8) |

### 3.4 Condiciones de planta (desde la planta 6)
Una planta de cada tres lleva una condición global que se anuncia al abrir las puertas. Sale de la semilla.

| Condición | Efecto | Premio |
|---|---|---|
| **Apagón total** | Toda la planta a oscuras salvo emisivos; linterna y láser valen | +1 cofre |
| **Fuga general** | Gas en pasillos alternos | +20 % de fragmentos |
| **Planta rápida** | Enemigos ×1,4 de velocidad | +30 % de fragmentos |
| **Sin respiro** | Sin regeneración de vida | +1 módulo en el viaje (eliges 1 de 4) |
| **Planta inestable** | La corrupción sube ×1,5 | Codicia ×1,5 |
| **Arsenal prestado** | Al entrar te dan un arma del pozo al azar y las tuyas se bloquean en la planta | La prestada se queda si te gusta |
| **Ecos** | Los enemigos caídos vuelven una vez como eco | Cada eco abatido da fragmentos |
| **Cazadores** | Un élite con afijo te persigue por la planta | Su llave abre la cámara cerrada |
| **Pozo oculto** | El pozo de bajada no tiene haz de luz | Cofre extra junto al pozo |
| **Silencio** | La IA del hall no habla; el minimapa no revela salas | ×2 de fragmentos de la planta |

Las 5 primeras reutilizan `wavemods.ts` (`fast`, `noregen`, `lethal`…).

### 3.5 Salas especiales (36)
Además de los 17 eventos reconvertidos, cada planta tiene **1–3 salas especiales** sorteadas de este mazo, con pesos,
semilla y «desde planta», igual que el mazo actual. Ninguna se repite en el mismo estrato. Objetivo: que dos plantas
seguidas nunca se parezcan.

**Habilidad y retos**
| Sala | Qué pasa | Premio |
|---|---|---|
| **Galería corrupta** | Ronda de 30 s de la galería de tiro (`gallery.ts`) con blancos que se teletransportan y rehenes glitch | Módulo según la puntuación (común / raro / legendario) |
| **Duelo** | Un clon con **tu arma de entrada** te espera al fondo; tú solo puedes usar el arma que tengas en la mano. 1 contra 1, sin coberturas al principio | Módulo de arma raro |
| **Contrarreloj** | Recorrido de plataformas y gancho contra 40 s; el botín espera al final y se borra si llegas tarde | Cofre azul sin llave |
| **Tambor** | 6 dianas y un revólver prestado con 6 balas. Una diana es maldita y se ve 1 s al empezar | 5 aciertos limpios: módulo raro |
| **Nido de francotirador** | Te suben a una plataforma con un rifle prestado; abajo cruza una columna de enemigos | Fragmentos por baja y un arma si no se escapa nadie |
| **Defensa del nodo** | Protege un núcleo 60 s (`defense.ts`) contra oleadas que entran por 3 puertas | Módulo + llave |
| **Caja fuerte** | Hackea un terminal 20 s mientras entran enemigos; si sales del círculo, se pausa | Cofre morado sin llave |
| **Bomba** | Una bomba con cuenta atrás de 45 s y 3 nodos que hay que destruir. Si explota, revienta la pared y abre una sala secreta… pero tú tienes que estar fuera | Dos premios distintos según el final |
| **Carrera de bombas** | Rodantes explosivos que vienen en carriles; hay que derribarlos antes de la línea | Fragmentos por racha |
| **Sin pistola** | Al entrar te bloquean las armas: solo cuerpo a cuerpo, granadas y equipamiento | Módulo legendario si limpias sin recibir 3 golpes |

**Riesgo y apuestas**
| Sala | Qué pasa | Premio |
|---|---|---|
| **Doble o nada** | Un cofre abierto con su premio visible. Puedes cogerlo o apostar: 50 % de que suba de rareza, 50 % de que se borre | El que elijas |
| **Ruleta del proxy** | Tragaperras de 3 rodillos (módulo, arma, maldición). 20 fragmentos por tirada | Lo que salga; tres iguales, versión legendaria |
| **Cofre cebo** | Tres cofres iguales; uno es un robot disfrazado que se despierta al tocarlo | Los otros dos, y el del cebo suelta llave al morir |
| **Balanza** | Dejas un módulo en un platillo y te ofrece otro sorteado de rareza superior… o inferior. Lo ves antes de aceptar | Cambio de módulo |
| **Fuente de datos** | Bebes y recibes un efecto aleatorio hasta la siguiente planta: bueno (×2 de cadencia, vida extra) o malo (pantalla invertida en color, sin minimapa) | El efecto; la 3.ª vez, módulo maldito |
| **Altar de fusión** | Sacrificas el arma del pozo y un módulo; sale un arma de rareza superior con un efecto que nace de los dos (`merge.ts`) | Arma nueva |
| **Pedestal** | Un módulo legendario en un pedestal. Al cogerlo, las puertas se cierran y el techo baja; 12 s para salir por arriba con el gancho | El módulo |
| **Tumba** | Si moriste en la partida anterior, aparece tu fantasma con el arma del pozo que llevabas. Vencerlo te la devuelve | Tu arma perdida |

**Botín y diversión**
| Sala | Qué pasa | Premio |
|---|---|---|
| **Piñata de datos** | Cristales de datos que al dispararles estallan en fragmentos y, a veces, en un módulo | Fragmentos |
| **Armería de pared** | 8 armas del pozo clavadas en la pared. Disparas a una para soltarla y las demás se borran | El arma elegida (sin verla de cerca: solo el color de rareza y la silueta) |
| **Lluvia de botín** | Durante 20 s cae botín del techo mientras se abren zonas corruptas en el suelo | Todo lo que cojas |
| **Cinta de montaje** | Cinta transportadora (foundry) con piezas que pasan; disparar a 3 iguales monta un arma | Arma del pozo |
| **Mercader en fuga** | Un dron mercader cargado de botín huye por la planta. Cada impacto suelta algo; si llega a un conducto, se va | Lo que le arranques |
| **Ecosistema** | Sala con enemigos de dos familias que se atacan entre sí al entrar tú. Puedes esperar o meterte | Botín de los que caigan |
| **Grabación** | Graba 10 s tuyos luchando. Después, un fantasma aliado repite tus disparos a tu lado el resto de la planta | Aliado temporal |
| **Torreta amiga** | Una torreta enemiga que se hackea (2 s) y te sigue de sala en sala hasta que la destruyan | Aliado temporal |
| **Campo corrupto** | El campo de tiro del hall, roto: los muñecos explotan, saltan y disparan | Módulo y risa |

**Físicas y reglas raras** (solo cambian dentro de la sala)
| Sala | Qué pasa | Premio |
|---|---|---|
| **Gravedad cero** | Flotas; disparar te empuja hacia atrás; los enemigos y los cadáveres flotan con Rapier | Cofre al otro lado del vacío |
| **Cámara lenta** | Todo a ×0,4 menos tú (a ×0,8). Ves las balas enemigas y puedes esquivarlas | Módulo raro si no recibes daño |
| **Sala invertida** | La sala está boca abajo: el techo es el suelo, con objetos colgando que caen al disparar | Botín en los objetos que caen |
| **Sala de rebote** | Paredes que reflejan todas las balas, tuyas y suyas | Fragmentos ×3 por baja con rebote |
| **Luz alterna** | La luz cambia cada 4 s; en la oscuridad los enemigos son invisibles salvo los fogonazos | Cofre azul |
| **Sala pequeña** | Al entrar te encoges a la mitad: los muebles son enormes y los enemigos también | Módulo raro escondido en un cajón gigante |
| **Ascensor de carga** | Una plataforma que sube 3 pisos entre oleadas; los enemigos te esperan en cada parada | Cofre arriba del todo |
| **Puzle de símbolos** | 4 interruptores con símbolos; el orden está pintado en otras salas de la planta | Cofre naranja sin llave |
| **Tren de datos** | Vagones de datos que cruzan la sala y aplastan; el botín va en un vagón | Lo que haya en el vagón |

**Hechas (28/12):** tragaperras, doble o nada, cofre cebo, nido, dianas, caja fuerte, piñata de datos, estampida (la «carrera de
bombas»), lluvia de botín, bomba, duelo (contra un élite, no contra un clon con tu arma),
luz alterna (`parpadeo`) y gravedad cero (`ingravida`, con poca gravedad en vez de flotar). Las que se pelean viven en `torreretos.ts` (números en `RETO`) y se dan de alta en `RETOS` de
`torresalas.ts` y en los textos `to.sl.*`. Capturas: `tools/relevo/taller/reto.mjs`.

### 3.6 Eventos dinámicos de planta (20)
No son salas: pasan **mientras exploras**, avisados por la radio de la IA o por un cartel. Uno o dos por planta,
sorteados con la semilla y desde cierta planta. Hacen que el plan de la planta cambie sobre la marcha.

| Evento | Qué pasa |
|---|---|
| **Fallo de IFF** | Durante 20 s todos los enemigos de la planta se atacan entre sí |
| **Bonanza** | 20 s de botín doble; aparece un temporizador dorado |
| **Objetivo marcado** | Un élite con 2 afijos entra en la planta. 60 s para abatirlo: módulo legendario |
| **Cápsula caída** | Cae una cápsula de suministros en una sala al azar y los enemigos van a por ella |
| **Invasión por conductos** | Las rejillas se abren y sale un enjambre en 3 salas |
| **Hora feliz** | El proxy de la planta rebaja todo un 50 % durante 45 s; se marca en el minimapa |
| **Glitch elemental** | Todas tus balas cambian de elemento cada 10 s durante 30 s |
| **Barrido** | Láseres que recorren los pasillos; hay que meterse en una sala para que pasen |
| **Portal dorado** | Aparece una puerta brillante durante 20 s que lleva a una sala bonus pequeña |
| **Déjà vu** | Una sala ya limpia vuelve a llenarse tal como estaba, con el botín incluido |
| **Gravedad loca** | 15 s de gravedad baja en toda la planta: saltos enormes |
| **Contrato de radio** | La IA propone un reto: 5 bajas a la cabeza, 3 sin recargar, matar a un élite sin recibir daño… |
| **Enemigo dorado** | Un enemigo dorado que huye. Si lo abates antes de que salga, suelta una llave y fragmentos |
| **Apagón parcial** | Se va la luz en la mitad de la planta durante 40 s |
| **Corte de comunicaciones** | El minimapa se apaga 30 s |
| **Acelerón** | La corrupción sube ×2 durante 20 s, pero la Codicia también |
| **Respiro** | La corrupción se para 30 s; la IA te avisa de que aproveches |
| **Duelo pendiente** | Aparece tu clon de pistola en la planta y te busca para un duelo |
| **Lluvia de datos** | Caen gotas de datos que dan fragmentos al tocarlas, y alguna explota |
| **Fuga del Purgador** | Muy raro (desde el estrato 3): una sombra del Purgador cruza la planta sin atacar. Si la sigues, te lleva a una sala secreta |

### 3.7 Eventos del viaje (8)
El viaje en ascensor también puede tener sorpresas, una de cada 4 veces:

| Evento | Qué pasa |
|---|---|
| **Parada no programada** | La cabina se para en un entresuelo: una sala pequeña con un evento corto (un cofre, un duelo, un proxy) |
| **Pasajero** | Entra un dron proxy que te ofrece un trato rápido mientras bajáis |
| **Polizón** | Cae un enemigo por la trampilla |
| **Mensaje cifrado** | La pantalla muestra símbolos: son la solución del puzle de símbolos de la siguiente planta |
| **Cabina dorada** | El viaje se alarga 5 s y eliges 1 de 4 módulos |
| **Corte de luz** | Viaje a oscuras; la siguiente planta empieza con un 10 % de corrupción, pero con Codicia +0,2 |
| **Golpes** | Algo golpea la cabina desde fuera. La siguiente planta tiene el evento «Objetivo marcado» |
| **Calma** | La IA cuenta algo de la ficción de la simulación y se cura toda la vida |

---

## 4. Corrupción

### 4.1 La barra
Cada planta tiene una barra de **0 a 100 %**, siempre visible en el HUD. Sube con el tiempo:

| Origen | Subida |
|---|---|
| Tiempo en la planta | **+1 % cada 3 s** en el estrato 1 (100 % ≈ 5 min); un 6 % más rápido por estrato, con tope ×2 |
| Alarma (sala sellada, Nido) | +3 % al activarse |
| Módulos malditos | +10–25 % de velocidad cada uno |
| Arma corrupta | +1 % por cargador vacío |

| Freno | Bajada |
|---|---|
| Limpiar una sala | −2 % |
| Abatir un élite | −5 % |
| Terminal de estabilización | −25 % (cuesta DT o el 20 % de tu vida) |
| Módulos de corrupción | Ver §7.6 |

En la **sala del jefe la corrupción se congela**. El jefe tiene su propia fase de corrupción (§8).

### 4.2 Fases

| Fase | Qué cambia |
|---|---|
| **0–39 % Estable** | Nada. Puedes explorar. |
| **40–69 % Inestable** | Glitches suaves en pantalla (desplazamiento de color, líneas). Los emisivos parpadean. La música gana una capa distorsionada. Cada 30 s aparece un **eco** en una sala ya limpia. La IA avisa por radio: «Corruption rising. I'd move.» |
| **70–89 % Crítica** | Glitches fuertes con cortes de un fotograma. El botín del suelo que no hayas recogido **se borra** a los 20 s. Algunas puertas se bloquean 10 s al azar. Aparecen **zonas corruptas** en el suelo (daño leve, aviso de 1 s). Los enemigos ganan +15 % de daño. |
| **90–99 % Aviso** | Cuenta atrás visible. La radio de la IA se corta con estática. Todos los emisivos de la planta pasan a rojo. Suena un latido grave. |
| **100 % Colapso** | Llega **el Purgador** (§5). La barra se queda llena hasta que bajes. |

Todo se hace con posproceso (`post.ts`), materiales emisivos y la música por capas: **sin luces reales nuevas**.

### 4.3 Eco
Un enemigo ya abatido en la planta que vuelve con el aspecto de `glitch` (traje oscuro con cian y shader de
interferencia). Tiene el 60 % de su vida, no suelta armas y da fragmentos. Es la señal temprana de que hay que irse.

### 4.4 Codicia
La corrupción también es una tentación. **Multiplicador de botín = 1 + corrupción × 0,8** (×1,8 al 100 %), visible
junto a la barra. Desde el 70 % pueden salir **armas corruptas** (§2). Quedarse más es arriesgado, pero paga.

### 4.5 Arrastre
Si entras en la cabina de bajada por encima del 70 %, la siguiente planta empieza con un **15 %** de corrupción. Si
bajas con el Purgador en la planta, empieza con un **25 %**.

---

## 5. El Purgador

La pieza estrella del modo. **Tu propio eco corrupto**: la simulación detecta que llevas demasiado tiempo en una
capa que no te corresponde y te borra con tu propia firma.

### 5.1 Ficción y lectura
- Es **una copia de ti**: tu armadura y las dos armas que lleves **en ese momento**. Si cambias de arma, la
  siguiente vez que aparezca llevará la nueva.
- Aspecto: tu silueta hecha de datos. Cuerpo negro con interferencia cian y magenta, contorno que se desplaza un
  fotograma por detrás de su movimiento, rastro de píxeles al moverse y una **corona de glitch** sobre la cabeza
  que se ve a través de las paredes.
- Barra de vida propia en la parte superior con el nombre **PURGE//[tu nombre]** (usa `playerName`).
- **No es un jefe**: no se le gana, se le **sobrevive**. La victoria es llegar a la cabina.

### 5.2 Llegada (la secuencia tiene que dar miedo)
1. **100 %:** la música se corta en seco. 1 s de silencio.
2. La IA del hall, cortándose: «…it's here. Get to the shaft. Now.»
3. **Todas las luces emisivas de la planta se apagan** durante 1,5 s, salvo el haz del pozo de bajada, que se
   enciende aunque no lo hayas encontrado. Es su único regalo: ahora sabes adónde ir.
4. **Sale de la cabina en la que llegaste**: las puertas de llegada se abren solas con un chirrido.
5. Entra la **capa de música del Purgador**: el tema del estrato al revés y con la tonalidad hundida.

### 5.3 Comportamiento
Se apoya en `cloneai.ts` (caza, combate, búsqueda y retirada; te localiza si te ve, si te oye disparar o por pulsos).
Se le quita la retirada y se le añaden sus estados propios:

| Estado | Qué hace |
|---|---|
| **Acecho** (primeros 20 s) | Camina hacia ti sin correr y dispara poco. Es el aviso: todavía puedes llegar a la cabina sin pelear |
| **Caza** | Corre, usa tus armas con la puntería del clon y lanza tus granadas si las llevas |
| **Furia** (a los 60 s en la planta) | +30 % de velocidad, dispara sin parar y deja **zonas corruptas** por donde pasa |
| **Dispersado** | Ver §5.5 |

Habilidades propias, que **aprende a lo largo de la partida** (una nueva cada vez que aparece):

| Aparición | Habilidad nueva |
|---|---|
| 1.ª | Ninguna: solo tu copia |
| 2.ª | **Paso de datos:** se teletransporta a una sala por la que hayas pasado, con 1 s de aviso (columna de píxeles en el suelo) |
| 3.ª | **Absorción:** los ecos que toca se funden con él y le curan un 10 % |
| 4.ª | **Tu súper:** usa tu súper una vez por aparición, con aviso de 1,5 s |
| 5.ª | **Desdoble:** al bajar del 50 % se divide en dos copias con la mitad de vida |
| 6.ª y más | Cada aparición: +15 % de vida y daño |

Esto convierte al Purgador en un **contador de lo mal que gestionas el tiempo**: la primera vez es un susto y la
quinta es una pesadilla. Se reinicia al volver al hall.

### 5.4 Números (propuesta)
- **Vida:** 8 s de tu propio daño por segundo (como el clon de CITY//), con mínimo 1.500 y sin tope.
- **Daño:** tus armas con un multiplicador de 0,7 (1,0 en Furia). Puede matarte.
- **Puntería:** la del clon, que empeora con la distancia y si te mueves rápido.
- **Velocidad:** la tuya ×0,9 en Acecho, ×1,1 en Caza y ×1,4 en Furia. No usa el gancho (eso es tu ventaja).

### 5.5 Dispersarlo (el reto de habilidad)
- Si lo bajas a 0, **no muere**: se dispersa durante **25 s** en una explosión de píxeles y vuelve con toda la vida.
- Dispersarlo da un **Fragmento purgado**: la moneda rara del pozo, que compra los módulos legendarios en el proxy
  (§6.3). Así el Purgador **también es una oportunidad** para quien juega bien.
- El daño eléctrico lo aturde 0,5 s (con 4 s de espera entre aturdimientos); el fuego no le hace nada (está hecho de
  datos); el explosivo lo empuja.

### 5.6 Contrajuego
- **Llegar a la cabina** es siempre la salida: al cerrarse las puertas, el Purgador golpea la puerta (sonido y
  temblor) y se queda atrás.
- El **gancho** y la verticalidad son tu ventaja: no te sigue por el aire, da la vuelta.
- Las **salas selladas** lo dejan fuera hasta que las limpias, pero también te encierran a ti.
- Módulos específicos (§7.6) que lo retrasan o lo debilitan.

### 5.7 Pulido (criterios de aceptación visuales y de sonido)
- La secuencia de llegada se entiende **sin leer texto** (luces, silencio, puerta, música).
- Se distingue de cualquier enemigo a 40 m y a través de las paredes (corona de glitch).
- Sus disparos tienen trazadoras de color corrupto: sabes que eres tú quien te dispara.
- Paso propio: pasos «digitales» con eco que se oyen a 25 m. Cuando se acerca a menos de 15 m, sube un zumbido.
- Al dispersarse: explosión de píxeles (pool instanciado, como el desmembramiento), sin luces.
- Rendimiento: un solo Purgador (dos con Desdoble) con la IA del clon; medir en el móvil antes de cerrar.

---

## 6. Economía del pozo

### 6.1 Monedas
El modo tiene **moneda propia: los fragmentos (FG)**. Dentro del pozo **no se ganan créditos**: todo lo que se
compra en el pozo se paga en fragmentos, y los fragmentos que te queden se convierten en créditos al terminar (§6.6).

| Moneda | Para qué | Al terminar la partida |
|---|---|---|
| **Fragmentos (FG)** | Todas las tiendas, el transportador, santuarios, rerolls | Se convierten en créditos (§6.6) |
| **Fragmento purgado** | Artículos legendarios y tratos especiales | Se pierde (no se convierte) |
| **Llaves de datos** | Cofres buenos y cámaras cerradas | Se pierden |
| **PE** | Experiencia por planta superada (×1,08 por planta) | Se conserva siempre |
| **Datos (DT)** | Terminales de estabilización y la Forja del hall | Se conservan |

**De dónde salen los fragmentos** (propuesta para el estrato 1; ×1,1 por estrato):

| Origen | FG |
|---|---|
| Baja normal / grande / élite | 2 / 6 / 20 |
| Sala limpiada | 10 |
| Planta superada | 30 + 5 × planta |
| Cofre gris | 25–40 |
| Eco abatido | 4 |
| Jefe del estrato | 150 |
| Codicia | Multiplica todo lo anterior (§4.4) |

Ritmo esperado: unos **60–80 FG por minuto** en el estrato 1, de los que un jugador normal gasta la mitad o más en
las tiendas.

### 6.2 Cofres
| Cofre | Contiene | Necesita llave |
|---|---|---|
| Gris | Consumibles o fragmentos | No |
| Verde | Arma del pozo poco común o rara, o un módulo común | No |
| Azul | Módulo raro o arma rara/épica | Sí (1) |
| Morado | Módulo raro + arma épica | Sí (1) |
| Naranja | Módulo legendario o arma legendaria | Sí (2) |
| **Maldito** (rojo con glitch) | Botín de un nivel más, pero añade un módulo maldito al azar | No |

Se encuentran unas 1–2 llaves por planta: **no se pueden abrir todos**. Elegir cuál abrir es otra decisión.

### 6.3 Tiendas
De vez en cuando aparece una sala de tienda. Hay **8 tipos**, cada uno con su tendero (dron o terminal con
personalidad propia) y su surtido. Frecuencia: 1 tienda cada planta o cada dos, y **una tienda garantizada en la
planta 4 de cada estrato**, justo antes del jefe, para prepararte.

| Tienda | Qué vende | Notas |
|---|---|---|
| **Proxy** (general) | 2 módulos, 1 arma del pozo, 1 consumible | La más común. Reroll del escaparate: 15 FG, ×2 cada vez |
| **Armero del pozo** | 3 armas del pozo de rareza alta y mejoras para la que llevas: subir rareza, reforjar su efecto A | Las armas se ven en una mesa giratoria |
| **Taller** | Mejoras para **cualquier arma que lleves**: módulos de arma (§7.1), +daño, +cargador, +cadencia y ajustes de manejo, aplicados a un arma concreta | La tienda que hace crecer tus armas de la partida |
| **Botica** | Botiquines, vida máxima (+10 %, una vez por estrato), reparación de armadura, «Segundo aliento» | Siempre 4 artículos |
| **Arsenal de bolsillo** | Granadas y equipamiento de un solo uso (de los 20 de `gadgets.ts`) | Precios bajos; muchas unidades |
| **Cerrajero** | Llaves, balizas, el «Buscador» y mapas de la planta | Compra también llaves sobrantes por FG |
| **Mercado negro** (rara, desde el estrato 2) | Módulos malditos a mitad de precio, **cajas sin identificar** (puede salir cualquier cosa) y 1 artículo que solo se paga con Fragmentos purgados | El tendero es un glitch que se mueve de sitio |
| **Máquina expendedora** | 3 consumibles sin tendero | A veces se atasca: un culatazo la desatasca y suelta algo gratis… o no |

**Precios base en FG** (estrato 1; ×1,15 por estrato):

| Artículo | Precio |
|---|---|
| Consumible | 20–40 |
| Llave | 45 |
| Módulo común / raro | 70 / 160 |
| Módulo legendario | 2 Fragmentos purgados |
| Arma del pozo rara / épica / legendaria | 120 / 280 / 650 |
| Vida máxima +10 % | 140 |
| Caja sin identificar | 90 |

**Reglas comunes:**
- **Robar:** en cualquier tienda con tendero puedes llevarte un artículo sin pagar. El tendero se vuelve hostil
  (élite con un afijo), la corrupción sube un 20 % y **todas las tiendas de ese estrato** te cobran el doble.
- **Rebajas:** el evento «Hora feliz» (§3.6) y el módulo «Regateo».
- **Tienda corrupta** (variante de cualquiera, desde el 70 % de corrupción): precios a la mitad, pero cada compra
  sube la corrupción un 5 %.

### 6.4 Santuarios (tratos)
Un trato a elegir entre 2 sorteados:

| Trato | Pagas | Recibes |
|---|---|---|
| Sangre | 25 % de tu vida máxima para el resto del estrato | 1 módulo raro |
| Peso | Tu arma del pozo | 2 llaves |
| Tiempo | +30 % de corrupción ya | Elección de 1 de 3 módulos raros |
| Eco | El próximo Purgador aparece al 85 % | Un módulo legendario |
| Riesgo | Los enemigos tienen +20 % de vida en el estrato | Codicia +0,4 |
| Ofrenda | 60 fragmentos | Sube de rareza tu arma del pozo |

### 6.5 Consumibles
Botiquín, granada (de tu catálogo, al azar), equipamiento de un solo uso (de los 20 de `gadgets.ts`), estabilizador
(−15 % de corrupción), baliza (marca el pozo en el minimapa) y llave.

### 6.6 Conversión a créditos del hall
Al acabar la partida, los **fragmentos que te queden** se convierten en créditos. **No hay tope por partida:** cuanto
más hondo llegas y mejor juegas, más ganas. La tasa está pensada para que la recompensa **se note siempre**, también
al morir, sin que una sola partida te haga rico.

| Final | Tasa |
|---|---|
| **Salir tras un jefe** | **1 CR por cada FG** hasta 4.000 FG; a partir de ahí, 1 CR por cada 2 FG |
| **Morir** | **1 CR por cada 2 FG** hasta 4.000 FG; a partir de ahí, 1 CR por cada 3 FG |

- El tramo a partir de 4.000 FG solo suaviza las partidas muy largas; nunca corta la ganancia.
- Como los fragmentos crecen ×1,1 por estrato, bajar más hondo paga más por minuto.
- La Zona de tensión **no** multiplica la conversión (ya está incluida en la tasa). La regla general de muerte de
  `tension.ts` (perder el 15 % del saldo del hall) se mantiene como en el resto de zonas de tensión.
- Pantalla final: fragmentos ganados, gastados, sobrantes y créditos obtenidos, con el contador subiendo y su sonido.

**Comprobación rápida** (partida de 30 min en los estratos 1–2, ~2.100 FG ganados, ~1.100 gastados, ~1.000
sobrantes): salir da **~1.000 CR**, más el arma extraída y el cofre del estrato; morir da **~500 CR**. Como
referencia, la simulación de la tienda (`docs/ECONOMIA.md`) da unos 35 CR por minuto en Supervivencia, es decir,
~1.000 CR en esos 30 min. **Objetivo de ajuste:** saliendo, el pozo da en créditos lo mismo o algo más que
Supervivencia y además armas y módulos; muriendo, alrededor de la mitad. Se cierra con la simulación de T8.

---

## 7. Módulos de pozo (botín de la partida)

Mejoras que **solo duran la partida**, se acumulan y se combinan. Se consiguen en cofres, Nidos, el proxy y, sobre
todo, **en el viaje en ascensor**, donde se elige 1 entre 3. Rarezas: **común** (blanco), **raro** (azul),
**legendario** (naranja) y **maldito** (rojo). Objetivo de la primera versión: **48 módulos y 16 sinergias**.

### 7.1 Armas (afectan a cualquier arma que lleves)
| Módulo | Rareza | Efecto |
|---|---|---|
| Calibre forjado | Común | +12 % de daño |
| Martillo ligero | Común | +15 % de cadencia |
| Cargador del pozo | Común | +20 % de cargador |
| Tiro de gracia | Raro | Los enemigos por debajo del 20 % mueren de un tiro |
| Gatillo eléctrico | Raro | Cada 6.º disparo es eléctrico |
| Desenfunde | Raro | Cambiar de arma es instantáneo y el primer disparo tras cambiar hace ×2 |
| Seis balas | Raro | (Solo revólver) la última bala del tambor es explosiva |
| Firma propia | Legendario | El arma que tienes en la mano gana el efecto A de la otra ranura |
| Última palabra | Legendario | Con una sola arma encima, hace +60 % de daño |

### 7.2 Disparo
| Módulo | Rareza | Efecto |
|---|---|---|
| Bala rebotada | Común | Las balas rebotan una vez en las paredes al 50 % |
| Cargador caliente | Común | Los primeros 3 disparos de cada cargador incendian |
| Perforación | Común | Las balas atraviesan a 1 enemigo |
| Ráfaga final | Raro | El último cargador dispara a ×1,5 de cadencia |
| Ragdoll volátil | Raro | Disparar a un cadáver lo hace explotar (usa la física de Rapier) |
| Descarga | Raro | Recargar con el cargador vacío suelta un pulso eléctrico de 4 m |
| Eco de bala | Legendario | Cada disparo se repite 0,4 s después desde el mismo punto al 40 % |

### 7.3 Movimiento
| Módulo | Rareza | Efecto |
|---|---|---|
| Suela de datos | Común | +8 % de velocidad |
| Gancho al rojo | Raro | Enganchar a un enemigo lo incendia |
| Caída controlada | Raro | Caer más de 3 m suelta una onda que derriba |
| Deslizamiento armado | Raro | Mientras te deslizas, recargas al doble de velocidad |
| Paso fantasma | Legendario | Esquivar o deslizarte te hace intangible 0,4 s (8 s de espera) |

### 7.4 Defensa
| Módulo | Rareza | Efecto |
|---|---|---|
| Placa extra | Común | +15 % de armadura |
| Sangre fría | Común | +2 de vida por baja |
| Segundo aliento | Raro | La primera vez que bajarías a 0 en una planta, te quedas a 1 |
| Escudo reactivo | Raro | Recibir más del 20 % de tu vida de golpe suelta un pulso que empuja |
| Vida de reserva | Legendario | Una vida extra. Se gasta al usarla |

### 7.5 Economía
| Módulo | Rareza | Efecto |
|---|---|---|
| Bolsillo hondo | Común | +25 % de fragmentos |
| Llavero | Raro | Una llave por cada sala sellada limpiada |
| Regateo | Raro | −25 % de precios en el proxy |
| Buscador | Raro | Las salas secretas y los cofres se marcan en el minimapa al entrar en la planta |
| Toque de Midas | Legendario | Las bajas a la cabeza sueltan fragmentos |

### 7.6 Corrupción
| Módulo | Rareza | Efecto |
|---|---|---|
| Ladrón de datos | Común | Limpiar una sala resta un 4 % más |
| Ancla | Raro | La corrupción no pasa del 95 % mientras estés quieto en una sala limpia (sin Purgador) |
| Señuelo de firma | Raro | El Purgador tarda 15 s más en llegar tras el 100 % |
| Firma corrupta | Raro | +0,4 % de daño por cada 1 % de corrupción |
| Contraseña | Legendario | Al dispersar al Purgador, la corrupción baja al 60 % y no vuelve hasta que llegue a 100 % otra vez |
| Simbiosis | Legendario | Mientras el Purgador está en la planta, tú haces +40 % de daño |

### 7.7 Malditos (más poder, más corrupción)
| Módulo | Efecto | Coste |
|---|---|---|
| Hambre | +30 % de daño | La corrupción sube +25 % más rápido |
| Ojos rojos | Ves a todos los enemigos de la planta a través de las paredes | +15 % de velocidad de corrupción |
| Pacto de sangre | +2 de vida por impacto | −30 % de vida máxima |
| Prisa | +25 % de velocidad | Ya no puedes estabilizar en terminales |
| Avaricia | Codicia ×2 | El Purgador aparece al 80 % |
| Eco hambriento | Los ecos sueltan módulos comunes | Los ecos salen desde el 20 % |

### 7.8 Sinergias
Dos módulos concretos combinados activan un efecto extra con nombre y aviso en pantalla. Ejemplos:

| Sinergia | Módulos | Efecto extra |
|---|---|---|
| **Detonador** | Ragdoll volátil + Caída controlada | Caer sobre un cadáver lo hace explotar |
| **Tormenta de mano** | Gatillo eléctrico + Descarga | Los pulsos eléctricos saltan a 2 enemigos |
| **Pistolero** | Desenfunde + Tiro de gracia | Matar justo después de cambiar de arma recarga las dos al instante |
| **Ruleta** | Seis balas + Eco de bala | El eco de la última bala también explota |
| **Hoguera** | Gancho al rojo + Cargador caliente | Los enemigos incendiados arden ×1,5 |
| **Saqueador** | Llavero + Buscador | La cámara cerrada se abre sin llave |
| **Mismo código** | Simbiosis + Firma corrupta | Al dispersar al Purgador, cura el 30 % |
| **Abismo** | Hambre + Avaricia | Cada eco abatido suelta un Fragmento purgado (máx. 3 por planta) |

Las sinergias se ven en la ficha del módulo **una vez descubiertas** en esa partida (sin archivo entre partidas).

---

## 8. Jefes de estrato (plantas 5, 10, 15…)

### 8.1 Reglas
- Sala de jefe propia (32–40 m, la de `raidgen`), sin corrupción que suba.
- **Fase de corrupción del jefe:** al bajar del 50 %, la sala se corrompe (glitches, zonas corruptas) y el jefe gana
  su ataque más fuerte.
- Al morir: **cofre del estrato** (rareza mínima: rara en el estrato 1, épica en el 2, legendaria desde el 4),
  fragmentos, 1 llave y la cabina con el botón de **volver al hall**.
- Con estratos corruptos (después del 10), los jefes vuelven con una **fase 3 nueva**.

### 8.2 Plantel
Primera versión con los 3 jefes que ya existen y 2 nuevos; después, uno por tema hasta 10.

| Jefe | Tema | Estado | Idea |
|---|---|---|---|
| **Warden** | datacore | Existe | El guardián del 81. Escudo frontal y oleadas de apoyo |
| **Mech** | foundry | Existe | Ametralladora y andanadas de misiles |
| **El Núcleo** | nexus | Existe | Láseres de barrido, ondas y módulos orbitales (`coreboss.ts`) |
| **Archivista** | archive, nexus, biolab | Hecho (28/12) | Se esconde en estanterías de datos que hay que destruir; invoca ecos de enemigos de plantas anteriores |
| **Fundidor** | reactor, foundry, arena | Hecho (28/12) | Inunda la sala de suelo ardiendo por anillos; hay que subir a plataformas con el gancho |
| Laberinto | labyrinth | Más adelante | La sala cambia de forma cada 20 s |
| Enjambre madre | biolab | Más adelante | Nido gigante con arañitas y bombarderos |
| Campeón | arena | Más adelante | Duelo con un humanoide élite que copia tus súperes |
| Torre | skyline | Más adelante | Pelea en vertical, con caídas al vacío |
| Comandante | citadel | Más adelante | Escuadra con comandante; si cae el comandante, la escuadra huye |

---

## 9. Enemigos

### 9.1 Familias por tema
Cada tema del estrato tiene su mezcla de los enemigos existentes, para que cada estrato se sienta distinto:

| Tema | Mezcla principal |
|---|---|
| datacore | humanoides básicos, artilleros, francotiradores |
| foundry | rodantes, rodantes artilleros, torretas, mech de mini-jefe |
| biolab | arañas, arañitas, sabuesos, médicos |
| labyrinth | glitch, sabuesos, lanzadores |
| archive | lanzadores, centinelas, drones reparadores |
| reactor | bombarderos, drones, pesados |
| arena | élites, guardianes, comandantes |
| skyline | drones, bombarderos, francotiradores |
| nexus | glitch, centinelas, lanzadores |
| citadel | escuadras completas con comandante y médico |

### 9.2 Afijos de élite
Desde la planta 3, los élites llevan 1 afijo (2 desde el estrato 3). Se leen en la barra de vida.

| Afijo | Efecto |
|---|---|
| Volátil | Explota al morir (aviso de 1 s) |
| Dividido | Al morir se parte en 2 copias pequeñas |
| Vinculado | Comparte el daño con otro élite cercano (línea visible entre ellos) |
| Ígneo | Deja un rastro de fuego al moverse |
| Cargado | Sus impactos te dejan electrificado 2 s (−20 % de velocidad) |
| Inestable | Se teletransporta cuando recibe mucho daño |
| Acelerado | +40 % de velocidad y cadencia |
| Invocador | Llama a 2 enemigos pequeños cada 10 s |
| Pesado | ×2 de vida, no se tambalea |
| Corrupto | Cada impacto que te da sube la corrupción un 1 % |
| Vampírico | Se cura con el daño que hace |
| Llavero | Suelta una llave al morir |

Las reglas cerradas se respetan: los enemigos tienen **solo vida** (sin escudos de capa), y los elementos son
fuego, eléctrico y explosivo.

---

## 10. Dificultad y recompensas

| Concepto | Valor (propuesta) |
|---|---|
| Nivel de enemigos | nivel del jugador + estrato × 1 + ⌊planta del estrato / 2⌋ |
| Enemigos por sala | 3–4 en el estrato 1; +1 cada 2 estratos (tope 9 despiertos a la vez) |
| Rareza de las armas del pozo | Estrato 1: común-rara; 2: poco común-épica; 3+: rara-legendaria (legendaria ≤ 3 %) |
| Fragmentos por planta | 30 + 5 × planta, más bajas, salas y cofres (§6.1). Créditos solo por conversión al final (§6.6) |
| Cofre del estrato | Rara (estrato 1), épica (2–3), legendaria (4+) |
| Extracción al salir | 1 objeto del pozo |
| Récord | Planta más honda (el campo `records.shaft` ya existe) |

---

## 11. El viaje en ascensor

El respiro entre plantas. Dura lo que tarda en generarse la siguiente planta (6–10 s; no hay pantalla de carga).

- **Elección de módulo:** 3 cartas en la pantalla de la cabina; eliges 1 (o 2 con algunas condiciones).
- **Resumen de la planta:** salas exploradas, corrupción máxima, fragmentos y Codicia.
- **Reabastecimiento:** +30 % de vida (ya no se llena entera: la tensión dura toda la planta) y 1 granada.
- **Radio de la IA** cada pocas plantas, con frases según cómo vas (corrupción alta, Purgador, vida baja).
- **Trampilla:** en algunos viajes cae un enemigo por la trampilla (el Asalto a la cabina en pequeño).

---

## 12. Pozo diario

Con `challenges.ts`: una semilla del día (fecha local), tu arma de entrada sustituida por una pistola prestada de la
fecha, 3 estratos y puntuación por planta, tiempo y Purgadores dispersados. Un intento con premio y los demás para
mejorar el récord.

---

## 13. HUD, lectura y sonido

- **Barra de corrupción** con las marcas de fase (40, 70, 90) y el multiplicador de Codicia al lado.
- **Minimapa** con niebla e iconos por tipo de sala; el pozo de bajada solo cuando se descubre.
- **Módulos** en una fila de iconos; al pulsar inventario, la ficha con las sinergias descubiertas.
- **Fragmentos, llaves y Fragmentos purgados** en lugar de los créditos (dentro del pozo no se ganan créditos).
- **Sonido:** zumbido que sube con la corrupción, capa distorsionada de la música, latido en el aviso, pasos y
  zumbido de proximidad del Purgador, golpes en la puerta de la cabina al escapar.

---

## 14. Reutilización

| Pieza | De dónde sale |
|---|---|
| Plantas con salas y pasillos | `raidgen.ts`, `raid.ts` (`startNode`, salas pobladas) |
| Mazo con semilla, dificultad, recompensas | `shaft.ts` (se amplía: estratos, corrupción, módulos) |
| Salas de evento | `shaftevents.ts` |
| Cabina, puertas y viaje | `shaftrun.ts`, `shaft_cabina.glb` |
| Purgador | `cloneai.ts` (cerebro del clon) |
| Ecos | enemigo `glitch` de `dummies.ts` |
| Condiciones de planta | `wavemods.ts` |
| Jefes | `warden`, `mech`, `core` (`coreboss.ts`) |
| Zona de tensión | `tension.ts` (`elevator` ya está reservado) |
| Pozo diario | `challenges.ts` |
| Glitches | `post.ts`, materiales emisivos, pool de partículas |

**Archivos nuevos (propuesta):** `shafttower.ts` (planta-mazmorra, estratos), `corruption.ts` (barra, fases,
Codicia), `purger.ts` (estados y habilidades sobre `cloneai`), `shaftmods.ts` + `src/data/shaftmods.json`
(módulos y sinergias), `shaftshop.ts` (proxy, santuarios, cofres). Todos de lógica pura con tests, como `shaft.ts`.

---

## 15. Plan de encargos

| # | Encargo | Criterio de aceptación |
|---|---|---|
| T1 | **Planta-mazmorra:** `shafttower.ts`, plantas de 5–9 salas con `raidgen`, cabina de llegada y de bajada, minimapa con niebla | Con 50 semillas: todas las plantas conexas, pozo a ≥ 2 salas de la llegada; captura de 3 plantas a 960×470 y 1280×720; tests en verde |
| T2 | **Estratos y jefes:** estratos de 5 plantas con tema por semilla, jefe en la 5.ª (Warden, Mech, Núcleo), cofre del estrato y salida | Partida de prueba con sonda hasta la planta 6; récord guardado |
| T3 | **Arma de entrada e híbrido:** puesto con selección de pistola o revólver, arma marcada como «tuya» que se puede soltar y cambiar, extracción de 1 objeto y **transportador** | Test: no se puede entrar con otro tipo; tras morir o salir la pistola vuelve al hall aunque se haya soltado, lo enviado sigue y el resto se pierde; el precio sube ×1,25 por envío |
| T4 | **Corrupción:** `corruption.ts`, fases, Codicia, arrastre, ecos y posproceso por fase | Sonda: capturas a 0, 50, 80 y 95 %; sin luces nuevas; mismo número de luces en escena |
| T5 | **El Purgador (1):** llegada, estados Acecho/Caza/Furia, dispersión y escape por la cabina | Sonda: llega al 100 %, te encuentra, se dispersa a 0 de vida y vuelve a los 25 s; vídeo o hoja de capturas de la llegada |
| T6 | **El Purgador (2):** habilidades por aparición, sonido y pulido visual | Se distingue a 40 m y a través de paredes en captura; medición de fps en PC y móvil |
| T7 | **Módulos (1):** `shaftmods.ts` + JSON, 24 módulos, elección en el viaje | Test de cada efecto; ninguno rompe la banda de poder fuera del pozo |
| T8 | **Economía del pozo:** fragmentos, conversión a créditos, llaves, cofres, 8 tiendas, santuarios | Simulación de 300 partidas como `economy.ts`: créditos por hora saliendo ≥ Supervivencia y muriendo ≈ 50 %; mediana de módulos por estrato y de llaves por planta |
| T9 | **Salas:** tipos nuevos (Sellada, Nido, Secreta, Cámara, Terminal) y los 17 eventos como salas | Cada tipo aparece en 100 semillas; capturas de cada uno |
| T10 | **Módulos (2) y sinergias:** hasta 48 módulos y 16 sinergias | Test de cada sinergia |
| T11 | **Enemigos:** familias por tema y 12 afijos de élite | Test de afijos; captura de cada uno con su barra |
| T12 | **Condiciones de planta** y estratos corruptos | Test de las 10 condiciones |
| T13 | **Jefes nuevos:** Archivista y Fundidor (Blender ≤ 6.000 tri) | Pelea completa por sonda |
| T14 | **Salas especiales (1):** las 12 que reutilizan más (Galería corrupta, Duelo, Defensa del nodo, Caja fuerte, Doble o nada, Ruleta, Cofre cebo, Altar de fusión, Piñata, Armería de pared, Mercader en fuga, Torreta amiga) | Cada una sale en 100 semillas y tiene sonda con captura y premio entregado |
| T15 | **Salas especiales (2):** las 24 restantes, en tandas de 6 | Ídem |
| T16 | **Eventos dinámicos y de viaje:** los 20 + 8 | Test de sorteo (pesos, «desde planta», sin repetir en el estrato) y sonda de 5 de ellos |
| T17 | **Pozo diario** y textos ES/EN completos | Test de semilla por fecha; auditoría de i18n |

Orden pensado para tener algo jugable pronto: tras T1–T5 ya se puede probar el bucle completo (bajar, corrupción,
Purgador, jefe).

---

## 16. Para decidir más adelante

- Ajuste fino de la tasa de conversión (§6.6): decidir tras T8 con la simulación.
- Música propia del Purgador: el tema invertido es la propuesta; puede hacer falta una pista propia.
- Qué pasa con el récord del modo anterior (`records.shaft`): las partidas son desechables, así que se puede reutilizar
  el campo tal cual.
