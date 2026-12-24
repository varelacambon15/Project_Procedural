# Avisos de sala — informe

Medición: `tools/sala-avisos.ts 2000 1` (Raid real con `tests/salabot` + emisor puro sobre mapas por semilla). Evento: entrada a sala en `begin` (`raid.ts:1676`); la limpieza ya anunciaba (`clear`, `raid.ts:1914`).

| Invariante | Promete (cita) | Antes | Después |
|---|---|---:|---:|
| Entrada purge con aviso (12 incursiones + 2000 sem.) | `rd.goal.purge` en i18n; `raid.ts:1765` | 3411/3411 | 0/3411 |
| Repeticiones al re-entrar | `started` lo guarda (`raid.ts:1639`) | 12/3403 | 0/3403 |
| Sin voz de radio (3 objetivos) | clave de texto, sin situación | 3/3 | 0/3 |
| Intactos: campaña/jefe/tarea/timed/limpieza (10 checks) | `raid.ts:1759,1762,1764,1930,1934`; `main.ts:1943` | 0/10 | 0/10 |

## Inventario

- **Ya avisaba**: campaña (`cp.goal.*`, `raid.ts:1759`), jefe (`sb.*.goal`/`core.goal`/`rd.goal.boss`, `:1762`), tarea de sala (`ob.goal.*`, `:1764`), oleadas y contrarreloj con sala sellada (`rd.goal.waves/timed`, `:1765`) y limpieza (`onClear` → toast `rd.cleared`, `main.ts:1943`). Sin tocar.
- **Mudo**: la entrada a la sala normal `purge`. `populate()` (`raid.ts:247`) marca pre-pobladas casi todas esas salas al generar el nivel, y `begin` solo anunciaba su objetivo si no eran `pre`: entraban sin ningún aviso de objetivo. La salida no es un evento (las compuertas suenan al abrir en `updateGates`).

## Arreglo

- **Emisor puro** `roomGoalSay(goal)` en `raidgen.ts`: la clave declarada `rd.goal.<objetivo>`.
- **Relevo** en `begin` (`raid.ts:1765`): la rama llana anuncia también en salas pre-pobladas. Las pre siguen sin barreras ni refuerzos (`:1766` intacto); solo cambia el aviso de entrada. `started` sigue mandando: re-entrar no repite.
- **Guarda**: no es voz de escuadra sino la clave de texto ya declarada, así que la guarda `MUTE` de radio no aplica.

## Heredados citados sin recontar

- **Objetivos de sala** (`objetivos-sala`): alcances y tareas ya medidos allí; no se toca su lógica.
- **Reparto de campaña** (`campana-reparto`): citado intacto.
- Avisos previos (hack, defensa, jefe, torreta, rol/melee, fases): citados por parseo y ejecución de sala, sin ejecutar ramas ajenas (no están en esta base).
- **Pose fina articular** (`animHumanoid`, `dummies.ts:1527`): citada sin recontar.

## Peticiones renovadas

Ninguna en `main.ts`: emisor y relevo viven en `raidgen.ts`/`raid.ts` y reutilizan el canal `announce` ya cableado.

## No verificado

Avisos de sala oídos en partida: el texto de objetivo al entrar en una sala purge normal de una incursión.

Pruebas: `tsc --noEmit` 0; `sala-avisos` 4/4 + `roomsets` existente 4/4 (8 en total, secuencial). Sin suites.
