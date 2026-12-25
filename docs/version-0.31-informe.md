# Versión 0.31.0
Rama `claude/version-0.30`.

| Tema | Antes | Ahora |
|---|---|---|
| Into the ProcNet | niveles generados | del 1-1 al 1-7 construidos a mano, sin voces, registros ni nombres propios |
| Guía al objetivo | rombo que atravesaba paredes | la puerta que lleva al objetivo brilla y las demás quedan a media luz (el rombo se puede activar en Ajustes) |
| Descenso | sin conectar | torre infinita por plantas con jefe cada 5, corrupción, tienda y Purgador |
| Campo de tiro | dentro del hall, cargado siempre | aparte: se baja en ascensor y se monta la primera vez (0,4 s) |
| Tienda de muebles | 19 muebles | Intendencia: 28, con ocho aparatos que hacen cosas y el armero en venta |
| Azoteas | de día, sin sentido de sitio | siempre de noche, dentro de un plató con cielo de pantallas |
| Suelos elevados | tapas de color liso | chapa con textura y canto luminoso |
| Voces | 246 WAV, 26 MB | OGG, 4,9 MB; 22 MB menos de memoria |
| Arranque hasta poder jugar (máquina sin tarjeta gráfica) | 55 s | 44,5 s |
| Hall | 28 m de fondo, todo junto | 40 m y siete zonas con suelo, techo, luz y atrezo propios; robot en su pórtico y lucernarios en el centro |
| Llamadas de dibujo en la entrada del hall | 507 | 410 |
| Llamadas de dibujo en calidad alta (misma incursión, entrada) | 1.661 | 859 |
| Llamadas de dibujo por soldado cercano (0.31.1) | 30 | 9 |

Niveles a mano (el robot los termina sin atascos):

| Nivel | Sitio | Robot |
|---|---|---|
| 1-1 | vestíbulo y núcleo | 279 s |
| 1-2 | oficinas en dos plantas alrededor de un patio | 220 s |
| 1-3 | anillo de servidores alrededor de un pozo; apagón | 269-273 s |
| 1-4 | refrigeración líquida: servidores sumergidos en una balsa que hay que vaciar | 227-231 s |
| 1-5 | cintoteca con brazos robot, cintas y montacargas | 288-310 s |
| 1-6 | almacén frío de datos: calor para un solo ala | 306 s |
| 1-7 | galería de fibra de 170 m en vagoneta; al que huye delante hay que acorralarlo | 312-355 s |

Fallos arreglados:
- (0.31.1) En el hall y en los niveles a mano, los muertos temblaban y los brazos cortados flotaban: la física tomaba cada sala por un bloque macizo.
- Las puertas automáticas del ProcNet corrían una contra otra y parecían cerradas.
- La embestida del polimorfo pegaba también por detrás, donde no avisaba.
- En el Descenso, comprar con la mochila llena mandaba el arma gratis al almacén.
- En los niveles a mano, los enemigos caían por la junta entre dos losas, no encontraban la escalera si estaban justo encima o debajo, y los drones cruzaban muros.
- El mensaje emergente tapaba el panel «Nuevo en el hall».

Comprobado con robot: torreta remota (a mano y sola), coche y dron contra enemigos de verdad.

Pruebas con valores cambiados: `squad-avisos`, `hud`, `muebles-textos` y `muebles-bien` (19 → 28 muebles, 13 → 21 huellas, 78 → 96 claves), `radio-completa` (WAV → OGG), y `hubatmo`, `floorplan`, `hallkit`, `rangeprops`, `rangekit`, `destellos` y `hallatrezo` (el campo de tiro y el hall cambian de sitio y de medidas).

Sin comprobar: nadie ha oído los sonidos nuevos ni ha jugado con un mando físico; el rendimiento en una consola Android real está por medir.
