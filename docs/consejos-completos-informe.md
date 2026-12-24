# Consejos completos — informe

Método: `node tools/consejos-inventario.mjs` enumera los consejos declarados, quién los muestra y sus claves en `i18n.ts`/`i18n-menus.ts` (ES y EN), valores vacíos, ES=EN y `{k}`.

| Sistema (declarado → mostrado) | Claves | ES | EN | Antes | Después |
|---|---|---|---|---|---|
| Primera vez: `tips.ts:28-37` → `main.ts:3056` | `tip.<id>`, `tip.<id>.d` ×8 | sí | sí | completos | igual |
| Carga: `loading.ts:9` (8) → `loading.ts:120` | `load.tip.0-7` + rótulo | sí | sí | completos | igual |
| Tablón: `hallprops.ts:473` (×6) | `hb.tip.0-5` | sí | sí | completos | igual |
| Secretas: `raidgen.ts:53-65` → `raidextras.ts:219` | `se.hint.<10 temas>` | sí | sí | completos | igual |
| Controles: `main.ts:1571` | `hint.kbm`, `hint.pad` | sí | sí | completos | igual |
| Ajustes de avisos | `set.tips*` ×4 | sí | sí | completos | igual |
| Tablón, notas/carteles: `hallprops.ts:172,237-240` | `hb.note.0-4`, `hb.poster.*` ×8 | sí | sí | completos | igual |

Total: 60 claves esperadas, **0 huecos** (sin falta ES/EN, sin clave, sin vacías, sin ES=EN, `{k}` emparejado) y **0 claves sin uso** en las familias `tip.*`/`hint.*`/`load.tip.*`/`hb.*`/`se.hint.*`.

Vecinos revisados: las señales de incursión (`signage.ts:10,26,39`) no usan claves sino parejas tipadas `[es, en]`; completas por construcción.

Arreglos por commit: `ebe1e395` inventario reproducible (antes: ningún test vigilaba las claves dinámicas `t(\`tip.${id}\`)`…). `e6cf4e13` el test de i18n las vigila: 44 claves de consejos pasan de no comprobadas a exigidas en ES y EN, no vacías ni sin traducir.

Peticiones: una, ya resuelta fuera de esta rama — en táctil el aviso de equipamiento no sale (`main.ts:3050` lo cuenta a 0) y su glifo va vacío (`main.ts:3038`); `kimi/c-movil-tactil` lo arregla (botón ◆ y glifo). No duplicado aquí para no chocar al integrar.

No verificado: consejos vistos en juego con su rotación y condiciones reales (avisos por contexto, azar de carga/tablón, proximidad de secreta); la verificación es por inventario y tests.

Pruebas: `npx vitest run tests/i18n.test.ts tests/loading.test.ts --minWorkers=1 --maxWorkers=2` → 9/9. `npx tsc --noEmit -p .` → 0. Script final: 0 huecos, 0 sin uso.
