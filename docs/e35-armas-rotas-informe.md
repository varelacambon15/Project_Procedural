# E35, armas rotas: informe

Rama `claude/e35-armas-rotas`, desde `sonnet/e35`. El commit WIP (`0881488a`) está revisado y se conserva.

## Qué pasaba y qué se ha hecho
| Arma | Causa | Regla |
|---|---|---|
| AT-762 | Una cara de corte del guardamanos (krone-sg, tundra-7) asomaba y tapaba la vista | `sinTapasDeCorte` la quita |
| AT-762, semilla 750737 | La culata se unía por su caja: quedaba a 38 mm del cajón | `pegar.ts` mide el hueco en la malla y lo cierra |
| TSF-6845N y su mira | La misma cara obligaba a subir las miras hasta 12 cm | La misma regla |
| PC-10C | Bloque macizo sobre la corredera que no se lee como mira | Ninguna pistola lo monta |
| A7 Ironjaw | Se quedaba sin guardamanos si no era de su época | Se usa el equivalente de la época |
| 48V | Malla dañada de `x-ak12` | Arreglado en `claude/armas-pack` |
| Finch 57 | Rayas sueltas y un raíl flotando | Arreglado en `claude/detalle-armas` |

**Bases sin empuñadura (E15):** la llevan moldeada en la culata (sr410 y vsv, en el cajón). Solo fallaba la culata recta del mosin prestada a la vorona-d y la rpd (Lark, Behemoth 4): ya no se presta.

## Commits
- `0881488a`: tapas de corte, guardamanos y pistolas.
- El siguiente: pegado por malla y culata del mosin.

## Tests
Verdes: `e35armas` (5), `generator` (28), `variedad1712`, `armas-geo`, `armas_feas`, `e15armas`, `grip_target`, `grip89`, `handhold`, `miras_fijas`, `kit`, `silueta1612`. `tsc` limpio.

## Verificado
Capturas del arma suelta (SwiftShader). Con esta rama, `armas-pack` y e31 juntas, la AT-762 750737 sale entera; en 239 armas solo 2 necesitaron pegado, de 3 mm como mucho.

## Hay que saberlo
- **El arreglo completo necesita las otras dos ramas.** Aquí siguen los modelos dañados: en la 750737 la regla no actúa y la culata sigue separada; HPT-24 sigue partida.
- EJR-155, «Finch 57-A» y «A7 Ironjaw» no aparecieron con ese nombre exacto. Se miraron las variantes 57-CA, 57-C, 57-LB3 y 57. De la EJR-155 no puedo decir que esté arreglada: hace falta su semilla.
- Falta mirarlas en primera persona con GPU.
