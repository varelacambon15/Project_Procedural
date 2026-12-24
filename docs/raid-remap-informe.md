# Remapeo de `raid.ts:393` — informe

Medición: `tools/raid-remap.ts 2000 1`. En esta base (`49e9068d`) no existe la palabra `remap` en `raid.ts`: la línea 393 es la selección de tipo al empezar la sala, heredada de `objetivos-sala` en la unión.

| Invariante | Promete (cita) | Antes | Después |
|---|---|---:|---:|
| Selección según contrato (`taskFits`, 2000 semillas) | `roomtask.ts:261`; `raid.ts:393` | 0/2000 | 0/2000 |
| Identidad si el tipo pedido cabe | `roomtask.ts:261` (estricto `>`) | 0/2000 | 0/2000 |
| Función pura exportada y consumida en `beginTask` | `raid.ts:391-393` | 3/4 | 0/4 |
| Umbrales, filtro del reparto y presa de `hunt` intactos | `roomtask.ts:261`; `raidgen.ts:515`; `raid.ts:395` | 0/3 | 0/3 |

## Qué remapea la línea

- Entrada: el tipo pedido (`escort|defend|reactor|hack|hunt`, `roomtask.ts:11-12`) y el suelo alcanzable de la sala (`RoomGrid.area`, `roomtask.ts:261`).
- Salida declarada: si cabe, él mismo; si no, el primero de `TASK_KINDS` que cabe; `null` si ninguno cabe, y `beginTask` devuelve `false` (la sala se queda limpiando, `raid.ts:1732`).
- Hipótesis descartada por medida: remapear a `escort` sin recorrido. `escort` comparte el umbral máximo (90) con `reactor`, así que remapear a escort es inalcanzable: 0 casos en 2000 semillas y 0 entregas de escort no-identidad en tests.
- Defecto real: la selección vivía inline en `beginTask`, sin función pura medible ni reutilizable. Era correcta (réplica fiel 0/2000, 413 remapeos), pero no verificable por contrato.

## Arreglo

Extracción sin cambio de comportamiento a `remapTaskKind(kind, g)` en `roomtask.ts` (identidad / primer tipo que cabe / `null`), consumida en `raid.ts:393` con el mismo `false` si no hay cupo. Mismos 413 remapeos de 2000 antes y después.

## Heredados citados sin recontar

- Generación de salas de `niveles-sanos`/`salas-secretas`: no recontada; solo se cita el filtro de recorrido del reparto (`raidgen.ts:515`, escolta solo si `max(w,d) >= 24`).
- **Pose fina articular** (`animHumanoid`, `dummies.ts:1527`): citada sin recontar; sigue exigiendo revisión visual.

## Peticiones renovadas

Ninguna nueva en `main.ts`/Three: el remapeo y su consumidor viven en `roomtask.ts`/`raid.ts`.

## No verificado

Incursión jugada con el remapeo: sala cuyo objetivo pedido no cabe en su suelo real y pasa al primer tipo que sí cabe, o se queda limpiando si no cabe ninguno.

Pruebas: `tsc --noEmit` 0; `raid-remap` 7/7 secuencial. Sin suites de salas.
