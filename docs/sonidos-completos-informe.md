# Sonidos completos: el pack resuelve entero; queda un aviso de ponderación

Alcance: catálogo y selección puros (`sounds.ts:10,12-16,35-48,54-89,120-127`) y `assets/sonidos/` en solo lectura. Reproducción citada, no tocada: `audio.ts:205-206,216-239`. Superficies: `surfaces.ts:5-6,45-47`; directos: `grenadefx.ts:56-62,158`. Herramienta: `tools/sonidos-completos.mjs` (parseo citado, JSON estricto con claves duplicadas). Excluidos sin reabrir: ambiente (`ambiente-zonas`), música (`musica-transiciones`), voces (`radio.ts:43,81`; `hallbot.ts:96,212` para `ia/`).

| Sistema | Ids pedidos | Resuelven | Sin uso declarado | Antes | Después |
|---|---|---|---|---|---|
| Tipos (armas) | 8 tipos → 7 claves | 7/7; 212 ficheros seleccionables | `crossbow`: 7 | 0 violaciones | 0 |
| Efectos | 43 de 45 | 43/43; 128 entradas | `melee_espada_swing` 3, `melee_hacha_golpe` 4 | 0 | 0 |
| `scifi_storm_psr` | 0 | —: 10 ficheros existen | 10 (futuro sci-fi, `LEEME.md:16`) | 0 | 0 |
| Atípicas | 7 excluidas | 7/7 registradas y en disco | 0: no seleccionables por diseño | 0 | 0 |
| Directos TIME_SFX | 5 | 5/5 | 0 | 0 | 0 |

Disco: 611 audios = 371 del manifest + 5 directos + 140 `voces/` + 95 `ia/`; otros 0, tamaños 0 en 0 ficheros, escapes de ruta 0. Partición del manifest: 212 + 128 + 7 atípicas + 7 crossbow + 7 espada/hacha + 10 storm = 371.

**Arreglos:** ninguno. Completo en alcance: sin ids fantasma, sin claves JSON ni variantes de recarga duplicadas, y las cuatro acciones (`cerrojo/bombeo/martillo/corredera`) tienen muestra vía `cycleSounds`.

**Aviso/Petición:** `tipos.revolver.lejano` repite `lejano/revolver/wpn_pistol_dist_01.ogg` (`manifest.json:99-100`). No es un id duplicado: es una entrada repetida que pondera el eco al elegir al azar. Si no es intencional, borrar la línea 100 (assets intocables en este carril). Ninguna otra petición.

**Órdenes.** `node tools/sonidos-completos.mjs` → sin violaciones duras. `npx tsc --noEmit -p .` → 0. `npx vitest run tests/sonidos-completos.test.ts --minWorkers=1 --maxWorkers=2` → 7/7.

**No verificado.** Escucha real: mezcla, volúmenes, decodificación y carga en navegador. Ambiente, música y voces, excluidos por encargo.
