# Progreso formulas: la curva XP declarada es exactamente la que cumplen las funciones

Inventario: niveles 1–100 y curva en `progress.ts:1-2,6,22-35` con números de `progress.json` (`xp`, `_doc`); hitos en `progress.ts:14-19,70`; topes derivados en `:46-60,108-116`. Consumidores (solo lectura): `main.ts:1390,1402-1405`, `save.ts:141`. Heredado sin recontar: dificultad (E1, `a178494e`) ya contrastó `levelDamage`/mults/`enemyLevel` (`:38-43,57-60`) en TTK/TTD/CR-min, con propuestas no aplicadas. Aquí solo la forma: monotonía, ida/vuelta y topes.

| Invariante | Promete (cita) | Antes | Después |
|---|---|---|---|
| XP necesaria creciente | Fórmula `progress.json:_doc`, `progress.ts:23` | Estricta 1–100; salto mínimo 40, saltos crecientes | 0 violaciones |
| Ida y vuelta nivel↔XP | Acumula y resta `progress.ts:29-31` | Exacta en 100/100 niveles; justo bajo umbral 99/99 | 0 |
| Muestras sembradas | Medición: 2000, semilla 1, contra oráculo acumulado | 0 desvíos (frescas con rebose y parciales válidas) | 0 |
| Tope de nivel y XP | Máx. 100 (`:1,6,31`); `n≤0` no mueve (`:27`) | XP enorme → 100/0; en el máximo, estado intacto | 0 |
| Hitos de ficha/puntos | 1 cada 5, tope 20 (`:15-19`); 1 punto/nivel (`:70`) | 0 en 4/5/99/100 y monótona en 0–200 | 0 |
| Caps derivados | Armas 1–100 (`:48`), enemigos 1–105 (`:59`), migración (`:110-111`) | 0 fuera de rango | 0 |

**Arreglos: ninguno.** Sano sin tocar; `progress.ts` y `progress.json` intactos.

**Método.** Herramienta `tools/progreso-formulas.ts` con funciones reales vía `vite-node` (ya instalado con vitest): Node directo no importa `progress.ts` porque su import de JSON carece de atributo `type: json` (estilo Vite de todo `src/`; error probado y no se toca el import). `xpToNext(100)` se mide como extensión de la fórmula, no como transición: en el máximo no hay siguiente nivel (`:27,31`).

**Órdenes.** `npx vite-node tools/progreso-formulas.ts 2000 1` → sin violaciones (acumulado a 100: 833203). `npx tsc --noEmit -p .` → 0. `npx vitest run tests/progreso-formulas.test.ts tests/progress.test.ts --minWorkers=1 --maxWorkers=2` → 16/16.

**No verificado.** Progresión jugada: XP real en partida y guardado (solo lectura de `save.ts`); el balance heredado de E1 no se recontó.
