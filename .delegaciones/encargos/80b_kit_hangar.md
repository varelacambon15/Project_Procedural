# 80b — Kit modular del hall: «hangar militar futurista usado» (lote 1 de 2)

Decisión del usuario (02/12/2026): ambiente **hangar militar futurista usado**. Es decir, hormigón y acero con
desgaste, bandas de seguridad amarillas y negras, y bandejas de cable, MÁS toques futuristas: tiras emisivas
finas (cian frío y ámbar), paneles lisos con juntas limpias y pequeñas pantallas emisivas. Nada de plástico ni de
juguete: el usuario dijo que el estilo antiguo era «muy pobre, de plastilina».

## Objetivo
Seis piezas GLB en Blender para revestir el hall (48 × 28 m, 7,5 m de alto). Se repiten por instancias, así que
tienen que encajar bien en módulos de 4 m.

## Referencia de calidad y método (OBLIGATORIO leerlo antes)
- `.delegaciones/blender/sala_mando/columna_sala.py` y `banco_consolas.py`: mismo estilo de script, mismas
  utilidades y mismo flujo de exportación y foto. Copia su estructura.
- `.delegaciones/blender/equipo/_comun.py`: `caja`, `cil`, `tubo`, `acabar` (biseles), `mat`, `exportar_glb`, `foto`.
- Convención GLB del proyecto: metros; +X frente (la cara visible del panel mira a +X); +Y arriba; origen en el suelo;
  una malla por pieza; materiales Principled; sin texturas, luces ni cámaras. Emisivos con `mat(..., emit=..., fuerza=...)`.
- ≤ 3.000 triángulos por pieza (`triangulos()`); los biseles, pocos segmentos.

## Paleta
- Hormigón gris medio `#6b6e70`, rugoso 0,9.
- Acero pintado gris pizarra `#4b5462`, rugoso 0,55, metal 0,3.
- Acero desnudo `#8a8f94`, metal 0,8.
- Amarillo de seguridad `#c9a227` con negro `#1d1f21`.
- Emisivo cian `#5fd7ff` y emisivo ámbar `#ffb347`, con fuerza moderada: son tiras finas, no paneles enteros.
- Desgaste: caras con un gris algo distinto (manchas, bordes rozados) como piezas o caras aparte. No uses texturas.

## Piezas (carpeta de salida `assets/hall/`, script por pieza en `.delegaciones/blender/hall/`)
1. `pared_modulo.glb`: módulo de pared de 4,0 m de ancho × 7,5 m de alto × 0,35 m de fondo.
   - Zócalo de hormigón de 1,2 m con banda de seguridad.
   - Paneles de acero en dos alturas, con juntas y tornillería sugerida.
   - Una tira emisiva cian horizontal fina a 2,6 m.
   - Una bandeja de cable con 3–4 cables (tubos) a 5,5 m.
   - Un conducto vertical en un lateral.
   - Los bordes izquierdo y derecho tienen que casar al repetirse.
2. `pared_modulo_b.glb`: la misma medida, en variante. Una rejilla de ventilación grande, una pantallita emisiva
   ámbar y un armario eléctrico. Sirve para romper la repetición.
3. `pilar_hangar.glb`: pilar de acero en H de 0,6 × 0,6 × 7,5 m.
   - Placa base atornillada.
   - Esquinas con banda amarilla y negra hasta 1,5 m.
   - Tira emisiva vertical fina en una cara.
4. `viga_techo.glb`: cercha de 4,0 m de largo (eje X) y 0,8 m de canto, con bandeja de cables colgada y un foco
   emisivo rectangular. El origen va en el punto de cuelgue superior (aquí la excepción: origen arriba, documentado).
5. `suelo_modulo.glb`: placa de 4 × 4 m y 0,05 m de grosor.
   - Losas de hormigón con juntas.
   - En un borde, franja de seguridad amarilla y negra (se puede girar al montar).
   - Una tapa de registro metálica.
   - Manchas de aceite como caras más oscuras.
6. `contenedor_carga.glb`: caja de carga militar de 2,0 × 1,2 × 1,2 m.
   - Acero pintado con nervios.
   - Esquinas reforzadas.
   - Plantilla de número.
   - Asas.
   - Una tira emisiva de estado diminuta.

## Prohibido
- No toques nada fuera de `.delegaciones/blender/hall/` y `assets/hall/`.
- No toques código del juego, ni `git commit`, ni instales nada.
- Sin luces reales.

## Criterio de aceptación
- Los 6 GLB existen en `assets/hall/`, cada uno con ≤ 3.000 triángulos (imprime la cuenta).
- `_verificar_glb.py` (o la misma comprobación que usan los scripts de la sala) pasa sin errores.
- Hay una foto PNG por pieza junto a su GLB y una hoja `assets/hall/_hoja.png`. Para la pared, pon dos módulos
  `pared_modulo` lado a lado y uno `pared_modulo_b`, de modo que se vea si casan.
- Mira tú mismo la hoja y describe con honestidad qué se ve bien y qué no.

## Ejecución
`"C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --python .delegaciones/blender/hall/<pieza>.py`. Al final, escribe un informe corto en
`.delegaciones/blender/hall/INFORME_80b.md`: triángulos por pieza, problemas, y qué se ve en la hoja.
