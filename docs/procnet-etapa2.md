# Into the ProcNet · Etapa 2: fundición (aprobada el 27/12; orden: 2-1 y luego de dos en dos)

**Lugar.** Una acería que no para, de la chatarra a la bobina. Hormigón tiznado, chapa, ladrillo refractario; la luz sale del metal (naranja) y de focos blancos altos. Cada nivel es un paso del proceso, así que el metal se va viendo cambiar: chatarra, caldo, colada, laminado, bobina.

**Lo nuevo de la etapa.** El terreno se mueve: grúas, moldes, cucharas y mesas de rodillos. Regla fija para no morir sin saber por qué: todo lo que aplasta o quema avisa con sirena, giratorio ámbar y raya en el suelo antes de moverse, y a los enemigos les hace lo mismo.

**Sin repetir de la etapa 1:** allí ya están la inundación por fases, el montacargas con emboscada, la vagoneta en la que te subes, el frío con estufas, el perseguidor y las cargas con vuelta distinta.

| Nivel | Lugar | Idea nueva | Objetivo y final |
|---|---|---|---|
| 2-1 | Parque de chatarra, de noche, con la nave encendida al fondo | La grúa de imán: desde la cabina coges un vagón o un montón y lo pones de puente o de cobertura | Llegar a la nave. Final: la grúa la usan ellos y te va quitando la cobertura |
| 2-2 | Nave de hornos eléctricos | Los hornos funden por turnos: al fundir, el resplandor ciega a quien mira y tapa el ruido; entre turnos te oyen y te ven | Parar tres hornos en el orden que quieras. Final: con los tres parados, la nave a oscuras y solo brilla el caldo |
| 2-3 | Foso de colada continua | El suelo son moldes que avanzan por una cadena: se cruzan andando con ellos, y dan la vuelta por debajo | Bajar al foso, desatascar la cadena y salir por el otro lado. Final: pelea sobre los moldes en marcha |
| 2-4 | Pasarelas bajo el techo | Una cuchara de 80 toneladas recorre la nave: lo que queda debajo arde y sus paradas se eligen desde tres puestos | Llevarla hasta la piquera. Final: volcarla sobre la puerta blindada que no se abre de otra forma |
| 2-5 | Tren de laminación | La plancha al rojo pasa cada pocos segundos por una mesa de 90 m: te corta el paso y corta el suyo | Cruzar cuatro cajas y cortar la línea. Final: dos bandos de máquinas, uno a cada lado de la mesa |
| 2-6 | Taller mecánico, vestuarios y comedor | Nivel tranquilo y vertical: se resuelve arreglando. Tres piezas repartidas, y el torno las hace si le llevas material | Reparar el puente grúa. Final: vienen a por ti mientras el torno termina la última |
| 2-7 | Planta de humos y chimeneas | Tiro de aire: las compuertas mandan la corriente a un ramal u otro; sube, empuja y se lleva el humo que tapa la vista | Subir 40 m por dentro. Final: arriba, al aire libre, con viento a rachas y tiradores |
| 2-8 | Escombrera y túnel del tren de escoria | La escoria recién volcada es suelo que se enfría: quema, luego aguanta unos segundos y al final es firme | Abrirse camino volcando calderos donde interese. Final: defender el cambio de agujas |
| 2-9 | Almacén automático de bobinas | Un laberinto que se reordena: el puente mueve bobinas de 20 toneladas y cambia los pasillos con gente dentro | Sacar tres bobinas marcadas desde el pupitre. Final: los pasillos se cierran a tu alrededor |
| 2-10 | Horno alto | Jefe: el mech. Se le mata disparándole, siempre se le puede hacer daño; en cada fase cambia de ataques y la sala pierde suelo | La grúa, la cuchara y la colada están ahí como ayuda: si le pillan, lo aturden y le abren la coraza unos segundos. Nunca hacen falta para ganar |

**Se ve la meta.** El horno alto (2-10) asoma en los diez: desde el parque del 2-1, por los lucernarios, desde lo alto de la chimenea.

**Coste.** Hacen falta tres máquinas nuevas: carga colgada que se mueve y se posa (2-1, 2-4, 2-9, 2-10), suelo en cadena (2-3, 2-5) y corriente de aire (2-7). La cuchara, los moldes, la caja de laminación y la bobina son piezas nuevas de modelo, hechas en casa. Orden propuesto: 2-1 completo primero, probarlo, y luego el resto de dos en dos.

La historia, los nombres y los registros los pone el usuario.

## Hecho

**2-1, parque de chatarra** (`src/data/niveles/e2n1.ts`). Seis pasos: corriente → cabina → puente → cruzar → gruista → nave. El puente se
pone a la izquierda o a la derecha y se puede cambiar cuantas veces se quiera; la cuba da cobertura al otro lado y destapa un cofre. Al
cruzar, el gruista se va llevando la cobertura (a los 5, 20, 34 y 48 s) hasta que cae él. La báscula es la sala de calma.

**Cómo se usa lo nuevo en los demás niveles:**
- `gruas: [{ id, zona, x0, x1, z0, z1, y, con, para, v, cargas }]`: `con` la enciende y `para` la detiene (acaba el viaje que lleve). Cada
  carga tiene sus `sitios`; va siempre al último cuya marca se cumpla, así que se manda con `turna` o `marca`. `pisa: true` = se anda por
  encima (puente). Avisa con sirena, luz ámbar y la marca pintada en el suelo; si pilla al jugador le hace 40 de daño y lo aparta, y a los enemigos los mata. Lógica pura en `Puente`
  (`src/game/lugar/grua.ts`, prueba en `tests/lugar-grua.test.ts`).
- `horizonte: "fundicion"`: el horno alto, las estufas y las naves a lo lejos (`src/game/lugar/horizonte.ts`).
- Piezas nuevas (`piezasfundicion.ts`): chatarra, pacas, cuba, chasis, vagonBajo, cizalla, coches, mastil, ventanal, calderoFrio.

**2-2, hornos eléctricos** (`src/data/niveles/e2n2.ts`). Tres hornos que se paran en el orden que se quiera; el fuego de la puerta de
escoria y los arcos solo están mientras su horno funde. Al parar los tres se va la luz, bajan a buscarte y se abre la salida. El
laboratorio es la sala de calma.

**2-3, colada continua** (`src/data/niveles/e2n3.ts`). Cruzar dos cadenas que tiran cada una hacia un lado, bajar al foso a soltar los dos
tensores, arrancar la grande desde el pupitre y pelear sobre ella, que tira hacia atrás y lleva lingotes que tapan. La oficina es la sala
de calma.

- `hornos: { lista, ritmo: [aviso, fusión, calma], caja }`: funden por turnos. Mientras uno funde existe la marca `funde:<id>` (sirve
  para encender peligros), el resplandor ciega a quien lo mira de cerca (al jugador y a ellos) y los tiros se oyen a 7 m en vez de a 26.
  Cada horno se para con su marca. Lógica pura en `Turnos` (`src/game/lugar/hornos.ts`, prueba en `tests/lugar-hornos.test.ts`).
- `cadenas: [{ id, zona, x0, x1, z0, z1, y, hacia, v, patron, con, antes }]`: el suelo son moldes que avanzan. `patron`, molde a molde:
  `C` caldo (quema hasta que se enfría, al 74 % del recorrido), `f` vacío, `l` lingotes que tapan. Con `con` está parada hasta esa marca
  (avisa con sirena 2,4 s) y mientras lleva `antes`. Los enemigos no cruzan las de caldo por su cuenta y también se queman. Lógica pura en
  `CintaMoldes` (`src/game/lugar/cadena.ts`, prueba en `tests/lugar-cadena.test.ts`).
- Piezas nuevas: horno, cuchara, cestaGrafito, canal, artesa, mirador (el horno alto por la ventana), tensor.
- El robot acepta el id: `node tools/relevo/juega-nivel.mjs <url> e2-l3 7 900`.

**2-4, pasarelas bajo el techo** (`src/data/niveles/e2n4.ts`). Tres puestos: el 1 y el 2 mandan la cuchara a la izquierda o a la derecha
(se puede cambiar de lado hasta pasar al puesto siguiente) y el 3 la cuelga ante la compuerta blindada y la vuelca. Lo que chorrea por el
camino arde siete segundos, también sobre las pasarelas, y donde se posa aplasta a quien haya. El taller es la sala de calma.

**2-5, tren de laminación** (`src/data/niveles/e2n5.ts`). Una mesa de 92 m con cuatro cajas; en cada una hay un lado cerrado con valla, así
que se cruza cuatro veces. Al cortar la línea las planchas pasan más seguidas y salen dos bandos de máquinas. La sala de turno es la de calma.

- `gruas[].cargas[].caldo` (radio de lo que arde), `sitios[].cuelga` (se queda colgada), `sitios[].al` (al llegar) y `vuelca: { con, hacia:
  "n"|"s", s, al }`. Prueba en `tests/lugar-cuchara.test.ts`.
- Efecto `{ hacer: "elige", marca, quita }`: pone una marca y quita las contrarias.
- `laminadores: [{ id, zona, x0, x1, z0, z1, y, hacia, v, largo, cada, cajas, con, para, prisa }]`: avisa 1,9 s antes de cada plancha; hace 34 de
  daño y aparta, barre a los enemigos y se puede saltar. Lógica pura en `Tren` (`src/game/lugar/laminador.ts`, prueba en `tests/lugar-laminador.test.ts`).
- Piezas nuevas: cucharaColgada, caballete, percha, cajaLaminado, bastidorMesa, bocaTren.

**2-6, taller, vestuarios y comedor** (`src/data/niveles/e2n6.ts`). El puente grúa está averiado y hay un caldero delante de la salida. Hay
que llevarle al torno una barra (jaula con llave), la campana de bronce del comedor y un rodillo que baja en el montacargas, en el orden que se
quiera. Mientras labra se sigue buscando; con el último, el ruido los trae a todos durante 40 s. Tres plantas unidas por la escalera.

**2-7, planta de humos y chimeneas** (`src/data/niveles/e2n7.ts`). Se suben 40 m por dentro de tres tiros. En la nave de filtros la corriente
se lleva el humo o te sube, no las dos cosas; la galería y la azotea tienen rachas de las que hay que cubrirse.

- `tornos: [{ id, zona, x, y, z, giro, trabajos, colores, dura, ultima, al, fin }]`: labra lo que se le mete (una marca por trabajo) en el
  orden en que llega. `al[k]` pasa al empezar la pieza k-ésima, `fin` al acabar la última, que dura `ultima`. Pide el mueble `tornoTaller` en el
  mismo sitio. Lógica pura en `Labor` (`src/game/lugar/torno.ts`, prueba en `tests/lugar-torno.test.ts`).
- `corrientes: [{ id, zona, caja, hacia, v, con, sin, rachas, boca, sale, manga }]`: empuja hacia un lado o sube (`"arriba"`; `sale` es [abajo,
  arriba] para el robot y las pruebas). Las rachas avisan con ámbar y sirena; detrás de algo más alto que la cintura no empujan. `manga` pone mangas de
  viento. Lógica pura en `Soplo` y `abrigo` (`src/game/lugar/aire.ts`, prueba en `tests/lugar-aire.test.ts`).
- `humos: [{ zona, caja, con, sin }]`: tapa la vista a los dos bandos a más de 7,5 m.
- La carga de una plataforma admite `hasta`, como cualquier mueble.
- Piezas nuevas: tornoTaller, taladro, campana, rodillo, barras, cajaGrua, filtroMangas, chimeneaMetal, fogones, mesaAcero, nevera, lavadora, ducha.

**2-8, escombrera y túnel del tren de escoria** (`src/data/niveles/e2n8.ts`). De noche. Dos fosos cortan el paso y un viaducto los cruza con
calderos encima. En la caseta de vuelco se elige por dónde: al oeste se sale a cubierto; al este, a campo abierto con un tirador y un cofre. El
segundo foso se cruza en dos mitades, con una espera al descubierto en el machón. En el túnel se defienden las agujas y dos tolvas dejan caer
la misma escoria: quema a quien pilla y luego queda como parapeto de 1,15 m. Máquina nueva, `escorias` (`src/game/lugar/escoria.ts`): cada una es
un rectángulo con `fondo`, `y` y la marca `con` que la vuelca. Aviso 2,4 s, caída 4,2, al rojo 6 (quema), costra 8 (aguanta 1,7 s a quien se para) y firme.

**2-9, almacén automático de bobinas** (`src/data/niveles/e2n9.ts`). Tres filas de bobinas de 20 t cierran la nave de muro a muro y en cada una hay

**2-10, horno alto** (`src/data/niveles/e2n10.ts`). Nave de carga, sala de control y la nave del horno, 48 × 38 m. El mech tiene 5.724 de vida (nivel 3) y siempre le entra el daño: se le mata a tiros. Tres fases (`jefe.fases`): ametralladora, misiles y descarga; al 66 %, embestida marcada en el suelo 1,5 s antes; al 33 %, la descarga deja fuego. En cada fase dos esquinas se llenan de caldo que ya no se enfría (`eterna`). Dos calderos, dos bobinas y la piquera ayudan una vez cada uno: si le pillan le quitan un 3 %, lo paran 4 s y durante 8 s recibe el doble (`castigo.ts`). La misma regla vale ahora para cualquier jefe y cualquier máquina de un nivel.
una marcada con su botonera: al pedirla, el puente se la lleva y queda el hueco. Al pasar, otra bobina tapa ese hueco y abre uno distinto,
así que nunca se queda nadie encerrado. Desde el pupitre se aparta la del nicho del cofre. Al final, tres de los cuatro huecos del corro se
cierran, uno cada 13-15 s, y a los 42 s se abre la salida. Sin máquina nueva: `gruas` con `cargas`. Piezas: `bobinaAcero` (variante 1, marcada) y `botonera`.
