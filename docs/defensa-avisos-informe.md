# Avisos de defensa — informe

Medición: `tools/defensa-avisos.ts 2000 1` (DefenseFx real + emisor puro por semilla). Entidad: núcleo en `defensefx.ts:26` (`CORE_HP 2500`, `defense.ts:66`); daño en `hitCore` (`defensefx.ts:210`).

| Invariante | Promete (cita) | Antes | Después |
|---|---|---:|---:|
| Cruce de umbral con aviso (50 setups + 2000 sem.) | 66 %/33 %, convención `raid.ts:1804` | 2050/2050 | 0/2050 |
| Repeticiones por umbral (reparar y recruzar) | una emisión por umbral y partida | 50/2050 | 0/2050 |
| Sin voz de radio en el aviso (8 casos) | devuelve números, no situación | 4/8 | 0/8 |
| Intactos: oleada/fin/HUD, decoy y escudo (55 checks) | `main.ts:2505,2510,2546,2732`; `defensefx.ts:210-214` | 0/55 | 0/55 |

## Inventario

- **Ya avisaba**: oleada (`df.wave`, `main.ts:2505`), oleada aguantada con chime (`df.cleared`, `:2510`), caída del núcleo (`df.end`, `:2546`) y HUD continuo con hp/escudo (`:2732`). Sin tocar.
- **Mudo**: el daño al núcleo. `hitCore` bajaba `core.hp` sin ningún sonido ni texto por umbral; solo se veía el número del HUD bajar. Con el robot de A el núcleo cayó en la oleada 2 (abajo): bajar de 2500 a 0 sin un solo aviso sonoro por el camino.

## Arreglo

- **Emisor puro** `coreAlerts(frac, seen)` en `defense.ts`: devuelve los umbrales `[0.66, 0.33]` recién cruzados y aún no avisados. El estado (qué ya sonó) lo guarda el relevo.
- **Relevo** en `hitCore` (`defensefx.ts:210`): tras aplicar el daño (después de decoy y escudo, que siguen mandando primero), emite `sound("boom")` —cue ya existente en el banco de defensa (`main.ts:2454`)— una vez por umbral. `setup` reinicia el conjunto: otra partida puede volver a avisar.
- **Guarda**: no es voz de escuadra (devuelve números, sin `situacion`), así que la guarda `MUTE` de radio no aplica; el cue es de efectos, el mismo canal que ya usan las torretas de defensa.

## Heredados citados sin recontar

- **Defensa s7 del robot** (`kimi/a-robot-jugador`, `56d9a2bb`, `docs/robot-jugador-informe.md`): `fin:nucleo-destruido` a los 115 s simulados en oleada 2. Citado sin recontar; la simulación de defensa no se toca, solo se emite.
- Avisos previos (torreta, jefe, wind de rol, melee): citados intactos por parseo en tests, sin ejecutar ramas ajenas (no están en esta base).
- **Pose fina articular** (`animHumanoid`, `dummies.ts:1527`): citada sin recontar.

## Peticiones renovadas

Ninguna en `main.ts`: emisor, relevo y cue viven en `defense.ts`/`defensefx.ts` y el banco existente. Queda por oír en partida (abajo).

## No verificado

Avisos de defensa oídos en partida: el `boom` al cruzar el 66 % y el 33 % de la vida del núcleo en plena oleada.

Pruebas: `tsc --noEmit` 0; `defensa-avisos` 6/6 + `defense` existente 2/2 (8 en total, secuencial). Sin suites.
