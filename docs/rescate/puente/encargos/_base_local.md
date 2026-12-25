# Base común de encargos LOCALES (en este equipo, sin SSH). Lee también [ruta local quitada]

- Eres el EJECUTOR: haz el encargo y reporta. No dirijas ni delegues.
- Repo local: `[ruta local quitada]` (clon del PC; NO trabajes dentro de él). Crea TU worktree:
  `git -C [ruta local quitada] worktree add [ruta local quitada]<id> -b sonnet/<id> sonnet/integra-17-12` (comprueba antes que rama y carpeta NO existen),
  luego `git -C [ruta local quitada]<id> sparse-checkout set src tests tools assets public .delegaciones` y la junction de dependencias:
  `cmd /c mklink /J [ruta local quitada]<id>\node_modules [ruta local quitada]`.
- NO toques: otras ramas/worktrees, ni archivos de primera persona (`anim.ts`, `anim.json`, `vmfit.ts`, `hipframe.ts`, `arms.ts`, `vmpose.ts`, `vmtracks.ts`;
  `gun.ts` solo en lo que el encargo diga explícitamente).
- Sin push ni merge. Commits pequeños en tu rama, mensaje en español. Nunca commitees `raw/`.
- Verifica: `npx tsc --noEmit -p .` y SOLO los tests relacionados: `npx vitest run <tests> --minWorkers=1 --maxWorkers=2`.
  Añade un test por cada cambio de lógica. No lances `tests/effects.test.ts` completo ni la suite entera.
- Si necesitas navegador/servidor: SOLO el puerto que te asigne el encargo, con `--strictPort`; páralo al acabar (solo tus PIDs).
- Nunca leas `opencode.jsonc` ni secretos.
- Gasta poco: sin bucles de reintento; si algo se bloquea, anótalo y sigue.
- Informe final (≤300 palabras) en `[ruta local quitada]<ID>.md` y como respuesta: rama, commits (hash + línea),
  valores antes→después, tests pasados, y «verificado» vs «no visto en juego».
