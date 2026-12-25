# E15 — Armas rotas (según el informe E01)
Rama `sonnet/e15`, worktree `[ruta local quitada]`, desde `sonnet/integra-17-12`. Puerto 5288. Lee `[ruta local quitada]`.
1. **Pistolas ametralladoras** (bases `pp-machine-*`) con un visor de aumentos enorme: limita sus ópticas a punto rojo o reflex en el generador (`legalWith`, accbank o similar). Haz un test que recorra 500 semillas.
2. **PC-10C SD:** caja y cilindro encima. Revisa qué accesorios o dispositivos suben a esa base y si encajan. Corrige la regla, no el arma suelta.
3. **Silenciador que «grita»:** en `sounds.ts:35` cada arma silenciada usa una sola muestra. Escucha no puedes, así que analiza las 27 muestras (duración, pico, energía en agudos; por ejemplo con ffmpeg o un script node) y marca las atípicas. Sácalas del grupo de silenciadas con un test.
4. **Escopetas sin empuñadura** (`noGrip: true`, BORGIA-F y bases procedurales de tambor, caja, doble o semiautomática): propone o añade una empuñadura con piezas del catálogo que ya existan. Si hace falta Blender, deja solo el diagnóstico.
5. **Asa rara** en escopetas y ametralladoras (Boar 410): localiza la pieza y quítala de esas bases si no pinta nada.
## Reglas
- Sigue `_base_local.md` (local), `[ruta local quitada]` y `[ruta local quitada]`.
- Un commit por cambio, con números antes→después.
- Todo lo visual se entrega con capturas de antes y después en `[ruta local quitada]<id>\`, hechas en este equipo con GPU (`[ruta local quitada]`) y MIRADAS por ti.
- tsc y tests relacionados en verde (`--minWorkers=1 --maxWorkers=2`).
- Sin merge ni push. Para tu Vite al acabar (solo tu PID).
- Informe de 400 palabras como máximo en `[ruta local quitada]<ID>.md`, separando lo verificado de lo no visto en juego. Anota una línea en el registro.
