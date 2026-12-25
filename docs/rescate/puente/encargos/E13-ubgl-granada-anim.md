# E13 — Animaciones: lanzagranadas bajo cañón y lanzamiento de granada
Rama `sonnet/e13`, worktree `[ruta local quitada]`, desde `sonnet/fpreg-claude-17-12` (8ebef276). Puerto 5286.
**Es primera persona:** cambios pequeños y SOLO en el código de estas animaciones. No toques el encuadre de cadera, los agarres de disparo normal ni `anim.json` frame.
1. **Lanzagranadas bajo cañón:** al usarlo o recargarlo, la mano izquierda debe ir a SU gatillo o tubo, abrirlo, meter el proyectil y cerrar. Busca `ubgl` en `gun.ts`, `anim.ts` y `ubgl.ts`. Capturas fotograma a fotograma: 6 instantes.
2. **Granada:** la animación actual es fea y siempre muestra la misma granada. Queremos que SOLO se vea la mano lanzando (sin el arma, o con el arma bajada) y el modelo de la granada que esté equipada. Capturas de 6 instantes con 3 tipos de granada.
## Reglas
- Sigue `_base_local.md` (local), `[ruta local quitada]` y `[ruta local quitada]`.
- Un commit por cambio, con números antes→después.
- Todo lo visual se entrega con capturas de antes y después en `[ruta local quitada]<id>\`, hechas en este equipo con GPU (`[ruta local quitada]`) y MIRADAS por ti.
- tsc y tests relacionados en verde (`--minWorkers=1 --maxWorkers=2`).
- Sin merge ni push. Para tu Vite al acabar (solo tu PID).
- Informe de 400 palabras como máximo en `[ruta local quitada]<ID>.md`, separando lo verificado de lo no visto en juego. Anota una línea en el registro.
