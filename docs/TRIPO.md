# Meter en el juego modelos de Tripo

Sirve para armas, enemigos, robots, jefes y objetos hechos en Tripo (o en Meshy, Blender…). Un solo comando lo orienta, lo pone a su tamaño, quita la ondulación, lo separa en piezas, lo baja de triángulos y lo da de alta.

## 1. Cómo pedirlo en Tripo

### Armas
1. **Parte de una imagen**, no de un texto. Vista lateral pura, arma entera, fondo liso, luz suave.
2. **Que no salga nada más**: ni manos, ni correa, ni mira, ni silenciador, ni linterna, ni bípode. El juego monta los suyos encima.
3. **Las piezas, bien separadas a la vista**: hueco entre la empuñadura y el cargador, y el cargador asomando por debajo.
4. **Diseño propio.** Mezcla ideas; si se reconoce una marca o un modelo real, cámbialo antes de generar.
5. **Detalle grande y claro** (raíles, tornillos, ventanas, nervios). El relieve de menos de 1 mm se pierde. Sin letras.
6. Genera **sin textura**: el juego pinta las armas con sus propios acabados, así que ahí la textura es crédito tirado.
7. **Separa en piezas** (segmentación) y, si te lo ofrece, **completa las piezas** después: tapa los huecos que deja el corte.
8. Exporta en **GLB**, con **100.000–200.000 caras**. Sin «quad» (sale en FBX) y sin «low poly»: de bajar los triángulos se encarga la herramienta.

Texto que puedes pegar en el generador de imágenes, cambiando lo que va entre corchetes:

> Side view, perfectly orthographic, of an original fictional [assault rifle], [modern military / rustic / sci-fi] style, realistic proportions, highly detailed machined metal and polymer, clearly separated stock, receiver, handguard, pistol grip and magazine, no optics, no sling, no hands, no suppressor, no text, no logos, plain light grey background, even studio lighting, full weapon in frame.

### Soldados y otros humanoides
1. Imagen de **frente**, de cuerpo entero, brazos separados del cuerpo (en T o en A) y **manos vacías**: el arma la pone el juego.
2. Colores planos y pocos: ropa, chaleco, partes oscuras, un color de acento y un **visor de color vivo**. El juego cambia esos colores según el tipo de enemigo.
3. Aquí **sí** hace falta textura (de ella se sacan los colores).
4. Pulsa **Auto Rig** (humanoide). Vale cualquier formato de huesos: Tripo, Mixamo, Unity o Unreal. Para eso Tripo admite hasta 100.000 caras.
5. Exporta en **GLB con esqueleto**. No hacen falta animaciones: el juego usa las suyas.

### Robots, jefes y objetos
Con textura. Si algo se mueve (patas, cabeza, puerta), **separa en piezas**; si no, vale entero. GLB.

### Antes de publicar el juego
La licencia comercial depende del plan de Tripo: míralo en tu cuenta. Tripo borra los archivos a los pocos días, así que descárgalos en cuanto los tengas.

### Con la conexión de Tripo (el chat lo hace todo)
Si el chat tiene conectado Tripo, basta con subir las fotos. El chat limpia el fondo, quita marcas y miras, cambia detalles para que el diseño sea propio, sube la imagen, genera, separa, exporta e importa. Se trabaja con el modelo HD, sin textura, 150.000–200.000 caras, y separación «balanced». Máximo diez tareas a la vez; generar y separar tarda uno o dos minutos por arma. **Con foto sale mejor que con texto.** En el texto hay que decir la verdad: accesorio de atrezo no funcional para un videojuego. Si Tripo rechaza algo, no se insiste. Ni las fotos de terceros, ni claves, ni enlaces firmados se suben al repositorio.

## 2. Meterlo

Sube el `.glb` al chat y di «importa esta arma, es un fusil y se llama X». Lo que hace el chat (o tú, a mano):

```bash
node tools/importar-modelo.mjs fusil.glb --id halcon --tipo rifle --nombre "HALCÓN-5" --era modern --accion automatica
```

Tipos: `rifle`, `bullpup`, `smg`, `lmg`, `sniper`, `shotgun`, `pistol`, `revolver`, `humanoide`, `robot`, `jefe`, `objeto`. `--ayuda` enseña todas las opciones.

Deja tres cosas:
- `raw/tripo/<id>.glb` y `raw/tripo/<id>.json`: el original y su **receta** (todo lo que se corrige queda ahí; se puede repetir cuando se quiera).
- `raw/tripo/hojas/<id>.png`: la **hoja de revisión**.
- El arma en `assets/weapons/kit39/x-t-<id>.glb` y en el catálogo, **sin salir en el botín** hasta aprobarla.

## 3. Mirar la hoja y corregir

Hay que mirar siempre la hoja. Arriba, original y resultado; abajo, las piezas separadas por color y una regla en metros.

| Lo que se ve | Cómo se arregla |
|---|---|
| Boca abajo o mirando atrás | `--voltear arriba` · `--voltear boca` (y `--giro x,y,z` en grados para casos raros) |
| El cargador coge de más o de menos | `--corte cargador=x0,x1,y` leyendo la regla (de x0 a x1, todo lo que quede por debajo de y) |
| La empuñadura, igual | `--corte empunadura=x0,x1,y` |
| La culata o el guardamanos empiezan mal | `--corte culata=x` · `--corte guardamanos=x` |
| La corredera de una pistola no se intercambia (viene dentro del cajón) | `--corte corredera=x0,y` (todo lo que quede por encima de `y` y por delante de `x0`) |
| No lleva alguna de esas piezas | `--corte cargador=no` |
| Una malla suelta en la pieza equivocada | `--pieza tripo_part_3=guardamanos` (`fuera` la quita; `cortar` la reparte por zonas) |
| Se ha perdido relieve | `--alisar 0.4` |
| Sigue ondulada | `--alisar 1.6` |
| Tamaño raro | `--largo 0.82` (metros) |

Ejemplo: `node tools/importar-modelo.mjs halcon --corte cargador=-0.08,0.06,0.03`. Se dice solo lo que cambia; lo demás ya está en la receta. Con `--quitar cortes` se vuelve al reparto automático.

Si la malla viene muy abierta, con piezas fundidas entre sí o con la forma mal, **es más rápido volver a generarla en Tripo** que corregirla.

### Con archivos que ya vienen separados en piezas (lo normal con la conexión de Tripo)

`node tools/importar-modelo.mjs modelo.glb --mallas` saca una lámina con todas las mallas numeradas, su color y sus medidas. Con ella se reparte sin adivinar:

| Para qué | Opción |
|---|---|
| Decir a qué pieza va cada malla | `--pieza tripo_part_2=cargador --pieza tripo_part_3=culata` |
| Apartar un silenciador, freno o apagallamas y darlo de alta como accesorio | `--pieza tripo_part_4=accesorio --accesorio tripo_part_4=sup-hex` |
| Abrir la boca del cañón | `--boca R,r` (radio de fuera y del ánima, en metros) |
| Mover una malla mal colocada | `--mover tripo_part_6=-0.02` |
| Quitar una mira fija o una torre que sobresale | `--recorte tripo_part_1=0.122` (la deja a ras de esa altura) |
| Hélices que giran (drones) | `--helice mov_rotor_l=x,y,z,radio` (metros desde el origen; mejor con `--origen centro`) |
| Color de granada: pintura y núcleo del color del tipo, testigo del de la rareza | `--tono tipo=…` · `--tono luz=…` · `--tono testigo=…` |
| Dar material a cada malla (objetos y equipamiento) | `--tono placa=0,4 --tono visor=7 --tono_resto negro` |
| Bullpup: qué es de verdad | `--clase smg` (o `rifle`, `shotgun`, `sniper`) |

Con el modelo HD de Tripo la malla llega limpia: `--alisar 0`.

**Comprueba siempre el orden de abajo.** En un arma normal, de atrás adelante: empuñadura, gatillo, cargador. En un bullpup: **cargador, empuñadura, gatillo**, y la empuñadura inclinada hacia atrás. Tripo se equivoca aquí a menudo (a VISÓN le puso el gatillo detrás de la empuñadura) y con solo texto casi nunca coloca bien un cargador trasero. Lo que funciona: recolocar las piezas en una vista lateral y dársela como imagen.

## 4. Ponerlo en juego

- **Arma:** `node tools/importar-modelo.mjs halcon --aprobar`. Entra en el botín y sus piezas se mezclan con las demás. Al crecer el catálogo cambia el sorteo de armas nuevas; las guardadas no. `--retirar` la saca.
- **Enemigo o robot:** se le dice a qué modelo reemplaza: `--sustituye enemigos/soldado_base --aprobar`. Si le falta alguna pieza que el juego mueve, avisa y no lo cambia.
- **Piezas móviles** de un robot: `--movil mov_pata_1=tripo_part_2` (los nombres tienen que ser los del modelo al que sustituye; robot mirando a +X, con `--giro` si hace falta).
- **Punto débil** de un robot: el juego lo reconoce por el nombre de la malla. Separa la cabeza en Tripo y renómbrala (`--renombrar tripo_part_3=craneo` en el sabueso; los demás nombres están en `zoneOf`, en `src/game/enemymodels.ts`). Los soldados no lo necesitan.
- Un enemigo u objeto **nuevo**, que no sustituye a ninguno, sale en `raw/tripo/salida/` y hay que programarlo aparte.

Después de aprobar: `npx vitest run tests/importar-modelo.test.ts tests/armas_pack.test.ts tests/miras_ads.test.ts` y una captura del arma montada.

## Límites conocidos
- Probado con 31 armas y 9 piezas de armadura reales de Tripo (diciembre de 2026).
- El reparto automático acierta casi siempre en fusiles, subfusiles y ametralladoras; en pistolas, revólveres y formas raras hay que mirarlo con más cuidado.
- En las pistolas el cargador va dentro de la empuñadura: si no viene suelto, se fabrica uno.
- Triángulos si no se dice otra cosa: largas 12.000, cortas 9.000, soldados 4.000, robots 3.500, objetos 3.000, jefes 6.000. Con el modelo HD compensa subir con `--triangulos`: **largas 18.000–20.000 (tope 24.000), pistolas y revólveres 10.000–12.000**.
- La hoja de revisión y la lectura de texturas necesitan Playwright con Chromium (en los chats en la nube ya está).

## Soldados y demás humanoides (24/12)

De un modelo de Tripo sin textura salen las 11 piezas rígidas que anima el juego, con 8.000 triángulos de cerca y 1.800 de lejos.

1. **Pedirlo** (texto → modelo, HD, sin textura, 200.000 caras). Lo que hace que sirva: de pie, recto y simétrico; brazos rectos hacia abajo y separados del cuerpo; piernas separadas; botas planas; «crisp clearly separated plates»; ciencia ficción cercana y realista. Sin arma, mochila, capa ni **faldones**: las piernas atraviesan todo lo que cuelga por debajo de la cadera. Mirar la vista previa antes de seguir.
2. **Separar en piezas** (*segment*, detailed) y **poner esqueleto** (*rig*, biped, huesos de Mixamo), los dos sobre el mismo modelo entero. Exportar ambos en GLB.
3. Guardarlos en `raw/tripo/soldados/<id>.piezas.glb` y `<id>.esqueleto.glb`, con `<id>` uno de los `HumanoidShape` de `enemymodels.ts`.
4. **Receta** `raw/tripo/soldados/<id>.json`, con los números de pieza de Tripo:
   - `alto` en metros, `triangulos`, `lejos`.
   - `ranuras`: `mat_visor`, `mat_acento`, `mat_traje` (tela), `mat_oscuro` (correas, guantes, botas). Lo que no se nombra es `mat_chaleco` (placas). El juego tiñe cada ranura según tipo, tema y rango.
   - `blandas`: tela que cruza codo, rodilla o cadera; se corta recta por la articulación. El resto va entero a un segmento.
   - `a`: segmento de cada pieza rígida si el esqueleto se equivoca (hombreras, bolsas, rodilleras, fundas).
   - `franjas`: una pieza con dos materiales a distinta altura (rendija del visor, bota unida a la espinillera).
5. `node tools/importar-soldado.mjs <id>` lo deja en `raw/tripo/salida/` para mirarlo (`--piezas` dice a qué segmento ha ido cada una); con `--aprobar` va a `assets/enemigos/` y `assets/enemigos/lejos/`.
6. Añadir `<id>` a `DETALLADOS` en `enemymodels.ts`: deja de ponerle bultos de equipo por código y activa la versión de lejos (14 m; 9 en móvil).
7. Pruebas: `pose1612`, `silueta1612`, `arma1612`, `enemigos-*`, `ragdoll*`, `gore`.

## Robots por piezas (24/12)
Los robots de Tripo llegan separados en `tripo_part_N`, pero no siempre por donde el juego los mueve. La receta (`raw/tripo/robot-*.json`) lo arregla sin tocar el original:

- `montaje`: lista en orden, en metros y con el frente ya en +X. `separar` (por `caja`, `cilindro` o `plano`) saca una mandíbula, unas palas o el torso; `copiar` (con `espejo`, `giro` y `mover`) repite patas buenas en lugar de las malas; `mover` recoloca; `quitar` borra.
- `primitivas`: luces, lentes y paneles sencillos (`esfera`, `cilindro`, `aro`, `caja`) en el nodo que se diga. Los tonos `luz_*`, `lente` y `energia` no se funden con el cuerpo: son los que el juego aviva al atacar.
- `lejos`: triángulos de la versión ligera, que se escribe en `assets/enemigos/lejos/` y se usa a partir de 14 m (9 m en el móvil).
- `sin_moviles`: pivotes del modelo viejo que el nuevo no tiene a propósito.

Antes de reducir se quita lo que no se ve desde fuera (doble pared, tripas), pieza a pieza. Las zonas de daño salen del nombre del nodo (`zoneOf` en `enemymodels.ts`).

## Piezas hechas por código (27/12)

- `node tools/piezas-finas.mjs [id…]` rehace piezas pequeñas (kit y biblioteca `x-lib-cu-*` / `x-lib-gm-*`) con la misma caja, los mismos enganches y el mismo identificador. Escribe el GLB y su entrada del manifest y dice cuánto cambia la caja. Tripo no compensa en piezas de menos de 5 cm: las redondea.
- Piezas: `perfil` (extruido en Z), `tramo` (sección a lo largo de X), `torno`, `bloque`, `tornillo`; para culatas, `cuerpoCu` (sección redondeada que sigue dos curvas) con `loft`, `parche`, `picado`, `qd` y `anilla`; para guardamanos, `tubo` con ventanas, `aro` y `riel`. `tono(g, k)` oscurece (goma, huecos).
- `node tools/relevo/ver-glb.mjs <url de Vite> <salida.jpg> <columnas> a.glb …` hace una hoja con varios modelos.
- En culatas de madera, las piezas sueltas pequeñas salen de metal en el juego: mejor relieves largos.
