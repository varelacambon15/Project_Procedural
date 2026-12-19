# Equipamiento GLB: tipos incorporados (17/12/2026)

Los 6 equipos nuevos de `fcd5216` ya tienen representación GLB propia o por alias:

- **Alias (reutilizan GLB existente):**
  - `hook2` → `hook.glb` (gancho doble; `gadgetfx.ts` ya usa el modelo de `hook`).
  - `barrier` → `shield.glb` (muro desplegable; misma semántica que el escudo, más vida y collider propios).
- **GLB propios nuevos en `assets/equipo3d/`** (scripts reproducibles en `tools/blender/equipo/`):

  | tipo | tris | mallas | materiales | pivotes `mov_*` | origen |
  | --- | ---: | ---: | ---: | --- | --- |
  | `drone` | 1.008 | 6 | 3 | `mov_rotor_l`, `mov_rotor_r`, `mov_torreta` | centro (vuela) |
  | `healgen` | 2.624 | 40 | 6 | `mov_nucleo` | base en el suelo |
  | `dampener` | 2.920 | 39 | 6 | `mov_anillo` | base en el suelo |
  | `suppress` | 2.888 | 24 | 7 | `mov_torreta`, `mov_canones` | base en el suelo |

  Todos miden en metros, miran a +X, usan Principled sin texturas/luces/cámaras y quedan por
  debajo de 3.000 triángulos (el dron además cumple el presupuesto de la auditoría de gadgets:
  4–6 mallas, ≤1.200 tris y 2–3 materiales). Ya están en `GADGET_KINDS_MODEL` (precarga) y
  `GADGET_MODEL_MISSING` queda vacío; `gadgetModelUrl` devuelve `./equipo3d/<tipo>.glb`.

## Reproducir

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe' -b --python tools/blender/equipo/drone.py
python tools/blender/equipo/_verificar_glb.py drone healgen dampener suppress
```

Cada script exporta directamente a `assets/equipo3d/<id>.glb`; con `-- --foto` genera además la
miniatura en `assets/equipo/` (no se ejecuta por defecto). `_comun.py` y `_verificar_glb.py` son
copias versionadas de las utilidades de modelado para que el lote no dependa de `.delegaciones/`.

Tests: `tests/gadgetmodel.test.ts` valida el mapeo, la existencia y el contenedor GLB de los 4
(con su presupuesto y pivotes), y que cargan con `GLTFLoader` con tamaño y origen coherentes.
