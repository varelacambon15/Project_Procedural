# Dificultad: datos (nada aplicado; valores en main.ts son de su dueño)

Resumen: `docs/dificultad-informe.md`. Método: fórmulas reales + tabla oficial de `tests/balance-e05.test.ts` escalada por multiplicador de vida (importar el test fuera de Vitest falla: probado con vite-node desde %TEMP%, error de carga; no se copia un segundo modelo).

## Fórmulas (fichero:línea)
- Nivel enemigo: `enemyLevel(pl,kind,wave)=pl+offset+floor(wave/5)` (`progress.ts:57-60`, offsets `progress.json: enemy.offset` basic 0, sturdy 0, warden +2; `waveStep:5`).
- Incursión: `mobs.index = difficulty*5` (`main.ts:2328`) ⇒ nivel = pl + dificultad (+0/+1/+2). Las salas NO suben el nivel.
- Vida: `enemyHealthMult(l)=levelDamage(l)/levelDamage(12)`, `levelDamage(l)=1+(l-8)*0.06` (`progress.ts:38-40`); diseño basic 300 HP ×0,8 (`dummies.ts:74,59`), sturdy 750 (`:76`). Spawn: `waves.ts:210-212`.
- Daño enemigo: `enemyDamageMult(l)=1+(l-1)*0.03` (`progress.ts:42`, `progress.json player.enemyDamagePerLevel:0.03`); basic 9, sturdy 12 (`waves.json damage`); melee cada 1,1 s (`waves.json attackInterval`, `waves.ts:228`).
- Jugador: 100 × `playerHealthMult` (`waves.ts:950`, `progress.ts:43`); a nivel 12: 133 HP, sin armadura/ventajas declaradas para TTD.
- Recompensa: `RAID_DIFF` cr 1/1,6/2,4, xp 0,3/0,45/0,6, rareza rara/épica/legendaria (`main.ts:1934`); premio `(120+12·nivel)·cr·(salas/6)` (`main.ts:1982-1987`); legendaria→épica 50 % (`:1983`).

## Nivel 12 (armas de referencia de E05): enemigo estándar basic
| Dif. | Nivel en | HP (×) | Daño/golpe basic | Golpes hasta morir (133 HP) | TTD quieto* |
|---|---|---|---|---|---|
| Normal | 12 | 240 (1,00) | 11,97 | 12 | 12,1 s |
| Difícil | 13 | 252 (1,048) | 12,24 | 11 | 11,0 s |
| Pesadilla | 14 | 263 (1,097) | 12,51 | 11 | 11,0 s |

*TD = (golpes−1)·1,1 s, quieto, sin regeneración (20/s tras 4 s en `waves.json player`), sin cobertura ni armadura: cota inferior declarada. Sturdy (12 daño): 9/9/8 golpes (8,8/8,8/7,7 s).

## TTK y munición (escalado desde tabla oficial E05, nivel 12, 120 armas comunes/tipo)
TTK_dif ≈ TTK_tabla · multHP (continuo, sin ceil por disparo: aproximación declarada). Disparos ≈ ceil(HP/dmg10-20) con daño medio de tabla × falloff de `balance-e05:21` (escopeta: cota inferior, ignora fracción de perdigones).

| Familia | TTK 10 m N/D/P (s) | TTK 20 m N/D/P (s) | Disparos/baja N→P |
|---|---|---|---|
| Pistola | 0,9 / 0,94 / 0,99 | 0,9 / 0,94 / 0,99 | 7 → 7 |
| Revólver | 0,7 / 0,73 / 0,77 | 0,7 / 0,73 / 0,77 | 2 → 2 |
| SMG | 0,8 / 0,84 / 0,88 | 0,8 / 0,84 / 0,88 | 12 → 13 |
| Fusil | 0,6 / 0,63 / 0,66 | 0,6 / 0,63 / 0,66 | 7 → 7 |
| Escopeta | 0,5 / 0,52 / 0,55 | 2,2 / 2,31 / 2,41 | ≥2 → ≥2 |
| Francotirador | 0,3 / 0,31 / 0,33 | 0,3 / 0,31 / 0,33 | 1 → 1 |
| LMG | 0,6 / 0,63 / 0,66 | 0,6 / 0,63 / 0,66 | 7 → 8 |

## CR/min y éxito (reutilizado de `docs/economia-sim-datos.md` tabla A, jugador nivel 10, 200 partidas)
| Variante | Éxito | CR/min | Extra CR/min |
|---|---|---|---|
| Normal 4/6/8 salas | 85/79/75 % | 59,7 / 66,4 / 68,9 | 29,3 / 31,5 / 31,4 |
| Difícil 4/6/8 | 75/68/57 % | 64,8 / 70,5 / 69,1 | 34,5 / 36,5 / 32,8 |
| Pesadilla 4/6/8 | 64/49/42 % | 56,0 / 55,5 / 56,2 | 31,6 / 28,5 / 26,8 |

## Saltos raros
1. Pesadilla paga MENOS CR/min (56) que Normal (60–69) pese a cr ×2,4: el premio no compensa éxito 42–64 % ni más minutos.
2. El salto de nivel es minúsculo: HP +4,8 %/+9,7 % y daño +2,3 %/+4,5 % por escalón (nivel 12), frente a recompensa ×1,6/×2,4 y rareza épica/legendaria.
3. Más salas: mismo nivel enemigo, CR/min plano y éxito en caída (Pesadilla 64→42 %); salas extra = más riesgo sin más nivel ni mejor tasa.
4. Legendaria el 50 % de victorias en Pesadilla con 4, 6 u 8 salas igual (`main.ts:1983`): la vía rápida es Pesadilla-4 (sim: legendaria en 31 min).

## Propuestas (efecto con la misma fórmula; dueño: main.ts)
| # | Hoy → propuesto | Efecto estimado |
|---|---|---|
| 1 | `index=dif·5` (`main.ts:2328`) → `dif·10` | Difícil/Pesadilla: nivel +2/+4; HP 263/286 (×1,097/×1,194); TTK ×1,10/×1,19 sobre Normal |
| 2 | `RAID_DIFF.cr` 1/1,6/2,4 (`main.ts:1934`) → 1/1,8/3,0 | Premio Pesadilla +25 % ⇒ CR/min ≈56→64 (premio ≈56 % del total en sim) |
| 3 | `xp` 0,3/0,45/0,6 → 0,3/0,55/0,8 | XP Pesadilla ×1,33 |
| 4 | Legendaria 50 % fija (`main.ts:1983`) → 35/50/65 % por salas 4/6/8 | Premia cerrar 8 salas; Pesadilla-4 deja de ser la vía dominante |
| 5 | `k=salas/6` (`main.ts:1982`) → `(salas/6)^1,2` | 8 salas: premio +8,5 % (×1,41 vs ×1,33) |

## Órdenes ejecutadas
- `npx vitest run tests/balance-e05.test.ts --minWorkers=1 --maxWorkers=2` (tabla oficial, 120/tipo).
- Cálculos HP/TTK/TTD/munición en Python (script en %TEMP%, no en repo) desde las fórmulas citadas.
- Importación del modelo E05 vía vite-node desde %TEMP%: FALLA (esperado); se usó escalado declarado.
