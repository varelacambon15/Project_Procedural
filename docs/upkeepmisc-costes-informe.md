# Upkeep+Misc de `update` — informe

Medición: `tools/upkeepmisc-costes.ts`, dt 1/60, calentamiento excluido, 600 ticks/estado ×2 (contención de A ±5–10 %). Sonda `upkeepProbe` (`dummies.ts:252`) solo DESPUÉS; suma = total por bloque (dif. 0 µs).

| Subbloque/bloque | Tiempo/llamada | Cita | Trabajo |
|---|---|---|---|
| Timers | ~0 µs | `dummies.ts:1990` | `stun/hold/vuln/dodge--` |
| Callees menudos | ~0 µs | `:1991-1994` | `cutTick`, `tickMarks`, `nivel` |
| Estasis | ~0 µs | `:2009` | solo con `stasisB`; `stasisTick` caja negra |
| Suelo+lift | ~0 µs | `:2016` | `groundY` y clamp de altura |
| Stagger+knock | ~0 µs | `:2022` | `staggerT--`, desplazamiento por knock |
| Caída+held | ~0 µs | `:2028` | `fallCd/recentDmg/fallT/reload`, calc. `held` |
| **Upkeep total** | **1–2 µs** | `:1981-2028` | 600/600 en los 5 estados |
| Glitch | 0 µs; 2 µs en tipo glitch | `:2206` | salto/parpadeo y loop de `mats` |
| Patrulla | ~0 µs | `:2222` | lerp por `path`, giro, `walkT` |
| Burn+emit | ~0 µs | `:2237` | daño cada 0,5 s; `gore.bit` cada 0,05 s |
| Muelles | 0–2 µs | `:2254` | `pushOff/flinch/hit*/kick/limp/snap` |
| **Misc total** | **0–4 µs (vivo 2–3)** | `:2192-2254` | 600/600 por estado |

## Estados reproducidos

Vivo, estasis (`stasisB` fijado, `t=20`), glitch (tipo glitch), patrulla (sin chase, `path` fijada) y quemadura (`burnT/burnDps` fijados). Sin optimización: ningún duplicado medido (todo ≤1 µs salvo muelles/glitch).

**Cierre del mapa:** quedan subdivididos todos los bloques de `Dummy.update`: animación (53), mapa (54), final/barra (55), `stepFeet` (56), `poseLegs` (57), `SoftFall` (58), combate (59) y Upkeep+Misc (60).

**Sonda apagada** en varianza (externa 1–28 µs/tick entre pasadas), sin sobrecoste aislable.

## Heredado citado sin recontar

`anim-costes` (53): 2–9 µs. `dummytick-costes` (54): `update` 15–56 µs. `deathbar-costes` (55): final 12–22 µs. `stepfeet-costes` (56): 10–14 µs. `poselegs-costes` (57): 0 % repetidos en mover. `softfall-costes` (58): dormido <1 µs. `combatmove-costes` (59): 3–4 µs. Construcción 30–52. Pose fina: visual intacta.

## Peticiones

Dueños de `footwork.ts` (evidencia 57) y `softfall.ts`; pose fina con capturas para el director; `bossbar.ts` para C; kit/`coverMeshes` (`props/mesh.ts:82`), `decalMesh` (`surfmesh.ts:39`), luces y `buildSigns` (`signage.ts:143`) para D; matriz en `fuse`; deco archivada; memoria de caché de hojas (52).

## No verificado

Máquina parada/GPU; estasis/burn/glitch de partida (aquí estímulos fijados); navegador/jugador real; población viva vs techo; muestra reducida. Pruebas: `tsc` 0; test 2/2.
