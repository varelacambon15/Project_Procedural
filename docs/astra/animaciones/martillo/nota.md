# Acción simple · Agente A

Base `14fc6deff2e17d90fa5875ee867f87a3ec2a91b8`. [Hoja alterna](pulgar.webp), filas A sin corrección y B con el gesto. Probé con Gun y los brazos V2 en visor aislado. Reproduje la asignación de actionOf de main.ts. Disparé una vez por caso en cadera. C987-KF (17) y H40 (80) levantan ahora el pulgar al martillo en la prueba aislada. En el H788-H O (2, doble acción) no hay gesto añadido. El clic está programado a los 220 ms y el gesto dura 420 ms. No certifico contacto exacto de la malla. Los dos modelos de acción simple carecen de pieza independiente para hacer pivotar el martillo.

## Integración pendiente

El módulo es autónomo. Importar cockThumb desde ./vmhammer en gun.ts. Después de resolver las manos con this.arms.update y antes del dibujo, con el modelo m vigente, pasar el pulgar derecho ya ajustado. Evitar el gesto si se cambia de arma, se recarga o se ocultan los brazos. Restaurar cockT a cero al cambiar. Separar el reloj de la disponibilidad de soundManifest para que también funcione sin audio. El cambio no toca la cadencia.

```ts
if (this.cockT > 0 && this.spec?.type === "revolver" && !this.reloading && !this.hidden) {
  cockThumb(this.spec.parts[0].from, 0.42 - this.cockT, this.arms.rightHand.thumb, m.group, m.handles.charge);
}
```

La inspección de los de portilla debe conservar el cilindro cerrado. Seleccionar una pista sin cyl cuando actionOf indique revolver_simple.
