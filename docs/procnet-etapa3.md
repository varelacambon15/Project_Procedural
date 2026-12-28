# Into the ProcNet · Etapa 3: archivo (propuesta del 28/12, en marcha)

**Estado (28/12).** A la pregunta «¿Empiezo la etapa 3 por el nivel 3-1, o cambiarías algo de la propuesta?» el usuario respondió «Continúa».
Hecho: **3-1 a 3-9**. La etapa sigue cerrada; los niveles hechos se juegan por adelantado con `ADELANTO` en `src/game/campaign.ts` (sube el número
con cada nivel seguido; al terminar el 3-10, mete `archive` en `OPEN_THEMES` y avisa de las pruebas que cambian). Cómo está hecho, al final.

**Lugar.** Un archivo profundo: arriba, papel, madera y latón; abajo, cinta, frío y racks de datos. Se baja un estrato por nivel y
cada uno es más viejo y más vigilado. Luz de lámpara de lectura arriba, blanca y rasante abajo. Es la etapa tranquila en apariencia:
después de la fundición, que no paraba, aquí todo está quieto y ordenado, y lo que da miedo es que se ordene solo.

**Lo nuevo de la etapa.** El archivo se defiende con sus reglas: guarda silencio, ordena, clasifica y restaura. Cada nivel usa una.
Regla fija: antes de que algo cambie se ve (luz ámbar en el mueble) y se oye (un golpe de sello).

**Sin repetir:** de la 1, inundación, montacargas, vagoneta, frío, perseguidor y cargas; de la 2, grúas, hornos por turnos, cadenas,
cuchara, laminador, torno, corrientes, escoria y pasillos de bobinas que se cierran.

| Nivel | Lugar | Idea nueva | Objetivo y final |
|---|---|---|---|
| 3-1 | Vestíbulo y sala de lectura | Silencio: cada disparo sube un indicador; si se llena, bajan las persianas y despierta la guardia. Golpear y usar silenciador casi no cuentan | Llegar a la escalera. Final: alguien rompe el silencio por ti |
| 3-2 | Ficheros | Buscar de verdad: una ficha dice pasillo, cuerpo y cajón. Los cajones se sacan y sirven de escalón y de cobertura | Tres fichas en el orden que quieras. Final: vuelves con la última por el camino que ellos ya han ocupado |
| 3-3 | Depósito de compactos | Armarios sobre raíles que mueves tú con el volante: abres un pasillo y cierras otro, con quien haya dentro | Cruzar cinco calles. Final: dos volantes, y ellos usan el otro |
| 3-4 | Correo neumático | Mandas cosas por el tubo: una granada, una llave o munición, a la sala que elijas | Abrir una puerta desde el otro lado. Final: las cápsulas que llegan ahora son suyas |
| 3-5 | Taller de restauración | Nivel tranquilo. Una sala en dos épocas: al encender el proyector ves dónde estaba cada cosa, y lo proyectado se pisa | Recomponer el plano de la bajada. Final: la sala vieja se llena de gente vieja |
| 3-6 | Cámara de cinta | Brazos lectores que recorren un pasillo de cintas y marcan lo que ven: si te leen, todos saben dónde estás. Se les engaña con otro cuerpo | Borrar tres cintas. Final: te leen aposta para sacar al que custodia la última |
| 3-7 | Pozo de libros | Vertical, 30 m: baldas y pasarelas alrededor de un hueco. Lo que tiras por el hueco cae sobre los de abajo | Bajar. Final: el fondo, con lo que tú mismo has tirado como única cobertura |
| 3-8 | Censura | Zonas tachadas: dentro de una franja negra no se ve ni se dispara hacia fuera, ni tú ni ellos. Las franjas se corren | Cruzar tres salas a tramos. Final: una sola franja, y se va encogiendo |
| 3-9 | Copia maestra | Restaurar: cada 40 s la sala vuelve a como estaba: coberturas rotas, puertas y también los enemigos no rematados junto a un sello. Romper el sello lo impide | Romper cuatro sellos. Final: el último sello te restaura a ti (vida llena) si aciertas el momento |
| 3-10 | Bóveda | Jefe: el **Archivista**, que ya existe para el Shaft (`src/game/shaftjefes.ts`), con arena propia. Se le mata disparando | Se archiva en las estanterías de la etapa: compactos, pozo y cinta, una por fase |

**Se ve la meta.** El pozo central se asoma desde cada nivel, siempre con más plantas por encima y la bóveda encendida al fondo.

**Coste.** Máquinas nuevas: indicador de silencio (3-1), armario sobre raíles (3-3; se parece a `gruas` con cargas), tubo de envío
(3-4), lector que marca (3-6), franja que tapa (3-8; parte de `humos`) y sala que se restaura (3-9). Los muebles de papel y los
racks ya existen para el Shaft (`torresitio.ts`, tema archivo). Orden: 3-1 y 3-3, probarlos, y el resto de dos en dos.

**Para decidir.** Hoy la etapa tiene de jefe al mech, igual que la 2 (`src/data/campaign.json`). Aquí se propone el Archivista.

La historia, los nombres y los registros los pone el usuario.

## Cómo está hecho lo que ya hay

**3-1 · `src/data/niveles/e3n1.ts`.** Sala de lectura de 38 × 35 m y once de alto, con galería, mostrador central, mapas, catálogo, despacho y
depósito; al fondo, tras cristal, el pozo de estantes hasta la bóveda. Pase en el despacho de la galería → sello en el mostrador → el reloj da la
hora y llena el silencio → aguantar → escalera del pozo. Cada enemigo es un encuentro propio: a quien se tumba de un golpe no lo oye nadie.

**3-2 · `src/data/niveles/e3n2.ts`.** Índice con mostrador y nave de seis filas (A–F) de diez cuerpos, galería alrededor y el pozo al fondo. El paso
`busca` lleva `busca: true`: el mapa no marca dónde están las fichas; lo dicen las letras y los números. Al coger la tercera (`juntos`) sale la
emboscada y ellos sacan sus cajones. Los tres cajones de la fila A son escalera: 0,7 → 1,3 → 1,9 → galería a 2,6 (el salto llega a 0,83; no subas de 0,75).

**3-3 · `src/data/niveles/e3n3.ts`.** Cinco bancos de cuatro bloques (`compacto` ×5) que dejan una sola calle de 3,2 m. El estado de cada banco es
una marca `b<banco>g<calle>` y `volante(banco, calle, z, mira)` pone el pie, el aparato y su efecto `elige`. Reglas: nada delante de la boca de
una calle (un fichero en z 47,7 dejaba el nivel sin salida, y la prueba de caminos no lo ve porque no sabe de bloqueos: lo ve `juega-nivel.mjs`),
un volante alcanzable a cada lado donde se pueda quedar encerrado, y en el banco 5 los turnos de ellos acaban siempre con una calle abierta.

**3-4 · `src/data/niveles/e3n4.ts`.** Sala de reparto con tres cuartos cerrados. Certificados se vuela con una cápsula, Valores se abre con la
tarjeta que mandas a su bandeja, y Expediciones te manda bombas hasta que se las devuelves todas (cada bandeja tiene su remitente).

**3-5 · `src/data/niveles/e3n5.ts`.** Taller partido por un hundimiento de 8 m. Un proyector pone el puente y otro la escalera del altillo, y solo
hay corriente para uno: al encender el segundo te quedas sin vuelta y toca bajar al hundimiento, donde está el tercer trozo. Con el plano
completo se enciende el tercero y vuelven la sala vieja y su gente.

**Máquina `proyecciones` (`src/game/lugar/proyeccion.ts`).** Cada una tiene su marca `con`, `suelos` que se pisan y `muebles` que paran balas. Los
suelos se cuentan siempre en la red de caminos y se cierran al apagarse; los muebles la cierran al encenderse. A quien pille dentro de un
mueble no lo encierra: ese choque espera a que salga. El material ámbar conserva el dibujo de cada pieza: con un color plano no se distinguía nada.

**3-6 · `src/data/niveles/e3n6.ts`.** Tres pasillos de cartuchos con nichos y dos salas de máquinas en medio. Dos cintas se borran al fondo de
su pasillo; la tercera está en una jaula que solo se abre desde dentro: hay que dejarse leer en el pasillo 3 (`juntos` con `leido:l3`).

**Máquina `lectores` (`src/game/lugar/lector.ts`).** La cuenta es `Lectura`, pura. Un brazo va y viene; si te toca, te sigue a 5,5 m/s y te lee en
1,15 s salvo que salgas de su rectángulo. Leído: se despiertan todos a 32 m, sale el siguiente encuentro de `acude` y dura la marca
`leido:<id>` 7 s. Si entre los dos hay otro cuerpo (un enemigo o el maniquí de `cebo`), lee ese 4 s y luego lo olvida 9 s.

**3-7 · `src/data/niveles/e3n7.ts`.** Se baja por dentro del pozo: seis galerías de 4,2 m alrededor de un hueco de 16 × 16, con la escalera cada vez
en el lado contrario. Un contrapeso abre la reja de servicio (`juntos` con `peso`). Abajo, la emboscada: la cobertura es lo que se haya soltado.

**Máquina `caidas` (`src/game/lugar/caida.ts`).** Cuelgan con `con` sin poner; se sueltan con su torno (un aparato que pone la marca) o cortando el
cable de un tiro. Aplastan lo que pillen al caer (1,7 m) y al llegar (3 m) y se quedan como choque. Donde hay `caidas`, caerse más de 6 m duele.

**3-8 · `src/data/niveles/e3n8.ts`.** Tres salas batidas desde un balcón, con franjas de lado, de frente y a saltos. En la última hay una sola,
de 15 × 13, que encoge hasta 4 × 4 en 55 s mientras entran de los cuatro lados.

**Máquina `franjas` (`src/game/lugar/franja.ts`).** `Paso` da el rectángulo en cada instante y `corta` dice si su borde se interpone. Se atraviesan
andando; paran las balas de quien juega, los dormidos no ven a través y los despiertos no disparan. `mengua` las encoge al ponerse su marca.

**3-9 · `src/data/niveles/e3n9.ts`.** Un centro y tres alas en cualquier orden. Rotos los tres sellos (`juntos` pone `tres`), el del centro se
despierta y es el que cura: 16 s entre toque y toque. Al limpiar la sala se rompe por detrás y se abre la salida.

**Máquina `sellos` (`src/game/lugar/sello.ts`).** Cada `cada` segundos vuelve a poner, despiertos, a los caídos de `encuentros` en su sitio, hasta
la marca `roto`. Solo corre contigo cerca (`oye`) o con bajas que devolver. Con `cura`, da la vida entera a quien pise su círculo de 3,2 m.

**Falta el 3-10 · Bóveda.** Cómo hacerlo con lo que ya hay:
1. La pelea del Archivista es `JefeShaft` (`src/game/shaftjefes.ts`); necesita un `JefeHooks`. El Shaft se lo da en `jefeTick` (`src/game/torre.ts`). En
   `src/game/lugar/lugar.ts`, al nacer un enemigo de tipo `jefe_archivista`, crear uno con `sala` = el rectángulo de la bóveda, y moverlo en `update`.
2. Hoy el jefe de la etapa en `src/data/campaign.json` es el mech. La propuesta que el usuario aceptó con «Continúa» pone al Archivista: cambiar `boss`.
3. Arena de unos 28 × 28 m con las máquinas de la etapa: `corredizos` en la primera fase, `caidas` en la segunda y `lectores` en la tercera, encendidas por
   marcas según baja su vida. Se le mata disparando; las máquinas ayudan, no son obligatorias (regla del usuario).
4. `ADELANTO` a 10 en `src/game/campaign.ts`, y ajustar `tests/campaign.test.ts`.

**Máquina `correo` (`src/game/lugar/correo.ts`).** `tubos` es lo que se ve; `envios`, lo que viaja. Un envío sale al cumplirse `con` (la marca se
gasta) y al llegar hace `al`. Con `espera` se queda en la bandeja con la marca `en:<id>`; la marca `devuelve` lo manda de vuelta y revienta en
la salida. `ataques` manda uno cada tantos segundos mientras haya alguien vivo a 3 m de la salida. `Viaje` es la cuenta pura
(`tests/lugar-correo.test.ts`). Un tubo necesita sus tres varillas: solo con cristal no se ve.

**Máquina `corredizos` (`src/game/lugar/corredera.ts`).** Muebles que corren al último de sus `sitios` cuya marca se cumpla. Empujan; con `aplasta`
avisan (luz ámbar), acaban con quien se quede sin sitio y, si pillan a quien juega, le hacen daño y se paran hasta que sale. Cierran la red de
caminos por donde pasan. `Corre` es la cuenta pura (`tests/lugar-corredera.test.ts`). Sirve para cajones (3-2) y armarios compactos (3-3).

**Máquina `silencio` (`src/game/lugar/silencio.ts`).** `Nivel.silencio = { desde, hasta, guardias, reloj, medidores }`. `Medidor` es la cuenta, sin
Three (se prueba en `tests/lugar-silencio.test.ts`); `SilencioMontado` pone pilotos, indicador `#ruido` y campanada. Lleno, pone la marca
`persianas`: las puertas con `sin: "persianas"` se cierran. Se abre al caer la guardia o a los 28 s. Para otro nivel basta con declarar el campo.
Lo que cuenta cada arma, en `TIRO`; tiempos, en `SIL`.

**Muebles de archivo (`src/game/lugar/piezasarchivo.ts`).** `librero` (pared), `estanteSala` (dos caras; variante 1, con escalera), `mesaLectura`,
`fichero` (variante 1, cajones abiertos), `mostradorSello`, `relojSala`, `bovedaPuerta`, `medidorRuido`. Los libros son la lámina `lomos`
(`texturas.ts`) más unos pocos sueltos: 292 triángulos por librería. `cajonera` (fichero de dos caras), `gaveta` (cajón suelto), `compacto` y `railes` usan las láminas `gavetas` y `carpetas`. No uses `libreria` por decenas: son 1.948 cada una.

**Comprobarlo.** `node tools/relevo/juega-nivel.mjs <url> e3-l1 7 900` lo termina; `node tools/relevo/taller/ruido.mjs salida.jpg` prueba el silencio
en el juego y saca capturas; `tools/relevo/taller/jf.mjs`, vistas sueltas. Sin comprobar: la dificultad con una persona jugando.
