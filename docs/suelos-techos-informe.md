# suelos-techos — informe

Sale de `claude/puertas` (usa el pintor de piezas de `props-detalle`). `claude/mundo-base` no existe en el remoto.

## Qué cambia

- **Paños**: el suelo y el techo de cada sala se parten en 4-16 zonas de 4 m o más, con otra variante, giro y desfase del dibujo, y una junta entre ellas. El reparto sale de la semilla.
- **Suelo por tema**: rejillas, sumideros, tapas de registro, remiendos atornillados y canaletas con cables.
- **Techo por tema**: conductos con bridas y salidas de aire, bandejas de cables con uno descolgado, tuberías con válvula, línea contra incendios, difusores y placas caídas con cables y cascotes.
- **Desgaste**: manchas, grietas, charcos secos y quemados.
- Los techos lisos y casi negros llevan placas con textura y un brillo propio leve. Sin luces nuevas.
- Laberinto, nexo y azoteas no llevan techo: ahí no se ve a propósito.

## La medida que pedías

Celdas de 2×2 m con el mismo dibujo, giro, desfase y piezas encima, en todas las salas de 40 mapas:

| | Antes | Después |
|---|---|---|
| Losas de suelo iguales por sala | 184 de 184 | 18 de 184 |
| Peor sala | 100 % | 29 % |
| Techo | 100 % | 8 % |

## Coste

| Medida (calidad Baja, diez temas) | Antes | Después |
|---|---|---|
| Mallas por mapa, media | 951 | 985 |
| Triángulos por mapa | 153-347 mil | 160-373 mil |

Máximo por sala en Media y Alta: 11.204 triángulos (el test corta en 12.000).

## Verificado

- `tsc` limpio, 94 tests en verde (4 nuevos).
- Los paños cubren cada sala justa, sin huecos; nada del suelo pasa de 13 cm; nada del techo baja de 2,9 m ni a menos de 1,85 m de donde se puede estar de pie; nada atraviesa muros ni techo.
- Capturas a 960×470 y 1280×720 en `docs/capturas/suelos-techos/`.

## No visto en juego

- Fotogramas por segundo en una gráfica real.
- Arena, ciudadela, nexo, laberinto y azoteas: probados en los tests, sin mirar su captura.

## A tener en cuenta

- Los pasillos no llevan paños: solo salas.
- El «antes» de las capturas es la base sin las tareas 1 y 2, así que también se ve el decorado nuevo.
