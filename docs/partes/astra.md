# Astra · Animaciones en primera persona

## Hecho en astra/animaciones

Base probada `d414ac1e67b6483e6129ec1b4b261df5ac63ecb1`. El siguiente commit de A, 79dd578, solo añade su informe. Las pruebas corresponden al árbol de cada entrega.

- ecf4aab recoge las 14 fichas previas. AST-012 a 014 corresponden a una base anterior.
- 5ec5a16 diagnostica 38 armas en 298 secuencias. Máximo de 1,26 mm al volver a reposo en las ocho clases habituales.
- 38f37da separa el encaje del cargador y el cierre de la corredera en pistolas. La V7309-RCGP mantiene sus duraciones.
- 1387622 abre y cierra el tambor para mirar las recámaras. Cierre de recarga al 82,4 %.
- 14fc6de distingue el desenfunde y la inspección de fusiles y subfusiles.
- af2644d aporta el gesto del pulgar de acción simple en módulo separado. Los dos modelos disponibles y un control de doble acción se probaron en el visor. Conectado después en 91d47df.
- a8f86b3, escopetas de tubo, caja y báscula. [Resultados y hojas](../astra/animaciones.md).
- bf4f51d eleva la recarga de francotirador. Revisada en cuatro modelos.
- 4b0b123 distingue ametralladora y bullpup. La BL-762 O (52) todavía oculta parte del cargador.
- 91d47df corrige el retorno de la muñeca, conecta el pulgar y separa los gestos de montaje manual y semiautomático. En la táctica del Longshot (409), 64 → 0 mm a 66 ms del final.
- 9309494 resuelve AST-016. Salto máximo al sacar el lanzaarpones de 9,43 a 0,62 mm.
- Sobre 9309494, doble inspección de pistola, fusil y escopeta. Se alterna por arma al pulsar inspección. Se conserva la duración de 3,8 s.

## Agente A

[AST-015](../astra/FALLOS.md). Harrier 373, semilla 1. La mano derecha ya se desplaza atrás con los dedos curvados. El cajón y la manilla son una sola malla. Separar las manillas y exponer su lado, pivote y recorrido. En los semiautomáticos sin ubicación comprobada la referencia centrada se interpreta como superior. [Acción simple](../astra/animaciones/martillo/nota.md), C987-KF 17 y H40 80. Separar también el martillo para que siga al pulgar.

## Agente B

Sin nuevos fallos del mundo en estas pruebas. Las fichas históricas identifican sus bases.

## Pendiente

Sin lanzador ni lanzallamas generables. No se han certificado el contacto de todas las falanges, la latencia sonora ni el rendimiento de GPU. Los vídeos privados reproducen tiempo simulado. Recomiendo verificar en partida las manos al interrumpir una animación con otra y revisar el encuadre del cargador trasero.
