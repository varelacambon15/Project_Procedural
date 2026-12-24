# Avisos de hack — informe

Medición: `tools/hack-avisos.ts 2000 1` (HackTask real + emisor puro por semilla). Evento: rastreo del pirateo de sala (`trace` 0..1, `roomtask.ts:181`; HUD con rastreo desde 0,25, `:210`).

| Invariante | Promete (cita) | Antes | Después |
|---|---|---:|---:|
| Umbral de rastreo con alarma (50 tareas + 2000 sem.) | 0,25/0,5/0,75; 0,25 declarado en `roomtask.ts:210` | 2050/2050 | 0/2050 |
| Repeticiones por umbral (bajar y resubir) | una alarma por umbral y tarea | 50/2050 | 0/2050 |
| Sin voz de radio en el aviso (7 casos) | devuelve números, no situación | 3/7 | 0/7 |
| Intactos: progreso, corte, enlace, fin (57 checks) | `raid.ts:440-460`; `main.ts:1958` | 0/57 | 0/57 |

## Inventario

- **Ya avisaba**: corte (`squad`+`ob.hack.cut`, `roomtask.ts:200`), reparado (`step`+`relayOk`, `:191`), enlace perdido (`ob.hack.lost`, `:195`), fin `done`/`fail` (`raid.ts:459-465`) y textos `hk.*`. Sin tocar.
- **Mudo**: el rastreo. Fuera del anillo sube hasta 1 y se pierde el pirateo (`:202`) sin aviso; solo el HUD enseñaba el % desde 0,25. En campaña no aplica.

## Arreglo

- **Emisor puro** `traceAlerts(trace, seen)` en `roomtask.ts`: devuelve los umbrales recién cruzados y aún no avisados en esa tarea.
- **Relevo**: `HackTask` emite el evento nuevo `alarm` una vez por umbral (el conjunto se guarda en la tarea: transmitir baja el rastreo, pero resubir no repite). `raid.ts` lo pasa a `onTask("alarm")`, ya cableado al `gateSound` de `main.ts:1958`. Sin `main.ts` ni audio nuevo.
- **Guarda**: no es voz de escuadra (devuelve números, sin `situacion`), así que la guarda `MUTE` de radio no aplica; es el canal de alarma de sala ya existente (el del reactor).

## Heredados citados sin recontar

- **Objetivos de sala** (`objetivos-sala`, `hack-objetivo`): ya medidos allí; aquí no se toca la lógica, solo se emite.
- Textos `hk.*` (`productores-textos`/`recompensas-textos`): citados intactos.
- Avisos previos (defensa, jefe, torreta, rol/melee, fases): citados por parseo, sin ejecutar ramas ajenas (no están en esta base).
- **Pose fina articular** (`animHumanoid`, `dummies.ts:1527`): citada sin recontar.

## Peticiones renovadas

Ninguna en `main.ts`: emisor, evento y relevo viven en `roomtask.ts`/`raid.ts` y el canal `alarm` ya cableado.

## No verificado

Avisos de hack oídos en partida: la alarma al cruzar el 25 %, 50 % y 75 % de rastreo en una sala de pirateo de incursión.

Pruebas: `tsc --noEmit` 0; `hack-avisos` 6/6 + `hack-objetivo` 4/4 + `hack` 2/2 existentes (12 en total, secuencial). Sin suites.
