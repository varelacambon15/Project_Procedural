# Interior de `Dummy.build` — informe

Medición `tools/dummybuild-costes.ts` ×2 procesos: pasada 1 fría (primera creación/tipo; orden `basic→cyberrifle→guardian`) y pasada 2 caliente (24×). Bloque real `build(kind)` `dummies.ts:1006` (llamada `:885`); sonda `buildProbe` (`:252`, marcas `:1016-1106`) solo DESPUÉS; suma = total `build` (dif. 0–36 µs). Contención de A ±5–10 %.

| Tipo/bloque | Frío 1ª | Caliente | Cita | Trabajo |
|---|---|---|---|---|
| `basic` total `build` | 8,2–8,8 ms | 2,0–2,2 ms | `dummies.ts:1006` | 56 mallas, 12 mats, 24 hit, 68 propios |
| ↳ `legs`+`dress` | 3,0 / 2,0–2,3 ms | 0,42–0,44 / 0,42–0,85 ms | `:1041,1092` | piernas y `bulkUp`+`dressKind` |
| `cyberrifle` total | 4,3–11,7 ms | 1,84–1,88 ms | `dummies.ts:1006` | 61, 15, 23, 75 |
| ↳ `armor`/`gun`/`dress` | 0,6–4,7 / 0,4–3,5 / 0,7–0,8 ms | 0,31–0,34 / 0,09–0,14 / 0,36–0,54 ms | `:1090,1098,1092` | armadura, `gunProp`, vestido |
| `guardian` total | 12,1–12,3 ms | 1,5–2,0 ms | `dummies.ts:1006` | 62, 16, 29, 76 |
| ↳ `shield`/`legs`/`dress` | 8,9–9,6 / 0,7–0,9 / 0,4–0,6 ms | 0,10–0,12 / 0,45–0,50 / 0,29–0,56 ms | `:1106,1041,1092` | escudo y placas, piernas, vestido |

Resto en caliente: `arms` 0,20–0,45 ms, `head` 0,13–0,30, `torso` 0,05–0,08, `glb` ~0,003 (fallo de caché); sin ese rasgo, `gun`/`shield` ≈ 0.

**Cachés:** materiales de módulo al importar; geometrías nuevas por pieza (sin caché por tipo); `veinMat` solo tipos víricos (ninguno aquí); GLB `enemymodels` fría sin cargar. Frío = primera ejecución/JIT por subbloque.

**Sonda apagada:** creación externa ≈ ANTES (1,8–2,3 ms en caliente); encendida añade las marcas dentro de `build`.

## Heredado citado sin recontar

`dummycreate-costes` (64): creación 2,0–3,2 ms caliente, `build` 70–90 %. `waves-costes` (62): `Waves.update` 62–80 µs. `boss-costes` (63): core 11–25 µs/tick. `Dummy.update` 53–60: 15–56 µs. `squad-costes` (61): 2–10 µs. Cadena `mergeStatic`/`fuse` 31–33: fundido por material.

## Peticiones

Interiores de modelos/`coverMeshes` (`props/mesh.ts:82`), temas y `fuse` de `merge.ts` para sus dueños; dueño `footwork.ts` (evidencia 57) y `softfall.ts`; pose fina con capturas para director (pendiente, visual intacta); `decalMesh` (`surfmesh.ts:39`), luces, `buildSigns` (`signage.ts:143`) para D; barra `bossbar.ts` para C; matriz temporal en `fuse`; deco archivada sin ejecutar; caché de hojas (52); pool/precarga `Dummy`: frío `build` 4,3–12,3 ms vs caliente 1,5–2,2 ms (decisión, no ejecutado).

## No verificado

Máquina parada/GPU; spawns reales en navegador; GLB/`enemymodels` y jefes fuera de muestra; frío con proceso cargado. `tsc` 0; test 3/3.
