# Armas 3

Base `1c86db1d057b03d01b7cde565b594808182d479e`.

## 01 · Inventario

[Hoja numerada](armas3/hoja.webp) y [clasificación](armas3/piezas.tsv). 0 → 1.507 grupos por función en 407 armas, 124 entradas de kit y 26 mitades de miras. Proyección ortográfica sin acabado. La prioridad aumenta con la proporción de la cara mayor, las normales opuestas, la escasez de triángulos y la desviación respecto al 60 % de ocupación del encuadre ajustado. Es un filtro aproximado. Los primeros nueve son triángulos de mira, no ópticas completas. En las primeras 50 miniaturas destacan la culata 32 con planos abruptos y los cargadores 28, 31, 33 y 34 con laterales lisos. Excluir insertos y geometría auxiliar antes de rehacer piezas. Falta validar en las cuatro vistas del juego. TypeScript limpio y 2 pruebas de geometría en verde.

## 02 · Lomos y empuñaduras

Base e988da18. Semillas 8, 25 (bullpup), 48 y 116. Cadera, apuntado, inspección y vista de montaje aislada, sin interfaz del taller. El lomo liso de la 8 gana seis nervios visibles al apuntar. En VISON descarté el relieve oculto tras la culata. Se ven dos bandas en los laterales superiores y queda libre el centro. En las otras dos, 1 → 3 geometrías por empuñadura según semilla. Se distinguen mejor de cerca y quedan casi tapadas al jugar. Coste adicional de una malla por modelo. TypeScript y cuatro pruebas correctas. [960 antes](armas3/02-antes-960.webp) · [después](armas3/02-despues-960.webp) · [1280 antes](armas3/02-antes-1280.webp) · [después](armas3/02-despues-1280.webp).

## 03 · REV-H y MAGNUM

Base eaa8b214, semillas 1 y 2. Tambores acanalados con seis huecos, borde biselado, marco fijo de extracción y espolón en la zona del martillo. Ejes circulares detectables 1 → 2. El relieve lateral se distingue especialmente en REV-H. La ventana aún parece angular y al apuntar apenas cambia la silueta. Cada tambor sube a 2.024 triángulos desde 1.096 y 892. Ocho pruebas y TypeScript en verde. Sin validación en combate. [960 antes](armas3/ra960.webp) · [después](armas3/rb960.webp) · [1280 antes](armas3/ra1280.webp) · [después](armas3/rb1280.webp).

## 04 · Escopetas

Base d758c659. 0 → 24 perfiles de apoyo medidos fuera del juego (23 culatas de catálogo y una prestada). Placas caladas en MAULER-B. En la vista de montaje la placa rompe el lateral plano y los labios de la cantonera siguen la curva trasera. Al apuntar apenas cambia. Muestreo visual de tres combinaciones (bullpup 2, escopetas 5 y 61). No cubre culatas generadas por código o del kit. TypeScript y cuatro pruebas correctas. [960 antes](armas3/sa960.webp) · [después](armas3/sb960.webp) · [1280 antes](armas3/sa1280.webp) · [después](armas3/sb1280.webp).

## 05 · Cerrojo, palanca y cubierta

Base c6510bba. 0 → 3 conjuntos de herrajes. FV-308 es un nombre generado (precisión 199, TUNDRA-7). El pomo estriado se distingue al apuntar y la prueba confirma que viaja con el cerrojo. ZORRO-12 es escopeta (61), con palanca lateral nueva. Para la cubierta elegí la ametralladora 4. Sus calados se ven mejor en montaje que en primera persona. TypeScript y cinco pruebas correctas. [960 antes](armas3/fa960.webp) · [después](armas3/fb960.webp) · [1280 antes](armas3/fa1280.webp) · [después](armas3/fb1280.webp).

Control adicional del generador en tarea 02 con tres fallos de mezcla y variedad. Reproducidos en 1c86db1d con los mismos valores (0, 84 % y 96,33 %).

## 06 · Culatas

Base 762467be. Tres barras → un marco biselado de dos huecos con carrillera y fijaciones en skeleton (fusiles 19 y 29). Se distingue el apoyo superior y las uniones ya no parecen barras cruzadas. La pieza de kit k-stock-rod-01 ya estaba rehecha en 8e00c8ed. En escopeta 1 se aprecia la cantonera y el lateral trabajado, se conserva. TypeScript y cinco pruebas correctas. [960 antes](armas3/xa960.webp) · [después](armas3/xb960.webp) · [1280 antes](armas3/xa1280.webp) · [después](armas3/xb1280.webp).

## 07 · Veinte cargadores

Base af930421. 0 → 20 cuerpos reconstruidos a partir de secciones del donante. Primeros cargadores verticales completos del inventario, sin tapas ni depósitos horizontales. Filas 28, 31, 33, 34, 82, 83, 86, 98, 107, 114, 116, 120, 121, 125, 128, 131, 132, 135, 142 y 143. Los biseles y nervios rompen las caras vacías, aunque los oscuros siguen perdiendo contraste y el patrón se repite. Comparación aislada. TypeScript y 22 pruebas correctas. [960 antes](armas3/ma960.webp) · [después](armas3/mb960.webp) · [1280 antes](armas3/ma1280.webp) · [después](armas3/mb1280.webp).

## 09 · Arma ligera

Base d689fe2c. El binario de CARRION ya tenía 11.997 índices (3.999 triángulos, cc70469c), sin cambios. En la prueba adicional de MAULER-B común 2, excluir de lejos los relieves de la tarea 04 baja de 4.197 a 3.999. Desaparece el dentado grueso de la cantonera, la forma principal se conserva. TypeScript y nueve pruebas correctas. [960](armas3/l9960.webp) · [1280](armas3/l91280.webp), antes a la izquierda.

## 10 · Retícula dentro del cristal

Validación de 06439fdb en la rama actual. En escopeta 61 el anillo centrado se desplaza respecto al marco al separar la cámara 6 mm y desaparece a 35 mm. Recorte comprobado en las dos resoluciones, sin cambios de catálogo. TypeScript y 19 pruebas correctas. [960](armas3/r10960.webp) · [1280](armas3/r101280.webp).

## 11 · Tubos

Base 16545e7b. Tres de ocho modelos facetados → cero. East, west y lp4mgg33 tienen tubo y lente de 40 segmentos. Las aberturas se ven redondas y la última ya no sobresale de la carcasa. Las siluetas se parecen más y los tres GLB pasan de 211.460 a 451.912 bytes. TypeScript y 11 pruebas correctas. [960 antes](armas3/oa960.webp) · [después](armas3/ob960.webp) · [1280 antes](armas3/oa1280.webp) · [después](armas3/ob1280.webp).

## 08 · Encajes

Base d689fe2c → revisión sobre 0ff8f62a. Barrido acelerado de juntas, 300 armas comunes, semillas 1–37 de ocho tipos y 38 de los cuatro primeros. Siete huecos de más de 2 mm. Al repetir esos casos, 7 → 1. Se ve el tambor de bullpup 10 apoyado y el depósito de escopeta 30 más cerca del cañón. Los accesorios laterales se ajustan por superficie. La caja de ametralladora 30 sigue separada tras probar el asiento vertical y ampliar su recorrido. Los solapes de volumen incluyen encajes internos, sin diagnóstico visual concluyente. Cuatro pruebas y TypeScript correctos. [960 antes](armas3/gapsA960.webp) · [después](armas3/gapsB960.webp) · [1280 antes](armas3/gapsA1280.webp) · [después](armas3/gapsB1280.webp).

## 12 · Cristal

Base 3f03e0bf. Reflejo angular simulado y tinte más transparente. El fondo se distingue mejor, el reflejo es discreto y no reproduce la escena. Three.js en visor aislado, dos resoluciones. Las tres ópticas suman 7 → 6 llamadas y 9.006 → 8.850 triángulos enviados al evitar el doble pase del tercer cristal. Sin medida de tiempo GPU en Android. TypeScript y 17 pruebas correctas. [960 antes](armas3/la960.webp) · [después](armas3/lb960.webp) · [1280 antes](armas3/la1280.webp) · [después](armas3/lb1280.webp).
13. En 200 semillas (97i+13), raíles en el eje 2 → 0 tras abrir un canal sin subir la mira. En aimA/B se aprecia la ranura central en ambos revólveres, muy fina en el primero. Desvío nominal de cámara a 25 m redondeado a 0 mm en ambos pases. Falta validar impactos reales e intersecciones con alzas y cuerpos.

## 14

Base 52733d18. Ventana superficial detectada en las tres muestras. La Stinger abre y retiene bien, en el subfusil apenas se ve y en la V7309 queda parcialmente tapada y persiste un hueco al frente. El casquillo usa el origen nuevo si hay superficie. Prueba de ciclo sintético sin trayectoria de casquillo. TypeScript y seis pruebas correctas. Comparativas 14A/B en armas3 a 960 y 1280.

## 15

Base 2ade36b6. Segunda posición probada, 26 mm por detrás del centro del cargador. Comparación ocultando y mostrando ventana. El FV-308 abre al retirar la manilla, en Ranger es discreto y en E41 queda casi oculto. Expulsión manual a 380 ms, apertura plena de 368 a 416 ms. Sin escucha ni animación de cubierta de cinta. TypeScript y 15 pruebas correctas. Comparativas 15A/B en armas3 a 960 y 1280.

## 16

Base ef1824a7. Mecanismos previos f599870b y 566bb8b8. Se aprecia el retroceso de bomba de JJ-343Z y un cambio de ángulo del martillo MKD. Giro del D40 difícil de distinguir. En armas con tambor móvil el código usa 60° fijos. Sin cambiar geometría. Hojas 16S de ciclo simulado. TypeScript y 22 pruebas correctas, incluido barrido de 3000 escopetas con muestreo de montaje.

## 17

Base 98974b99. La hoja gira hasta 0,16 rad con la señal del índice. En V7309, Sentry y JJ-343Z se ve el retroceso y retorno sin desplazar el guardamonte. Vista aislada del mecanismo. Falta medir contacto con la yema y separar gatillos fundidos en importaciones. TypeScript y 22 pruebas correctas. Comparativas 17A/B en armas3 a 960 y 1280.

## 18

Base 4033322f. Descartado aumentar presión. Ajuste local de dedos con la palma fija. Comparación emparejada en 200 armas, 377 manos resueltas y 1885 dedos, incluidos índices libres. Hueco distal medio 1,023 → 1,004 mm y penetración máxima media por dedo 0,976 → 0,933 mm en el modelo de colisión. Cambian 126 dedos. En fixed18A/B apenas se aprecia en cadera, en el detalle del PRT se cierra ligeramente el anular. Persisten penetraciones y faltan 23 manos, sin comprobar vértice a vértice. TypeScript y 6 pruebas correctas.

## 8 · Reintento

Segundo barrido completo con muestreo rápido, 7 → 1 de 300 con hueco superior a 2 mm. Al ampliar el límite del apoyo vertical seguía flotando la cinta de HV-4184. Ahora encaja 32 mm más arriba. En fit8A/B se ve entrar la cinta en el cajón. Repaso preciso individual de lmg 30, hueco 15,2 → 0 mm y solape redondeado a 0. No he repetido todo el lote tras este último ajuste. TypeScript y dos pruebas correctas.

## 19

Base e5fe3b41. Pulso de extracción e inserción y rebote de cierre en pistas de recarga con cargador y corredera. Duraciones iguales de 1,505 / 2,727 / 2,213 s. En close19 se distingue el desplazamiento del talón al extraer y un retorno corto en el cierre. En primera persona (19A/B) es casi imperceptible. Sin efecto añadido al cerrojo manual de pista propia. TypeScript y 22 pruebas correctas.
