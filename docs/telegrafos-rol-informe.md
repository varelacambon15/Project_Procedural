# Telégrafo de rol consumido — informe

Medición: `tools/telegrafos-rol.ts 2000 1` (emisión y repliegue en puro; consumo ejecutado en `Dummy`; relay citado). Cierra la petición de `squad-avisos`.

| Invariante | Promete (cita) | Antes | Después |
|---|---|---:|---:|
| Cada aviso de rol emite pose+wind con su cue | `squadai.ts:222-232`; `squad.ts:20,141` | 2000/2000 | 0/14625 |
| Cadena citada emisor → relay → Dummy | `squad.ts:141`; `waves.ts:476`; `dummies.ts` | 6/6 | 0/6 |
| Pose aplicada durante el wind y retirada al expirar (7 papeles) | `squadai.ts:24-25` (0,5 s) | 7/7 | 0/28 |
| Cue intacto por la radio | `squad.ts` `tg.cue`; `waves.ts:476`; `radio.ts:6-9` | 0/2001 | 0/2001 |
| Repliegue por élite caído intacto | `squadai.ts:211-219`; `squad.ts` `retreatT` | 0/2002 | 0/2002 |

## Qué se consumió y dónde

- **Emisor** (`src/game/squad.ts:20,141`): `Callout` gana `wind`/`pose`; el aviso de papel viaja con los tres campos del telégrafo (`tg.cue`, `tg.wind`, `tg.pose`). `cover` sigue sin anunciarse (`squad.ts:140`).
- **Relay** (`src/game/waves.ts:476`): releva `d.telegraph(c.pose, c.wind)` al muñeco del aviso aunque no haya radio ni listener; el `radio.say(situacion, …)` queda idéntico.
- **Consumidor** (`src/game/dummies.ts:250,1720,2231`): tabla `ROLE_TELEGRAPH_POSE` (cuánto suma cada pose a `lean`/`dip`/`roll`), método `telegraph(pose, wind)` y descuento del wind en `update()`: la pose se suma a la postura durante 0,5 s y se retira al expirar. Pose desconocida o wind ≤ 0: sin efecto.

## Peticiones renovadas (exactas)

- **Pose fina articular**: hoy la pose aplicada es de cuerpo (inclinación, agachado, alabeo); las poses nombradas (`kneel_scope`, `lean_blade`…) sugieren brazos/piernas. Eso vive en `animHumanoid` (`dummies.ts:1527`) y exige revisión visual en partida: no se fuerza desde datos.
- `kill`/`taunt` (`radio.ts:7`): siguen sin emisor, como se dejó citado en `squad-avisos`; no recontados aquí.

## No verificado

Escuadra con telégrafo de rol visto en partida: la postura de 0,5 s al cambiar de papel y si se lee bien a distancia de combate.

Pruebas: `tsc --noEmit` 0; `telegrafos-rol` 5/5; `squad`+`squadai`+`radio` verdes (39 en total, secuencial). `squad-avisos` no existe en esta base (`49e9068d`): su filtro de mudos llega con su rama en la unión.
