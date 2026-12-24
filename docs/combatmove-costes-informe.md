# Bloque de combate+movimiento — informe

Medición: `tools/combatmove-costes.ts`, dt 1/60, calentamiento excluido, 600 ticks/estado ×2 pasadas (contención de A ±5–10 %). Bloque: `if (chase && alive && !held)` (`dummies.ts:2014`). Sonda `combatProbe` (`:252`) solo DESPUÉS; suma = total (dif. <1 µs).

| Subbloque | Tiempo/llamada | Cita | Trabajo |
|---|---|---|---|
| Prep+target | 0–1 µs (todos) | `:2014-2056` | vector a objetivo, `d`, `cd--`, disparo al expirar `windT` |
| LOS periódico+`inReach` | ~0 µs | `:2057-2066` | `segmentBlocked` cada 0,3 s (31–32/600) |
| Desplazamiento | 0–1 µs | `:2067-2081` | `steer`+avance; cyberpistol rodea (posX ±0,84 m) |
| Combate en alcance | 0–1 µs con LOS; 4–5 sin LOS | `:2082-2125` | `seen` LOS/tick (632/600), strafe, arco, disparo |
| Giro+reloj de paso | 0–2 µs | `:2126-2165` | `turnToward`, `aimW`, `walkT` |
| **Total bloque** | **3–4 µs (sin LOS 4–7)** | `:2014` | 600/600 llamadas por estado |

## Estados reproducidos en el rig

- **Persigue**: objetivo a 30 m, alcance 5, `cd` 99 → avanza 20 m en 600 ticks, 0 disparos (5 tipos).
- **Alcance**: a 10 m, alcance 20, `cd` 0, intervalo 0,5, `needsLos`, sin cajas → 19 disparos/600, `seesPlayer=true`.
- **Alcance-sinLOS**: igual con muro `setBlockers` (±30 m, z 4–4,6) → 0 disparos, `sees=false`, pegado al muro (z 3,68).

## Hallazgos

- El bloque (3–4 µs) confirma el heredado 1–5 µs; solo manda combate-sinLOS (4–5 µs, `steer` contra el muro con 1 caja).
- **Sin optimización**: LOS periódico y `seen`/tick alimentan consumidores distintos (`seesPlayer` frente a `spotT`/disparo); reutilizar cambiaría la cadencia y en el rig cuestan ~0 µs.
- **Sonda apagada** en varianza (6–26 µs/tick externo), sin sobrecoste aislable.

## Heredado citado sin recontar

`dummytick-costes` (54): bloque 1–5 µs, `update` 15–56 µs. `anim-costes` (53): 2–9 µs. `deathbar-costes` (55): bloque final 12–22 µs. `stepfeet-costes` (56): 10–14 µs. `poselegs-costes` (57): 0 % repetidos en mover. `softfall-costes` (58): dormido <1 µs. Construcción 30–52. Pose fina: visual intacta.

## Peticiones

- Dueños de `footwork.ts` (evidencia 57) y `softfall.ts`; pose fina con capturas para el director; `bossbar.ts` para C.
- Kit/`coverMeshes` (`props/mesh.ts:82`), `decalMesh` (`surfmesh.ts:39`), luces y `buildSigns` (`signage.ts:143`) para D.
- Matriz en `fuse`; deco archivada; memoria de caché de hojas (52).

## No verificado

Máquina parada/GPU; jugador real/navegador; LOS/`steer` con cajas reales (aquí 0–1); spider/hound/drone/sentinel sin muestrear; población viva vs techo; muestra reducida. Pruebas: `tsc` 0; test 2/2.
