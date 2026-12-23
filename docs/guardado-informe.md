# Guardado: que nunca se pierda el inventario

Rama `claude/guardado`. Mismo formato: tus partidas de hoy cargan igual.

| Caso | Antes | Después |
|---|---|---|
| Autoguardado de 8 armas cortado | 0 armas, sin aviso | 8, de la copia, con aviso |
| Dato cambiado pero legible | Cargaba mal | Usa la copia |
| Dañada y sin copia | Perdida | Rescata las armas legibles |
| Un arma con piezas dañadas | No cargaba nada | Cargan las demás; esa se aparta |
| Versión futura | Jugar la borraba | Se conserva entera |
| Versión antigua a medias | No cargaba | Carga lo que tenga |
| Dos pestañas (nueva 7 armas, vieja 3) | Quedaban 3 | Quedan 7; las 3, aparte |
| Partida nueva sobre el autoguardado | Se perdía | Se archiva (hasta 4) |
| Lleno o bloqueado | Aviso de 2 s | Aviso fijo, exportar y reintentar |
| Cerrar en pleno reto diario | Perdías tus dos equipadas | Guarda las tuyas |
| Guardar en ranura, seguir y «Continuar» | Cargaba la vieja (6 de 7 armas) | Carga la última (7) |
| Escritorio: 6 guardados a la vez | Fallaban 5 | Ninguno |

## Cambios que notarás
- Botón «Copias de seguridad» en Guardar / cargar, si hay alguna.
- Importar sobre una ranura ocupada pide confirmación.
- Si no se puede guardar, cerrar la pestaña pregunta antes.
- En escritorio solo se abre un juego a la vez.
- Cargar una ranura la pasa enseguida al autoguardado.

## Verificado
- 37 tests nuevos en verde; de los 30 escritos antes de arreglar fallaban 24. Los tests vecinos (tienda, taller, forja, campaña, HUD) también pasan.
- En navegador, antes y después: corte, dos pestañas, reto diario, cerrar la pestaña y «Continuar».
- En navegador, solo después: almacenamiento lleno (18 armas en juego, 3 guardadas intactas) y «Reintentar».
- Avisos mirados a 960×470; menú de copias, a 1280×720.
- Autoguardar 60 armas: 3 ms.

## No visto en juego
- El .exe: su guardado se prueba con un Electron simulado.
- Almacenamiento bloqueado, versiones futuras y rescate sin copia: solo tests.
- Avisos en inglés: existen, no vistos en pantalla.

## Límites
- Con muy poco sitio se guarda sin copia anterior.
- El botín del suelo sigue sin guardarse.
- Con más de cuatro partidas archivadas suele salir la de menos horas.
