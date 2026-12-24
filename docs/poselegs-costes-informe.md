# Coste de la llamada `poseLegs` — informe

Medición: `tools/poselegs-costes.ts`, dt 1/60, calentamiento excluido, ANTES (externa congelada) + 2 pasadas DESPUÉS (contención de A ±5–10 %). `footwork.ts` intacto, caja negra cronometrada desde `dummies.ts`. Sonda `poseProbe` (`:252`) solo DESPUÉS; su clave se construye antes de cronometrar (fuera de los µs).

| Bucket | Por llamada | Repetición exacta (completa / escalares) | Cita |
|---|---|---|---|
| Mover 2 m/s (alcance 5, objetivo a 30 m) | 6–9 µs (congelada 5–12) | 0/600 (0 %, 0/s) / 599/600 (99,8 %) | `dummies.ts:1528`; firma `footwork.ts:78` |
| Parado (objetivo propio) | 5–7 µs (congelada 3–6) | 330–599/600 (55–99,8 %; 33–60/s) / 599/600 | `dummies.ts:1528`; firma `footwork.ts:78` |

## Inventario

Llamada en `stepFeet` (`dummies.ts:1506`, 1/tick desde `:2280`): `poseLegs(this.footwork, m.rig, inner, g, s, P.y, this.feetW)`; `inner` = padre de `mov_muslo_der` con matriz recién actualizada, `g` el `LegGeo` cacheado, `feetW` la rampa 0→1. Contrato sin abrir: `poseLegs(fw, rig, inner, g, s, floor, w = 1): number` (`footwork.ts:78`) devuelve el error de tobillo y aplica rotaciones de pierna/pie. Igualdad completa = escalares + pies (`x,z,yaw,y,pitch`) + `matrixWorld` de `inner` (`dummies.ts:1521-1523`).

## Hallazgos

- **Mover: 0 repetidos exactos** en 600 (los pies avanzan); saltar por igualdad ahorra 0 ahí.
- **Parado: 55–99,8 % exactos** (con arma 55 %, el aim mueve la matriz; sin arma ~99 %). Techo con invariante del dueño: ~3–7 µs/tick/Dummy parado.
- Escalares solos: idénticos el 99,8 % en ambos; no discriminan.
- **Sonda apagada** en varianza (congelada 3–12 vs 5–11 µs), sin sobrecoste aislable.

## Heredado citado sin recontar

`stepfeet-costes` (56): `poseLegs` 7–10/5–8 µs. `deathbar-costes` (55): bloque 12–22 µs. `dummytick-costes` (54): `update` 15–56 µs. `anim-costes` (53): 2–9 µs. Construcción 30–52. Pose fina (`dummies.ts:1535` aprox.): visual intacta.

## Peticiones

- **Dueño de `footwork.ts`**: interior de `poseLegs`/`Footwork.step` y candidato saltar-IK-sin-cambio solo con su invariante de poses (números de repetición arriba; prohibido aquí).
- Pose fina con capturas para el director; `bossbar.ts` para C.
- Kit/`coverMeshes` (`props/mesh.ts:82`), `decalMesh` (`surfmesh.ts:39`), luces y `buildSigns` (`signage.ts:143`) para D.
- Matriz en `fuse`; deco archivada; memoria de caché de hojas (52).

## No verificado

Máquina parada/GPU; jugador real/navegador; velocidades fuera del rig (0 y 2 m/s); población viva vs techo; muestra reducida. Pruebas: `tsc` 0; test 2/2.
