# Equipamiento GLB en el mundo (punto 27) — auditoría 17/12/2026

Base: `sonnet/pruebas` @ `ee3469e`. Worktree: `C:/Github/PP-equipo-glb-17-12`, rama `sonnet/equipo-glb-17-12`.
Conclusión: **el primer lote pedido (torreta, escudo, cópula, mina, gancho) ya estaba exportado e integrado** desde
`pack9_equipo` (encargo 32, 23/11) y `fe8a4e3` / `fcd5216`. No hace falta integrar nada de ese lote.

## Qué existe

- Scripts: `.delegaciones/blender/equipo/*.py` (carpeta ignorada por `.git/info/exclude`; en git solo están
  `_comun.py` y `brazos_v2.py`). 26 guiones de modelado + helpers de verificación.
- GLB en `assets/equipo3d/` (tracked, 25 archivos; Vite los sirve con `publicDir: "assets"` y `base: "./"`,
  `vite.config.ts:45-46`). Los 20 de equipo son idénticos byte a byte a `raw/pack9_equipo/` (SHA-256 comprobado).
- Loader: `src/game/gadgetmodel.ts` (`GLTFLoader`, caché por tipo, `fitScale`, clonado con materiales,
  fallback `null` → primitiva: líneas 35-48, 52-66, 69-79) y `src/game/gadgetfx.ts` (`preloadGadgetModel` en
  constructor 62-65, `model()` 68, uso con `if (turret)` 149-158, escudo 202-213, cópula 215-226, mina 228-237,
  gancho 133; piezas móviles `mov_torreta`/`mov_canones` en 281-297 y `mov_anillo_nucleo_1/2` en 320-325).
- Blender 5.3.0 instalado en `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`.

## Matriz de estado (piezas prioritarias y resto)

Verificado con el parser de `_verificar_glb.py` sobre `assets/equipo3d/` (tope del script 3.000 tris; todos ≤4.000):

| tipo | script | GLB | tris | móviles | integrado en juego |
|---|---|---|---:|---|---|
| turret | `turret.py` | `turret.glb` | 2873 | `mov_torreta`, `mov_canones` | sí (`gadgetfx.ts:149-158,286`) |
| shield | `shield.py` | `shield.glb` | 2838 | — | sí (`gadgetfx.ts:202-213`, collider 3,2×2,3×0,18 intacto) |
| dome | `dome.py` | `dome.glb` | 2847 | `mov_anillo_nucleo_1/2` | sí (`gadgetfx.ts:215-226,320-325`) |
| mine | `mine.py` | `mine.glb` | 2837 | — | sí (`gadgetfx.ts:228-237,337`) |
| hook | `hook.py` | `hook.glb` | 2840 | — | sí (`gadgetfx.ts:133`) |
| ammo, beacon, chain, chrono, decoy, glitch, gravity, harpoon, inject, jump, knife, orb, slowfield, teleport, thrust | sí | sí | 2783-3000 | — | sí (`GADGET_KINDS_MODEL`, `gadgetfx.ts:49`) |
| sentry_super | `sentry_super.py` | `sentry_super.glb` | 2832 | `mov_antena`, `mov_cañon_l/r`, `mov_patas` | sí (`sentrymodel.ts:9`) |
| drone, healgen, dampener, hook2, barrier, suppress | **no** | **no** | — | — | no: primitiva de respaldo; además `GADGET_KINDS_MODEL` (`gadgetfx.ts:49`) los precarga y provoca 6×404 al arrancar |

## Qué falta

Los 6 equipos nuevos de `fcd5216` no tienen guion ni GLB en `assets/equipo3d/`. `gadgetmodel.ts` ya les dio
tamaño (`GADGET_MODEL_SIZE`, líneas 14-15) pero `gadgetModelUrl` apunta a archivos inexistentes. Opciones:
reutilizar GLB existentes por alias (`hook2`→`hook.glb`, `barrier`→`shield.glb`, valorar `drone`/`suppress`→`turret.glb`
o modelar variantes) y sacar los 4 sin asset de la precarga; o crear sus guiones.

## Comando exacto de exportación (reproducible, ya usado para el lote 1)

Desde la raíz del repo (PowerShell; los PNG van a una carpeta temporal, no tocan `assets/`):

```powershell
cd .delegaciones/blender/equipo
$env:EQUIPO_DIR="C:\Users\varel\AppData\Local\Temp\equipo_png"
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --python turret.py
Copy-Item ..\..\..\raw\pack9_equipo\turret.glb ..\..\..\assets\equipo3d\turret.glb -Force
python _verificar_glb.py turret
```

(Idem `shield.py`, `dome.py`, `mine.py`, `hook.py`; o `python renderizar_todo.py turret shield dome hook mine`
que lanza el lote 1 en procesos aparte. `_comun.exportar_glb` escribe en `raw/pack9_equipo/`, por eso el `Copy-Item`
a `assets/equipo3d/`. Para los 6 que faltan no hay guion: habría que crearlo con la estructura de `turret.py`/`shield.py`.)

## Verificación pasada

- `npx tsc --noEmit` → exit 0.
- `npx vitest run tests/gadgetmodel.test.ts tests/gadgetanim.test.ts tests/equipment.test.ts tests/grenades.test.ts tests/sentry_model.test.ts`
  → 5 archivos, 18 tests OK.
- `_verificar_glb.py` / parser sobre `assets/equipo3d`: 20/20 de equipo ≤3.000 tris, 0 texturas/cámaras/luces.
