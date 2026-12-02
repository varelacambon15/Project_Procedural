# 79b — Informe (02/12/2026)

Lo hicieron tres agentes por tandas (Kimi, que se saturó; ERNIE flash, que agotó el cupo diario) y lo terminó el director.

## Archivos
- `src/game/furnplace.ts` (nuevo): rejilla de 0,25 m y 15°, huellas (`FOOTPRINT`), zonas fijas (`HALL_BLOCKERS`), `fits`, `pickAt`, `sanitizePlaced`. Muebles de pared: posters, neón, TV, tablón y diana.
- `src/game/furnmode.ts` (nuevo): modo colocación (barra inferior, fantasma verde/rojo, botones táctiles).
- `src/game/hallprops.ts`:
  - Cada mueble de suelo se centra en su grupo; los bancos, el macetero y los drones pasan a ser conjuntos agrupados.
  - `apply(owned, placed)` mueve el grupo, los colisionadores y los puntos de uso.
  - `makeGhost`.
  - Drones, aspiradora y saco funcionan con el grupo desplazado.
- `src/game/save.ts`, `src/game/inventory.ts`: `placed`, sin migración. Una partida antigua deja los muebles de suelo en el almacén.
- `src/game/main.ts`:
  - Pestañas Comprar/Almacén y botón Colocar.
  - Estado `furnmode`, en el que se anda sin arma y se dibuja cada fotograma.
  - `__game.furnMode/startPlacing/openFurniture`.
- `src/game/input.ts`: teclas 1–9 en `Frame.digit`.
- `src/i18n-menus.ts`: textos es/en.
- `tests/furnplace.test.ts` (nuevo).

## Teclas
- **Teclado:** 1–9 eligen. Q y la rueda giran −15°; E gira +15°. Clic coloca. R recoge (vuelve al almacén). F recoge para mover. Esc sale y guarda.
- **Mando:** gatillos giran, A coloca, B sale, X recoge.
- **Táctil:** botones de girar, colocar, recoger y salir.

## Verificado
- `tsc` limpio.
- Pasan furnplace, save, shop y hallbot.
- `save-migration.test.ts` falla en «11 granadas» (sale 12). Es previo y ajeno: no se ha tocado granadas.
- Capturas a 960×470 y 1280×720: muebles colocados, fantasma verde y barra.
- Por script: colocar y luego R deja `placed` vacío.

## Sin probar
- Mando y táctil reales.
- El fantasma en rojo en una captura (`fits` sí está cubierto por tests).
- Que el movimiento de drones y aspiradora con el grupo girado se vea bien durante mucho rato.
