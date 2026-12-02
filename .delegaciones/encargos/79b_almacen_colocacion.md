# 79b — Mobiliario del hall: almacén y modo colocación libre

Repo TypeScript + Three.js r160 (Vite). Juego FPS; el «hall» es la base del jugador (x ∈ [-24, 24], z ∈ [0, 28],
`src/game/world.ts:64`). Textos de juego siempre en español e inglés (`src/i18n.ts`).

## Objetivo
Hoy los muebles comprados aparecen en posiciones fijas. Hay que conseguir:
- Lo comprado va a un **almacén**.
- Desde la terminal de mobiliario, un botón **«Colocar»** abre un **modo colocación libre**: un fantasma que sigue la
  mirada, con rejilla, giro, verde/rojo, colocar, recoger y mover.

## Lo que existe (léelo primero)
- `src/game/hallprops.ts`:
  - `FURNITURE` (líneas ~22–30), `FurnId` (18–19).
  - Cada mueble se construye en una posición fija (por ejemplo, radio en `hallprops.ts:141`, tv en 277, arcade en 323).
  - `apply(owned)` (224–235) solo añade o quita el grupo de cada mueble, sus colisionadores y sus «shootables».
  - El armero (`rack`) y la tienda (`shop`) están siempre puestos y NO se mueven.
- Tienda de muebles: estado de UI `"furniture"` en `src/game/main.ts:632-658`; compra en 654 (`inv.furniture.push`
  y `hallProps.apply`).
- Guardado:
  - `src/game/save.ts:35` (`furniture?: string[]`), saneado en 167.
  - Campo del inventario en `src/game/inventory.ts:25`.
  - Se escribe en `main.ts:712` y se carga en 732.

## Qué hacer
1. **Módulo puro nuevo `src/game/furnplace.ts`** (sin Three.js de escena; solo matemáticas, para poder probarlo):
   - `snap(x, z, rotDeg)`: rejilla de 0,25 m y giros de 15°.
   - `fits(item, pose, placed, blockers, bounds)`. Huella rectangular por mueble (tabla `FOOTPRINT` con medidas
     razonables de cada id). No puede solapar con otros colocados ni con `blockers` (rectángulos fijos: terminales,
     armero, tienda, puertas y pasillos de puertas). Tiene que quedar dentro de los límites del hall, con 0,3 m de
     margen a las paredes.
   - `pickAt(x, z, placed)`: devuelve el mueble colocado bajo ese punto.
   - Qué muebles son **de suelo** (colocables) y cuáles **de pared** (`posters`, `neon`, `tv`, `board`): los de
     pared siguen en su sitio fijo y no entran en el modo colocación; se ponen solos al comprarlos, como ahora.
2. **Guardado.** Añade `placed?: { id: string; x: number; z: number; rot: number }[]` en `save.ts` y en el
   inventario, saneado igual que `furniture`.
   - Un mueble de suelo comprado y sin entrada en `placed` está en el almacén.
   - **SIN migración** (las partidas son desechables). Una partida antigua sin `placed` deja sus muebles de suelo en
     el almacén.
3. **`hallprops.ts`.** Los muebles de suelo se colocan en (x, z, rot) desde `placed`, moviendo su grupo, sus
   colisionadores y sus «shootables» juntos. Los que están en el almacén no se muestran. Mantén lo que ya hacen
   todos los muebles (bebida, dardos, recreativa, drones, aspiradora, avisos del asistente). Sin luces reales nuevas.
4. **Terminal de mobiliario.** Dos pestañas, **Comprar** (lo de ahora) y **Almacén** (lista de comprados sin colocar,
   con número), y un botón **Colocar** que cierra el menú y entra en el modo colocación.
5. **Modo colocación** (`src/game/furnmode.ts` o dentro de `hallprops.ts`, como encaje mejor):
   - Barra inferior con los muebles del almacén; teclas 1–9 o rueda para elegir.
   - Fantasma semitransparente del mueble elegido donde el rayo de la mirada toca el suelo (máximo 8 m), ajustado a
     la rejilla. Q/E giran 15°.
   - Verde si `fits` y rojo si no.
   - Clic izquierdo o E coloca. R, mirando a un mueble ya puesto, lo recoge (vuelve al almacén). Con F lo coges para
     moverlo.
   - Esc sale. El jugador puede andar mientras tanto, pero no dispara.
   - Mando: gatillos para girar, A coloca, B sale, X recoge. Táctil: botones en pantalla para girar, colocar, recoger
     y salir.
   - Guarda la partida al salir.
6. **Textos** en `src/i18n.ts` (es/en): pestañas, botones, ayudas de teclas, «Almacén vacío», «No cabe aquí».

## Tests (nuevo `tests/furnplace.test.ts`)
- Rejilla y giro.
- Cabe y no cabe, por solape, por un blocker o por salir de los límites.
- `pickAt`.
- Ida y vuelta del guardado de `placed`, saneando entradas inválidas (id desconocido, NaN, fuera de límites).

## Restricciones
- No toques armas, brazos, `gun.ts`, `arms.ts`, física (`physworld.ts`), `CREDITS.md`.
- No cambies valores esperados de tests existentes.
- Sin dependencias nuevas y sin `git commit`.

## Verificación
- `npx tsc --noEmit` limpio.
- `npx vitest run tests/furnplace.test.ts tests/save.test.ts tests/shop.test.ts --exclude ".claude/**"`.
- Al terminar, escribe `.delegaciones/encargos/79b_INFORME.md` con:
  - archivos tocados,
  - qué hace cada tecla,
  - qué no has podido probar.
