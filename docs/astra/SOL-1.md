# SOL-1

Base de partida `d21cfd6b`, integrada con `6529d477` en `3a48154b`.

## 1 · Arma en primera persona

100 armas, semillas 97i+13, Chromium con SwiftShader y sin oclusión de contacto en la medición. La media pasa de 20,72 a 16,54 llamadas al agrupar mallas de material idéntico. Son un 20,2 % menos. El primer intento solo agrupaba piezas fijas y daba 18,05 llamadas. Con el segundo también se agrupan cargador y culata en reposo, con retorno a las mallas individuales durante la recarga, la inspección y al ocultar la culata. La media de triángulos sigue en 21.608. El equipamiento ha subido de 241 a 285 ms en estas tandas. Queda por debajo del objetivo del 30 % y falta medir en KONKR.

En las tres muestras, las siluetas y las miras se conservan. Se ven pequeñas diferencias de pose de las manos entre tomas y la iluminación aislada apenas muestra el acabado. Las capturas son de la misma implementación anterior a la integración de cambios de niveles y enemigos. [Antes 960](sol1/20A960.webp) · [Después 960](sol1/20B960.webp) · [Antes 1280](sol1/20A1280.webp) · [Después 1280](sol1/20B1280.webp).

## 2 · Picos de montaje

12 armas, semillas 97i+13. Medí las pausas de `requestAnimationFrame` en la escena de prueba, sin renderizar durante el cronometraje y con la oclusión desactivada. Repartí el acabado, el ajuste de accesorios y el cálculo de agarres del ensamblador entre turnos. El peor fotograma al equipar en frío pasa de 681 a 298 ms y la mediana de 195 a 182 ms. El montaje completo pasa de 517 a 525 ms de mediana. Con modelos en caché, cambiar entre dos armas da 19 → 17,8 ms de pico, con medianas de 11,9 → 12,1 ms. Reutilicé un cálculo de silueta durante la generación. Su pico de 90 → 94 ms no acredita mejora. La prueba usa el método interno de equipar para aislar el coste del modelo.

## 3 · Memoria al sustituir armas

30 minutos simulados a 10 Hz. Se retira un arma por minuto, se repiten seis especificaciones con identificadores nuevos y cada cinco minutos cambia una escena de prueba. En el minuto 30, geometrías en WebGL 602 → 59, texturas 30 → 25, materiales presentes en escena 57 → 57 y caché de armas 1 → 1. Los seis valores finales de geometría se repiten desde el minuto 7. Ahora se liberan las geometrías propias y las pantallas al olvidar un modelo. Las mallas GLB compartidas quedan en caché. Los materiales son un recuento en la escena y los modos son sustituciones de escena de prueba, sin ejecución de mapas reales.

## 4 · Recursos

581 archivos, 179.751.896 bytes. `kit39` ocupa 132.845.204 bytes (74 %), seguido por `kit` con 16.706.428. Los mayores GLB son `x-p2-sr-1216` (1.615.368 B), `x-shotgun-1` (1.471.252 B) y `x-lev-12` (1.438.592 B). No hay dos archivos con el mismo contenido según el índice de Git. El único modelo cuyo nombre de archivo no figura en el manifiesto ni en TypeScript es `modern/w-minigun.glb` (166.888 B). Su identificador aún aparece en el generador y la búsqueda literal no acredita que pueda borrarse.

Deflate por archivo reduce la muestra de 179,75 a 72,01 MB. Sirve para descarga si el servidor aplica la codificación HTTP. El tamaño instalado de Android depende del empaquetado. El manifiesto minificado y descomprimible sin pérdida pasa de 2.131.049 a 1.132.109 B y de 223.602 a 185.756 B con Deflate. Medición sin cambiar recursos.

## 5 · Umbrales del generador

En 1.500 semillas repartidas entre cinco clases largas, 48 de 925 armas despiezadas salían sin combinación ajena y 34 fallaban el control de forma. Fusil 5 (85, 122, 123), Krone 5K, Skarn 61, Subfusil 7, Subfusil 8, VALDERN 12 y ESC1 aparecen entre los casos. También bajaban la variedad pistolas con pocos cambios, como CZ75 y Lark 22. El generador comprueba la mezcla, la forma final y el mínimo de cambios antes de aceptar la tirada. En el mismo barrido quedan 0 sin mezcla y 0 con mala forma de 907. La banda del 70–90 % pasa de 672 a 746 de 800, y tres cambios o más de 578 a 600 de 600. Los tres umbrales, el reparto de rarezas y la semilla L-1B pasan en Vitest. No he medido la frecuencia de cada una de las 13 bases recuperadas.

En las semillas 85 de fusil y 28 de subfusil cambia la combinación y se ve una silueta más larga, con una mira en cada caso. La escopeta 25 conserva su combinación en este muestreo. Cadera, mira, inspección y vista de montaje aislada. [Antes 960](sol1/sol5A960.webp) · [Después 960](sol1/sol5B960.webp) · [Antes 1280](sol1/sol5A1280.webp) · [Después 1280](sol1/sol5B1280.webp).

## 6 · Suite

Cuatro ficheros, 24 pruebas antes y después. Se conserva cada búsqueda hasta la primera coincidencia, y los lotes repetidos se clonan a partir de las mismas semillas. El kit pasa de 2.850 a 1.650 llamadas de generación por fichero. En Vitest, `workshopflow` 146,7 → 0,6 s, `accbank` 114,1 → 35,6 s y `workshop` 190,0 → 10,9 s. El kit tardó 201,9 s después, con CPU compartida. Los tiempos de ficheros son de tandas concurrentes y no son un resultado de máquina dedicada. La selección de los 20 más lentos procede de un registro anterior de la suite. Esta pasada solo optimiza cuatro y queda por comparar los otros dieciséis en la revisión actual.

## 7 · Niveles

Tres tandas de 13 niveles con tope de 900 s por recorrido. El primer arranque agotó 90 s en las tres. Tras repetir, 39 de 39 recorridos completados sin atascos (28–141 s simulados). Ocho pruebas de la Fundición en verde. [Recorridos](NIVELES.md).

## 8 · Escenas

`tools/relevo/perfil-sol.mjs` mide 12 fotogramas por escena en Chromium con SwiftShader a 320×180, calidad baja y semilla 97. La primera pasada dio 19 enemigos en Raid y 27 en Asalto. El perfil controlado desactiva el excedente y añade drones donde faltan. El hall con diez drones dio 263 llamadas y 418.500 triángulos. Conviene estudiar primero la geometría fuera de cámara antes de simplificar modelos. Sin acceso al KONKR ni una comparación visual en el dispositivo, he conservado el renderizado de los escenarios.

## 9 · Objetos temporales

Reutilizo el cuaternión de cámara y los vectores de posición. Con cargador y efectos activos, esos cuatro temporales pasan de 4 a 0 por actualización. Un tiro de ocho perdigones pasa de 16 a 2 objetos para dirección y registro de impactos, sin compartirlos con disparos anidados. En los efectos se evita una matriz temporal por actualización y dos vectores por rama de rayo. El bombardero ahorra un vector por bomba. Son recuentos del código en esos puntos, sin medir pausas del recolector. Se conserva el orden de los cálculos y del azar.
