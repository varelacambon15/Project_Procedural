# Informe 22c — Armaduras: datos de efectos (03/12/2026)

Lo hizo el director: el agente coder (radeon/MiMo-V2.6-Flash) se quedó sin avanzar tras varios reintentos por tiempo de espera y no escribió nada.

## Cambios
- `src/game/armor.ts`:
  - `ArmorEpic` y `ARMOR_EPICS`, con 4 efectos por ranura;
  - `ArmorLegendary` y `ARMOR_LEGENDARIES`;
  - `ARMOR_FX` y `ARMOR_SET_FX`;
  - `epic?` y `legendary?` en `ArmorSpec`;
  - en `makeArmor`, los sorteos de efecto van al final, así que las piezas de común a rara salen idénticas con la misma semilla. Una legendaria sin variante pedida elige una línea con legendaria y reescala sus números;
  - `armorTotals` informa de `epics`, `legendaries` y `set`, y suma el bonus de 2 piezas (velocidad, recarga de granada, resistencia a explosiones). Los Pistones Titán anulan la lentitud.
- `src/i18n.ts`:
  - `ar.var.standard` pasa a «Mediana» / «Medium»;
  - `ar.fx.*` y `ar.fxd.*` para los 18 efectos;
  - `ar.set.*`, `ar.set2.*` y `ar.set3.*`, y `ar.setPieces`.
- `src/game/ui/common.ts`, en la ficha:
  - las legendarias llevan su nombre propio;
  - línea del efecto en el color de la rareza;
  - línea del bonus de su conjunto;
  - los Pistones Titán ya no enseñan «Más lento».
- `tests/armor_effects.test.ts`: 6 tests.

## Verificación
- `npx tsc --noEmit` limpio.
- `armor_effects`, `armor`, `save` e `i18n`: 21 tests en verde.
- Ficha comprobada en el navegador (ES y EN).

## Pendiente (otro encargo)
- Enganches en el juego (`main.ts`): daño, bajas, deslizamiento, doble salto, súper, rebote.
- Efectos visuales y sonoros.
