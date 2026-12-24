# Inventario, taller y tienda

Ya existían los filtros por rareza, clase y era, la favorita con F y la venta suelta.

## Qué cambia al jugar

- **Comparar:** C o Start fija un arma; las demás se ven a su lado, con flecha, signo y color. También en el taller.
- **Ordenar y filtrar:** se añade el filtro de favoritas. El taller también ordena y filtra.
- **Las escopetas cuentan el disparo entero** al comparar y ordenar por daño: suben puestos.
- **Vender en lote** (terminal, V o Start): marcas por rareza o a mano. Antes de vender ves cuántos, de qué rarezas y el total.
- **Deshacer venta** (Z o LB): hasta comprar algo o salir. También la suelta.
- **Favoritas:** no se venden ni se desguazan. Las partidas viejas cargan igual.
- **Mando:** Ⓐ sobre el arma elegida pasa a sus acciones; Ⓑ vuelve paso a paso.

Los precios no cambian.

## Antes → después

| | Antes | Después |
|---|---|---|
| Foco del mando en la tienda | se perdía cada segundo | aguanta |
| LS para marcar favorita | no hacía nada | funciona |
| Almacén al abrir | podía salir una ficha de armadura | sale el arma |
| Pantallas con fallos de mando | 1 de 8 | 0 de 11 |
| Avisos de maquetación | 0 | 0 |

## Verificado

- Mando simulado en el juego: 11 pantallas a 1280×720, todo alcanzable, sin trampas y con foco visible.
- Vender cinco armas y deshacer: 900 → 999 → 900 créditos y las 14 armas de vuelta.
- Maquetación: 22 menús, español e inglés, a 960×470, 1280×720, 1920×1080 y móvil apaisado. El contraste, solo en 7 menús, en español y a los dos primeros tamaños.
- 16 pruebas nuevas. En `workshopt2` añadí campos al objeto simulado; lo esperado no cambia.
- El mensaje del primer commit dice «5 pantallas con fallos»: la cifra buena es 1.

## No visto en juego

- Un mando físico ni un móvil de verdad.
- Una partida antigua real: solo una de prueba sin la marca.

## Dudas

- Solo las armas pueden ser favoritas.
- Lo del almacén no se vende: hay que pasarlo a la mochila.
- Con la mochila llena, cambiar un arma por otra del suelo aún puede dejar caer una favorita. No lo he tocado.

Capturas: `docs/capturas/inventario-ux/`.
