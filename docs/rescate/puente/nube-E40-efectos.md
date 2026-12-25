# Encargo para Claude en la nube — E40: efectos de arma y legendarias que faltan

Repositorio: `varelacambon15/Project_Procedural` (GitHub). Parte de la rama **`sonnet/integra-20-12`** (versión 0.26.0). Crea tu rama **`claude/e40-efectos`** desde ella. Haz push SOLO de tu rama. Nada de merge ni push a otras ramas, ni pull request a `main`. Responde y escribe commits en español.

## Contexto
Juego FPS «Proving Grounds» (Three.js + TypeScript + Vite; tests con Vitest). Las armas tienen efectos por rareza: A (menores), B (mayores/elementos) y L (firmas legendarias). El motor de efectos está en `src/weapons/effects.ts`. La lista de ideas es `.delegaciones/IDEAS_EFECTOS.md` y el pendiente original, `.delegaciones/LISTA_PENDIENTES.md`, punto 20: «~38 efectos A/B/L nuevos + las 4 legendarias que faltan (Tediore ×3 y cargador creciente)». El usuario pidió además una legendaria que dispara esferas de energía de mucho daño y se sobrecalienta.

## Qué hacer
1. **Auditoría primero (no rehagas nada).** Cruza `IDEAS_EFECTOS.md` con lo que ya existe en `effects.ts` y con `git log --oneline -i --grep="efectos"`. Por ejemplo, «cargador creciente», «cazador de élites», «pulso de salto» y «rebote de cargador» ya entraron en `5ae1d99e`. Escribe una tabla en `docs/e40-auditoria-efectos.md`: hecho / falta / descartado (por qué).
2. **Implementa lo que falte**, por tandas de 4-6 efectos con un commit cada una: primero los F (solo datos) y luego los M. Los D (mecánica nueva que afecta a otros sistemas) solo si caben sin tocar primera persona ni la IA. Cada efecto lleva nombre ES/EN en el sistema i18n (`src/i18n*.ts`), descripción en la ficha y un test en `tests/` que compruebe su número (daño, cadencia, duración, apilado).
3. **Legendarias nuevas:** familia «Tediore» (al recargar se lanza el arma, que explota y se rematerializa; ya existe algo parecido en el «Throwaway»: reutilízalo y no lo dupliques). Mira si faltan las 3 variantes, y añade la legendaria de esferas de energía con sobrecalentamiento. Equilibrio coherente con las tablas actuales: compara DPS con legendarias existentes y anótalo.
4. **No toques:** primera persona (`gun.ts` posición y manos, `anim.ts`, `arms.ts`, `vmfit.ts`, `hipframe.ts`), modelos 3D de armas ni ensamblador. Si un efecto necesita un efecto visual, usa los existentes (`fxpool.ts`, `combatfx.ts`).

## Comprobaciones
- `npx tsc --noEmit -p .` con 0 errores.
- `npx vitest run --exclude tests/effects.test.ts` en verde (puedes lanzar `tests/effects.test.ts` solo si tocas su ámbito).
- `npx vite build` OK.

## Entrega
Push de `claude/e40-efectos` e informe de ≤400 palabras en `docs/e40-informe.md`: commits, efectos añadidos con sus números y tests. Separa lo **verificado** (tests) de lo **no visto en juego**. El Claude local lo revisará e integrará.
