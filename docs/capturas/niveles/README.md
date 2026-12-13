# Mapas en planta del generador de niveles (encargo «no todo el mismo pasillo»)

`antes.png` y `despues.png` son hojas 3×2 con el mismo conjunto de semillas y temas; `antes_sN.png` / `despues_sN.png`
son cada mapa por separado, a más tamaño. Se generan con `npx vite-node tools/niveles/capturas.ts` (el «antes» usa la
copia congelada `tools/niveles/raidgen_antes.ts`, el generador anterior al encargo).

Segunda pasada (punto 31, 13/12): plantas octogonales, anillos con centro cerrado y salas de dos niveles con balcón,
pasillos en codo y más circuitos. Las cifras antes/después (rectangulares, bucles y formas) salen de
`npx vite-node tools/niveles/compare.ts`, que compara `src/game/raidgen.ts` con la copia congelada en HEAD
`tools/niveles/raidgen_head.ts`; el detalle por semilla, con `npx vite-node tools/niveles/metricas.ts 20`.

| Semilla | Tema      |
|---------|-----------|
| 1       | arena     |
| 4       | biolab    |
| 6       | labyrinth |
| 8       | datacore  |
| 10      | reactor   |
| 12      | skyline   |

Todas con 6 salas y dificultad 2.

## Leyenda

- Fondo de la celda: sala (verde oliva = entrada, granate = jefe, ocre = botín).
- Gris azulado entre salas: pasillos (ancho real, el del generador).
- Puntos blancos: pilares (en las naves, las dos columnatas).
- Cajas amarillas: cajas / pilas de almacén (estilo `depot`).
- Barras violetas: filas de servidores (`racks`).
- Barras turquesa: barreras bajas (`barrier`; en los atrios, los parapetos de los balcones).
- Rectángulos naranjas: bloques macizos (`block`: edificios de la plaza, puente e isla del foso).
- Rojo: foso de energía (`hazard`).
- Azul claro: losas elevadas (`platform`, `deck`).
- Azul oscuro: escalones de 0,4 m (`step`).
- Verde brillante: impulsores (`pad`).
- Gris claro al borde de la sala: recortes de planta L/T/U/cruz (`notch`).
- Gris oscuro: muros interiores (`wall`).
