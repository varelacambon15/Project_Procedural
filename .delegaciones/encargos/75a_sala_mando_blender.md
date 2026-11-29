# 75a — Sala de mando: modelos de Blender (artist-3d)

Contexto: la «sala B / sala de mando» (`src/game/world.ts` líneas ~475-547) es donde se elige el modo (Incursión,
Supervivencia, Defensa, Into the ProcNet). Hoy todo son cajas de Three.js («de juguete»). El usuario quiere esa sala
más detallada y mejor organizada; regla: TODO con modelo de Blender en lo posible y con detalle decente.

Método: el de `.delegaciones/blender/equipo/_comun.py` y `.delegaciones/blender/escenarios/*.py` (biseles,
paneles, tornillería, cables, materiales Principled con carácter, emisión real en pantallas/franjas). Un guion por
modelo en `.delegaciones/blender/sala_mando/`, salida GLB en `assets/sala/`, render de revisión PNG 640×320 fondo
transparente junto a cada GLB.

## Modelos (≤3.000 triángulos cada uno, props)
1. `puesto_modo.glb` — puesto de elección de modo: pedestal con zócalo y rejillas, consola inclinada con teclado,
   2 pantallas (una grande central + una lateral pequeña), copete para rótulo, pasacables al suelo. Las pantallas
   son mallas separadas `pantalla_principal` y `pantalla_lateral` (UV 0-1 limpias: el juego les pone textura);
   franja emisiva separada `franja_color` (blanco: el juego la tiñe por modo). ~1,8 m de ancho, 2,3 m de alto.
2. `banco_consolas.glb` — banco de consolas de pared de 4,4 m: módulos con 3 pantallas (`pantalla_0..2`),
   palancas, rejillas, luces de estado (emisión pequeña), cajones de cables.
3. `mesa_holo.glb` — mesa holográfica: estrado circular de 2 escalones (r≈6 m), mesa central con emisor,
   barandilla parcial con hueco de acceso, anillos emisivos separados `anillo_*`. ≤3.000.
4. `columna_sala.glb` — columna con revestimiento, franjas de luz (`franja_*` emisivas) y conductos.

Convención GLB del proyecto: metros, +X frente, +Y arriba, origen en el suelo, malla por pieza, Principled, sin
texturas, luces ni cámaras. Paleta: gris pizarra/acero oscuro, acentos cian `#7fe6ff`; el color por modo lo pone el
juego.

## Verificación
- Imprime triángulos por GLB (≤3.000) con `.delegaciones/blender/escenarios/revisar_glb.py` o equivalente.
- Mira TÚ cada render y descríbelo con honestidad en el informe (proporciones, si se lee como consola real).
- Hoja `assets/sala/_hoja.png` con los 4 renders.
- No toques código del juego. No commit. Uno detrás de otro, Blender de uno en uno.
