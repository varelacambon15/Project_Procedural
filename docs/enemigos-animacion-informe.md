# enemigos-animacion — informe

Sale de `claude/enemigos-armas` (usa su cálculo de brazos para las piernas).

## Pies sin resbalar

Cada pie se planta en un punto del suelo y no se mueve hasta levantarse; la pierna se calcula hacia él. Aterriza con el talón, apoya plano y despega con la punta. La bota ahora gira por el tobillo.

| Marcha | Antes (cm por paso) | Ahora |
|---|---|---|
| Andar, 1,2 m/s | 29 | 0,0 |
| Paso vivo, 2,4 m/s | 25 | 0,3 |
| Correr, 4,5 m/s | 17 | 0,1 |
| De lado y de espaldas | las piernas no se movían: patinaba todo el trayecto | 0,0-0,2 |
| Grande, 1,6 m/s | 38 | 0,6 |
| Pequeño, 3,6 m/s | 16 | 0,1 |
| Jefe, 2 m/s | 37 (y flotaba 9 cm) | 0,7 |

Se mide el punto de la bota que toca el suelo, fotograma a fotograma.

## Lo demás

- **Caída hacia atrás**: grande, recio y guardián caen de espaldas si pierden el 30 % de la vida de frente en unos 0,8 s. Caen en 0,5 s, quedan tendidos 0,55 s y se levantan en 1 s. Como mucho, una vez cada 9 s.
- **Recarga**: la izquierda suelta el cargador, baja al cinto y mete otro. Cabe en la pausa que ya tenían, así que la cadencia no cambia.
- **Cubrirse**: en su cobertura se agachan 30 cm y se levantan medio segundo antes de disparar.
- **Apuntar**: pie izquierdo adelantado; el francotirador, más bajo.
- **Impactos**: el tirón de torso y brazo sigue como estaba, ahora con los pies clavados.

## Cambios de juego que debes saber

- El derribo deja a un grande unos 2 s sin atacar.
- Un enemigo a cubierto se expone menos mientras espera.

## Coste

- 2 mallas más por soldado (las botas) y ningún triángulo más.

## Verificado

- `tsc` limpio; 145 tests en verde, 3 de ellos nuevos.
- Tendidos, quedan a menos de 2 cm del suelo.
- Tiras de fotogramas en `docs/capturas/enemigos-animacion/`.

## No visto en juego

- Una partida real, escaleras y rampas.
- Los robots con patas (araña, sabueso, mech): no se han tocado ni medido.

## Encontrado de paso

- El grande lleva una escopeta tan detallada que suma 19.400 triángulos; los demás rondan los 4.000. No la he cambiado: es un arma del otro chat.
