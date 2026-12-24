# Interior de `stepFeet` — informe

Medición: `tools/stepfeet-costes.ts`, dt 1/60, llamadas directas tras 60 ticks reales (excluidos), ANTES + 2 pasadas DESPUÉS (contención de A ±5–10 %). En movimiento, cada llamada adelanta el grupo a 2 m/s al objetivo, como la persecución real. Sonda `stepProbe` (`dummies.ts:252`) solo DESPUÉS y solo rama activa.

| Subbloque | Mover / parado | Cita | Trabajo |
|---|---|---|---|
| Prep | ~0 / ~0 µs | `dummies.ts:1509-1515` | `duck/coverK`, escala, `aim` |
| `Footwork.step` | 1–3 / 1 µs | `:1516`; `footwork.ts:31` | planta pies, fase, `dip` objetivo (caja negra) |
| Dip | ~0 / ~0 µs | `:1518-1519` | `feetW` + `body.position.y` |
| Matrices | ~1 / ~1 µs | `:1520` | `updateWorldMatrix` de cuerpo e `inner` |
| `poseLegs` | 7–10 / 5–8 µs | `:1520-1523`; `footwork.ts:78` | IK de ambas piernas, `slerp` muslo/espinilla/pie (caja negra) |
| **Total activa** | **10–14 / 7–11 µs** | `:1504` | suma = total (dif. 0 µs) |

## Entrada y frecuencia

Definición `dummies.ts:1504`. Retorna sin medir si no hay humanoide (`:1505`) o cuerpo «off» (muerto/ragdoll/derribo/suelto/aire/estasis/sin `inner`, `:1506-1507`); `legGeo` va una vez por Dummy (`:1508`, lo paga el calentamiento). Llamador: bloque final de `update`, 1/tick (`:2271`); vivo en movimiento, rama activa cada tick (20/20 en test). Parado = objetivo propio, strafe anulado.

## Hallazgos

- **`poseLegs` domina también parado** (IK cada tick con pies quietos): el coste es la IK/tick, no la zancada.
- **Sonda apagada** en varianza del ANTES (9–22 vs 7–27 µs), sin sobrecoste aislable.
- Candidato (saltar IK sin cambio) en `footwork.ts` caja negra: exige invariante de poses; no se toca. `poseLegs` solo lo llama `stepFeet`.

## Heredado citado sin recontar

`deathbar-costes` (55): `stepFeet` 7–13 µs, bloque 12–22 µs. `dummytick-costes` (54): `update` 15–56 µs. `anim-costes` (53): `animHumanoid` 2–9 µs. Construcción 30–52. Pose fina (`dummies.ts:1535` aprox.): visual intacta.

## Peticiones

- Interior de `footwork.ts` (`Footwork.step`/`poseLegs`) para su carril; `bossbar.ts` para C; pose fina con capturas para el director.
- Kit/`coverMeshes` (`props/mesh.ts:82`), `decalMesh` (`surfmesh.ts:39`), luces y `buildSigns` (`signage.ts:143`) para D.
- Matriz en `fuse`; deco archivada; memoria de caché de hojas (52).

## No verificado

Máquina parada/GPU; jugador real/navegador; población viva vs techo (41/43/23+23); muestra reducida; retornos tempranos. Pruebas: `tsc` 0; test 2/2.

