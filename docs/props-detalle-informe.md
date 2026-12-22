# props-detalle — informe

Base: unión local de las ramas ya subidas (`claude/mundo-base` no existe en el remoto).

## Qué cambia

- **Inventario**: 32 objetos del catálogo y 8 tipos de cobertura, ordenados por cara lisa mayor y número de piezas.
- **Los 20 rehechos**: taquilla, expendedora, consola, terminal, bidón, palé con cajas, caja de munición, generador, mesa con silla, tubería con válvula, extintor, planta, foco de obra, litera, barricada, escombros, contenedor, armario de servidores, y las dos coberturas más vistas: la caja y la barrera, con herrajes distintos según el tema.
- **Pintor nuevo** (`props/shapes.ts`): cantos achaflanados y gastados, suciedad junto al suelo y texturas de metal, madera, goma y hormigón. Funde cada objeto por material.
- **Fallo corregido**: los temas oscuros retocaban materiales compartidos por todas las partidas; el atrezo salía gris y sus luces bajaban en cada incursión.

## Números (antes → después)

| Objeto | Triángulos |
|---|---|
| Taquilla | 72 → 752 |
| Consola | 116 → 2.216 |
| Bidón | 592 → 1.120 |
| Generador | 240 → 2.832 |
| Mesa | 260 → 1.946 |
| Tubería | 464 → 2.704 |

Todos por debajo de 3.000; huellas y colisiones, iguales.

Mapa entero, calidad Baja, semilla 11, diez temas: 77-213 mil → 109-295 mil triángulos; mallas, entre −20 y +58 (laboratorio, por las plantas que se mecen); montaje, entre −0,03 y +0,45 s en esta máquina. En Media y Alta, 149-378 mil.

## Verificado

- `tsc` limpio. 15 tests en verde del atrezo, salas y solapes, y 42 de incursión y temas. Tests nuevos en `props-detalle.test.ts`: presupuesto, huella, herrajes ≤5 cm y materiales compartidos.
- Capturas miradas a 960×470 y 1280×720 en `docs/capturas/props-detalle/`.

## No visto en juego

- Fotogramas por segundo en una gráfica real: aquí se dibuja por software.
- Partida jugada a mano. Las capturas salen de cuatro temas; los otros seis solo se han montado y medido.

## A tener en cuenta

- Quedan sencillos y fuera de los 20: papelera, cama plegable, puesto, vagoneta y los pilares de los temas.
- El extintor volcado sobresale de su huella 17 cm (antes, 32).
