# E11 — Pulir el menú principal y la pantalla de carga

Base: `encargos/_base_local.md` (local). Rama `sonnet/e11`, worktree `[ruta local quitada]` desde `sonnet/integra-17-12`. Puerto Vite: 5278.

## Objetivo
El usuario quiere que el menú principal y la pantalla de carga se vean pulidos y profesionales, al nivel de un FPS moderno. No ha dicho qué le molesta en concreto.

## Pasos
1. Captura el ANTES con Chrome y GPU, adaptando `[ruta local quitada]` (sin `newGame`: solo carga y menú):
   - pantalla de carga, en varios momentos de la carga;
   - menú principal;
   - un submenú, como Ajustes.
   Guárdalas en `puente/capturas/e11/antes-*.png`.
2. Diagnostica mirando las capturas y escribe una lista de 5 a 8 defectos concretos: jerarquía, tipografía, alineación, espaciado, contraste, fondo, estados hover y foco, barra o progreso de carga, saltos o parpadeos, y textos sin traducir.
3. Corrige por partes, un commit por cada una:
   - fondo y composición;
   - tipografía y jerarquía;
   - botones y sus estados (hover, foco, mando);
   - pantalla de carga: progreso real, consejo o lore, transición suave al menú.
   Mantén el estilo sci-fi del juego. No añadas dependencias ni fuentes externas sin licencia libre. Respeta i18n en es y en.
4. Captura el DESPUÉS con los mismos encuadres y compón `puente/capturas/e11/comparativa.png` con el antes y el después lado a lado. Revísala tú.
5. Ejecuta `npx tsc --noEmit -p .`, los tests de menú, i18n, hud y resumen_css, y los demás relacionados (`--minWorkers=1 --maxWorkers=2`).

## Prohibido
- Tocar la primera persona (gun.ts, anim.*, vmfit, hipframe, arms) y la lógica de juego.
- Merge o push.

## Informe
`puente/informes/E11.md`, de 400 palabras como máximo: defectos encontrados, cambios antes→después, verificado frente a no visto, y capturas.
