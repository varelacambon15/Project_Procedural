# Encargo 22c — Armaduras: datos de efectos épicos, legendarios y de conjunto (lógica pura + textos + ficha)

Proyecto: `C:\Github\Project_Procedural-ccr-9154dbc6-lqpjb5` (TypeScript + three.js + Vite + Vitest). Rama `opus/campana`.
**NO** hagas commit, **NO** instales nada, **NO** toques `src/game/main.ts`, `src/game/dummies.ts` ni `src/game/world.ts`.
Diseño aprobado: `docs/ARMADURAS_22B_EFECTOS.md` (léelo entero; los nombres y efectos salen de ahí).

## Objetivo
Que cada pieza de armadura **épica** lleve un efecto único de su ranura y cada **legendaria** su efecto legendario fijo,
y que `armorTotals` informe de los efectos activos y del bonus de conjunto. Solo datos, lógica pura, textos y ficha:
los enganches en el juego (daño, salto, etc.) los hace otro encargo.

## Archivos que tocas
- `src/game/armor.ts`
- `tests/armor_effects.test.ts` (nuevo)
- `src/i18n.ts` (textos ES y EN; mira cómo están `ar.perk.*` y `ar.var.*` y sigue el mismo formato en los dos idiomas)
- `src/game/ui/common.ts` (solo la ficha de la pieza: donde hoy se listan las ventajas `ar.perk.*`, añade debajo la
  línea del efecto épico o legendario con su descripción)

## Qué hacer
1. En `armor.ts`:
   - `export type ArmorEpic = "hawkeye" | "neuralSurge" | "ping" | "steady" | "lastStand" | "leech" | "reactivePlate" | "heatsink" | "kickoff" | "hardLanding" | "runGun" | "ghostStep";`
   - `export const ARMOR_EPICS: Record<ArmorSlot, ArmorEpic[]>`: cabeza = hawkeye, neuralSurge, ping, steady;
     torso = lastStand, leech, reactivePlate, heatsink; piernas = kickoff, hardLanding, runGun, ghostStep.
   - `export type ArmorLegendary = "architectCrown" | "reactorHeart" | "zeroStride" | "blackMirror" | "shaftEye" | "titanPistons";`
   - `export const ARMOR_LEGENDARIES: Record<ArmorLegendary, { slot: ArmorSlot; variant: ArmorVariant }>`:
     architectCrown head/light, shaftEye head/standard, reactorHeart torso/heavy, blackMirror torso/standard,
     zeroStride legs/light, titanPistons legs/heavy.
   - `ArmorSpec` gana `epic?: ArmorEpic` y `legendary?: ArmorLegendary` (opcionales: las partidas guardadas viejas no
     los tienen y deben seguir cargando; no hace falta migración).
   - `makeArmor`:
     - rareza `epica` → `epic` al azar de su ranura con el mismo `r()`;
     - rareza `legendaria` → si no se da variante, elige la variante entre las que tienen legendaria en esa ranura y
       pon su `legendary`; si se da una variante sin legendaria en esa ranura, pon un `epic` en su lugar.
     - Añade las llamadas a `r()` **al final** para que las piezas comunes a raras salgan exactamente igual que antes
       con la misma semilla (hay tests que dependen de ello).
   - `ArmorTotals` gana `epics: ArmorEpic[]`, `legendaries: ArmorLegendary[]` y `set: { line: ArmorVariant; count: 2 | 3 } | null`:
     el conjunto cuenta las piezas puestas de rareza épica o legendaria con la misma `variant`; con 2 o 3 piezas
     iguales, `set` las indica (si hay empate no puede haberlo con 3 ranuras; con 2+1, gana la de 2).
   - Constantes de efecto en un solo sitio, exportadas, para afinarlas luego:
     `export const ARMOR_FX = { hawkeyeAim: 1, hawkeyeMark: 4, neuralSurge: 0.15, pingEvery: 8, pingRange: 20, steadyRecoil: 0.2, steadyCalm: 2, lastStandAt: 0.25, lastStandShield: 40, lastStandTime: 3, lastStandCd: 30, leechHeal: 8, reactiveRadius: 5, kickoffSpeed: 0.25, kickoffTime: 2, hardLandingFall: 2, ghostStepDetect: 0.5, crownDecoy: 3, reactorRadius: 8, reactorStun: 2, mirrorChance: 0.15, titanRamDamage: 60 }`
     y `export const ARMOR_SET_FX = { light: { two: { speed: 0.06 }, three: { slideFirstShot: 0.3 } }, standard: { two: { nadeRecharge: 0.10 }, three: { emptyReloadRof: 0.15, time: 3 } }, heavy: { two: { explosiveGuard: 0.20 }, three: { burstGuard: 0.25, threshold: 50, time: 2 } } }`.
   - `armorTotals`: suma el bonus de 2 piezas a lo que ya hay: `speed` del ligero en `perk.speed`, `nadeRecharge` del
     estándar en `perk.nadeRecharge`, `explosiveGuard` del pesado en `perk.explosiveGuard`.
   - Si una pieza puesta tiene `legendary === "titanPistons"`, su `slow` no cuenta en el total.
2. Textos (`src/i18n.ts`, ES y EN):
   - `ar.var.standard` pasa a «Mediana» / «Medium»;
   - `ar.fx.<id>` (nombre) y `ar.fxd.<id>` (descripción de una línea) para los 12 épicos y los 6 legendarios, con los nombres de la tabla del diseño;
   - `ar.set.light|standard|heavy` (nombre del conjunto) y `ar.set2.*`/`ar.set3.*` (texto del bonus).
3. Ficha (`ui/common.ts`): bajo las ventajas, el efecto con su nombre en el color de la rareza y la descripción.
4. Tests `tests/armor_effects.test.ts`:
   - las épicas siempre tienen un `epic` de su ranura;
   - las legendarias sin variante dada tienen la `legendary` de su ranura y la variante correcta;
   - las piezas comunes a raras salen idénticas a antes con la misma semilla (compara contra `makeArmor` con las
     mismas semillas tomando solo los campos viejos);
   - el conjunto da `set` con 2 y 3 piezas y suma la velocidad del ligero;
   - Pistones Titán anula la lentitud;
   - una pieza sin `epic`/`legendary` (guardado viejo) no rompe `armorTotals`.

## Aceptación y verificación
- `npx tsc --noEmit` limpio.
- `npx vitest run tests/armor_effects.test.ts --exclude ".claude/**"` en verde, y los tests existentes que usan
  armaduras sin cambiar valores esperados: busca con `grep -l "armor" tests/*.ts` y pásalos de uno en uno.
- Al acabar, escribe un informe breve en `.delegaciones/encargos/22c_INFORME.md`: qué cambiaste y qué tests pasaste.
