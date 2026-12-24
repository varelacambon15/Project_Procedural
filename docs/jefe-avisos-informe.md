# Avisos de jefe — informe

Medición: `tools/jefe-avisos.ts 2000 1` (spawn real de jefe + emisor puro por semilla). Eventos: entrada de oleada en `waves.ts:205` (`spawn`), fases del Núcleo en `waves.ts:853`, de etapa en `bossfight.ts:224`, genérica de incursión en `raid.ts:1806`.

| Invariante | Promete (cita) | Antes | Después |
|---|---|---:|---:|
| Entrada de jefe de oleada con aviso propio (50 spawns + 2000 sem.) | `waves.ts:205`; cue existente warnsfx | 1044/2050 | 0/2050 |
| Repeticiones por episodio | una emisión por spawn | 0/50 | 0/50 |
| Sin voz de radio en el aviso (41 kinds) | no es voz: guarda MUTE no aplica | 8/41 | 0/41 |
| Fases con announce+phaseBlow y goal de incursión (5 cites) | `waves.ts:853`; `bossfight.ts:224`; `raid.ts:1762,1806` | 0/5 | 0/5 |

## Inventario

- **Arena (oleadas)**: el jefe (`warden` cada 5 oleadas, `waves.ts:48-49,197`; `mech` mini-jefe) entraba solo con el chime genérico `onWaveStart` (`main.ts:1789`, no tocado) y su barra. Ningún aviso específico: hueco medido (50/50 spawns a 0 avisos propios).
- **Incursión**: la entrada ya anuncia texto (`sb.<kind>.goal`/`core.goal`/`rd.goal.boss`, `raid.ts:1762`); las fases ya avisan texto + `phaseBlow` (`waves.ts:853`, `bossfight.ts:224` con su sfx, `raid.ts:1806`). Citados intactos.

## Arreglo

- **Emisor puro** `bossEnterWarn(isBoss)` en `enemyai.ts` (junto a `robotWind`): jefe → `{charge, 0,6 s, heavy}`; no jefe → `null`. Cue `charge` de warnsfx ya existente, sin audio nuevo.
- **Relevo** en `waves.ts:205` (`spawn`): al aparecer un jefe de oleada emite `onWarn` una vez, en su punto de aparición. `spawnAt` no se toca: las incursiones ya anuncian su goal y no doblan.
- **Guarda**: no es voz de escuadra sino sonido posicional (el mismo canal que ya avisa los ataques del jefe vía `main.ts:1773`), así que la guarda `MUTE` de radio no aplica — `warden`/`boss` están en esa lista y sus ataques suenan igual. Medido: ningún spec lleva `situacion`/`voz`.

## Heredados citados sin recontar

- **Fases de `jefes-fases`** (`kimi/b-jefes-fases`, commits `95ccbbcb` etapa y `1fbfc2ce` núcleo): umbrales, monotonía y transiciones secuenciales ya medidos allí; aquí solo se cita su relevo de aviso, sin recontar ni tocar las máquinas.
- Avisos previos (`torreta-avisos`, wind de rol, meleeWind): citados intactos por parseo en tests, sin ejecutar sus ramas (no están en esta base).
- **Pose fina articular** (`animHumanoid`, `dummies.ts:1527`): citada sin recontar.

## Peticiones renovadas

Ninguna en `main.ts`: el relevo usa `onWarn`, ya cableado a sonido (`main.ts:1773`). Queda por oír en partida (abajo).

## No verificado

Avisos de jefe oídos en partida: el `charge` pesado al aparecer el warden de la 5.ª oleada y el texto/phaseBlow de cada cambio de fase en incursión.

Pruebas: `tsc --noEmit` 0; `jefe-avisos` 5/5 + `avisos-ataque` existente 1/1 (6 en total, secuencial). Sin suites.
