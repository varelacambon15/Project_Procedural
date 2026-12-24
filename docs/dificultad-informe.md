# Dificultad: TTK, TTD, munición y CR/min (propuestas, nada aplicado)

**Método.** Fórmulas reales (`progress.ts:38-43,57-60`; `main.ts:1934,1982-1987,2328`; `waves.ts:210-212,228`) + tabla oficial de `tests/balance-e05.test.ts` escalada por vida (su modelo no importa fuera de Vitest: probado y falló) + tabla A de `docs/economia-sim-datos.md`. Detalle: `docs/dificultad-datos.md`. Jugador nivel 12, 133 HP sin armadura ni ventajas.

| Dificultad | Nivel enemigo | TTK fusil 10/20 m | TTD basic (quieto) | Munición/baja (fusil) | CR/min (sim, niv.10) |
|---|---|---|---|---|---|
| Normal | 12 (+0) | 0,6 / 0,6 s | 12 golpes · 12,1 s | 7 | 60–69 |
| Difícil | 13 (+1) | 0,63 / 0,63 s | 11 · 11,0 s | 7 | 65–71 |
| Pesadilla | 14 (+2) | 0,66 / 0,66 s | 11 · 11,0 s | 7 | 56 |

**Saltos raros.** 1) Pesadilla paga menos CR/min (56) que Normal pese a cr ×2,4: no compensa éxito 64/49/42 %. 2) El escalón es casi simbólico: vida +4,8 %/+9,7 % y daño +2,3 %/+4,5 % frente a ×1,6/×2,4 de premio. 3) Más salas no suben nivel ni CR/min, pero hunde el éxito. 4) Legendaria 50 % fija en Pesadilla: la vía rápida es 4 salas.

**Propuestas (dueño: `main.ts`).** 1) `index=dif·5`→`dif·10`: vida ×1,097/×1,194. 2) `RAID_DIFF.cr` 1/1,6/2,4→1/1,8/3,0: CR/min Pesadilla ≈56→64. 3) `xp` →0,3/0,55/0,8. 4) Legendaria 35/50/65 % por salas. 5) `k=(salas/6)^1,2`.

**Órdenes.** `npx vitest run tests/balance-e05.test.ts --minWorkers=1 --maxWorkers=2`. Cálculos Python en %TEMP% desde las fórmulas citadas.

**No verificado.** Sin partida humana: puntería, cobertura, movimiento, ventajas/árbol, mando/móvil. TTD quieto y sin regeneración (cota inferior); TTK escalado continuo sin ceil; CR/min de simulación, no de partidas reales.
