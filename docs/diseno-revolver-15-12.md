# Revólver procedural: detalle de diseño (encargo 15-12)

Dos notas del usuario: «Este revólver se ve horrible, parece un juguete» y, al ver el primer
intento, «las proporciones no estaban mal; el problema era el diseño, falta detalle».

Los revólveres del tipo `revolver` salen en un 65 % generados por código (`PROC_REVOLVER_SHARE`
en `src/weapons/generator.ts`): las medidas viven en `src/weapons/pistolgen.ts` y la malla en
`src/weapons/pistolmesh.ts`. El trabajo de esta nota es **solo la malla**.

## Lo que NO se ha hecho (queda como propuesta)

El diagnóstico inicial apuntaba a las proporciones y llegó a redactarse un bloque de cambios
(empuñadura 0,074 → 0,080 m, cañón ×1,15, miras más altas, hoja 8,5 mm, 18 → 24 caras en el
tambor, achantar los tambores largos). **Ninguno está aplicado**: `src/weapons/pistolgen.ts` no
tiene cambios en el árbol y el fondo de empuñadura sigue en 0,066 m en la pocket. Con la
aclaración del usuario se deja de hacer: un revólver no parece de juguete por medir 12 mm menos,
sino por ser liso, sin juntas ni remates. No se ha tocado el daño ni la cadencia de ninguna clase.

## El criterio que manda: el sobre

Antes de añadir nada se midió la envoltura (bbox) de cada arma. En el tambor, las acanaladuras
del modelo anterior ya marcaban el radio máximo real: cuerpo a `c.r` + acanaladura de media
sección 0,00175 → **sobre `zr = 0,96·r + 0,00175`**. Todo el detalle nuevo se coloca por debajo
de ese máximo (la silueta no engruesa ni alarga; el largo del cañón y de la empuñadura son los de
siempre). Las dos excepciones buscadas son la muesca de la mira y el rebaje del cañón, que van
**hacia dentro**. La envoltura final no crece en ningún eje en las 72 combinaciones.

## Detalle añadido (revólver, en `src/weapons/pistolmesh.ts`)

- **Tambor** (`buildCylinder`): banda de boca y de culata a tope de sobre (escalonan sin
  ensanchar); 6 flautas oscuras que llegan casi a la superficie y leen el fondo de la acanaladura,
  con sus filos; nervio de acero claro entre flautas solo en rarezas altas; embocadura biselada
  clara + ánima hundida en cada recámara; púas de la estrella extractora en la cara trasera; cubo
  central con su reborde. El cuerpo pasa de 18 a 20 caras de polígono, mismo radio.
- **Armazón superior** (`buildRevolverFrame`): placa lateral con contorno propio entre el
  guardamonte y la ventana (4 líneas de panel grabadas a ambos lados), junta del puente sobre la
  ventana y filo de la rampa de alimentación bajo ella; remate por era: clásica = segunda línea de
  panel y sello de prueba grabado; rústica = dos pernos pasantes; sci-fi = filetes de acabado;
  moderna = picado antideslizante del pulgar. En rarezas altas, filete de incrustación en la tapa.
- **Boca del cañón y punto de mira** (`revMuzzle`): ánima a la vista (antes era un disco lleno),
  rebajes a ambos lados de la boca, acanaladuras longitudinales cuando el perfil es acampanado
  («bull»), base en rampa para la hoja y hoja con su inserto (grabado en clásica). El diámetro de
  la boca, su posición y la altura de la hoja son los de antes.
- **Eyector** (`revEjector`): varilla con muelle recuperador, casquillo, buje y tope delantero y
  pivote. Con tetón completo (`lug: full`) la varilla va dentro del tetón y solo asoman buje y
  pasador; la camisa no sobresale de la boca del tetón.
- **Tetón** (`revLug`): pasador de la camisa que asoma a los dos lados y ranura de la camisa.
- **Martillo** (`revHammer`): cresta en la espuela, pasador del eje y, según el tipo, anilla de
  armador o rebaje aligerado.
- **Guardamonte**: pata delantera más ancha donde ancla al armazón, con su pasador a los dos lados.
- **Cachas**: de madera → dos piezas independientes (una por lado) con el canto biselado y dos
  tornillos colocados sobre el eje de la empuñadura (`alongAxis`); de polímero → junta de moldeo
  alrededor de la empuñadura y tornillo de cacha.
- **Pasadores**: cabezal del pasador del armazón visible también en el lado derecho.

Todo eso es geometría añadida con piezas y materiales que ya existían (`procpad`, `procmetal`,
`procsteel`, `procengrave`, `procdisplay`, `proccheck`); no hay material nuevo, ni luz dinámica,
ni cambia ninguna textura de acabado.

## Cuándo se activa

- Lo anterior va **siempre en el revólver** (`if (rev)`): las pistolas no cambian ni un triángulo.
- Las rarezas altas (épica y legendaria) añaden lo de `look.rich` (nervios del tambor, filete de
  la placa, casquillo pulido). `PistolLook` gana el campo `rich` y `src/weapons/assembler.ts` lo
  enciende en `epica` y `legendaria` (antes solo existía `legendary`).

## Coste en malla (medido antes y después)

Recorridas las **72 combinaciones** (6 clases × 4 eras × 3 rarezas; `archDesign` permite
construir cualquier era, aunque `PISTOL_ARCHES` solo muestre algunas por clase):

| Clase | Triángulos antes | Triángulos después | Mallas antes | Mallas después |
|---|---|---|---|---|
| rmicro | 4500–5028 | 5148–5816 | 40–51 | 89–107 |
| rlight | 4468–4996 | 5148–5784 | 40–51 | 89–107 |
| rmedium | 4892–5420 | 5572–6208 | 45–56 | 96–114 |
| rheavy | 4124–4372 | 5160–5752 | 39–50 | 89–107 |
| rmagnum | 4228–4452 | 5264–5824 | 47–58 | 97–115 |
| rsuper | 4220–4460 | 5328–5952 | 49–60 | 105–123 |

Peor caso: **6208 triángulos y 123 mallas** (rmedium rústica legendaria). Tambor: 936 triángulos
en 29 mallas; armazón superior: 2272–2476 triángulos en 32–37 mallas según era. Como referencia,
la subarma `sniper` llegó a 9000 triángulos y no dio problema, así que hay margen.

La envoltura, en cambio, no crece: `DESBORDES = 0` (ningún triángulo fuera del máximo radial del
tambor ni de los límites del cañón y la empuñadura) y `BBOX_CRECIDO = 0` en las 72. En todas las
combinaciones la envoltura queda igual o más ajustada que antes (el eje Z baja 0,8 mm en casi
todas: el reborde del cubo del tambor asoma menos que la pieza que sustituye).

## Verificaciones

- `npx tsc --noEmit` limpio.
- `tests/revolvermesh.test.ts`: 4 pruebas en verde (no altera la envoltura, detalle de tambor y
  armazón presente, pistolas intactas y tope de coste con los valores de la tabla).
- Lote corto sin Playwright en verde: `pistols`, `vmfit`, `vmpose`, `gunplay`, `montaje_largas`,
  `grenades`, `orbmodel` (7 ficheros, 37 pruebas). El aviso de `gunplay` es preexistente de otra
  rama.
- Prueba de render sin NaN, geometrías vacías ni nanos en 16 combinaciones: 0 incidencias
  (`tests/nantmp.test.ts`, ejecutado provisionalmente y borrado después).
- Capturas de la malla commiteadas con este cambio: misma semilla antes y después y un lote
  adicional de rarezas altas.
- Pendiente al cerrar esta nota: `tests/generator.test.ts` completo (es lento, ~6 min, y pide
  mucha RAM: se lanza solo con la máquina despejada) y ver el arma en el juego (no se ha visto
  dentro de una partida, solo la malla suelta).
