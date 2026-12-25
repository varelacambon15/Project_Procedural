# Versión 0.31.0
Rama `claude/version-0.30`.

| Tema | Antes | Ahora |
|---|---|---|
| Into the ProcNet | niveles generados | niveles construidos a mano, sin voces, registros ni nombres propios |
| Guía al objetivo | rombo que atravesaba paredes | la puerta que lleva al objetivo brilla y las demás quedan a media luz (el rombo se puede activar en Ajustes) |
| Descenso | sin conectar | torre infinita por plantas con jefe cada 5, corrupción, tienda y Purgador |
| Campo de tiro | dentro del hall, cargado siempre | aparte: se baja en ascensor y se monta la primera vez (0,4 s) |
| Tienda de muebles | 19 muebles | Intendencia: 28, con ocho aparatos que hacen cosas y el armero en venta |
| Azoteas | de día, sin sentido de sitio | siempre de noche, dentro de un plató con cielo de pantallas |
| Suelos elevados | tapas de color liso | chapa con textura y canto luminoso |
| Voces | 246 WAV, 26 MB | OGG, 4,9 MB; 22 MB menos de memoria |
| Arranque hasta poder jugar (máquina sin tarjeta gráfica) | 55 s | 44,5 s |
| Llamadas de dibujo en la entrada del hall | 507 | 330 |

Fallos arreglados:
- Las puertas automáticas del ProcNet corrían una contra otra y parecían cerradas.
- La embestida del polimorfo pegaba también por detrás, donde no avisaba.
- En el Descenso, comprar con la mochila llena mandaba el arma gratis al almacén.
- El mensaje emergente tapaba el panel «Nuevo en el hall».

Comprobado con robot: torreta remota (a mano y sola), coche y dron contra enemigos de verdad.

Pruebas con valores cambiados: `squad-avisos`, `hud`, `muebles-textos` y `muebles-bien` (19 → 28 muebles, 13 → 21 huellas, 78 → 96 claves), `radio-completa` (WAV → OGG), y `hubatmo`, `floorplan`, `hallkit`, `rangeprops`, `rangekit` y `destellos` (el campo de tiro cambia de sitio).

Sin comprobar: nadie ha oído los sonidos nuevos ni ha jugado con un mando físico; el rendimiento en una consola Android real está por medir.
