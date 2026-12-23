# Sonido de los enemigos

**Nadie lo ha oído todavía.** Todo son medidas y simulaciones.

| | Antes | Ahora |
|---|---|---|
| Pisadas, motores, voces | ninguno | 35 tipos, sin palabras |
| Disparos mudos | 9 tipos | 0 |
| Tope de sonidos | ninguno | 16 |
| Paredes | no tapaban | amortiguan |
| Detrás / arriba | igual que delante | más apagado / más brillante |

Prioridad: te ataca > te ve > está cerca > resto.

## Verificado

Volumen a 5 m (LUFS, máximo momentáneo; tu fusil −15, tus pasos −36):

| Pasos | Gigantes y mech | Motores | Voces | Disparos nuevos |
|---|---|---|---|---|
| −34 a −40 | −29 a −32 | −35 a −42 | −27 a −31 | −23 a −32 |

- 50 enemigos simulados: máximo 16 voces, 88 nodos fijos, sin saturar.
- Margen mínimo sobre pasos, motores y voces: avisos 18 dB (5 antes de ajustar), tu fusil 33. No incluye los disparos enemigos.
- Procesador con 16 voces en movimiento: del 29 % de un núcleo al 6–12 % (cifra ruidosa: máquina cargada). Memoria: 8 MB.
- Juego real, 50 enemigos: máximo 10 voces, sin errores, nada sonando al parar; a unos 3 fotogramas por segundo (dibujo por software).
- 19 tests nuevos y 102 vecinos, verdes.

## No visto en juego

- Cómo suena, y si se distingue delante de detrás.
- El compás de los pasos a velocidad normal (sí en tests).
- Rendimiento en un ordenador real.

## Cambios de juego

- Oyes venir a los enemigos y a los clones de la cacería. Los dormidos no suenan.
- Los disparos y la radio enemigos cuentan en el tope y se oyen menos tras una pared.
- El kamikaze solo gana ruido de rodar y quejido.
- Los muertos callan: no hay grito final.

## Al juntar ramas

Probado en copia temporal. `avisos-ataque` choca en `main.ts` y `waves.ts`: conservar ambos lados y dejar `enemyWarn` así:

`if (state === "play") foeSounds()?.warn(kind, at, dur, heavy, renderWarn, WARN_SFX.gain[kind]);`

Dos avisos iguales en menos de 60 ms suenan como uno. Las pisadas de `enemigos-animacion` se enganchan solas.

## Encontrado de paso (sin tocar)

- La radio enemiga solo está grabada en inglés.
- El modelo de reserva del centinela falla si su GLB no ha cargado (`enemymodels.ts`, línea 600; mismo código en la 549).
