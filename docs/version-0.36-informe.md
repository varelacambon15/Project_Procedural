# Versión 0.36.0 (27/12)

## SHAFT//
- Pozo diario: el mismo pozo y la misma arma prestada para todos ese día, 15 plantas. Puntúa 100 por planta, 50 por Purgador dispersado y lo rápido que vayas. El primer intento paga 80 + 25 CR por planta (tope 450); no salen ni armas ni fragmentos.
- Con el modo sin desbloquear ya no se puede entrar por el Ascensor exprés: su botón se quedaba encendido.

## ProcNet
- 1-5: quien se tiraba del montacargas parado a media altura podía quedarse sin forma de volver. Ahora baja solo a esperarlo desde cualquier sitio (sitios desde los que volvía: 5 de 11 → 11 de 11), aparta a quien está justo debajo y avisa en pantalla de que arranca solo.

## Noche del 26 al 27/12

### Armas
- Las escopetas apuntan por su propia alza; al apuntar se ve la culata en las que se escondía.
- Rehechas por código, con el mismo identificador y enganche: gatillo, silenciadores, compensador, linternas, puntos rojos, seis miras, tres cargadores de 5,56, dos bombas de escopeta, seis culatas y nueve guardamanos de la biblioteca. Las culatas generadas llevan carrillera, estrías y enganches.
- Subfusil Krone-7, 14 % más pequeño.
- Recargas e inspecciones: la mano izquierda llega de verdad al cargador, al cerrojo y al cartucho. Antes se quedaba corta en 40 de las armas largas (casi todas las ametralladoras, hasta 34 cm) y las piezas se movían solas.
- Ametralladoras con el cargador encima (caja o plato): se recargan por arriba; antes el cargador atravesaba el arma.
- Tres escopetas (qb327, topo y erizo) enseñaban el interior hueco al disparar apuntando: arreglado.
- Recargar una escopeta legendaria «de usar y tirar» daba un error: arreglado. Un robot ha usado 240 armas y las 35 legendarias en cada clase sin más fallos.
- Revólveres: tambores a escala del armazón y sin acero blanco.

### Granadas, aparatos y súperes
- Las granadas ya rebotan en paredes, cajas y pisos. Antes solo tocaban el suelo a altura 0: lo demás lo atravesaban.
- Las súperes que caen lejos (orbital, vórtice, gravedad cero, bola de energía) caen a los pies del enemigo que tengas en la mira, delante del muro o en el piso al que miras. Antes atravesaban paredes y caían siempre a altura 0.
- Los aparatos se plantan delante del muro y sobre el piso en que estés.
- Granadas, bombas, morteros y misiles enemigos: en los pisos altos, el aviso rojo y el golpe quedaban debajo de tus pies y no hacían nada. Ahora caen donde deben (en alto hay más peligro que antes).

### Enemigos (49 → 65 fichas)
- Dieciséis variantes nuevas en cuatro tandas. Las últimas: soldado de placa (peto que rebota: piernas, casco o espalda), francotirador móvil (tras disparar corre a otro ángulo) y mech de mortero (marca tres sitios; de cerca no puede disparar).

### Niveles
- 1-10: la puerta norte ya no te deja fuera de la sala del jefe. 1-8: objetivos más claros.
- 1-5: subirse a un palé del montacargas ya cuenta como ir montado; antes no arrancaba.
- Un robot que camina con las teclas termina del 1-1 al 1-10 sin atascos (no prueba la dificultad).
- Etapa 3 (laboratorio): cubas, paredes, columnas y escalones con detalle; las máquinas centrales de cuatro temas ya no son aros flotando.

### Rendimiento
- Oleadas: 394.000 → 140.000 triángulos y 223 → 160 llamadas de dibujo de media (se dibujaba el hall entero detrás de una pared).
- Hall en calidad baja (la del móvil): 504.000 → 381.000 triángulos, con el mismo aspecto.
- Recuentos por nivel en `docs/auditoria/rendimiento.md`. Falta medir fotogramas en un móvil de verdad.
- Menús con mando: 13 pantallas recorridas con un mando simulado, sin botones inalcanzables ni trampas.
