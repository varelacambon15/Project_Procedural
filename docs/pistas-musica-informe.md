# Pistas musica: las 22 pistas declaradas resuelven a su `.ogg`, sin huérfanos

Sistema: todo es fichero (`base + id + ".ogg"`, `music.ts:164,271,284`), servido desde `assets/music` (`publicDir assets`, `vite.config.ts:82`; base `./music/` en `main.ts:246`). Sin síntesis en el catálogo. Heredado sin recontar: `musica-transiciones` midió entradas/cargas/fundidos y `volumen-igualado` el mapa de buses (LUFS sin verificar).

| Pista | Ruta/síntesis | Existe | Antes | Después |
|---|---|---|---|---|
| Escena: `t1 l1 r1 s1` (`pickTrack :23-27`) | `assets/music/<id>.ogg` | Sí, >0 | 0 | 0 |
| Capas: `i1-i3 p1-p4 j1-j2 d1-d2` (`:28-32`) | Ídem | Sí, >0 | 0 | 0 |
| Hall: `ambient-03 h1` (`HALL_PLAYLIST :12`) | Ídem | Sí, >0 | 0 | 0 |
| Stings: `e1-e5` (`STINGS :13`, `sting() :164`) | Ídem | Sí, >0 | 0 | 0 |
| Estaciones hall (`hallprops.ts:83`) | `ambient`=lista, `neon/pulse`=síntesis, `off`=silencio | `hb.st.*` ES+EN | 0 | 0 |

Totales: 22 declaradas (17 bucles + 5 stings), 22 `.ogg` en disco, ningún huérfano ni escape (`../`), ids únicos por estructura. `GRID` (`:68-73`) cubre 16 bucles con `end ≤ dur` de `musica.json`; `ambient-03` va sin rejilla por diseño declarado (`:66`). Aviso: `musica.json` (21 entradas = GRID + stings) no lo consume código y no incluye `ambient-03`: metadato de generación, no pista.

**Arreglos: ninguno.** Completo sin tocar; `music.ts` intacto y `assets/` solo leído. Ejecutado junto al nuevo: `tests/music.test.ts` 7/7 (heredado); `musica-entradas` no ejecutado.

**Peticiones:** ninguna de datos. Si `musica.json` deja de ser metadato de generación, decidir su consumidor o retirarlo del árbol (no borrado aquí).

**Órdenes.** `node tools/pistas-musica.mjs` → sin violaciones, repetida tras commits. `npx tsc --noEmit -p .` → 0. `npx vitest run tests/pistas-musica.test.ts tests/music.test.ts --minWorkers=1 --maxWorkers=2` → 12/12.

**No verificado.** Música oída en juego: mezcla, fundidos y carga ya medidos en transiciones; estaciones de radio oídas, sin captura.
