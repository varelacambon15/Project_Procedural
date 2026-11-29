# Encargo 70 — Ragdolls raros y que atraviesan el suelo (nota del usuario, 29/11)

Repo `C:\Github\Project_Procedural-ccr-9154dbc6-lqpjb5`, rama `opus/campana` (hay cambios sin commit de otros encargos:
no los deshagas; otro agente está tocando `waves.ts`: NO lo toques). NO commit, NO instalar.

## Problema
«Los ragdoll están raros y algunos atraviesan el suelo.» Código: `src/game/ragdoll.ts` (esqueleto, articulaciones),
`src/game/physics.ts` (motor y cuerpos), `src/game/physworld.ts` (`PhysicsLayer`, suelo/estáticos), uso en
`src/game/dummies.ts` (`ragdollParts`, `ragdolled`, l. ~242) y donde se crea el ragdoll al morir (busca `new Ragdoll`).
Decisión cerrada: el desmembramiento en píxeles (`Dummy.dismember`) se MANTIENE, también con ragdoll.

## Qué hacer
1. **Diagnostica primero** con un script Playwright (dev server propio: `npx vite --port 5201 --strictPort` en segundo
   plano) que mata 20 humanoides en el campo de tiro y en una incursión (disparo normal, tiro a la cabeza, explosión)
   y registra por ragdoll: altura mínima de cada segmento respecto al suelo durante 4 s, velocidad máxima, ángulos de
   articulaciones fuera de límite y tiempo hasta reposo. Pon el resultado en el informe (cuántos atraviesan el suelo,
   cuántos «explotan»/tiemblan, cuántos acaban en posturas imposibles).
2. Causas típicas a comprobar: suelo como plano solo en y=0 cuando el nivel tiene suelo a otra altura o plataformas;
   cuerpos que nacen ya interpenetrando el suelo o entre sí (corrige su posición inicial); paso de física grande sin
   subpasos o sin CCD para segmentos finos con impulso alto (limita el impulso heredado y/o subdivide); colisiones
   entre segmentos vecinos no desactivadas (temblores); límites de articulación demasiado amplios (cuello, hombros,
   rodillas al revés); masas muy desiguales; sin amortiguación angular; ragdoll que nunca se duerme.
3. Corrige lo que encuentres en esos ficheros. Los ragdolls deben: no atravesar nunca el suelo ni las coberturas
   grandes, caer con peso (no flotar ni salir disparados), quedarse quietos en ≤ 2,5 s y con rodillas/codos dentro de
   sus límites.
4. Si concluyes que el motor propio no da para más, dilo en el informe con datos (el usuario quiere valorar Rapier,
   pero NO lo instales).

## Aceptación
- `npx tsc --noEmit` limpio; `tests/ragdoll*.test.ts`, `tests/physics*.test.ts` (los que existan, uno a uno) en verde sin
  cambiar valores esperados; añade casos para lo que arregles (p. ej. ningún segmento bajo el suelo tras 200 pasos con
  impulso fuerte).
- Repite la medición del punto 1: 0 atravesando el suelo. Secuencia de 6 capturas a 960×470 de dos muertes (bala y
  explosión) en `docs/capturas/ragdoll/`; míralas tú.
- Solo tocas `src/game/ragdoll.ts`, `src/game/physics.ts`, `src/game/physworld.ts`, `src/game/dummies.ts` (solo lo del
  ragdoll), tests nuevos y `docs/capturas/ragdoll/`. Informe breve antes/después. Tope 75 min.
