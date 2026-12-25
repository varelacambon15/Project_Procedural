# fp-cortas: agarres de pistolas y revólveres (2026-12-19, subagente Claude)

Rama `sonnet/fp-cortas`, creada desde 8ebef276 en el worktree `[ruta local quitada]` (sparse). Sin push ni merge. **Pendiente de integrar.** No he tocado el encuadre de las clases largas.

## Commits
- **`2a717af8` P5: los revólveres ya no tienen la mano por encima.** En las bases rsuper, rmagnum y rheavy-modern, la malla de empuñadura más cercana al ancla era un remate pequeño cuya rodaja salía vacía. Sin sección propia, la mano del gatillo usaba la del apoyo y rodeaba el tambor desde arriba. Ahora se prueban las mallas por orden de distancia (`firstGripSection`). Las armas que ya medían bien no cambian.
  - Puntas de los dedos (altura en el arma): s9 +0,03 → −0,01…−0,05; s10 +0,07 → −0,02…−0,06.
  - Corrige 048, 049, 050, 063, 071, 073, 075 y 079.
  - De rebote arregla el antebrazo derecho horizontal de 064 y 070 (P8) y el izquierdo cruzado de 049, 050, 075 y 079.
- **`3361c308` P6: pistolas con el perfil de apoyo «mag» (cargador delantero).** La izquierda agarraba el cargador 5-11 cm por delante de la derecha y el brazo cruzaba la pantalla. Ahora es un agarre en C con las dos manos juntas, como en las referencias (`normSupport`). Las armas largas no cambian.
  - Mano izquierda, x respecto a la empuñadura: s19 +0,12 → −0,02.
  - Corrige 002, 011, 019 y 039, en cadera y apuntando.
  - Antes probé a forzar la dirección del antebrazo, pero el brazo seguía cruzado en 019 y 039, así que lo descarté.

## Verificado (capturas revisadas)
- Comparativas en `puente\capturas\cortas\`:
  - `p5-comparativa.png`: 078 sale igual, sirve de control;
  - `p6-comparativa.png`: cadera y ADS;
  - `p7p8-base-vs-actual.png`;
  - hoja final de pistolas y revólveres: `hoja-final\HOJA-01..07.png`, 80 capturas sin fallos. 022 y el resto de las que estaban OK siguen igual.
- `tsc` limpio. Tests en verde (13 archivos, 106 tests, con `--minWorkers=1 --maxWorkers=2`): arms, grip, grip89, grip90, grip_support, grip_target, gripclear, grip_cortas (nuevo, 5 tests), vmpose, poses, hipframe, fistsgun y gunplay. No existe ningún test `manoizq`.

## Sin cambios
- **P7 (armas canteadas):** la rotación del soporte es idéntica en 022 (OK) y 026: `rot = [0,05; 0,13; −0,007]`. El efecto viene de la forma o la perspectiva del modelo, no de un giro por base. No he tocado nada.
- **P8:** 013 (pistola con culata) y 074 tienen ya el brazo desde abajo. En 074 la izquierda queda algo alta sobre el armazón (leve).
- **PX-57** (semilla 54, en juego se llama «PX-57CA», base pp-carbine-modern): en cadera se ve bien. En ADS asoman bultos oscuros a la derecha de la empuñadura; no he podido aislar la causa.
- **7037R, EJR-155, WWT62 y 48V:** buscar el nombre entre semillas era demasiado lento con la GPU compartida. No están reproducidas.
- **Quedan mal:**
  - 043 (x-rev-h) y 044 (x-p6-mp412rex): el antebrazo es un bloque que tapa el arma;
  - 040: barra hacia la cámara (P9, fuera de este encargo).

## No visto en juego
Movimiento, disparo, recarga e inspección. Solo he mirado capturas estáticas en cadera y, para P6, también apuntando.
