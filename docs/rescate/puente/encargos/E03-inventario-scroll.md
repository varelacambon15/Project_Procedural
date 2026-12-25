# E03 — Bug: el menú de inventario sube y baja solo (rama `sonnet/e03-inventario`)

Nota del usuario (19-12): «El menú se vuelve algo loco cuando acumulas armas y sube y baja solo».
Archivo principal: `src/game/ui/inventory.ts` (y CSS `src/game/menus.css`).
1. Diagnostica la causa REAL leyendo el código (candidatos: `scrollIntoView`/`focus()` en cada refresco, re-render completo que resetea `scrollTop`,
   foco que salta al pasar el ratón, animación de altura, refresco por frame). Cita archivo:línea.
2. Corrige preservando la posición de scroll en los refrescos y sin mover el scroll salvo por acción del usuario (teclado/mando sí puede llevar el foco a la vista).
3. Test que reproduzca el fallo (jsdom/happy-dom si el proyecto lo usa; mira tests existentes de ui) y pase tras el arreglo.
