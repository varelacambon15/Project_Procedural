# Animaciones en primera persona

Base `d414ac1e67b6483e6129ec1b4b261df5ac63ecb1`. [Parte](../partes/astra.md). Filas de 16 muestras por acción, sacar, táctica, vacía e inspección. Visor Gun, brazos V2, simulación a 60 Hz. Hojas de 1280×720 recortadas. El salto mide la empuñadura del último paso activo al primero en reposo, con respiración. No certifico cada falange ni la latencia sonora.

## Diagnóstico · ecf4aab

38 armas, 298 secuencias. Ignoro objetos expulsados suspendidos por la altura del suelo en el visor inicial.

1. [Francotirador](animaciones/antes/sniper.webp). El 409 tapa la mano y el [Harrier](animaciones/antes/cerrojo.webp) enseña la palma abierta sobre la manilla. AST-015.
2. [Pistola](animaciones/antes/pistol.webp). Guante sobre la corredera y cierre anticipado. [Campo](animaciones/antes/campo.webp). vmcap omite los primeros 1,2 s de inspección. El visor recoge los 3,8 s.
3. [Bullpup](animaciones/antes/bullpup.webp) 10 y [ametralladora](animaciones/antes/lmg.webp) 1. El antebrazo oculta el encaje.
4. [Revólver](animaciones/antes/revolver.webp). Tambor cerrado al inspeccionar.
5. [Escopeta](animaciones/antes/shotgun.webp). No confirmo la mano sobre los cañones de forma sostenida.
6. [Fusil](animaciones/antes/rifle.webp) y [subfusil](animaciones/antes/smg.webp). Mismo patrón.
7. [Lanzaarpones](animaciones/antes/harpoon.webp). Fuera del sorteo. Saltos de 4,08–9,43 mm. Tres monotiros sin táctica. Lanzador y lanzallamas sin modelos generables.

## 2 · Pistola · 5ec5a16

[Después](animaciones/final/pistol.webp) y [campo](animaciones/final/campo.webp). Veo los dos costados. V7309-RCGP, táctica y vacía intactas (1,348 y 1,510 s). Sacar pasa de 8,30 a 10,66 rad/s de pico. Corredera de 28 mm, cierre al 81,2 % tras encaje al 71 %. Desfase programado de 154 a 0 ms. Salto máximo de 0,82 a 1,26 mm.

## 3 · Revólver · 38f37da

[Después](animaciones/03/revolver.webp). Se ven las recámaras del Gunsmoke 59. Cierre del 84 al 82,4 %. Salto de 0,71 a 0,54 mm. [Pulgar para A](animaciones/martillo/nota.md).

## 4 · Largas · 1387622

[Fusil](animaciones/04/rifle.webp) y [subfusil](animaciones/04/smg.webp). Subida del 60 al 64 y 48,5 %. El guante baja al cargador. Salto de 0,96 a 0,99 mm.

## 5 · Escopetas · af2644d

[Después](animaciones/05/shotgun.webp) · 1,26 → 1,32 mm. En la EX-20 la mano baja al abrir. Probé tubo y caja (Bulldog 1, semilla 5).

## 6 · Francotirador · a8f86b3

[Después](animaciones/06/sniper.webp) · 0,68 → 0,68 mm. Veo el cambio de cargador del Longshot. El guante oculta la manilla al tirar. AST-015 entre disparos sigue pendiente de A.

## 7 · bf4f51d

[Ametralladora](animaciones/07/lmg.webp) y [bullpup](animaciones/07/bullpup.webp). Salto de 0,41/0,50 a 0,93/0,67 mm. En la BL-762 O el cargador sigue parcialmente fuera de cuadro.

## Retorno · 4b0b123

[Manos y cerrojos](animaciones/retorno/nota.md). Longshot, muñeca de 64 a 0 mm a 66 ms del final. Pulgar conectado. Manillas y martillos integrados en las mallas siguen fijos.

## 8 · 91d47df

[Lanzaarpones](animaciones/08/harpoon.webp). Al sacar, 9,43 → 0,62 mm. Lanzador y lanzallamas tienen pistas propias sin validación visual.

## 9 · 9309494

[Pistola](animaciones/09/pistol.webp), [fusil](animaciones/09/rifle.webp) y [escopeta](animaciones/09/shotgun.webp). Dos pulsaciones por arma. Veo el giro inverso, la revisión del guardamanos y el giro del tubo. 48 secuencias, 3,8 s cada una. Máximo de 0,12 mm en ambas variantes.

## 10 · 6f0974f

[Bullpup](animaciones/10/bullpup.webp). Veo el cargador trasero del BL-762 O. Salto máximo de 0,67 a 0,75 mm.

## 11 · 25479d4

[Pulgar y última bala](animaciones/11/nota.md). Seguimiento del pivote cuando está disponible.

## Serie 2 · 01 · Puñetazos

Sobre 5d426b7. [Antes 960×470](animaciones/serie2/ant2960.webp) y [1280×720](animaciones/serie2/ant21280.webp), [después 960×470](animaciones/serie2/des2960.webp) y [1280×720](animaciones/serie2/des21280.webp). Cuatro golpes alternos con más hombro y segundo par en arco. El daño al 28 % coincide con la extensión máxima. Máximo de ambas muñecas entre cuadros consecutivos en guardia a 60 Hz, 0,17 → 0,17 mm. Veo el remate izquierdo más vertical y la manga larga en extensión, sin codo visible. Las dos derechas se distinguen menos que las izquierdas. No comprobé impactos en partida ni rendimiento en GPU. Cambió solo la expectativa autorizada de la mano del tercer golpe.

## Serie 2 · 02 · Carrera con puños

Sobre 0e901b4. Antes [960](animaciones/serie2/runA960.webp) y [1280](animaciones/serie2/runA1280.webp), después [960](animaciones/serie2/runC960.webp) y [1280](animaciones/serie2/runC1280.webp). Doce muestras desde parado, 41 pasos de carrera y 19 de frenada. Máximo de ambas muñecas a 60 Hz en 960×470 de 17,55 a 1,60 mm y en 1280×720 de 21,14 a 1,63 mm. Los antebrazos oscilan en oposición y vuelven en 0,25 s. Los guantes siguen bajos y el gesto es discreto. No veo codos. Sin piernas en el visor no pude contrastar la fase con las pisadas.

## Serie 2 · 03 · Culatazo descartado

[Base](animaciones/serie2/golA1280.webp) 3d21627. Dos intentos en pistola, fusil, escopeta y ametralladora. Máximo de muñeca fuera del golpe de 0,68 a 0,24 mm a 60 Hz en el segundo intento. El fusil desaparecía en el contacto. Revertido, ver AST-017. No probé daño en partida.

## Serie 2 · 04 · Deslizamiento

Sobre 3927724. [Antes 960](animaciones/serie2/deslA960.webp) y [1280](animaciones/serie2/deslA1280.webp), [después 960](animaciones/serie2/deslC960.webp) y [1280](animaciones/serie2/deslC1280.webp). Diez muestras por arma, V7309-RCGP 1, Sentry 24, EX-20 13 y RNHX-34W 87. Inclinación progresiva, apertura parcial del apoyo y menos giro de cámara. Máximo de muñeca relativo a cámara de 11,42 a 1,68 mm por paso a 60 Hz. La postura se ve más estable, pero el guante queda muy oculto en la ametralladora. No certifico cada dedo ni el confort de cámara en una partida.

## Serie 2 · 05 · Muerte

Sobre 9b2e07d. [Antes 960](animaciones/serie2/mA960.webp) y [1280](animaciones/serie2/mA1280.webp), [después 960](animaciones/serie2/mB960.webp) y [1280](animaciones/serie2/mB1280.webp). V7309-RCGP 1, Sentry 24 y EX-20 13. El arma cae mientras las manos se abren y disuelven. Se nota el relevo de esqueletos, sobre todo en la izquierda. Desplazamiento máximo de los pivotes de las manos de muerte de 63,03 a 1,55 mm a 60 Hz. No incluye el cambio de esqueleto. Las tres caídas dieron giros finales de +0,93, +0,54 y −0,93 radianes en 96 pasos. El visor no muestra el fundido HTML ni permite valorar la caída en partida.

### 06 · Inventario descartado · 015eba0

Probé a girar la palma y después a dirigir también el antebrazo. Máximo de muñeca a 60 Hz de 308,39 a 1,59 mm en el segundo prototipo. El reloj sigue oculto, sobre todo con pistola. Conservo el gesto del casco. AST-018. Visor aislado, sin probar el menú HTML. Diez muestras por fila en [base 960](animaciones/serie2/invA960.webp), [intento 960](animaciones/serie2/invC960.webp), [base 1280](animaciones/serie2/invA1280.webp) e [intento 1280](animaciones/serie2/invC1280.webp).

### 07 · Granadas descartadas · 957743c

Visor a 60 Hz. Máximo de muñeca de 558,46 mm en la base, 305,07 en el primer intento y 311,76 en el segundo, siempre con RNHX-34W 87. El lanzamiento alto evita perder la mano por arriba pero la granada flota al entrar. El bajo acerca la granada a la palma pero corta la mano por abajo al armar. AST-019. No llegué a integrar anilla ni salida física. TypeScript y 20 pruebas en verde tras retirar los prototipos. Hojas de diez muestras [base 960](animaciones/serie2/granA960.webp), [alta 960](animaciones/serie2/granB960.webp), [baja 960](animaciones/serie2/granC960.webp), [base 1280](animaciones/serie2/granA1280.webp), [alta 1280](animaciones/serie2/granB1280.webp) y [baja 1280](animaciones/serie2/granC1280.webp).

### 07 · Revisión sobre 15443e0

La mano acompaña la salida inmediata del proyectil sin cargar otro modelo. De pie alterna alto y bajo, agachado sale bajo, independientemente de la granada. No cambia la física. Máximo por paso a 60 Hz de 558,46 a 1,59 mm. El gesto amplio enseñaba el codo en la EX-20 y se descartó. Con el corto no hay esfera flotante, pero el giro queda escondido en la RNHX. Diez muestras por arma, alternando alto y bajo por filas, en [960](animaciones/serie2/tossC960.webp) y [1280](animaciones/serie2/tossC1280.webp), frente a [960 original](animaciones/serie2/granA960.webp) y [1280 original](animaciones/serie2/granA1280.webp). Visor aislado, sin verificar sincronía con el proyectil en partida, recarga simultánea ni todas las combinaciones de agarre.

### 03 · Revisión sobre 9da1498

Giro alrededor de la empuñadura, anticipo, contacto y retorno. Pistola ascendente, revólver oblicuo, subfusil lateral, fusil de culata, bullpup desde abajo, escopeta descendente, precisión con avance previo y ametralladora de empuje. Patada sin arma. Prueba de pistola a 60 Hz, un impacto de 55 en el paso 12 sin gasto de munición. Fuera del golpe de 550 ms, máximo de muñeca de 0,68 a 0,56 mm en las cuatro armas comunes, 0,70 mm redondeando al alza entre las ocho. TypeScript y 20 pruebas en verde.

Diez muestras en [base 960](animaciones/serie2/golA960.webp), [base 1280](animaciones/serie2/golA1280.webp), [revisión 960](animaciones/serie2/golE960.webp) y [revisión 1280](animaciones/serie2/golE1280.webp). [Otras cuatro 960](animaciones/serie2/restoE960.webp) y [1280](animaciones/serie2/restoE1280.webp), con última fila sustituida por [Longshot 960](animaciones/serie2/snipF960.webp) y [1280](animaciones/serie2/snipF1280.webp). El encuadre mejora al volver pero la culata de precisión aún ocupa gran parte del lado izquierdo al entrar. No puedo descartar cruces de dedos entre muestras. Visor aislado con catálogo local anterior a 0.30, también en la revisión 07. Lanzador y lanzallamas tienen recorridos definidos sin validar, fuera de la generación normal.

### 08 · Equipamiento descartado · 426e4e7

Probé cinco gestos y después añadí dirección del antebrazo. De 375,02 a 1,36 mm por paso a 60 Hz. La jeringuilla queda visible y plantar se lee en el fusil. En la ametralladora queda tapada la mano de la torreta y en la escopeta apenas se ve la pinza del dron. No llegué a validar la entrada de la cámara remota. AST-020. Gestos de curación, planta, dron, torreta y coche por filas en [base 960](animaciones/serie2/eq8A960.webp), [base 1280](animaciones/serie2/eq8A1280.webp), [segundo 960](animaciones/serie2/eq8C960.webp) y [segundo 1280](animaciones/serie2/eq8C1280.webp). Visor con catálogo anterior a 0.30. Los tests remotos usan los GLB de la rama.

### 09 · Cambio de arma descartado · 18c9d40

El máximo de muñeca a 60 Hz pasó de 491,87 mm a 562,24 mm manteniendo el modelo saliente y a 43,30 mm interpolando las manos. En el segundo prototipo hubo modelo en todos los pasos, pero los dedos pierden el contacto. Descartados ambos. Para recorrer 437 mm entre agarres a menos de 2 mm por paso harían falta al menos 219 pasos (3,65 s). Mantengo los tiempos de clase originales. AST-021. [Base 960](animaciones/serie2/swA960.webp), [base 1280](animaciones/serie2/swA1280.webp), [segundo 960](animaciones/serie2/swC960.webp), [segundo 1280](animaciones/serie2/swC1280.webp). Diez muestras por fila en visor con catálogo anterior a 0.30. Sin partida real.

### 10 · Salto y caída sobre 3576c29

El arma baja al despegar y comprime según la distancia descendida desde el punto más alto. Rebote menor y retorno. En gun.ts compenso la curva fija de anim.ts (25 mm, 250 ms). Si esa curva cambia habrá que revisar la compensación. Sin cambios en respiración ni pasos. Máximo de muñeca a 60 Hz de 9,41 a 1,41 mm en V7309-RCGP 1, Sentry 24, EX-20 Mk II 13 y RNHX-34W 87. El movimiento de la última es sutil. No aprecio codos ni separación nueva en las muestras. Visor aislado con catálogo anterior a 0.30, sin validar saltos en combate. [Base 960](animaciones/serie2/jumpA960.webp), [base 1280](animaciones/serie2/jumpA1280.webp), [nuevo 960](animaciones/serie2/jumpB960.webp), [nuevo 1280](animaciones/serie2/jumpB1280.webp). Diez muestras por fila. TypeScript y 24 pruebas, cuatro nuevas con caídas a 30, 60 y 120 Hz.

### 11 · Activación de accesorios descartada · ad076e2

Probé selección por montaje y después por proximidad. Muñeca máxima a 60 Hz de 0,93 a 0,75 mm. El haz se enciende y apaga pero la mano apenas cambia. A 100 ms la yema estimada sigue a 46,55 mm del punto supuesto en Ripsaw 57 (6) y a 24,47–27,23 en Kestrel (25). AST-022. Sin ancla real de botón. Otras filas Pipit 742 Mk II (55) y JJ-343Z O Mk II (1). Visor con catálogo anterior a 0.30. [Original 960](animaciones/serie2/devA960.webp), [original 1280](animaciones/serie2/devA1280.webp), [segundo 960](animaciones/serie2/devC960.webp), [segundo 1280](animaciones/serie2/devC1280.webp). Diez muestras por arma. TypeScript y 26 pruebas en verde tras retirar el cambio.

### 12 · Martillos sobre bccc229

La lista de martillos fijos de acción simple queda vacía. En el manifiesto 0.30 solo constan x-p3-rev-45lc y x-p5-magnum con esa acción. Se creó mov_martillo en los dos armazones del visor (catálogo anterior). Event Horizon 2 es el control de última bala. No debe rearmarse. En las otras filas se aprecia el cabeceo, pero la cresta es demasiado pequeña para confirmar contacto a ojo. Invertí el orden de articulaciones y luego amplié la flexión. A 217 ms y 960 px el segundo intento mejora CXGC-4317D 41 de 21,46 a 9,08 mm entre puntos estimados pero C987-KF 17 pasa de 29,64 a 29,86 mm. Máximo de muñeca tras los primeros 100 ms, incluido retorno del retroceso, de 11,78 a 11,76 mm. Conservo la versión previa. TypeScript y 20 pruebas en verde. [Base 960](animaciones/serie2/martA960.webp), [base 1280](animaciones/serie2/martA1280.webp), [intento 960](animaciones/serie2/martC960.webp), [intento 1280](animaciones/serie2/martC1280.webp).

### 13 · Hoja previa sobre a884b3d

[Orden y mediciones](animaciones/serie2/super13.md). Revisadas las 24 invocaciones activas en visor de manos. Primero dash, sentry y shockwave por pérdida de encuadre. Últimas zerog, shards y storm por claridad de silueta. No he evaluado los efectos de combate ni modificado el juego en esta hoja.

### 13 · Dash sobre 29706fe

Subí los dos puños y después reduje la entrada de la izquierda. Se ve mejor el derecho, pero al volver sigue vacío el centro. Fuera de una ventana de ±85 ms del golpe, máximo de muñeca a 60 Hz de 68,95 a 124,18 y 35,46 mm. En el recorrido completo de 93,79 a 73,31 mm. Descartados ambos gestos. AST-024. [Base 960](animaciones/serie2/dash_A960.webp), [base 1280](animaciones/serie2/dash_A1280.webp), [segundo 960](animaciones/serie2/dash_C960.webp) y [segundo 1280](animaciones/serie2/dash_C1280.webp). Diez muestras por arma en visor sin efectos ni cámara de combate. TypeScript y 13 pruebas en verde.

### 14 · Segunda inspección parcial sobre cb5dd84

El francotirador gira para enseñar el cajón y la ametralladora se levanta e inclina hacia la tapa. Se conserva el apoyo. Activé la inspección dos veces por arma. Máximos de muñeca a 60 Hz en la segunda, de 245,96 a 1,48 mm en precisión y de 292,55 a 1,31 mm en ametralladoras. Diez muestras por fila en [base 960](animaciones/serie2/in14A960.webp), [base 1280](animaciones/serie2/in14A1280.webp), [nueva 960](animaciones/serie2/in14C960.webp) y [nueva 1280](animaciones/serie2/in14C1280.webp). Longshot 409, Raven 7 12, RNHX-34W 87 y Longhorn 762-C 1. No veo codo ni desenganche en las muestras. El gesto es discreto y el guardamanos oculta los dedos de la RNHX. Visor con catálogo anterior a 0.30. TypeScript y 26 pruebas en verde. Subfusil pendiente de autorización para cambiar tests/vmvariants.test.ts:17.

### 13 · sentry sobre 981603b

Al elevar la mano derecha se distingue mejor la colocación. La segunda entrada más corta devuelve el guante al borde inferior. Máximo de muñeca a 60 Hz fuera de ±85 ms del efecto, 28.55 → 28.507 → 22.71 mm. Recorrido completo, 60.87 → 36.033 → 22.71 mm. Descartados los dos prototipos del visor. AST-024. Sin cámara ni efectos de combate. Diez muestras por fila (V7309-RCGP 1, Sentry 24, RNHX-34W 87). [Base 960](animaciones/serie2/sentry_A960.webp), [base 1280](animaciones/serie2/sentry_A1280.webp), [primer 960](animaciones/serie2/sentry_B960.webp), [primer 1280](animaciones/serie2/sentry_B1280.webp), [segundo 960](animaciones/serie2/sentry_C960.webp), [segundo 1280](animaciones/serie2/sentry_C1280.webp).

### 13 · shockwave sobre a1bbfa5

La primera variante mantiene los dos puños visibles al golpear. La segunda deja demasiado espacio entre ellos al cargar. Máximo de muñeca a 60 Hz fuera de ±85 ms del efecto, 31.251 → 29.023 → 22.626 mm. Recorrido completo, 113.791 → 61.411 → 22.626 mm. Descartados los dos prototipos del visor. AST-024. Sin cámara ni efectos de combate. Diez muestras por fila (V7309-RCGP 1, Sentry 24, RNHX-34W 87). [Base 960](animaciones/serie2/shockwave_A960.webp), [base 1280](animaciones/serie2/shockwave_A1280.webp), [primer 960](animaciones/serie2/shockwave_B960.webp), [primer 1280](animaciones/serie2/shockwave_B1280.webp), [segundo 960](animaciones/serie2/shockwave_C960.webp), [segundo 1280](animaciones/serie2/shockwave_C1280.webp).

### 13 · torrent sobre 1d5f2a0

Separé el apoyo de la mano emisora. En el primer intento se distinguen bien. En el segundo, el apoyo apenas asoma y se pierde la sensación de sostener el haz. Máximo de muñeca a 60 Hz fuera de ±85 ms del efecto, 34.53 → 29.941 → 23.636 mm. Recorrido completo, 36.031 → 29.941 → 23.636 mm. Descartados los dos prototipos del visor. AST-024. Sin cámara ni efectos de combate. Diez muestras por fila (V7309-RCGP 1, Sentry 24, RNHX-34W 87). [Base 960](animaciones/serie2/torrent_A960.webp), [base 1280](animaciones/serie2/torrent_A1280.webp), [primer 960](animaciones/serie2/torrent_B960.webp), [primer 1280](animaciones/serie2/torrent_B1280.webp), [segundo 960](animaciones/serie2/torrent_C960.webp), [segundo 1280](animaciones/serie2/torrent_C1280.webp).

### 13 · leech sobre 6242cc0

Retrasar la entrada evita la aparición repentina pero concentra el movimiento a 317 ms. Con el recorrido reducido al 1,2 % las manos quedan ocultas y persiste el temblor. Máximo de muñeca a 60 Hz fuera de ±85 ms del efecto, 71.31 → 52.1 → 7.43 mm. Recorrido completo, 71.31 → 52.1 → 7.43 mm. Descartados los dos prototipos del visor. AST-024. Sin cámara ni efectos de combate. Diez muestras por fila (V7309-RCGP 1, Sentry 24, RNHX-34W 87). [Base 960](animaciones/serie2/leech_A960.webp), [base 1280](animaciones/serie2/leech_A1280.webp), [primer 960](animaciones/serie2/leech_B960.webp), [primer 1280](animaciones/serie2/leech_B1280.webp), [segundo 960](animaciones/serie2/leech_C960.webp), [segundo 1280](animaciones/serie2/leech_C1280.webp).

### 13 · deadeye sobre c4592e7

La primera variante conserva el índice visible pero entra tarde. Con la segunda se cumple la distancia y desaparece la mano durante la invocación. Ninguna mejora la original. Máximo de muñeca a 60 Hz fuera de ±85 ms del efecto, 69.799 → 39.202 → 1.623 mm. Recorrido completo, 82.769 → 39.202 → 1.623 mm. Descartados los dos prototipos del visor. AST-024. Sin cámara ni efectos de combate. Diez muestras por fila (V7309-RCGP 1, Sentry 24, RNHX-34W 87). [Base 960](animaciones/serie2/deadeye_A960.webp), [base 1280](animaciones/serie2/deadeye_A1280.webp), [primer 960](animaciones/serie2/deadeye_B960.webp), [primer 1280](animaciones/serie2/deadeye_B1280.webp), [segundo 960](animaciones/serie2/deadeye_C960.webp), [segundo 1280](animaciones/serie2/deadeye_C1280.webp).

### 13 · aegis sobre 7830dd8

Separé los puños al cargar. La primera variante despeja el centro y la segunda corta las muñecas por abajo antes de abrir las palmas. Máximo de muñeca a 60 Hz en todo el gesto, 91,765 → 42,664 → 23,98 mm. Fuera de ±85 ms del efecto, 91,765 → 42,664 → 23,98 mm. Ambos intentos descartados. AST-025. Visor aislado sin efectos de combate, diez muestras por fila con V7309-RCGP 1, Sentry 24 y RNHX-34W 87. TypeScript y 13 pruebas en verde. [Base 960](animaciones/serie2/aegis_A960.webp), [Base 1280](animaciones/serie2/aegis_A1280.webp), [Primer intento 960](animaciones/serie2/aegis_B960.webp), [Primer intento 1280](animaciones/serie2/aegis_B1280.webp), [Segundo intento 960](animaciones/serie2/aegis_C960.webp), [Segundo intento 1280](animaciones/serie2/aegis_C1280.webp).

### 14 · Subfusiles sobre fc13495

Segunda inspección de 3,8 s. Acercamiento e inclinación hacia el cargador sin soltar el guardamanos. El retorno empieza al 62,5 %. Máximo de muñeca a 60 Hz en la segunda inspección de 38,34 a 1,66 mm. La primera variante llegaba a 2,055 mm. En las muestras no veo desenganche ni codos. En el Hellcat la carcasa oculta casi toda la mano. Filas CJ5 Hellcat 220, Ripsaw 57 6, DKEC-1969V Mk II 1 y Buzzer 893 O 53. Diez muestras por fila en [base 960](animaciones/serie2/smgA960.webp), [base 1280](animaciones/serie2/smgA1280.webp), [nueva 960](animaciones/serie2/smgC960.webp) y [nueva 1280](animaciones/serie2/smgC1280.webp). Visor con catálogo anterior a 0.30 sin partida real. Prueba autorizada actualizada, comprobación de reserva con bullpup. TypeScript y 27 pruebas en verde.

### 13 · inferno sobre c4d225e

La primera carga separa la izquierda y conserva un hueco entre las palmas. En la segunda los antebrazos quedan demasiado bajos y parecen cortados. Máximo de muñeca a 60 Hz en todo el gesto, 80,126 → 35,257 → 25,362 mm. Fuera de ±85 ms del efecto, 34,273 → 32,407 → 25,362 mm. Ambos intentos descartados. AST-025. Visor aislado sin efectos de combate, diez muestras por fila con V7309-RCGP 1, Sentry 24 y RNHX-34W 87. TypeScript y 13 pruebas en verde. [Base 960](animaciones/serie2/inferno_A960.webp), [Base 1280](animaciones/serie2/inferno_A1280.webp), [Primer intento 960](animaciones/serie2/inferno_B960.webp), [Primer intento 1280](animaciones/serie2/inferno_B1280.webp), [Segundo intento 960](animaciones/serie2/inferno_C960.webp), [Segundo intento 1280](animaciones/serie2/inferno_C1280.webp).

### 13 · vortex sobre fa2e9ff

Al separar las muñecas se ve el arco entre las manos. El segundo ajuste mantiene la separación pero la mano izquierda desaparece antes de acabar. Máximo de muñeca a 60 Hz en todo el gesto, 44,923 → 39,741 → 31,913 mm. Fuera de ±85 ms del efecto, 44,923 → 39,741 → 31,913 mm. Ambos intentos descartados. AST-025. Visor aislado sin efectos de combate, diez muestras por fila con V7309-RCGP 1, Sentry 24 y RNHX-34W 87. TypeScript y 13 pruebas en verde. [Base 960](animaciones/serie2/vortex_A960.webp), [Base 1280](animaciones/serie2/vortex_A1280.webp), [Primer intento 960](animaciones/serie2/vortex_B960.webp), [Primer intento 1280](animaciones/serie2/vortex_B1280.webp), [Segundo intento 960](animaciones/serie2/vortex_C960.webp), [Segundo intento 1280](animaciones/serie2/vortex_C1280.webp).

### 13 · seekers sobre 2cd0048

La apertura asimétrica distingue las dos manos. Al acortar el recorrido se pierde parte del puño izquierdo durante la carga. Máximo de muñeca a 60 Hz en todo el gesto, 70,104 → 41,441 → 26,257 mm. Fuera de ±85 ms del efecto, 35,67 → 33,02 → 26,257 mm. Ambos intentos descartados. AST-025. Visor aislado sin efectos de combate, diez muestras por fila con V7309-RCGP 1, Sentry 24 y RNHX-34W 87. TypeScript y 13 pruebas en verde. [Base 960](animaciones/serie2/seekers_A960.webp), [Base 1280](animaciones/serie2/seekers_A1280.webp), [Primer intento 960](animaciones/serie2/seekers_B960.webp), [Primer intento 1280](animaciones/serie2/seekers_B1280.webp), [Segundo intento 960](animaciones/serie2/seekers_C960.webp), [Segundo intento 1280](animaciones/serie2/seekers_C1280.webp).

### 13 · dome sobre 440f317

El primer ajuste conserva ambas manos al proyectar la cúpula. El segundo baja la mano de apoyo hasta dejar solo los nudillos. Máximo de muñeca a 60 Hz en todo el gesto, 55,687 → 36,268 → 20,49 mm. Fuera de ±85 ms del efecto, 38,238 → 36,268 → 20,49 mm. Ambos intentos descartados. AST-025. Visor aislado sin efectos de combate, diez muestras por fila con V7309-RCGP 1, Sentry 24 y RNHX-34W 87. TypeScript y 13 pruebas en verde. [Base 960](animaciones/serie2/dome_A960.webp), [Base 1280](animaciones/serie2/dome_A1280.webp), [Primer intento 960](animaciones/serie2/dome_B960.webp), [Primer intento 1280](animaciones/serie2/dome_B1280.webp), [Segundo intento 960](animaciones/serie2/dome_C960.webp), [Segundo intento 1280](animaciones/serie2/dome_C1280.webp).

### 13 · orbital sobre 1a09a14

La derecha conserva la silueta del índice en ambas variantes. Adelantar la izquierda ayuda a ver el apoyo, pero en la segunda apenas se ve la pulsación inicial. Máximo de muñeca a 60 Hz en todo el gesto, 59,523 → 47,967 → 34,821 mm. Fuera de ±85 ms del efecto, 44,784 → 43,387 → 34,821 mm. Ambos intentos descartados. AST-025. Visor aislado sin efectos de combate, diez muestras por fila con V7309-RCGP 1, Sentry 24 y RNHX-34W 87. TypeScript y 13 pruebas en verde. [Base 960](animaciones/serie2/orbital_A960.webp), [Base 1280](animaciones/serie2/orbital_A1280.webp), [Primer intento 960](animaciones/serie2/orbital_B960.webp), [Primer intento 1280](animaciones/serie2/orbital_B1280.webp), [Segundo intento 960](animaciones/serie2/orbital_C960.webp), [Segundo intento 1280](animaciones/serie2/orbital_C1280.webp).

### 13 · overload sobre ef08afc

El pequeño desnivel separa los puños al cargar. La segunda variante pierde parte de los antebrazos justo después de la apertura. Máximo de muñeca a 60 Hz en todo el gesto, 51,03 → 38,874 → 28,638 mm. Fuera de ±85 ms del efecto, 42,712 → 38,874 → 28,638 mm. Ambos intentos descartados. AST-025. Visor aislado sin efectos de combate, diez muestras por fila con V7309-RCGP 1, Sentry 24 y RNHX-34W 87. TypeScript y 13 pruebas en verde. [Base 960](animaciones/serie2/overload_A960.webp), [Base 1280](animaciones/serie2/overload_A1280.webp), [Primer intento 960](animaciones/serie2/overload_B960.webp), [Primer intento 1280](animaciones/serie2/overload_B1280.webp), [Segundo intento 960](animaciones/serie2/overload_C960.webp), [Segundo intento 1280](animaciones/serie2/overload_C1280.webp).

### 13 · stasis sobre ad631d9

Al ampliar el arco se distinguen los dedos enfrentados sin cerrar el centro. La variante corta vuelve a esconder las muñecas al cargar. Máximo de muñeca a 60 Hz en todo el gesto, 49,104 → 35,463 → 28,409 mm. Fuera de ±85 ms del efecto, 37,589 → 35,463 → 28,409 mm. Ambos intentos descartados. AST-025. Visor aislado sin efectos de combate, diez muestras por fila con V7309-RCGP 1, Sentry 24 y RNHX-34W 87. TypeScript y 13 pruebas en verde. [Base 960](animaciones/serie2/stasis_A960.webp), [Base 1280](animaciones/serie2/stasis_A1280.webp), [Primer intento 960](animaciones/serie2/stasis_B960.webp), [Primer intento 1280](animaciones/serie2/stasis_B1280.webp), [Segundo intento 960](animaciones/serie2/stasis_C960.webp), [Segundo intento 1280](animaciones/serie2/stasis_C1280.webp).

### 13 · railgun sobre 19611d6

El arco más centrado reduce el cruce al preparar el disparo. Al acortarlo, la mano de apoyo cae al borde y la figura pierde volumen antes de abrirse. Máximo de muñeca a 60 Hz en todo el gesto, 38,109 → 36,015 → 28,678 mm. Fuera de ±85 ms del efecto, 36,499 → 36,015 → 28,678 mm. Ambos intentos descartados. AST-025. Visor aislado sin efectos de combate, diez muestras por fila con V7309-RCGP 1, Sentry 24 y RNHX-34W 87. TypeScript y 13 pruebas en verde. [Base 960](animaciones/serie2/railgun_A960.webp), [Base 1280](animaciones/serie2/railgun_A1280.webp), [Primer intento 960](animaciones/serie2/railgun_B960.webp), [Primer intento 1280](animaciones/serie2/railgun_B1280.webp), [Segundo intento 960](animaciones/serie2/railgun_C960.webp), [Segundo intento 1280](animaciones/serie2/railgun_C1280.webp).

### 13 · core sobre 92ff441

Separar las manos en altura mantiene un hueco visible al comprimir el núcleo. Al recortar la apertura se pierde la parte inferior de las palmas. Máximo de muñeca a 60 Hz en todo el gesto, 43,958 → 34,683 → 23,768 mm. Fuera de ±85 ms del efecto, 43,958 → 34,683 → 23,768 mm. Ambos intentos descartados. AST-025. Visor aislado sin efectos de combate, diez muestras por fila con V7309-RCGP 1, Sentry 24 y RNHX-34W 87. TypeScript y 13 pruebas en verde. [Base 960](animaciones/serie2/core_A960.webp), [Base 1280](animaciones/serie2/core_A1280.webp), [Primer intento 960](animaciones/serie2/core_B960.webp), [Primer intento 1280](animaciones/serie2/core_B1280.webp), [Segundo intento 960](animaciones/serie2/core_C960.webp), [Segundo intento 1280](animaciones/serie2/core_C1280.webp).

### 13 · spirit sobre 1011a90

La variación de altura rompe la simetría durante la espera. La versión corta mantiene ambas manos visibles pero aún acelera demasiado al retirarlas a los 11 segundos. Máximo de muñeca a 60 Hz en todo el gesto, 37,816 → 25,228 → 19,736 mm. Fuera de ±85 ms del efecto, 24,29 → 24,865 → 19,736 mm. Ambos intentos descartados. AST-025. Visor aislado sin efectos de combate, diez muestras por fila con V7309-RCGP 1, Sentry 24 y RNHX-34W 87. TypeScript y 13 pruebas en verde. [Base 960](animaciones/serie2/spirit_A960.webp), [Base 1280](animaciones/serie2/spirit_A1280.webp), [Primer intento 960](animaciones/serie2/spirit_B960.webp), [Primer intento 1280](animaciones/serie2/spirit_B1280.webp), [Segundo intento 960](animaciones/serie2/spirit_C960.webp), [Segundo intento 1280](animaciones/serie2/spirit_C1280.webp).

### 13 · decoy sobre 0b1f1dd

La palma derecha se distingue durante el barrido. Al subir la izquierda aparece un segundo gesto que distrae del señuelo y al bajarla apenas asoma el guante. Máximo de muñeca a 60 Hz en todo el gesto, 52,92 → 44,65 → 23,005 mm. Fuera de ±85 ms del efecto, 28,17 → 26,419 → 23,005 mm. Ambos intentos descartados. AST-025. Visor aislado sin efectos de combate, diez muestras por fila con V7309-RCGP 1, Sentry 24 y RNHX-34W 87. TypeScript y 13 pruebas en verde. [Base 960](animaciones/serie2/decoy_A960.webp), [Base 1280](animaciones/serie2/decoy_A1280.webp), [Primer intento 960](animaciones/serie2/decoy_B960.webp), [Primer intento 1280](animaciones/serie2/decoy_B1280.webp), [Segundo intento 960](animaciones/serie2/decoy_C960.webp), [Segundo intento 1280](animaciones/serie2/decoy_C1280.webp).

### 13 · zerog sobre 9fe8c70

La primera elevación deja ver las palmas antes y conserva el giro de las muñecas. En la segunda los antebrazos quedan recortados al principio. Máximo de muñeca a 60 Hz en todo el gesto, 45,119 → 36,695 → 28,893 mm. Fuera de ±85 ms del efecto, 38,362 → 36,695 → 28,893 mm. Ambos intentos descartados. AST-025. Visor aislado sin efectos de combate, diez muestras por fila con V7309-RCGP 1, Sentry 24 y RNHX-34W 87. TypeScript y 13 pruebas en verde. [Base 960](animaciones/serie2/zerog_A960.webp), [Base 1280](animaciones/serie2/zerog_A1280.webp), [Primer intento 960](animaciones/serie2/zerog_B960.webp), [Primer intento 1280](animaciones/serie2/zerog_B1280.webp), [Segundo intento 960](animaciones/serie2/zerog_C960.webp), [Segundo intento 1280](animaciones/serie2/zerog_C1280.webp).

### 13 · shards sobre 419383f

Separar los antebrazos en profundidad hace que una mano tape la otra. Se reconoce mejor la cruz de la versión original. Máximo de muñeca a 60 Hz en todo el gesto, 51,683 → 38,229 → 28,253 mm. Fuera de ±85 ms del efecto, 34,61 → 35,426 → 28,253 mm. Ambos intentos descartados. AST-025. Visor aislado sin efectos de combate, diez muestras por fila con V7309-RCGP 1, Sentry 24 y RNHX-34W 87. TypeScript y 13 pruebas en verde. [Base 960](animaciones/serie2/shards_A960.webp), [Base 1280](animaciones/serie2/shards_A1280.webp), [Primer intento 960](animaciones/serie2/shards_B960.webp), [Primer intento 1280](animaciones/serie2/shards_B1280.webp), [Segundo intento 960](animaciones/serie2/shards_C960.webp), [Segundo intento 1280](animaciones/serie2/shards_C1280.webp).

### 13 · storm sobre 21b2104

La derecha conserva altura y la izquierda acompaña mejor la subida. La versión corta reduce el golpe visual al bajar la derecha y el apoyo apenas asoma al final. Máximo de muñeca a 60 Hz en todo el gesto, 63,705 → 44,15 → 23,042 mm. Fuera de ±85 ms del efecto, 27,439 → 21,634 → 16,974 mm. Ambos intentos descartados. AST-025. Visor aislado sin efectos de combate, diez muestras por fila con V7309-RCGP 1, Sentry 24 y RNHX-34W 87. TypeScript y 13 pruebas en verde. [Base 960](animaciones/serie2/storm_A960.webp), [Base 1280](animaciones/serie2/storm_A1280.webp), [Primer intento 960](animaciones/serie2/storm_B960.webp), [Primer intento 1280](animaciones/serie2/storm_B1280.webp), [Segundo intento 960](animaciones/serie2/storm_C960.webp), [Segundo intento 1280](animaciones/serie2/storm_C1280.webp).

### 09 · Cargas fuera de orden · Base 7d365c7d739518dc7667a7880b7b8e93b0750de3

Tras cargar el modelo se comprueba que siga equipado antes de aplicar sus datos. AST-026 pasó de 6/6 fallos a 0/6. En las tres filas el arma permanece visible y apenas se mueve. El zoom solo se comprobó en los datos. Máximo de muñeca a 60 Hz en reposo de 1,22 mm antes y 0,39 mm después, con respiración. Estas cifras no miden el cambio de arma ni demuestran una mejora del movimiento. Visor aislado con catálogo anterior a 0.30, sin partida. AST-021 sigue abierto. TypeScript limpio y 32 pruebas superadas. Hojas de 960×470 [antes](animaciones/serie2/lateA960.webp) y [después](animaciones/serie2/lateB960.webp), 1280×720 [antes](animaciones/serie2/lateA1280.webp) y [después](animaciones/serie2/lateB1280.webp).
