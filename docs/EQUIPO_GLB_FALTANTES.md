# Equipamiento GLB: tipos sin modelo (17/12/2026)

Los 6 equipos nuevos de `fcd5216` no tienen guion de Blender ni GLB en `assets/equipo3d/`.

- **Alias (reutilizan GLB existente):**
  - `hook2` → `hook.glb` (gancho doble; `gadgetfx.ts` ya usa el modelo de `hook`).
  - `barrier` → `shield.glb` (muro desplegable; misma semántica que el escudo, más vida y collider propios).
- **Sin GLB (se quedan con la primitiva de respaldo, sin 404):** `drone`, `healgen`, `dampener`, `suppress`.
  - Se sacaron de `GADGET_KINDS_MODEL` (`gadgetfx.ts`) y `gadgetModelUrl` devuelve `null` para ellos
    (`gadgetmodel.ts`), así que ni la precarga ni `model()` piden archivo.
  - `GADGET_MODEL_SIZE` conserva sus tamaños: al añadir el GLB solo hay que sacarlos de
    `GADGET_MODEL_MISSING` y volver a incluirlos en la precarga.

## Por qué no se hicieron ahora

Crear sus guiones/GLB con Blender exige modelar 4 variantes nuevas (dron volador, generador de vida,
amortiguador y torreta de supresión) con la estructura de `turret.py`/`shield.py`, exportar a
`raw/pack9_equipo/` y copiar a `assets/equipo3d/`; no es un cambio acotado ni rápido como el alias.
Hasta entonces la primitiva de `gadgetfx.ts` cubre su representación en el mundo.

Tests: `tests/gadgetmodel.test.ts` comprueba que todo id de `GADGET_KINDS_MODEL` (y todo tipo con URL)
tiene archivo real, los alias, y que los 4 sin GLB no generan peticiones de red.
