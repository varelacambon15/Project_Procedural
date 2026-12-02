# Hall: diagnóstico y propuesta (encargo 80a, 02/12/2026)

Capturas del hall actual en `docs/capturas/hall_80a/` (6 puntos, 960×470 y 1280×720; hoja: `hoja_actual.jpg`).

## Lo que se ve mal hoy
1. **Nave enorme y vacía.** 48 × 28 m y 7,5 m de alto, y casi todo es suelo liso. Lo interactivo ocupa una franja pegada a las paredes y el centro no tiene nada.
2. **Puntos sueltos y pequeños.** El armero es un cuadrado negro en una pared de 28 m. La terminal de mobiliario se pierde en una esquina. La tienda de armas está a un lado y el taller al otro, aunque los dos van de armas.
3. **Paredes y suelo sin detalle.** Paneles blancos repetidos y rejillas, sin suciedad, desgaste, señalética de suelo ni cableado. El conjunto queda «limpio de maqueta».
4. **Luz plana.** Todo tiene el mismo blanco y no hay zonas con identidad ni contraste.
5. **La IA es una pantalla de pared con una cara de emoji.** Lo aprobado es otra cosa: un holograma sobre una plataforma que aparece al acercarte, con voz calmada en inglés nativo. Hoy usa la voz sintética del navegador.
6. **Sin salida ni ascensor.** Las incursiones salen de la sala de mando. Lo que no se ve es el «modo ascensor» (encargo 81).

## Distribución propuesta (un piso; planta vista desde arriba, la entrada abajo)

```
 z=28  ┌──────────── [ CAMPO DE TIRO ] ───────────┐
       │  ARMERÍA          CONTRATOS    IA HOLO ──┼──► SALA DE MANDO
       │  armero+taller    (junto al    plataforma│    (puerta x=24, z 16–20)
       │  tienda de armas   tiro)       ante la   │
       │  (pared x=-24)                 puerta    │
       │ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─│
       │   ZONA DECORABLE CENTRAL (suelo libre,   │
       │   rejilla de 0,25 m para el modo colocar)│
       │ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─│
       │  ALMACÉN           ENTRADA     SALÓN     │
       │  taquillas         (aparición) mobiliario│
 z=0   └──────────────────────────────────────────┘
      x=-24                                     x=24
```

- **Armería (izquierda, fondo):** armero, taller y tienda de armas/equipo juntos, en un mostrador con pared de herramientas. Se recorre en tres pasos.
- **Contratos junto al campo de tiro:** son el «antes de salir». Lo último antes del tiro o de la sala de mando.
- **IA holograma (derecha, fondo):** en una plataforma delante de la puerta de la sala de mando, como recepcionista. Aparece al acercarte a unos 5 m.
- **Salón (derecha, delante):** terminal de mobiliario, radio, TV y zona de estar. Es donde se nota lo que compras.
- **Almacén (izquierda, delante):** taquillas junto a la entrada.
- **Centro libre y decorable** para el modo colocación del 79, con el suelo plano.
- **Dos pisos:** no lo propongo de momento. Duplica colisiones y navegación (drones, aspiradora, asistente) y la nave ya sobra de grande. Si quieres más vida, la alternativa es una **pasarela a media altura** que sea solo decorado: sin subir a ella, con barandilla, tuberías y focos.

## Tres ambientes (mismo plano; elige uno)
- **A. Hangar militar usado.** Hormigón gris con manchas, bandas amarillas y negras en el suelo, bandejas de cable en el techo, contenedores y focos de obra (emisivos). Encaja con los soldados y las armas.
- **B. Base sci-fi limpia, mejorada.** La de ahora con más paneles con relieve, tiras emisivas por zona (un color por área), cristal y suelo pulido con marcas. Es el cambio más corto.
- **C. Búnker subterráneo.** Hormigón oscuro, roca vista en la parte alta, lámparas cálidas y conductos. Es el más atmosférico y contrasta con las misiones.

Recomiendo el **A**. Es el que más pega con el estilo «Blender de calidad» que te gustó y el que mejor esconde la repetición con desgaste y suciedad.

## Decisión (02/12/2026)
El usuario eligió **«hangar militar futurista usado»**: el A con toques del B (tiras emisivas finas, paneles lisos con juntas, pantallitas). La distribución por zonas se mantiene tal cual.

## Plan
1. **80b:** kit modular en Blender (paneles, suelo con juntas, columnas, vigas, bandejas de cable, señalética, desgaste), con ≤3.000 triángulos por pieza y sin luces reales.
2. **80c:** montar la distribución y mover los puntos. Medir fps antes y después.
3. **79:** almacén y modo colocación (rejilla de 0,25 m y 15°, verde/rojo), modelos de radio, TV y MP3, reproductores, y la IA holograma con voz grabada.

## Relleno aprobado (02/12/2026, el usuario: «me parece perfecto todo»)
Lo opcional se desbloquea **comprándolo** en la terminal de mobiliario (entra en `FURNITURE` con precio y nivel). La base (paredes, suelo y señalética por zonas) no se compra.
1. **Armería con vida:** pared de herramientas, banco con piezas sueltas y dron de carga entre almacén y armería. El dron se compra.
2. **Pieza central:** NO es una nave. Es la **simulación al estilo Coded Arms** (la gran inspiración): núcleo de datos o cápsulas de conexión a la simulación, con rejillas, fallos digitales y proyección de la siguiente misión. La base es fija; las mejoras se compran.
3. **Pasarela a media altura** decorativa, con barandilla, tuberías y focos. Se compra.
4. **Señalética de suelo** por zonas: amarillo armería, cian sala de mando y naranja campo de tiro. Es base.
5. **Trofeos de jefes** de Into the ProcNet: se ganan, no se compran; aparecen al derrotar a cada jefe.
6. **Ambiente:** zumbido, ventiladores, megafonía lejana y pantallitas con datos de tu partida. Base, más pantallas comprables.
7. **Zona social:** mesa de cartas o futbolín, sofás junto a la cafetera y ventana falsa con cielo animado de la simulación. Se compra.
