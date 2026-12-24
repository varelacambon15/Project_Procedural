# Signage completa: los 156 rótulos resuelven en ES y EN y tienen consumidor

Inventario: `signage.ts` es la cartelería de la incursión (no del hall: `world.ts`/`hallprops.ts` no lo importan; solo `raid.ts:13,1410` monta `buildSigns` y `main.ts:922` repinta al cambiar idioma). Declaración: parejas `Two` [es,en] (`signage.ts:10`). Verificado en datos, no dado por hecho, lo clasificado en `consejos-completos`.

| Rótulo | ES/EN (promete) | Consumidor | Antes | Después |
|---|---|---|---|---|
| Nombres de sala: 90 (10 temas × start+boss+7) + loot | `signage.ts:13-22,56` | `roomName :55-57` → dibujos `:199,203,212`; etiqueta `raid.ts:1072` | 0 vacíos/duplicados por tema | 0 |
| Avisos: 26, 12 iconos | `signage.ts:24,27-36` | `warnDraw` en reparto `:228,268` | 0 iconos fuera ni sin dibujo (`:107-118`) | 0 |
| Lecturas: 32 filas, valores | `signage.ts:40-49` | `dataDraw :212` (`slice(0,4)`, máx. 4 por tema) | 0 vacíos | 0 |
| Claves `sg.*`: 7 | EN `i18n.ts:38`, ES `:245` | `t()` en dibujos `:198-223` | 0 faltas, 0 placeholders (no hay `{}` en ningún par) | 0 |

**Arreglos: ninguno.** Completa sin tocar; `signage.ts` e `i18n.ts` intactos. Avisos no defecto: `Microfilm` (`archive.rooms[5]`) y `sg.sector` («SECTOR») son idénticos en ES y EN, pero están presentes en ambos. Sin posiciones estáticas: la colocación se acota en ejecución (`onWall :185`, pared medida con rayos `:166-178`); si no hay sitio plano, no se pone (declarado `:4-5`).

**Peticiones:** ninguna.

**Órdenes.** `node tools/signage-completa.mjs` → sin violaciones (2 avisos); parseo citado en la herramienta, fuentes reales en el test. `npx tsc --noEmit -p .` → 0. `npx vitest run tests/signage-completa.test.ts --minWorkers=1 --maxWorkers=2` → 8/8.

**No verificado.** Rótulos vistos en juego, sin captura: atlas en GPU, legibilidad real y qué piezas coloca el raycast por mapa.
