# Astra · Animaciones en primera persona

## Hecho en astra/animaciones

Base probada `d414ac1e67b6483e6129ec1b4b261df5ac63ecb1`. El siguiente commit de A, 79dd578, solo añade su informe. Las pruebas corresponden al árbol de cada entrega.

- ecf4aab recoge las 14 fichas previas. AST-012 a 014 corresponden a una base anterior.
- 5ec5a16 diagnostica 38 armas en 298 secuencias. Máximo de 1,26 mm al volver a reposo en las ocho clases habituales.
- 38f37da separa el encaje del cargador y el cierre de la corredera en pistolas. La V7309-RCGP mantiene sus duraciones.
- 1387622 abre y cierra el tambor para mirar las recámaras. Cierre de recarga al 82,4 %.
- 14fc6de distingue el desenfunde y la inspección de fusiles y subfusiles.
- af2644d aporta el gesto del pulgar de acción simple en módulo separado. Los dos modelos disponibles y un control de doble acción se probaron en el visor. Conexión pendiente de A.
- Quinta tarea en este commit, escopetas de tubo, caja y báscula. [Resultados y hojas](../astra/animaciones.md).

## Agente A

[AST-015 y 016](../astra/FALLOS.md). El Harrier 373, semilla 1, enseña la palma abierta sobre la manilla. En el lanzaarpones Barb O Mk II, semilla 1, el último paso al sacar mide hasta 9,43 mm. Revisar la coincidencia entre ancla y pieza móvil en los rifles. [Acción simple](../astra/animaciones/martillo/nota.md), C987-KF 17 y H40 80. Separar el martillo en el modelo, llamar a la animación del pulgar y distinguir la portilla durante la inspección.

## Agente B

Sin nuevos fallos del mundo en estas pruebas. Las fichas históricas identifican sus bases.

## Pendiente

Francotirador, ametralladora, bullpup, clases especiales y variantes de inspección. Sin lanzador ni lanzallamas generables. No se han certificado el contacto de todas las falanges, la latencia sonora ni el rendimiento de GPU. Los vídeos privados reproducen tiempo simulado. Recomiendo integrar el pulgar con A antes de dar por cerrados los revólveres.
