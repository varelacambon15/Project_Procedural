# Subbloque `legs` al construir — informe

Medición `tools/dummybuildlegs-costes.ts` ×2 procesos: pasada 1 fría (primera creación/tipo; orden `basic→cyberrifle→guardian`) y pasada 2 caliente (24×). Tramo real inline en `build` `dummies.ts:1015-1043` (base `:1003-1024`), sin función propia ni relación con `poseLegs`; sonda `legsProbe` (`:252`, marcas `:1023-1043`) solo DESPUÉS; suma = total (dif. 0–43 µs). Contención de A ±5–10 %.

| Tipo/subbloque | Frío 1ª | Caliente | Cita | Trabajo |
|---|---|---|---|---|
| `basic` total `legs` | 4,13–4,67 ms | 0,47–0,55 ms | `dummies.ts:1015-1043` | 2 piernas, 2 rodillas, 14 mallas*, 6 hit |
| ↳ `base` (cadera/muslo/espinilla/pie ×2) | 3,29–4,23 ms | 0,31–0,42 ms | `:1027,1034` | 3/pierna, hitbox |
| ↳ `armor` (rodillera→suela ×2) | 0,28–0,70 ms | 0,12–0,15 ms | `:1040` | 4/pierna, sin hitbox |
| `cyberrifle` total | 1,06–1,51 ms | 0,36–0,43 ms | `dummies.ts:1015-1043` | ídem piernas |
| ↳ `base` / `armor` | 0,90–1,25 / 0,15–0,22 ms | 0,23–0,30 / 0,12 ms | `:1034,1040` | ídem |
| `guardian` total | 0,59–0,85 ms | 0,33–0,47 ms | `dummies.ts:1015-1043` | ídem piernas |
| ↳ `base` / `armor` | 0,38–0,63 / 0,19–0,20 ms | 0,21–0,35 / 0,11–0,12 ms | `:1034,1040` | ídem |

\*Final bajo pivotes: 16 (`bulkUp` añade 2). `vein` ~0,007 ms caliente (sin vena en muestra); `peana` 0 (spawn siempre con look, `waves.ts:213`). `roller` no corre el tramo (`buildRobot`).

**Cachés:** materiales de módulo al importar; `Capsule`/`Box` nuevas por pieza, sin caché por tipo; `PEANA_GEO` solo sin look. Frío = primera ejecución/JIT (`basic`: casi todo en `base`).

**Sonda apagada:** 1,74–2,25 ms ≈ ANTES; encendida añade marcas.

## Heredado citado sin recontar

`dummybuild-costes` (65): `legs`+`dress` ~40–60 % del `build` caliente. `dummycreate-costes` (64): creación 2,0–3,2 ms caliente. `Dummy.update` 53–60 (incl. `poseLegs` 57): 15–56 µs/llamada. `fuse`/`mergeStatic` 31–33: fundido por material. Construcción de mapas 30–52.

## Peticiones

Interiores de modelos/`coverMeshes` (`props/mesh.ts:82`), temas y `fuse` de `merge.ts` para sus dueños; dueño `footwork.ts` (evidencia 57) y `softfall.ts`; pose fina con capturas para director (pendiente, visual intacta); `decalMesh` (`surfmesh.ts:39`), luces, `buildSigns` (`signage.ts:143`) para D; barra `bossbar.ts` para C; matriz temporal en `fuse`; deco archivada sin ejecutar; caché de hojas (52); pool/precarga `Dummy`: frío `legs` 0,59–4,67 ms vs caliente 0,33–0,55 ms (decisión, no ejecutado).

## No verificado

Máquina parada/GPU; spawns reales en navegador; GLB/`enemymodels`, jefes y rama sin look fuera de muestra; frío con proceso cargado. `tsc` 0; test 3/3.
