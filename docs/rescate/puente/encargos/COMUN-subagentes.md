# Reglas comunes para los subagentes de Claude (22/12)

Proyecto: «Proving Grounds» (Three.js + TypeScript, Electron/Capacitor). Repositorio base: `[ruta local quitada]`. Tronco actual: rama local **`sonnet/integra-20-12`** (versión 0.26.0, worktree `[ruta local quitada]`; no lo toques).

## Montaje del encargo (obligatorio)
```bash
cd C:/Github/PP-base
git worktree add -b sonnet/<id> C:/Github/PP-<id> sonnet/integra-20-12
cd C:/Github/PP-<id>
git sparse-checkout set .delegaciones .github assets capturas demos desktop pack public src tests tools
cmd //c mklink /J node_modules [ruta local quitada]
```
Comprueba antes que la rama y la carpeta no existen. Servidor de pruebas: `npx vite --port <tu puerto> --strictPort --host [dirección quitada]`, en segundo plano. Páralo al acabar, matando solo tu PID.

## Reglas duras (de `[ruta local quitada]`)
- Sin push ni merge a ninguna rama ajena. Trabaja solo en tu rama y tu worktree. Nada destructivo: ni `reset --hard`, ni borrar worktrees, ramas o archivos ajenos, ni matar procesos ajenos.
- Puertos ajenos intocables: 5213, 5220, 5241, 5243, 5300 y los de otros encargos.
- Tests con `npx vitest run <ficheros> --minWorkers=1 --maxWorkers=2`. No lances la suite completa ni `tests/effects.test.ts`. `npx tsc --noEmit -p .` debe quedar en 0.
- Nunca leas ni imprimas `opencode.jsonc` ni secretos. `raw/pack19_kermet/` nunca se commitea.
- Primera persona (`gun.ts`, `anim.ts`, `anim.json`, `vmfit.ts`, `hipframe.ts`, `arms.ts`): cambios pequeños, uno por commit, con números antes→después. Nada de reescalados globales «por métrica». No muevas ni escales armas que no sean del encargo.
- **Ningún cambio visual se da por bueno sin capturas antes/después que hayas MIRADO** (lee los PNG). Herramientas en `[ruta local quitada]` (`vmhoja.mjs`: hoja por base de arma; `vmshot.mjs`: una captura; usa rutas de salida ABSOLUTAS). Chrome con GPU: `C:/Program Files/Google/Chrome/Application/chrome.exe`; playwright-core está en `C:/Github/PP-fotos-tools/node_modules`. Guarda las capturas en `[ruta local quitada]<id>\`. Referencias visuales del usuario: `[ruta local quitada] propios\Animaciones y fotos de inspiracion`.
- Commits en español, uno por cambio, terminados con `Co-Authored-By: Claude Opus 5.5 <[correo quitado]>`.
- Antes de investigar, mira `git log --all --grep` y `[ruta local quitada]`: no rehagas trabajo ya hecho.

## Al terminar
1. Informe ≤400 palabras en `[ruta local quitada]<ID>.md`: commits, números antes→después y tests. Separa **verificado** (lo que viste en capturas o tests) de **no visto en juego**. Rutas de las capturas antes/después.
2. Una línea al final de `[ruta local quitada]` con fecha, encargo, rama y estado «pendiente de integrar».
3. Tu respuesta final a Claude: el mismo resumen breve.
4. Si algo te bloquea, anótalo y para. No reintentes a ciegas.
