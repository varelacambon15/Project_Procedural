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

## Segunda serie en astra/animaciones-2 · hasta la ficha 12

- 9da1498 y 426e4e7 incorporan dos gestos de granada sin copia en mano y golpes por clase. ad076e2 reduce el máximo de muñeca durante el salto de 9,41 a 1,41 mm.
- Se mantienen inventario, equipamiento, cambio de arma, interruptor y pulgar originales tras los ensayos. Comparativas en docs/astra/animaciones.md. Los registros de arma usan el visor con catálogo anterior a 0.30, sin GPU de jugador.
- Para A, en 18c9d40 el cambio pierde un modelo durante uno o dos pasos. En ad076e2 la Ripsaw 6 queda a 46,55 mm del punto de activación en el segundo prototipo. En bccc229 los dos armazones de acción simple tienen pivote pero C987-KF 17 no llega bien a la cresta.
- Recomiendo medir discontinuidades respecto a la trayectoria prevista además del desplazamiento absoluto. Para recorrer 437 mm a menos de 2 mm por paso harían falta 3,65 s. Se conserva el límite vigente.

## Inspecciones e invocaciones

981603b añade las segundas inspecciones de precisión y ametralladora. Subfusil revisado sobre fc13495, con 1,66 mm por paso en la segunda inspección. Sobre 6242cc0, el temblor por sí solo supera 2 mm por paso en 19 de 21 gestos. En deadeye la variante corta cumple 1,62 mm pero desaparece la mano. Ver docs/astra/animaciones/serie2/super13.md para las mediciones. Revisadas las 21 invocaciones editables, dos intentos por cada una. Se conservan las originales. Sin cambios en efectos.



Último lote · En spirit y zerog el pico se concentra en la retirada. En shards el cruce original es más claro. Storm baja a 16,97 mm fuera del efecto pero aún supera el límite.
