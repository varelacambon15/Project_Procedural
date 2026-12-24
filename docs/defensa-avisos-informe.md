# Avisos de defensa — informe

Medición: `tools/defensa-avisos.ts 2000 1` (DefenseFx real + emisor puro por semilla). Entidad: núcleo en `defensefx.ts:26` (`CORE_HP 2500`, `defense.ts:66`); daño en `hitCore` (`defensefx.ts:210`).

| Invariante | Promete (cita) | Antes | Después |
|---|---|---:|---:|
| Cruce de umbral con aviso (50 setups + 2000 sem.) | 66 %/33 %, convención `raid.ts:1804` | 2050/2050 | 0/2050 |
| Repeticiones por umbral (reparar y recruzar) | una emisión por umbral y partida | 50/2050 | 0/2050 |
| Sin voz de radio en el aviso (8 casos) | devuelve números, no situación | 4/8 | 0/8 |
| Intactos: oleada/fin/HUD, decoy y escudo (55 checks) | `main.ts:2505,2510,2546,2732`; `defensefx.ts:210-214` | 0/55 | 0/55 |

## Inventario

- **Ya avisaba**: oleada (`df.wave:2505`), aguantada con chime (`df.cleared:2510`), caída (`df.end:2546`) y HUD con hp/escudo (`:2732`). Sin tocar.
- **Mudo**: el daño. `hitCore` bajaba la vida sin sonido ni texto por umbral; solo el número del HUD. De 2500 a 0 sin un aviso (ver s7 abajo).

## Arreglo

- **Emisor puro** `coreAlerts(frac, seen)` en `defense.ts`: devuelve los umbrales `[0.66, 0.33]` recién cruzados y aún no avisados. El estado (qué ya sonó) lo guarda el relevo.
- **Relevo** en `hitCore` (`defensefx.ts:210`): tras el daño (decoy y escudo siguen primero), `sound("boom")` —cue existente (`main.ts:2454`)— una vez por umbral. `setup` reinicia: otra partida vuelve a avisar.
- **Guarda**: no es voz (devuelve números, sin `situacion`): la guarda `MUTE` no aplica; es cue de efectos, como el de las torretas de defensa.

## Heredados citados sin recontar

- **Defensa s7 del robot** (`kimi/a-robot-jugador`, `56d9a2bb`, `docs/robot-jugador-informe.md`): `fin:nucleo-destruido` a los 115 s simulados en oleada 2. Citado sin recontar; la simulación de defensa no se toca, solo se emite.
- Avisos previos (torreta, jefe, wind de rol, melee): citados intactos por parseo en tests, sin ejecutar ramas ajenas (no están en esta base).
- **Pose fina articular** (`animHumanoid`, `dummies.ts:1527`): citada sin recontar.

## Peticiones renovadas

Ninguna en `main.ts`: todo vive en `defense.ts`/`defensefx.ts` y el banco existente.

## No verificado

Avisos de defensa oídos en partida: el `boom` al cruzar el 66 % y el 33 % de la vida del núcleo en plena oleada.

Pruebas: `tsc --noEmit` 0; `defensa-avisos` 6/6 + `defense` existente 2/2 (8 en total, secuencial). Sin suites.
