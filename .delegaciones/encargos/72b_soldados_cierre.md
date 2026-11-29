# Encargo 72b — Cerrar la integración de soldados (sigue al 72)

Repo `C:\Github\Project_Procedural-ccr-9154dbc6-lqpjb5`, rama `opus/campana`. Sin commit, sin instalar nada.
El 72 (`.delegaciones/encargos/72_soldados_integrar.md`) ya dejó el código en `src/game/dummies.ts` y
`src/game/enemymodels.ts` (tsc limpio, `tests/soldados72.test.ts` 3/3). NO lo reescribas: solo lo que falta.

## Qué hacer
1. Los 9 GLB de `raw/pack18_soldados_seg/` (versión recortada del 71b) son distintos de los de `assets/enemigos/`.
   Cuenta los triángulos de cada uno de `raw/pack18_soldados_seg/` (lee los `indices` del GLB, como
   `.delegaciones/blender/robots/revisar_glb.py`); si todos son ≤ 4.000, cópialos encima de `assets/enemigos/`.
   Si alguno pasa de 4.000, NO lo copies y dilo.
2. `npx tsc --noEmit` y `npx vitest run tests/soldados72.test.ts`, `tests/ragdoll.test.ts`, `tests/dummies.test.ts`
   (si existe), uno a uno.
3. Capturas: dev server propio `npx vite --port 5203 --strictPort` en segundo plano (no pares el 5199).
   Script Playwright en `tools/capture/` (mira `tools/capture/jefe.mjs` como ejemplo y `window.__game`) que genere
   un enemigo de cada tipo (basic, small, large, sturdy, elite, caster, boss) delante de la cámara a 6 m y capture
   a 960×470 y 1280×720 a `docs/capturas/soldados72/`; más una con uno muerto (ragdoll) y otro desmembrado.
4. MIRA las capturas (puedes ver imágenes): soldados enteros, de pie sobre el suelo, mirando al jugador, color por
   tipo distinguible, nada flotando ni partes sueltas fuera de sitio. Arregla lo que sea claro y pequeño.

## Límites
Solo tocas `assets/enemigos/*.glb`, `src/game/dummies.ts`, `src/game/enemymodels.ts`, tests, el script de captura y
`docs/capturas/soldados72/`. Nada de `waves.ts` ni `ui/`. Informe breve (≤ 15 líneas): tris por GLB, tests, qué ves
en cada captura y qué no te convence. Termina con «Modelo y esfuerzo: …». Tope 45 min.
