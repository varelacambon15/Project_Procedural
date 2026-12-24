# Avisos de escuadra por rol — informe

Medición: `tools/squad-avisos.ts 2000 1` (tick puro simulado; escena/radio por parseo). Cadena: `roleTelegraph`/`Squad.tick` → `waves.ts:476` → `radio.ts:73`.

| Rol | Aviso declarado | Retardo/dato | Consumidor | Antes | Después |
|---|---|---|---|---:|---:|
| `press` | `charge` (`squadai.ts:225`) | 0,5s `lean_blade` | `waves.ts:476`→`radio.ts:73` | 0 | 0 |
| `shield` | `order_advance` (`:226`) | 0,5s `brace_front` | ídem | 0 | 0 |
| `snipe` | `spot` (`:227`) | 0,5s `kneel_scope` | ídem | 0 | 0 |
| `heal` | `healing` (`:228`) | 0,5s `reach_emitter` | ídem | 0 | 0 |
| `support` | `suppress` (`:229`) | 0,5s `shoulder_gun` | ídem | 0 | 0 |
| `flank` | `order_flank` (`:230`) | 0,5s `crouch_run` | ídem | 0 | 0 |
| `cover` | `order_advance` (`:231`), excluido en `squad.ts:140` | 0,5s `low_brace` | no se emite | 0 | 0 |
| Mudos no hablan (glitch, caster, jefes) | `squad.ts:35-36` | — | filtro en cada emisor | 2000/103974 | 0/101974 |
| Banco: 13 situaciones × 4 voces con línea | `radio.ts:5-9`; `indice.json` | — | `radio.ts:22,74-77` | 0/193 | 0/193 |
| `kill`/`taunt` en banco sin emisor | `radio.ts:7` | — | nadie los emite* | 2/13 | 2/13* |
| Pose/retardo con consumidor | `squadai.ts:24-25,222` | 0,5 s | ninguno* | 1/2 | 1/2* |

## Arreglo

- **Voz del repliegue en boca de un mudo** (`src/game/squad.ts:211`): `eliteDownAlert` elige al vivo más cercano sin mirar `MUTE` (`squadai.ts:211-219`), único emisor sin guarda (los demás van filtrados por tipo). En 2000/2000 semillas el `order_retreat` lo «decía» el glitch/caster cercano. Una línea filtra su voz; el repliegue queda intacto. Mudos 2000 → 0.

## Peticiones renovadas (exactas)

- **Pose/retardo de `roleTelegraph`** (la de `ia-reaccion`, abierta): `squad.ts:141` solo lee `.cue`; 0 lecturas de `.wind`/`.pose` en `src/game`. Cableado: emitirlos en el aviso (`squad.ts:20-33,141`), reenviarlos en `waves.ts:475-476`, aplicar pose+espera en el Dummy (`dummies.ts`). En puro los datos son coherentes: 0,5s en 7/7, poses únicas, cues en `SITUATIONS`.
- \*`kill`/`taunt`: solo existen en `radio.ts:7` y en el banco (3 líneas por voz); el único `radio.say` (`waves.ts:476`) lleva avisos de escuadra. Sembrarlos exige decidir disparadores en partida.

## No verificado

Escuadra en partida real: poses/avisos vistos, mezcla de la radio con el pool lleno.

Pruebas: `tsc --noEmit` 0; `squad-avisos` 8/8; `squad`+`squadai`+`radio` verdes secuencial (42 en total con el nuevo).
