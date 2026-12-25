# E16 — Revisión cruzada de las ramas E02-E10 (SOLO LECTURA, no cambies código)
No crees worktree. Para cada rama (`sonnet/e02`, e03 en el PC (`[ruta local quitada]`), e05, e06, e07, e08, e09 y e10 en `[ruta local quitada]`):
1. Ejecuta `git diff c036e3ac <rama> --stat` y lee el diff entero.
2. Busca bugs, cambios fuera de alcance, archivos de primera persona tocados, tests que no prueban nada y conflictos con las otras ramas: haz `git merge-tree` por parejas y lista los archivos en conflicto.
3. Lanza los tests que declara su informe, en su worktree, sin modificar nada.
4. Escribe `[ruta local quitada]<ID>-revision.md` con el veredicto (ACEPTAR / CAMBIOS / RECHAZAR), los motivos con archivo:línea y los conflictos.
5. Al final, `informes\E16.md`: tabla resumen y un ORDEN DE INTEGRACIÓN propuesto con cómo resolver cada conflicto (E02/E06/E12 nombres; E08/E10 `shop.ts`).
No integres nada.
