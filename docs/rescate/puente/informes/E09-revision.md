# E09 — Revisión (E16, solo lectura)

Rama `sonnet/e09` (b0107814) contra `c036e3ac`.

**Veredicto: ACEPTAR.**

## Verificado
- Impacto: `src/game/dummies.ts:51` (`IMPACT`) y `dummies.ts:53` (`impactKnock`). Inclinación 3,1 / 2,3 / 1,5 (antes 2,4 / 1,8 / 1,2; se aplica en `dummies.ts:283`) y retroceso 1,2 (antes 0,8). Sonido del golpe cuerpo a cuerpo según blindaje, casco y escudo (`dummies.ts:273`), usado en `gun.ts:2179` y `gun.ts:2210`; `hitSound` ya aceptaba `metal` (`gun.ts:949`).
- Torreta: `fixed: true` (`dummies.ts:71`). No retrocede (`dummies.ts:679`), no se deja arrastrar (`drag`) y en cada fotograma vuelve a su base (`dummies.ts:1658`; la base se guarda al crearla, `dummies.ts:744`). Modelo rehecho con piezas existentes.
- Parada del tiempo: `physworld.ts:17` (`bodyDt`) y `main.ts:3141`. Con `dt = 0` la física no avanza (`physics.ts:150`) y `ragdoll.ts:319-324` copia la pose sin depender de `dt`, así que un cuerpo que muere durante la parada se queda quieto y no envejece hasta que el tiempo vuelve.
- Sonido: `audio.ts` (`TIME_STOP`, tres recetas) sustituye al `timeSnd` de `main.ts`.
- `gun.ts`: solo dos líneas (sonido del golpe), dentro de lo que pide el brief. No toca el viewmodel.

## Tests (en `[ruta local quitada]`, `vitest --no-cache`)
- `tsc --noEmit`: exit 0.
- `e09`, `cortes`, `waves`, `ragdoll`, `timegrenade`: 5 ficheros, 31 tests, todo pasado.
- Segundo pase (`arma1612`, `peana1612`, `enemyai`, `projblock`, `sounds`): 5 ficheros, 43 tests, todo pasado. Aparece 19 veces un aviso `TypeError ... createObjectURL` que no hace fallar nada; E09 no toca el código que lo produce y no se ha comprobado si también sale en el tronco.
- `git status --porcelain` vacío después de ejecutar.

## Notas (no bloquean)
- El comentario de `dummies.ts:51` dice «suben un 30 % y un 50 %»: en extremidades es +25 %, y el retroceso fuerte no cambia (2,4 antes y ahora).
- `dummies.ts:679-680`: un empujón sobre una torreta viva le guarda una velocidad de vuelo que nunca se usa, porque las torretas no tienen ragdoll (`dummies.ts:696`). Inofensivo hoy.
- `tests/e09.test.ts` congela un ragdoll que ya existía; el caso de morir durante la parada está revisado solo por lectura.

## Conflictos (`git merge-tree` contra el resto)
- Ninguno con E05–E08 ni con E10. Con E10 comparten `gun.ts` y `main.ts` en huecos distintos y fusionan limpio.

## No visto en juego
- Aspecto de la torreta (modelo nuevo, sin capturas antes/después), intensidad del retroceso, sonido de la parada y suspensión real durante la súper. Hace falta que el usuario lo mire en el build de integración.

REFUSAL: sin REFUSAL.
