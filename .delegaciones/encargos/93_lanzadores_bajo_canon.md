# 93 — Lanzadores bajo el cañón (punto 17 de la lista)

Decisión del usuario (02/12/2026): **sí, bajo el cañón**. No son armas enteras: son accesorios de la zona «bajo el cañón» (`device`), **legendarios** y con munición y recarga propias. El `a-launcher` de una pieza sigue fuera del botín.

## Diseño (cerrado por el director)

| id | Nombre ES / EN | Qué hace | Carga | Reserva máxima |
|---|---|---|---|---|
| `acc:ubgl_granada` | Lanzagranadas / Grenade launcher | Granada de 40 mm en parábola que explota al impactar. Reutiliza la explosión de granadas: radio 4 m, daño como la granada de fragmentación × 1,2 | 1 | 6 |
| `acc:ubgl_escopeta` | Escopeta auxiliar / Masterkey | 8 perdigones; reutiliza el disparo de escopeta. Daño por perdigón = 60 % del de una escopeta común del mismo nivel | 4 | 16 |
| `acc:ubgl_plasma` | Lanzabolas / Orb launcher | Bola de plasma lenta (14 m/s) que rebota 2 veces y estalla al tocar a un enemigo o a los 3 s. Daño de área pequeño (2,5 m); solo armas de era scifi o futurista | 3 | 9 |

- **Qué NO es:** el lanzagranadas o lanzallamas como arma propia queda para el futuro; esto es solo el accesorio.
- **Dónde se montan (aclaración del usuario, 02/12):** se equipan en la **ranura Módulo** (zona `light`) y además **ocupan la ranura de bajo el cañón** (`device`). Al equiparlo, `device` queda desactivada: si había empuñadura o bípode, vuelve al banco, y la ranura se ve bloqueada con su motivo hasta quitar el lanzador. Físicamente cuelga bajo el guardamanos. Solo armas largas (fusiles, subfusiles, escopetas y francotiradores); nunca pistolas ni revólveres.
- **Cómo salen:** solo como recompensa legendaria (cofre de jefe, ruleta legendaria) y en la tienda con precio alto (nivel 15+). Sin rarezas, como el resto de accesorios (83c).
- **Uso (corrección del usuario, 02/12):** se activa con el **botón de acción de módulo**, el mismo de la linterna y el láser (acción `light`, que pasa a llamarse «Activar módulo»: teclado T, cruceta arriba en el mando y su botón táctil). No hay acción nueva. Una pulsación alterna entre el arma y el lanzador. Con el lanzador activo, disparar usa el lanzador y recargar recarga el lanzador. Al quedarse sin carga ni reserva, vuelve solo al arma.
- **Al ser un módulo:** no se puede llevar a la vez con linterna, láser ni otro módulo (un solo módulo por arma).
- **Recarga propia:** la mano de apoyo baja al lanzador. Una pose simple de ida y vuelta (regla de «poses simples»), sin recorridos remapeados. El lanzagranadas abre la recámara (`mov_tubo`) y la escopeta auxiliar mueve la corredera (`mov_corredera`).
- **Munición:** la reserva se rellena con las cajas de munición (un 25 % del máximo por caja). Al apuntar con el lanzador activo, una marca de alza sencilla en el HUD (sin retícula nueva de óptica).
- **HUD:** junto a la munición, «LG 1 / 5» cuando el lanzador está activo, o en gris pequeño cuando no.

## 93a — Modelos de Blender (artist-3d)
- Tres piezas de ≤1.500 triángulos con el método de `.delegaciones/blender/equipo/_comun.py` (biseles, tornillería y materiales con carácter, como los accesorios 77a).
- Convención GLB:
  - metros, +X frente, +Y arriba;
  - **origen en la abrazadera** que toca el guardamanos por debajo;
  - malla por pieza, Principled, sin texturas, luces ni cámaras.
- Pivotes:
  - lanzagranadas: `mov_tubo`, que gira hacia abajo 35° desde la bisagra trasera;
  - escopeta auxiliar: `mov_corredera`, que se desplaza 6 cm hacia atrás;
  - lanzabolas: núcleo emisivo cian `mov_nucleo`.
- Salida: `.delegaciones/blender/accesorios/ubgl_*.py` → `assets/weapons/misc/acc/ubgl_*.glb`, más un render de 640×320 de cada uno y la hoja `_hoja_ubgl.png`.
- No toques código ni `CREDITS.md`. No hagas commit. Blender de uno en uno.

## 93b — Integración (coder, después del 30k)
- **Datos:** los tres en `src/weapons/accessories.ts` con `glb`, `kind: "light" (módulo) y bloqueo de `device`` y `legendary: true`. Montaje en `accbank.ts` / `modules.ts`: al montarlo, devuelve al banco la pieza de `device` y deja esa ranura bloqueada; al quitarlo, se desbloquea.
- **Lógica pura de munición y recarga:** en un módulo nuevo `src/game/ubgl.ts`.
- **Integración en el juego:** disparo, alternancia y recarga en `gun.ts` y `main.ts`; la alternancia va en la acción `light` existente (sin tecla nueva) .
- **Guardado:** la reserva se guarda por arma. Sin migraciones.
- **Textos:** ES y EN.
- **Tests nuevos:** montaje solo en armas largas; munición, recarga y vuelta sola al arma; guardado.
- **Verificación:** `npx tsc --noEmit` limpio y capturas en primera persona a 960×470 y 1280×720 con 3 armas reales.
