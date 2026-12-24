# Acción simple · Agente A

Base `14fc6deff2e17d90fa5875ee867f87a3ec2a91b8`. [Hoja alterna](pulgar.webp), filas A sin corrección y B con el gesto. Probé con Gun y los brazos V2 en visor aislado. Reproduje la asignación de actionOf de main.ts. Disparé una vez por caso en cadera. C987-KF (17) y H40 (80) levantan ahora el pulgar al martillo en la prueba aislada. En el H788-H O (2, doble acción) no hay gesto añadido. El clic está programado a los 220 ms y el gesto dura 420 ms. No certifico contacto exacto de la malla. Los dos modelos de acción simple carecen de pieza independiente para hacer pivotar el martillo.

## Integración

Después de 4b0b123 el gesto se activa desde Gun tras el ajuste de las manos. El reloj ya funciona sin muestras de sonido. Al cambiar de arma o recargar se cancela y los modelos de portilla se inspeccionan con el tambor cerrado. [Prueba integrada](../retorno/cerrojos.webp). Queda pendiente separar la pieza del martillo.
