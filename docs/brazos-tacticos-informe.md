# Brazos tácticos, agarre de pistolas y cajones · informe

Rama `claude/brazos-tacticos`, sobre `claude/encaje-piezas`. **Toca la primera persona** (`gun.ts`, `arms.ts`, brazos).

## Agarre de pistolas y revólveres
- La mano entraba demasiado arriba: el dedo medio iba dentro del guardamonte. La empuñadura se medía a la altura equivocada (46° de inclinación en vez de 21°).
- Ahora se busca el bajo del guardamonte y el dedo medio va justo debajo; el índice va al gatillo.
- 120 armas medidas: la mano baja 10 mm (pistolas) y 13 mm (revólveres) de mediana; la pistola 7, de 42 a 12 mm.

## Cajones de fusil
- `w-xm8` (fusiles 1, 3 y 6): fuera el bloque de la mira; raíl bajo, bajos, guardamonte, gatillo y empuñadura nuevos. 8.722 → 13.059 triángulos.
- `x-arx-160` (fusil 2): empuñadura, gatillo, brocal y costados nuevos; hueco del lomo cerrado. 15.865 → 18.665.
- Cambian 14 de 500 fusiles por semilla.
- **Prueba tocada:** la L-1B (nombre de ~2 por millón) salía con la semilla 416 gracias a la silueta antigua. Se conserva el valor esperado y se congela esa silueta en la prueba. En el juego, la 416 ya no se llama así.
- Herramienta: `tools/rehacer-cajones.mjs`, después de `arreglar-piezas.mjs`.

## Guantes y mangas
- Guante: nudillera rígida con ranuras, nueve placas de goma con volumen, dorso con panel cosido y rejilla, horquilla del pulgar de cuero, yemas cosidas y correa con lengüeta. Fuera el acanalado de jersey.
- Manga de camisa de combate: ripstop, costados elásticos, codera acolchada, velcro con el parche naranja bordado y puño con lengüeta.
- Reloj digital en la izquierda y cincha con hebilla en la derecha.
- El parche y el reloj están en la cara que ve el jugador; antes el parche quedaba escondido.
- **Colores nuevos, a petición del usuario** (más oscuros y sin azul): paleta grafito, elegida por el usuario: manga `#2f2f30`, guante `#2a2520`, piezas duras `#17181a`, parche `#c2601e`. Otras paletas: `node tools/brazos-fp.mjs --paleta negro|topo|coyote|pizarra`.
- 3.896 → 3.990 triángulos por brazo (tope 4.000); mismos huesos y cuatro materiales; texturas de 1024.

## Comprobado
- Capturas a la cadera y apuntando, y lámina de la mano abierta, a medio cerrar y en puño.
- `tsc` sin errores. Suite completa sin `effects`: 1.509 pruebas en verde y 2 omitidas (223 ficheros, sin `effects`).

## No visto
- Nada probado en movimiento por una persona: recargas, golpes y animación de muerte con los brazos nuevos.
- Sin medir en móvil.
