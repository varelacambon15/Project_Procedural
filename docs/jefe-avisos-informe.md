# Avisos de jefe — informe

Medición: `tools/jefe-avisos.ts 2000 1` (spawn real de jefe + emisor puro por semilla). Eventos: entrada de oleada en `waves.ts:205` (`spawn`), fases del Núcleo en `waves.ts:853`, de etapa en `bossfight.ts:224`, genérica de incursión en `raid.ts:1806`.

| Invariante | Promete (cita) | Antes | Después |
|---|---|---:|---:|
| Entrada de jefe de oleada con aviso propio (50 spawns + 2000 sem.) | `waves.ts:205`; cue existente warnsfx | 1044/2050 | 0/2050 |
| Repeticiones por episodio | una emisión por spawn | 0/50 | 0/50 |
| Sin voz de radio en el aviso (41 kinds) | no es voz: guarda MUTE no aplica | 8/41 | 0/41 |
| Fases con announce+phaseBlow y goal de incursión (5 cites) | `waves.ts:853`; `bossfight.ts:224`; `raid.ts:1762,1806` | 0/5 | 0/5 |

## Inventario

- **Arena**: el jefe (`warden` cada 5 oleadas, `waves.ts:48-49,197`; `mech` mini-jefe) entraba solo con el chime genérico `onWaveStart` (`main.ts:1789`, no tocado) y su barra: 50/50 spawns sin aviso propio.
- **Incursión**: entrada con texto (`sb.<kind>.goal`/`core.goal`/`rd.goal.boss`, `raid.ts:1762`) y fases con texto + `phaseBlow` (`waves.ts:853`, `bossfight.ts:224`, `raid.ts:1806`). Intactos.

## Arreglo

- **Emisor puro** `bossEnterWarn(isBoss)` en `enemyai.ts` (junto a `robotWind`): jefe → `{charge, 0,6 s, heavy}`; no jefe → `null`. Cue `charge` de warnsfx ya existente, sin audio nuevo.
- **Relevo** en `waves.ts:205` (`spawn`): `onWarn` una vez al aparecer, en su punto. `spawnAt` no se toca (incursiones ya anuncian su goal).
- **Guarda**: no es voz sino sonido posicional (canal de `main.ts:1773`): la guarda `MUTE` de radio no aplica — `warden`/`boss` están en esa lista y sus ataques suenan igual. Ningún spec lleva `situacion`/`voz`.

## Heredados citados sin recontar

- **Fases de `jefes-fases`** (`95ccbbcb`, `1fbfc2ce`): umbrales y transiciones ya medidos allí; aquí solo se cita su relevo, sin recontar.
- Avisos previos (torreta, wind de rol, meleeWind): citados intactos por parseo, sin ejecutar ramas ajenas (no están en esta base).
- **Pose fina articular** (`animHumanoid`, `dummies.ts:1527`): citada sin recontar.

## Peticiones renovadas

Ninguna en `main.ts`: el relevo usa `onWarn`, ya cableado a sonido (`main.ts:1773`). Queda por oír en partida (abajo).

## No verificado

Avisos de jefe oídos en partida: el `charge` pesado al aparecer el warden de la 5.ª oleada y el texto/phaseBlow de cada cambio de fase en incursión.

Pruebas: `tsc --noEmit` 0; `jefe-avisos` 5/5 + `avisos-ataque` existente 1/1 (6 en total, secuencial). Sin suites.
