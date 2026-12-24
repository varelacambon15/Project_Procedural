# Catálogo de enemigos: lo declarado — informe

Medición: `tools/enemigos-catalogo.ts 2000 1` sobre datos puros (41 tipos de `KINDS`; oleadas, defensa, raid y niveles a mano con rng sembrado). Sin defectos: ningún arreglo de código.

| Invariante | Promete | Antes | Después |
|---|---|---:|---:|
| Clave = nombre, salud >0, nivel entero ≥1, sin duplicados | `dummies.ts:46-47,71-130` | 0/41 | 0/41 |
| Opcionales en rango (scale, fly, cy/top, gun, melee, flags, paint) | `dummies.ts:47-56` | 0/41 | 0/41 |
| Formas dentro del conjunto declarado | `dummies.ts:44-45` | 0/41 | 0/41 |
| Warden jefe, mech mini-jefe y jefes de etapa con flag `boss` | `dummies.ts:81,98,104-107`; `waves.ts:49,72` | 0 | 0 |
| Todo kind consumido existe (oleadas, defensa, raid, niveles a mano) | `waves.ts:47-76,208`; `defense.ts:83`; `raidgen.ts:87` | 0/1000 | 0/1000 |
| Tablas `waves.json`: kinds válidos, stats finitos ≥0, ranged válido | `waves.json` (speed/damage/ranged); `waves.ts:216` | 0 | 0 |
| Voces y referencias de `enemyai` existen; cobertura salvo exclusiones | `foedefs.ts:22-23`; `enemyai.ts:153,163` | 0/41 | 0/41 |
| Humanoides armados salvo apoyo declarado, con modelo asignado | `dummies.ts:222-228`; `enemymodels.ts:27-35` | 0/24 | 0/24 |

## Arreglos

Ninguno. Candidata descartada con evidencia: `overcharge` no está en `FOE_VOICES`, pero suena por `bossfx.ts:1-9,21` (jefes de etapa) y el conjunto sin voz ambiental está declarado en `tests/audio-enemigos.test.ts:60`. Añadirle voz allí duplicaría sonido.

## Cumplido por el llamador

- Velocidad/daño con reserva en el spawn (`waves.ts:216`, `??2.4` / `??8`): las tablas de `waves.json` cubren los kinds de oleada; el resto fija su persecución al aparecer.
- Jefe cada `bossEvery` y mini-jefe par: composición de `waves.ts:49,72` (aquí solo se verifican las fichas).
- El tipo `clone` se registra en el consumidor (`clonehunt.ts:370-372`, Three): fuera de los consumidores puros medidos.

## Peticiones

- Mover la ficha de `clone` a `KINDS` y su modelo a `HUMANOID_FOR_KIND` cuando se toque la caza del clon; hoy vive solo en `clonehunt.ts`. Sin urgencia.

## No verificado

Enemigos en partida real: mallas, IA, animaciones y sonido efectivo de cada tipo.

Pruebas: `tsc --noEmit` 0; `enemigos-catalogo` 9/9; `enemyai` 19/19; `audio-enemigos` 19/19 secuencial (declara el conjunto sin voz).
