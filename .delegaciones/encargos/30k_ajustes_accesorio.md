# 30k — Taller: ajuste fino por accesorio (coder)

Tanda 4 de `.delegaciones/AUDITORIA_GUNSMITH.md` (sección 3, punto 4). Las tandas 1–3 ya están hechas (commits 30h, 30i, 30j).

## Objetivo
Cada accesorio montado o guardado en el banco lleva UN parámetro de ajuste `tune` (de −1 a 1, en pasos de 0,25; 0 = neutro). El ajuste da una ventaja a cambio de una pega. En el taller se regula con un deslizador por ranura, con botón para volver a 0.

## Catálogo (fijo, no inventes más)
Porcentajes sobre la estadística ya calculada del arma. `t` es el ajuste.

| Zona | Nombre ES / EN | Efecto |
|---|---|---|
| optic | Distancia ocular / Eye relief | manejo +6·t %, precisión −4·t % |
| muzzle, normal | Ajuste de boca / Muzzle tune | precisión +6·t %, manejo −5·t % |
| muzzle, choke de escopeta (id que empiece por `acc:esc_`) | Cierre del choke / Choke constriction | alcance +8·t %, daño −4·t % |
| device | Posición / Position | precisión +5·t %, manejo −5·t % |
| light | — | sin ajuste: no hay deslizador |

Las estadísticas son `dano`, `cadencia`, `precision`, `alcance`, `manejo` y `cargador` (`src/weapons/types.ts`).

## Reglas
- **El ajuste es de cada copia, no del tipo de accesorio.** Va en `AccItem` (`src/weapons/accbank.ts`, campo opcional `tune?: number`) y en el accesorio montado en la spec del arma (mira dónde guarda hoy la spec cada zona montada y añade allí `tune`). Desmontar pasa el `tune` al banco y montar lo trae de vuelta.
- **Cálculo:** `computeStats` (`src/weapons/generator.ts`) aplica el ajuste después de los mods del accesorio. Es puro y determinista.
- **Banda de poder:** el arma no puede salir de su banda (`inBand`). Si un valor la sacaría, el deslizador se limita al mayor |t| que cabe; usa una función pura `maxTune(gen, spec, kind)`.
- **Guardado:** `src/game/save.ts` valida `tune` (número, recortado a [−1, 1] y redondeado a 0,25; si falta, 0). Sin migraciones: las partidas viejas cargan con 0.
- **Taller:** `src/game/ui/workshop.ts`. Debajo de la ranura seleccionada, un deslizador con el nombre del ajuste, el valor y las dos estadísticas que cambia, con flecha y color usando las clases `up` y `down` que ya existen. Va con la vista previa y el deshacer actuales: cambiar el ajuste entra en el deshacer LIFO. Navegable con mando (`data-nav`; izquierda y derecha mueven el deslizador). Textos en ES y EN en `src/i18n-menus.ts`.
- **No toques** el balanceo, la respiración, la dispersión de escopetas ni `REAL_PATHS_OFF`. No cambies valores esperados de tests existentes. No hagas commit. No instales nada.

## Tests nuevos (`tests/acctune.test.ts`)
1. Dos copias del mismo accesorio con ajustes distintos dan estadísticas distintas.
2. Desmontar y volver a montar conserva el ajuste.
3. Ningún ajuste saca el arma de la banda (prueba 30 semillas y 3 rarezas con `maxTune`).
4. `save` recorta 3 → 1 y 0,3 → 0,25, y una partida sin `tune` carga con 0.
5. light: sin ajuste.

## Verificación
- `npx tsc --noEmit` limpio.
- `npx vitest run tests/acctune.test.ts tests/accbank.test.ts tests/save.test.ts tests/workshop.test.ts --exclude ".claude/**"`
- Al terminar, escribe `.delegaciones/encargos/30k_INFORME.md`: qué archivos tocaste, el resultado de los tests y lo que no pudiste hacer.
