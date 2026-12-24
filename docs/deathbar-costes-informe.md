# Interior del bloque final de `Dummy.update` — informe

Medición: `tools/deathbar-costes.ts`, dt 1/60, calentamiento excluido, ANTES + 2 pasadas DESPUÉS (contención de A ±5–10 %). Sonda `deathProbe` (`dummies.ts:252`) solo DESPUÉS. Estados: sano, dañado (capa final 40 % + `engagedT=2`), muerto (`damage` letal, 0–4 s). Población rig: 56/57/35/35.

| Subbloque | Por llamada | Cita | Trabajo |
|---|---|---|---|
| Pose de muerte | vivo 0–1; muerto humanoide 39–92; robot ~1 µs | `dummies.ts:2232-2253` | caída/`SoftFall` (muerto humanoide), `body.rotation` |
| `mats` | 1–4 µs | `:2255-2258` | `emissive.copy/lerp` por material |
| Body+knock | 0–1 µs | `:2260-2268` | `body.position`; derribo si `fallT>=0` |
| `stepFeet` | humanoide vivo 7–13; resto ~0 µs | `:2270` (def. `:1504`) | `Footwork`+`poseLegs`; retorno si no humanoide |
| Scan | 0–1 µs | `:2272-2290` | recorte + opacidad de desintegración |
| Barra vida | 1–5 µs | `:2292-2314` | `hpW/lagW`, `querySelector`, toggles |
| Barra proyección | 0–2 µs | `:2315-2333` | `barPoint`, LOS 0,15 s, estilos si visible |
| **Bloque entero** | humanoide 12–22 µs; robot 6–8; muerto humanoide 49–103 | `:2231-2334` | suma de subbloques = total (dif. 0 µs) |

## Hallazgos

- **En vivos manda `stepFeet`, no la barra** (7–13 de 12–22 µs); el turno 54 la incluía en el bloque.
- **En muertos humanoides manda `SoftFall`** (39–92 µs); robot muerto, 8 µs el bloque.
- **Barra 1–7 µs con DOM falso** (cada `querySelector` crea un elemento: cota del harness, no del navegador). Barra inline en `dummies.ts`; solo `layoutBossBars` (`bossbar.ts`, `:29`) es caja negra de UI.
- **Sonda apagada** en varianza del ANTES (15–58 vs 15–55 µs). Sin duplicado aislado: `querySelector`/`mats` candidatos miden 1–4 µs y el DOM falso distorsiona; no se toca sin DOM real.

## Heredado citado sin recontar

`dummytick-costes` (54): bloque final 11–19/3–5 µs, tick-techo 900–1840 µs. `anim-costes` (53): `animHumanoid` 2–9 µs. Construcción: `buildMap` 30–48, compuertas 49–52. Pose fina (`dummies.ts:1535` aprox.): visual intacta.

## Peticiones

- `layoutBossBars` (`bossbar.ts`) para C; pose fina con capturas para el director.
- Kit/`coverMeshes` (`props/mesh.ts:82`), `decalMesh` (`surfmesh.ts:39`), luces y `buildSigns` (`signage.ts:143`) para D.
- Matriz en `fuse`; deco archivada; memoria de caché de hojas (52).

## No verificado

Máquina parada/GPU; DOM real en navegador; población viva vs techo; `SoftFall` con Rapier; muestra reducida. Pruebas: `tsc` 0; test 3/3.
