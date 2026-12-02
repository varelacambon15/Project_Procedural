# 30l — Taller: configuraciones con nombre (coder)

Tanda 5 de `.delegaciones/AUDITORIA_GUNSMITH.md` (sección 3, punto 5). Las tandas 1–4 ya están hechas; la 4 (30k) añadió `tune` por copia (`src/weapons/acctune.ts`, `spec.accTune`, `AccItem.tune`).

## Objetivo
Guardar, listar, aplicar, sobrescribir y borrar **configuraciones con nombre** de un arma desde el taller.

Una configuración guarda:
- la base compatible: el `id` de la base y el tipo de arma;
- el accesorio de cada zona (`optic`, `muzzle`, `device`, `light`) con su `tune`;
- la retícula;
- el acabado (color o pintura).

## Reglas
- **Módulo puro nuevo `src/weapons/loadouts.ts`:**
  - `makeLoadout(name, spec)`;
  - `validateLoadout(raw)`;
  - `planApply(loadout, spec, bank)`, que devuelve el plan sin tocar nada: qué se monta desde el banco y qué falta o no encaja, con su motivo;
  - `applyPlan`, que aplica el plan de forma atómica: o todo o nada.
- **Sin piezas ni créditos gratis:** solo se usan accesorios que ya tiene el jugador. Los que montaba el arma vuelven al banco. Si falta una pieza, el plan lo dice y esa zona se queda como estaba. Nunca se duplican piezas.
- **Límites:** máximo 12 configuraciones en total. Nombre de 1 a 24 caracteres, recortado y escapado al mostrarlo.
- **Inventario y guardado:** las configuraciones viven en `src/game/inventory.ts` (campo `loadouts`). Se guardan en `src/game/save.ts` validadas con `validateLoadout`, y las inválidas se descartan. Sin migraciones: las partidas viejas cargan sin configuraciones.
- **Taller (`src/game/ui/workshop.ts`):** un botón «Configuraciones» abre una lista con las acciones Guardar actual, Aplicar, Sobrescribir y Borrar. Borrar pide confirmación con el diálogo que ya existe. Antes de aplicar se muestra el plan (lo que falta, con su motivo). Aplicar entra en el deshacer: una pulsación de Z o LB lo revierte entero.
- **Controles y textos:** usable con ratón, teclado y mando (`data-nav`). Textos en ES y EN en `src/i18n-menus.ts`.
- **No toques:**
  - el balanceo, la respiración, la dispersión de escopetas ni `REAL_PATHS_OFF`;
  - los valores esperados de tests existentes;
  - `CREDITS.md`.

  No hagas commit. No instales nada.
- **`src/game/main.ts` tiene cambios ajenos sin commitear** (`rangeDummyLos`): no los toques. Si necesitas tocar `main.ts`, que sea lo mínimo.

## Tests nuevos (`tests/loadouts.test.ts`)
1. Una configuración sobrevive a guardar y cargar la partida.
2. Aplicar con todas las piezas en el banco deja el arma igual que al guardarla, con sus `tune`.
3. Si falta una pieza, el plan la marca y aplicar no crea piezas ni cambia los créditos.
4. Aplicar y luego deshacer deja la spec y el banco idénticos a antes.
5. Un nombre con `<script>` se muestra escapado. El límite de 12 se respeta.

## Verificación
- `npx tsc --noEmit` limpio.
- `npx vitest run tests/loadouts.test.ts tests/acctune.test.ts tests/accbank.test.ts tests/save.test.ts tests/workshopflow.test.ts --exclude ".claude/**"`
- Al terminar, escribe `.delegaciones/encargos/30l_INFORME.md`: archivos tocados, tests y lo que no pudiste hacer.
