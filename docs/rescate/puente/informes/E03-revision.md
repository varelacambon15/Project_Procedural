# E03 — Revisión (E16, solo lectura)

**Veredicto: BLOQUEADA (no revisada).** No hay acceso a la rama.

## Motivo
- `sonnet/e03` solo existe en el PC ([dirección quitada], repo `[ruta local quitada]`, worktree `[ruta local quitada]`).
- Mismo bloqueo que E02: sin respuesta a ping, puerto 22 sin conectar, SSH «Connection timed out». Sin rama ni objetos en los clones de este equipo.

## No hecho por este bloqueo
- `git diff c036e3ac sonnet/e03` y su lectura.
- Tests que declara `E03.md`, en su worktree.
- `git merge-tree` contra el resto.

## Lo único que se ha leído
- El informe `E03.md`: declara «no visto en juego: comportamiento real en navegador (scroll, animación); sin capturas». Sin verificar.

## Para desbloquear
- Igual que E02: traer la rama en un `git bundle` desde el PC y repetir la revisión, o revisarla en el PC.

REFUSAL: sin REFUSAL.
