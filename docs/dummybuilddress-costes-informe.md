# Subbloque `dress` al construir — informe

Medición `tools/dummybuilddress-costes.ts` ×2 procesos: pasada 1 fría (1ª creación/tipo), pasada 2 caliente (24×). `dress` = `bulkUp`+`dressKind` en `build` `dummies.ts:1085` (con sonda; base `:1070`), 1×/creación con look; sonda `dressProbe` (`:253`, marcas `:1828-1917`) solo DESPUÉS sobre `bulkUp` (`:1821-1850`) y `dressKind` (`:1853-1918`). Suma submarcas = total (dif. 1–9 µs; frío `basic` 378–408 µs\*). Contención de A ±5–10 %.

| Tipo/subbloque | Frío | Caliente | Cita | Trabajo |
|---|---|---|---|---|
| `basic` total | 0,99–1,14 ms | 0,19–0,20 ms | `dummies.ts:1085` | 13 mallas, `huntch` 0,08 |
| ↳ `casco`+`torso` | 0,36–0,54 ms\* | 0,13–0,14 ms | `:1830-1839` | 8 mallas |
| ↳ resto+`kind` | 0,22 ms\* | 0,06 ms | `:1842-1847,1853` | 5 mallas, `kind` 0 |
| `cyberrifle` total | 0,46–1,30 ms | 0,19–0,54 ms | ídem | ídem |
| ↳ `casco`+`torso` | 0,17–1,14 ms | 0,14–0,37 ms | `:1830-1839` | ídem |
| ↳ resto+`kind` | 0,15–0,28 ms | 0,05–0,17 ms | `:1842-1847,1853` | ídem |
| `guardian` total | 0,29–0,30 ms | 0,21–0,27 ms | ídem | ídem |
| ↳ `casco`+`torso` | 0,16–0,18 ms | 0,16–0,17 ms | `:1830-1839` | ídem |
| ↳ resto+`kind` | 0,11–0,13 ms | 0,04–0,11 ms | `:1842-1847,1853` | ídem |

\*Frío `basic`: submarcas 0,58–0,77 ms; hueco = compilación primera llamada. Resto = `mats`+`mochila` (3)+`muslos` (2)+`kind` 0,001–0,003 ms (sin caso). `roller`: `buildRobot`.

**Cachés:** sin caché: 3 materiales y geometría nuevos por pieza/creación. Frío = primera ejecución/JIT.

**Sonda apagada:** 0,82–1,12 ms ≈ ANTES 0,98–1,19 ms; encendida añade marcas.

## Heredado citado sin recontar

`dummybuildthigh-costes` (68): `muslo` caliente 0,12–0,22 ms.
`dummycreate-costes` (64): creación caliente 2,0–3,2 ms.
`dummybuild-costes` (65): `dress` caliente citado 0,4–0,9 ms.
`dummybuildlegs-costes` (66): `base` 63–90 % de `legs`.
`dummybuildbase-costes` (67): `muslo` ~45–70 % de `base`.
`Dummy.update` 53–60: 15–56 µs.
`fuse`/`mergeStatic` 31–33: fundido por material.
Construcción de mapas 30–52.

## Peticiones

Interiores de piezas/modelos/`coverMeshes` (`props/mesh.ts:82`), temas y `fuse` de `merge.ts` para dueños; dueño `footwork.ts` (evidencia 57) y `softfall.ts`; pose fina con capturas para el director (pendiente, visual intacta); `decalMesh` (`surfmesh.ts:39`), luces, `buildSigns` (`signage.ts:143`) para D; barra `bossbar.ts` para C; matriz temporal en `fuse`; deco archivada sin ejecutar; caché de hojas (52); pool/precarga `Dummy`: frío 0,29–1,30 ms vs caliente 0,19–0,54 ms (no ejecutado).

## No verificado

Máquina parada/GPU; spawns reales en navegador; GLB/`enemymodels`, jefes y rama sin look fuera de muestra; frío con proceso cargado. `tsc` 0; test 3/3.
