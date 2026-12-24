# Creación de `Dummy` por spawn — informe

Medición `tools/dummycreate-costes.ts` ×2 procesos: pasada 1 fría (primera creación/tipo; orden `basic→turret`, `basic` paga frío compartido) y pasada 2 caliente (24×). Camino: `Waves.spawnAt` `waves.ts:207-213,250` sobre constructor `dummies.ts:889-942`; sonda `dummyCreateProbe` (`dummies.ts:252`, marcas `:900-942`) solo DESPUÉS; suma = total (dif. 0–30 µs). Contención de A ±5–10 %.

| Tipo | Frío 1ª | Caliente | Cita | Trabajo (1ª) |
|---|---|---|---|---|
| `basic` | 15,6–18,0 ms (`build` 8,7–9,1; `async` 2,4–4,7) | 2,0–2,9 ms (`build` 2,2–2,7; `clip` 0,4–0,5) | `dummies.ts:900-902` | 56 mallas, 12 mats, 24 hit, 68 propios |
| `cyberrifle` | 9,5–14,7 ms (`build` 5,6–6,2; `fuse` 3,1–4,7) | 2,2–3,2 ms (`build` 2,0–2,5; `fuse` 0,5–0,8) | `dummies.ts:902,928` | 63, 15, 25, 77 |
| `guardian` | 11,8–23,2 ms (`build` 9,0–19,4) | 2,0–2,7 ms (`build` 2,2; `fuse` 0,3) | `dummies.ts:902` | 60, 17, 26, 75 |
| `roller` | 1,7–2,5 ms (`build` 1,4–1,9) | 0,16–0,33 ms (`build` 0,2–0,4) | `dummies.ts:902` | 4, 2, 3, 4 |
| `drone` | 9,3–9,7 ms (`fuse` 5,6–6,7; `build` 1,9–2,7) | 1,8–2,2 ms (`fuse` 1,4; `build` 0,6–0,8) | `dummies.ts:928` | 21, 5, 12, 22 |
| `turret` | 6,4–7,3 ms (`fuse` 4,0–4,4) | 2,1–2,9 ms (`fuse` 1,5–1,9; `build` 0,7) | `dummies.ts:928` | 28, 6, 24, 30 |

Bloques: `setup` (look/vida), `build` (mallas/hitboxes), `clip` (clones con plano), `fuse` (fundido/decals/mats), `async` (carga GLB), `scan`, barra DOM. Fuera: GLB síncrono `enemymodels`. En caliente no dominan `setup`/`bar`.

**`spawnAt` real caliente:** 0,19–3,3 ms/tipo (mediana 8×); constructor dentro ≈ externo (resto en varianza), compatible con el heredado.

**Frecuencia:** diseño `waves.json`: solo `cyberrifle` 4; `roller/drone/turret` en generadas (`waves.ts:50-52`); `basic/guardian` no de oleada. Rig (3 mapas): `cyberrifle`/`drone` 14, `roller` 11, `turret`/`guardian` 5, `basic` 0.

**Sonda apagada:** ≈ ANTES (`roller` 0,164 ms; humanoides 2,2–2,5 ms); encendida añade marcas (`roller` 0,28–0,30).

## Heredado citado sin recontar

`waves-costes` (62): spawn 3,2–3,4 ms, bloque único. `boss-costes` (63): core 11–25 µs/tick. `Dummy.update` 53–60: 15–56 µs. `squad-costes` (61): 2–10 µs. Construcción 30–52.

## Peticiones

Dueño `footwork.ts` (evidencia 57) y `softfall.ts`; pose fina con capturas para director (visual intacta); interiores modelos/`coverMeshes` (`props/mesh.ts:82`) y temas para D; `decalMesh` (`surfmesh.ts:39`), luces, `buildSigns` (`signage.ts:143`) para D; barra `bossbar.ts` para C; matriz temporal en `fuse`; deco archivada sin ejecutar; caché de hojas (52); pool/precarga `Dummy`: frío 1,7–23,2 ms vs caliente 0,16–2,9 ms (decisión, no ejecutado).

## No verificado

Máquina parada/GPU; spawns reales en navegador; tipos fuera (`enemymodels`, jefes); frío con proceso cargado. `tsc` 0; test 2/2.
