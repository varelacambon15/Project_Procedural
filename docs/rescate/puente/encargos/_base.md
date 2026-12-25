# Base común de encargos dirigidos por Claude (lee también [ruta local quitada]

- Eres el EJECUTOR: haz el encargo y reporta. No dirijas ni delegues.
- PC por SSH (Windows, PowerShell 5.1); reintenta si hay timeout:
  `ssh -n -i [ruta local quitada] -o BatchMode=yes -o ConnectTimeout=25 [correo quitado] "..."`
  Scripts largos: `-EncodedCommand` (base64 UTF-16LE). Archivos del repo en CRLF.
- **Disco**: antes de crear worktrees, instalar o compilar, comprueba `(Get-PSDrive C).Free`; si < 3 GB, NO sigas y avisa.
- Repo: `[ruta local quitada]`. Crea TU worktree desde `sonnet/integra-17-12`:
  `git worktree add [ruta local quitada]<id> -b sonnet/<id> sonnet/integra-17-12` (comprueba antes que rama y carpeta NO existen) y déjalo en **sparse checkout** nada más crearlo:
  `git -C [ruta local quitada]<id> sparse-checkout set src tests tools assets public .delegaciones` (sin `docs/` ni `raw/`, que ocupan 1,4 GB).
  `node_modules`: crea una junction a la del repo principal (`cmd /c mklink /J node_modules [ruta local quitada]`).
- NO toques: `main`, `sonnet/pruebas`, `sonnet/integra-*`, otros worktrees, ni los archivos de primera persona
  (`gun.ts` salvo lo que el encargo diga, `anim.ts`, `anim.json`, `vmfit.ts`, `hipframe.ts`, `arms.ts`).
- Sin push ni merge. Commits pequeños en tu rama con mensaje en español. Nunca commitees `raw/pack19_kermet/`.
- Verifica: `npx tsc --noEmit -p .` y SOLO los tests relacionados con `npx vitest run <tests> --minWorkers=1 --maxWorkers=2`.
  Añade un test por cada cambio de lógica. No lances `tests/effects.test.ts` completo ni la suite entera.
- No arranques servidores ni navegadores salvo que el encargo lo pida. Mata solo tus PIDs.
- Nunca leas `opencode.jsonc` ni secretos. Si C: del PC < 2 GB libres, para y avisa.
- Gasta poco: sin bucles de reintento; si algo se bloquea, anótalo y sigue.
- Informe final (≤300 palabras) en `[ruta local quitada]<ID>.md` (en ESTE equipo) y como respuesta:
  rama, commits (hash + una línea), valores antes→después, tests pasados, y «verificado» vs «no visto en juego».
