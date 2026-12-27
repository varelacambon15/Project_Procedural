# Auditoría: niveles y decorados (27/12)

## Etapa 1, a mano: ¿se termina de verdad?

`node tools/relevo/juega-nivel.mjs <url> [niveles] [semilla]` camina con las teclas (con choque, escalones, cintas y montacargas de verdad), usa los aparatos con E y sigue el objetivo. No pierde vida: comprueba el recorrido, no la dificultad.

| Nivel | Resultado | Nota |
|---|---|---|
| 1-1 a 1-4 | Terminan, 0 atascos | |
| 1-5 | Termina, 0 atascos | **Arreglado:** subido a un palé, el montacargas no arrancaba nunca |
| 1-6 a 1-9 | Terminan, 0 atascos | |
| 1-10 | Termina, 0 atascos | **Arreglado:** la puerta norte te dejaba fuera de la sala del jefe |

Con otra semilla: 1-1 a 1-6. Falta: caídas a propósito y objetivos en otro orden.

## Etapas 2 y 3 y los demás decorados, mirados sala a sala

`node tools/relevo/hojasalas.mjs <url> <salida.jpg> <e2-l1,… o temas> [salas] [semilla]` hace una hoja y apunta llamadas de dibujo y triángulos.

| Decorado | Cómo estaba | Qué se ha hecho |
|---|---|---|
| Fundición (etapa 2) | Bien | Nada |
| Laboratorio (etapa 3) | Cubas = cilindros verdes lisos; paredes = tablero de cuadros; columnas = tronco marrón | Rehechos: cubas, tres paredes, columnas, escalones y bloque de la sala de pruebas |
| Centro de datos, reactor, ciudadela | La pieza central eran aros sueltos girando en el aire | Columna de datos con cabezal lector, vasija con bridas y tuberías, inductor de cobre y aisladores (`themes/emblemas.ts`) |
| Archivo | La pieza central era un cilindro marrón | Archivador octogonal con cajones, tiradores y alguno abierto |
| Laberinto, arena, azoteas | Bien | Nada |
| Nexo | Cubos y cristal de color plano, a propósito (simulación) | Nada: decisión de estilo |

Etapas 4 y 5: siguen cerradas («próximamente»); no se han mirado.

## Sin comprobar

- Dificultad de los niveles jugando de verdad.
- Rendimiento en un móvil: los números de aquí son de recuento, no de fotogramas por segundo.

## Luz de los niveles a mano (27/12)

Miradas a los cuatro lados desde todos los puntos andables, sin moverse; «casi negra» = más del 60 % de la imagen sin nada visible.

| Nivel | Luz media (0-255) | Miradas casi negras |
|---|---|---|
| 1-1 (recién llegado) | 27 | 108 de 264 |
| 1-5 | 45 | 13 de 328 |
| 1-8 | 43 | 32 de 300 |

El 1-1 empieza en luz de emergencia y se aclara al devolver la corriente; el 1-8 es de persecución a oscuras. Aun así, hay paredes que se quedan en negro puro. No se ha tocado: es ambiente, y lo decide el usuario. Lo oscuro del 1-5 es alguna pared suelta, no una sala.
