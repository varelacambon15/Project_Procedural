# Eventos a mitad de sala (tarea 17)

Rama `claude/eventos`, sobre `claude/objetivos`.

## Qué hay

| Evento | Qué pasa | Cómo se corta |
|---|---|---|
| Apagón | la luz parpadea y cae 24 s, con balizas rojas | rearmar el cuadro eléctrico, 1,4 s |
| Refuerzos | cuenta atrás de 10 s y llegan 3–5 enemigos | apagar la baliza, 1,2 s |
| Escape de gas | nube de hasta 5,5 m: quita 8–12 de vida por segundo dentro | cerrar la llave, 1,5 s, o esperar 30 s |
| Élite | entra un mando con un 60 % más de vida, marcado | abatirlo: suelta un cofre |
| Mercader | al despejar la sala baja un puesto | vende vida, munición y un arma |

Saltan a los 6 s de entrar, con aviso y sonido.

## Reglas
- Uno por sala, sin repetir en la misma incursión.
- Solo en salas de «limpiar»: nunca en la primera, ni con objetivo, contrarreloj, oleadas o jefe.

## Números

| | Antes | Después |
|---|---|---|
| Salas de incursión con evento | 0 % | 16 % |
| Sucesos de campaña encima de un objetivo | 25 de 45 | 0 de 45 |
| Triángulos: puesto / tubería | – | 2.948 / 1.352 |

## Cambios en la campaña
- Apagón, refuerzos y mercader son estos mismos eventos. Si su sala tiene objetivo, pasan a la libre más cercana.
- El mercader daba media vida y munición al momento. Ahora hay que ir al puesto: vida entera y munición gratis.

## Verificado
- Un jugador de prueba termina todas las salas en los diez temas: cortando el evento, sin hacerle caso y yéndose a medias. Cerrar la llave le cuesta 25 de vida como mucho.
- 14 tests nuevos y los vecinos en verde; `tsc` limpio.
- Capturas: `docs/capturas/eventos/`.

## No visto en juego
- Una partida a mano, el sonido, el mando y el móvil.
- La compra con la tecla: solo he visto el cartel del precio.
- Los eventos en la campaña dentro del navegador.

## A saber
- El arma cuesta lo mismo que en el escaparate de la tienda; vida y munición, lo que un arma común (45 CR). 
- El cofre del élite es botín extra.
- Ascensor, defensa y hackeo no llevan estos eventos.
