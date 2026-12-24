# Subbloque `base` de piernas al construir — informe

Medición `tools/dummybuildbase-costes.ts` ×2 procesos: pasada 1 fría (1ª creación/tipo) y pasada 2 caliente (24×). Tramo real inline por pierna (×2) en `build` `dummies.ts:1026-1039` (con sonda; base `:1010-1016`), sin función propia; sonda `baseProbe` (`:253`, marcas `:1024-1047`) solo DESPUÉS. Ajeno intercalado (`armor`+`vein`) 0,11–0,18 ms en caliente; total `base` = esqueleto+muslo+espinilla+pie (dif. 0–50 µs frente a total−ajeno). Contención de A ±5–10 %.

| Tipo/subbloque | Frío (por creación · por pierna) | Caliente (por creación · por pierna) | Cita | Trabajo |
|---|---|---|---|---|
| `basic` total `base` | 2,22–3,05 ms · 1,11–1,52 | 0,29–0,31 ms · 0,15–0,16 | `dummies.ts:1026-1039` | 2+2 pivotes, 3/pierna* |
| ↳ `muslo` (Capsule `skin`) | 1,52–2,12 ms (~70 %) | 0,13–0,14 ms (~45 %) | `:1035` | 1/pierna, hitbox |
| ↳ `espinilla`+`skel`+`pie` | 0,70–0,93 ms | 0,16–0,18 ms | `:1028,1033,1037,1039` | 2/pierna, hitbox |
| `cyberrifle` total | 0,71–0,91 ms · 0,36–0,46 | 0,39–0,61 ms · 0,20–0,31 | `dummies.ts:1026-1039` | ídem piernas |
| ↳ `muslo` / `espinilla` | 0,35–0,46 / 0,26–0,29 ms | 0,10–0,42 / 0,10–0,22 ms | `:1035,1037` | ídem (alternan por corrida) |
| `guardian` total | 0,46–0,57 ms · 0,23–0,29 | 0,25–0,39 ms · 0,13–0,20 | `dummies.ts:1026-1039` | ídem piernas |
| ↳ `muslo`+`espinilla` | 0,27–0,56 ms | 0,20–0,32 ms | `:1035,1037` | ídem |

\*Final bajo pivotes: 16 (`bulkUp` añade 2 al tramo). `roller` no corre `legs` (`buildRobot`).

**Cachés:** materiales de módulo al importar; geometría nueva por pieza (`Capsule`/`Box`, sin caché por tipo). Frío = primera ejecución/JIT (`basic`: `muslo`).

**Sonda apagada:** 1,67–2,64 ms ≈ ANTES; encendida añade marcas.

## Heredado citado sin recontar

`dummybuildlegs-costes` (66): `base` 63–90 % del tramo `legs`. `dummybuild-costes` (65): `legs`+`dress` ~40–60 % del `build`. `dummycreate-costes` (64): creación 2,0–3,2 ms caliente. `Dummy.update` 53–60: 15–56 µs. `fuse`/`mergeStatic` 31–33: fundido por material. Construcción de mapas 30–52.

## Peticiones

Interiores de modelos/`coverMeshes` (`props/mesh.ts:82`), temas y `fuse` de `merge.ts` para sus dueños; dueño `footwork.ts` (evidencia 57) y `softfall.ts`; pose fina con capturas para director (pendiente, visual intacta); `decalMesh` (`surfmesh.ts:39`), luces, `buildSigns` (`signage.ts:143`) para D; barra `bossbar.ts` para C; matriz temporal en `fuse`; deco archivada sin ejecutar; caché de hojas (52); pool/precarga `Dummy`: frío `base` 0,46–3,05 ms vs caliente 0,25–0,61 ms (decisión, no ejecutado).

## No verificado

Máquina parada/GPU; spawns reales en navegador; GLB/`enemymodels`, jefes y rama sin look fuera de muestra; frío con proceso cargado. `tsc` 0; test 3/3.
