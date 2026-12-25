# E05 — Revisión (E16, solo lectura)

Rama `sonnet/e05` (f2cb8f10) contra `c036e3ac`.

**Veredicto: ACEPTAR.** Con notas que no bloquean.

## Verificado
- Balance por datos, no por casos: la escopeta sube en la base del tipo (`src/weapons/generator.ts:153`: daño 15 → 17,25, alcance 14 → 17,5, es decir +15 % y +25 %); todo lo demás es relativo a esa base. El revólver de tambor reducido (≤5 balas y cadencia ≤120) sube ×1,3 en `computeStats` (`generator.ts:1874`, regla `SMALL_CYLINDER` / `smallCylinder` en `generator.ts:1887-1888`).
- Habilidad «perdigonada»: efecto en `src/data/effects.json`, `src/weapons/effects.ts:41-44` (`PERDIGONADA_ID`), `:55` (`legalWith(..., rarity?: string)` — los tres llamadores de `generator.ts` y `forge.ts:61` pasan la rareza), `:292-295` (6 perdigones, daño total ÷ perdigones, cono 6° en cadera / 1,5° apuntando, solo revólveres); textos EN/ES en `src/i18n.ts` (`fx.perdigonada`, `fx.perdigonada.d`); etiqueta de daño en `src/weapons/labels.ts`; comentario de calibres en `src/weapons/pistolgen.ts`.
- `gun.ts` **no** aparece en el diff: `gun.ts:3382` ya pasaba `pellets: PELLETS[s.type] ?? 1` al efecto en el tronco, y `:3398`, `:3440`, `:3449` ya los usaban. No toca primera persona.
- `src/game/forge.ts`: solo pasa la rareza a `legalWith` para que «perdigonada» no se ofrezca por debajo de épica.

## Tests (en `[ruta local quitada]`, `vitest --no-cache`, `--minWorkers=1 --maxWorkers=2`)
- `tsc --noEmit -p .`: exit 0.
- `balance-e05` 3/3, `recipes` 8/8, `forge` 6/6, `i18n` (1 fichero) OK, `perdigonada` 5/5, `generator` 28/28, `grip` 6/6.
- `git status --porcelain` vacío después de ejecutar.
- Nota de entorno: la primera pasada quedó colgada/nunca terminó por saturación (lote mío duplicado, más vitest/vite de otros encargos y portátil al 10 % de batería). Repetidos los ficheros por separado, todos pasan. Los tiempos son extremos por eso (`balance-e05` 240 s, `recipes` 748 s, `generator` 1.232 s, `grip` 787 s); no es un bloqueo del test.

## Motivos para el ACEPTAR con notas
- `tests/balance-e05.test.ts:84-97`: el primer `it` imprime las tablas y solo comprueba `lines.length > 20` (`:97`); no valida números por sí mismo. Las comprobaciones reales del balance están en los otros dos `it` (`:100-111` escopeta, `:113-` tambor reducido).
- `tests/grip.test.ts:50,63,72-75`: la comprobación de «±5 % de poder por calibre» excluye ahora los revólveres de tambor reducido (los cuenta en `fuera`, `:77`). Queda justificado en `:72-73` y cubierto por `balance-e05`; es una invariante del test aflojada para un caso conocido.
- `src/weapons/effects.ts:47`: atajo consciente: repite la fórmula de dispersión de `gun.ts`; el propio comentario lo declara y pide cambiarlo si cambia allí.
- `E05.md` cuenta algo mal: dice `forge` 16 pruebas (tiene 6) y `generator`+`recipes` 41 (son 28 + 8 = 36); la tabla da alcance 17,6 m (la base es 17,5 m; el 17,6 sale de la media generada). No afecta al código.

## Conflictos (`git merge-tree` contra el resto)
- Ninguno con E06–E10. E05 también añade claves en `src/i18n.ts`, pero en líneas distintas de las que tocan E06 y E07; los tres fusionan sin conflicto (el único choque en `i18n.ts` es E06+E07).

## No visto en juego
- Cono real, trazadoras (solo se dibujan 3 de 6 perdigones), retroceso y retícula (no refleja el cono), según declara `E05.md`.

REFUSAL: sin REFUSAL.
