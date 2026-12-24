# Invocaciones · a884b3d

[Hoja de las 24 activas](super13.webp). Orden visual de peor a mejor. La hoja sigue SUPER_IDS y muestra el 12, 28, 45, 62, 78 y 90 % del gesto junto al impacto en orden temporal. En torrent coinciden dos muestras. Visor de manos aislado a 480×235, sin efectos ni cámara de combate. Máximos de muñeca a 60 Hz en todo el gesto, incluido el impacto. El paso se cuenta desde cero.

|Orden|Id|Máximo mm|Paso|Observación|
|---:|---|---:|---:|---|
| 1 | dash | 96.42 | 7 | El puño se pierde bajo el borde |
| 2 | sentry | 60.87 | 42 | La mano que planta queda baja |
| 3 | shockwave | 113.79 | 51 | Los dos puños desaparecen al golpear |
| 4 | torrent | 36.03 | 26 | Las palmas quedan superpuestas durante el canal |
| 5 | leech | 71.31 | 1 | La entrada ya empieza con las manos arriba |
| 6 | aegis | 91.77 | 38 | Se confunden los dos puños antes de abrir |
| 7 | inferno | 80.13 | 46 | Cruce poco claro en la carga |
| 8 | vortex | 45.21 | 10 | Una muñeca tapa a la otra |
| 9 | deadeye | 82.77 | 36 | Índice legible, retirada brusca |
| 10 | seekers | 70.1 | 51 | Puños separados, apertura rápida |
| 11 | dome | 55.69 | 48 | La salida se corta por abajo |
| 12 | orbital | 59.52 | 69 | Índice claro, apoyo bajo |
| 13 | overload | 51.03 | 37 | Puños simétricos con poco contraste |
| 14 | stasis | 49.1 | 48 | El arco se cierra demasiado |
| 15 | railgun | 38.11 | 74 | Las manos encajan, carga algo baja |
| 16 | core | 43.96 | 74 | Buena apertura, dos manos idénticas |
| 17 | spirit | 37.82 | 617 | La postura varía poco durante la espera |
| 18 | decoy | 52.92 | 45 | Se lee el saludo de una mano |
| 19 | zerog | 45.12 | 69 | Las dos palmas suben con amplitud |
| 20 | shards | 51.68 | 42 | Cruce y separación reconocibles |
| 21 | storm | 63.71 | 60 | Buena asimetría y alcance |

Fuera del encargo por indicación expresa quedan timestop, disc y mech. Las ocho retiradas no están en SUPER_IDS.


## Límite de movimiento antes del efecto

Medición sobre 1d5f2a0. Visor Gun, V7309-RCGP 1, paso fijo de 1/60 s. Tomé la posición mundial del padre del primer hueso del índice de cada mano al inicio y en cada paso hasta 85 ms antes del efecto. Para cada invocación seleccioné el paso y la mano con mayor distancia al inicio dividida por el número de pasos. Esa media es una cota inferior del máximo si se mantienen ambas posiciones y sus instantes. No mide una discontinuidad. No incluye el salto desde el arma hasta el primer fotograma de invocación.

|Id|Paso|Distancia mm|Media mínima mm/paso|Distancia disponible a 2 mm/paso|
|---|---:|---:|---:|---:|
|leech|1|71.3|71.31|2|
|deadeye|1|69.8|69.80|2|
|dash|5|262.7|52.55|10|
|dome|1|38.2|38.24|2|
|vortex|15|507.5|33.84|30|
|orbital|12|370.9|30.91|24|
|overload|12|322.4|26.87|24|
|torrent|13|334.4|25.72|26|
|inferno|15|385.7|25.71|30|
|shards|15|384.3|25.62|30|
|aegis|15|373.4|24.89|30|
|railgun|18|409.4|22.74|36|
|sentry|15|321.6|21.44|30|
|stasis|15|314.6|20.98|30|
|core|17|350.2|20.60|34|
|decoy|17|348.6|20.51|34|
|shockwave|14|282.5|20.18|28|
|seekers|15|288.8|19.25|30|
|zerog|14|240.9|17.21|28|
|storm|19|288.9|15.20|38|
|spirit|34|395.2|11.62|68|

Ninguna de las 21 entradas conserva esos puntos y tiempos con el límite absoluto. Recomiendo distinguir el avance voluntario de un salto de pose, manteniendo el registro de ambos valores. Esta propuesta queda pendiente.


## Control de temblor · 6242cc0

En el visor, mantuve la primera posición y orientación en todas las claves. Conservé dedos y temblor de SuperFx.pose. Máximo de muñeca a 60 Hz fuera de ±85 ms del efecto. V7309-RCGP 1. En 19 de 21 casos se superan 2 mm incluso sin recorrido. No he editado superfx.ts ni los efectos.

|Id|Máximo mm|Paso|
|---|---:|---:|
|spirit|12.54|539|
|core|11.85|72|
|torrent|9.61|33|
|zerog|8.51|58|
|overload|8.43|35|
|leech|7.43|27|
|railgun|7.05|67|
|stasis|6.47|54|
|shards|5.85|35|
|dome|5.57|42|
|inferno|5.21|35|
|aegis|5.21|35|
|decoy|5.21|35|
|shockwave|5.15|42|
|seekers|5.15|42|
|storm|4.84|54|
|vortex|4.57|50|
|orbital|3.58|76|
|dash|3.55|24|
|sentry|1.41|35|
|deadeye|1.26|42|
