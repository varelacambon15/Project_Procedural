# Menús pulidos

Repaso automático de 54 pantallas (menús, cargas, muerte y HUD) en español e inglés, y a ojo. Avisos de textos cortados, solapes, bajo contraste y botones pequeños, en español:

| Tamaño | Antes | Después |
|---|---|---|
| 960×470 | 490 | 4 |
| 1280×720 | 459 | 1 |
| 1920×1080 | 316 | 0 |
| Móvil apaisado | 1214 | 28 |
| Móvil vertical | 2521 | 24 |

En inglés, sin medir contraste: 3877 → 60. Lista por menú: `menus-pulido-lista.md`.

## Arreglado

- **Taller, tienda, inventario, forja y mobiliario:** nombres enteros; botones que ya no pisan texto; precios completos.
- **Ajustes:** «1.00×» entero, campo del nombre con el estilo del juego.
- **Árbol de habilidades y cápsulas:** a 960×470 se puede bajar hasta el final.
- **Móvil vertical:** una columna; el inicio estaba montado encima de los ajustes.
- **Botones:** 28 px mínimo con ratón, 44 px con el dedo.

## Cambios que notarás

- El objetivo ocupa dos líneas en vez de acabar en «…».
- «Guardando» sale a la izquierda, no sobre el mapa.
- Los datos del HUD llevan fondo más oscuro.
- Al hackear, el dial del súper se aparta.
- En móvil: granada y equipo pasan junto a la vida, la ficha del arma del suelo a la izquierda, y no sale nuestro teclado en pantalla, sino el del teléfono.

## Lo que queda (57 avisos)

- Avisos de unos segundos que tapan lo de debajo (tensión, defensa).
- El marcador del núcleo, que se mueve por la pantalla.
- La «E» del aviso de recoger: se lee bien; la medida falla con una letra tan pequeña.
- **Reales:** en móvil, «Reconstrucción completa» pisa el HUD un instante, y en vertical el botón R toca la ficha del suelo. El de la muerte lo dejo a quien lleva las muertes.

## Verificado

- 54 pantallas medidas por tamaño; 119 pruebas en verde.
- Juego abierto a 960×470, 1280×720 y móvil simulado: ajustes, inventario y hall.

## No visto en juego

- Un teléfono de verdad ni su teclado.
- Partidas completas: el resto se midió sobre pantallas guardadas del juego.
- El HUD de «después» se midió en otra sala, más clara; el contraste no es una comparación exacta.

Capturas: `capturas/menus-pulido/`.
