# Objetivos de sala en incursión y campaña

**Qué cambia al jugar**

- Incursión: algunas salas piden escoltar un carro, defender una antena, apagar un reactor, piratear una consola o cazar a un objetivo con guardaespaldas. Fallar no acaba la partida: la sala sigue y se pierde el cofre extra.
- Nunca en la primera sala; como mucho en la mitad.
- Campaña: 1-6 y 3-4 pasan a «defender»; 2-6 y 3-5, a «reactor». El dron de escolta es ahora un carro que rodea los obstáculos.
- La zona a tomar se mueve dentro de la misma sala.
- Abatir al mensajero también cuenta.
- El orden de los interruptores solo se borra si te paras en uno equivocado.
- Al dron del convoy solo le pegan enemigos despiertos que lo ven (tres como máximo) y se repara.

| | Antes | Después |
|---|---|---|
| Salas de combate con objetivo (4 / 6 / 8 salas) | 0 % | 16 / 35 / 37 % |
| Niveles de zona que se podían terminar | 0 de 3 | todos (quedan 2) |
| Niveles de «eliminar» sin bloqueos | 0 de 4 | 4 de 4 |
| 1-7 y 3-9 al abatir al mensajero | bloqueados | siguen |
| Piezas dentro de un pilar | 2 de 1028 | 0 de 1026 |
| Puntos de la ruta del carro dentro de un pilar | 61 de 11369 | 0 de 11403 |

Modelos: 1288-2950 triángulos, sin luces reales.

**Verificado**

- Un jugador de prueba que anda termina los cinco objetivos en 300 salas de incursión y en la campaña: jugando normal, sin matar a nadie y saliendo a mitad. Máximo, 65 s.
- Siguiendo solo el marcador termina los demás objetivos de los niveles hechos a mano.
- Capturas de los cinco en incursión, a 960×470 y 1280×720: `docs/capturas/objetivos/`.

**No visto en juego**

- La campaña en el navegador (solo pruebas automáticas).
- Una partida real con armas: la dificultad está ajustada por cálculo.
- Los sonidos, los textos en inglés en pantalla, el móvil y la calidad alta.

**Encontrado de paso, sin tocar**

- En archive, datacore, labyrinth y biolab los pilares no tienen colisión: se atraviesan andando y disparando. También los estantes de biolab y citadel.
- Con 4 salas, 275 de 400 incursiones salen sin ningún objetivo.
