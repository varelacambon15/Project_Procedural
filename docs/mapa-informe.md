# Minimapa y mapa grande (tarea 23)

Rama `claude/mapa`, sobre `claude/menus-pulido`.

## Qué había
Un minimapa con las salas y la posición. No distinguía las visitadas, no mostraba botín ni objetivo y en móvil no salía. No había mapa grande.

## Qué hay ahora
- **Salas**: a trazos si no has entrado, con fondo si la has visitado y con un visto si está despejada. El número es el de los carteles.
- **Puertas**: las de la sala donde estás, en rojo con un aspa mientras están cerradas.
- **Marcas**: objetivo, salida, jefe, terminal, cofres sin abrir y botín del suelo con el color de su rareza. Cada una tiene su propia forma, para no depender del color.
- **Minimapa**: si el nivel es grande, se centra en ti. Lo que queda fuera se señala en el borde con una flecha.
- **Mapa grande**: tecla **M**, cruceta derecha o un botón nuevo en móvil. La partida sigue mientras lo miras. Cuenta salas visitadas y botín pendiente, y trae leyenda solo de lo que hay.

| | Antes | Después |
|---|---|---|
| Sala más pequeña en el minimapa (lienzo de 264 px, 160 niveles) | 7 px | 29 px |
| Tipos de marca | 4 | 8 |
| Mapa en móvil | no | sí, el grande |

## Llaves
En el juego no hay llaves que recoger: los niveles hechos a mano las tienen apuntadas en `procnetlevels.ts`, pero la partida no las usa. Lo que hace de llave es el objetivo de la sala, y eso sí sale marcado.

## Verificado
- 7 tests nuevos; los de planta, radar y textos, en verde sin tocar sus valores. `tsc` limpio.
- Abrir y cerrar en el navegador a 1280×720, 960×470 y móvil en los dos sentidos.
- Tecla y botón del mando estaban libres.
- Capturas en `docs/capturas/mapa/`.

## No visto en juego
- Una partida seguida mirando el mapa, un mando físico ni un móvil de verdad.
- La marca de objetivo en campaña solo está probada con tests.

## A saber
- El botín de una sala sin visitar también se vería si algún enemigo lo suelta allí; los cofres solo salen cuando ya has entrado.
- En móvil he movido 52 px a la derecha la caja del objetivo para dejar sitio al botón.
