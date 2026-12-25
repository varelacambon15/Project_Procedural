# Versión 0.32

## Peticiones de la prueba del 25/12
| Petición | Qué se ha hecho | Comprobado |
|---|---|---|
| Hall más vacío, muebles comprados | Diez conjuntos de zona (250 a 4.000 CR, niveles 1 a 8) pasan de venir puestos a venderse en Intendencia, en la pestaña «Zonas». Su sitio queda libre para otros muebles hasta comprarlos. | Compra real en el juego; capturas vacío y lleno; mismas llamadas de dibujo con todo comprado |
| APK con poca resolución | En pantallas densas la calidad manda en líneas reales: Baja 486 → 720, Media 540 → 900, Alta 810 → 1080 | Lienzo de 1280×720 con una pantalla simulada de 1920×1080 a escala 2. Sin medir el rendimiento en la consola |
| Música que entra y sale | Una sola canción en hall, campo de tiro, sala de mando y sus menús; las cargas no cambian de tema; el combate aguanta 16 s y se apaga en 4 s | Pista estable en campo y tres menús. Sin escuchar |

La tienda de Intendencia abre en 19 ms (antes 4,9 s en el render por software): dibuja los iconos de uno en uno.

## Etapa 1 con su temática (centro de datos)
1-2 a 1-7 rehechos por fuera, con la misma planta y mecánicas. Robot de pruebas, 0 atascos: 1-2 199-228 s, 1-3 226-240 s, 1-4 227-231 s, 1-5 288-310 s, 1-6 306 s, 1-7 312-355 s. Por hacer: 1-8, 1-9 y 1-10.
Arreglado un posible bloqueo del 1-7 (el pase del que huye) y el montacargas del 1-5.
