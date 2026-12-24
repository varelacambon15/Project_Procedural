# Subbloque `muslo` al construir piernas — informe

Medición `tools/dummybuildthigh-costes.ts` ×2 procesos: pasada 1 fría (1ª creación/tipo) y pasada 2 caliente (24×). `muslo` real inline por pierna (×2/creación) en `build` `dummies.ts:1033-1035` (con sonda; base `:1015`), sin función propia; sonda `thighProbe` (`:253`, marcas `:1016-1046`) solo DESPUÉS, separando `geo` (`cap()` `:1014`) de `resto` en `add()` (`:1031`). Ajeno entre medias citado. Suma = total (dif. 1–43 µs). Contención de A ±5–10 %.

| Tipo/subbloque | Frío creación · invocación | Caliente creación · invocación | Cita | Trabajo |
|---|---|---|---|---|
| `basic` total | 1,84–2,34 ms · 0,92–1,17 | 0,13–0,21 ms · 0,07–0,11 | `dummies.ts:1033-1035` | 1/pierna, hitbox |
| ↳ `geo` (`cap`) | 1,60–2,22 ms (~87–95 %) · 0,80–1,11 | 0,12–0,13 ms · 0,06–0,07 | `:1014,1033` | `CapsuleGeometry` nueva |
| ↳ `resto` (`add`) | 0,13–0,24 ms · 0,06–0,12 | 0,02–0,08 ms · 0,01–0,04 | `:1031,1035` | Mesh, hitbox |
| `cyberrifle` total | 0,38–0,43 ms · 0,19–0,21 | 0,12–0,13 ms · 0,06–0,07 | ídem | ídem |
| ↳ `geo` / `resto` | 0,32–0,38 / 0,05–0,06 ms | 0,10–0,12 / 0,01–0,02 ms | `:1014,1031` | ídem |
| `guardian` total | 0,58–0,96 ms · 0,29–0,48 | 0,12–0,22 ms · 0,06–0,11 | ídem | ídem |
| ↳ `geo` / `resto` | 0,14–0,87 / 0,09–0,44 ms (alterna) | 0,09–0,20 / 0,01–0,03 ms | `:1014,1031` | ídem |

Conteo final: `muslos` 2, `mallasPiernas` 16. `roller` no corre `legs` (`buildRobot`).

**Cachés:** `skin` de módulo; geometría nueva por invocación. Frío = primera ejecución/JIT.

**Sonda apagada:** 2,07–2,46 ms ≈ ANTES 2,38–3,02 ms; encendida añade marcas.

## Heredado citado sin recontar

`dummybuildbase-costes` (67): `muslo` ~45–70 % de `base`. `dummybuildlegs-costes` (66): `base` 63–90 % de `legs`. `dummybuild-costes` (65): `legs`+`dress` ~40–60 % del `build`. `dummycreate-costes` (64): creación 2,0–3,2 ms caliente. `Dummy.update` 53–60: 15–56 µs. `fuse`/`mergeStatic` 31–33: fundido por material. Construcción de mapas 30–52.

## Peticiones

Interiores de piezas/modelos/`coverMeshes` (`props/mesh.ts:82`), temas y `fuse` de `merge.ts` para sus dueños; dueño `footwork.ts` (evidencia 57) y `softfall.ts`; pose fina con capturas para director (pendiente, visual intacta); `decalMesh` (`surfmesh.ts:39`), luces, `buildSigns` (`signage.ts:143`) para D; barra `bossbar.ts` para C; matriz temporal en `fuse`; deco archivada sin ejecutar; caché de hojas (52); pool/precarga `Dummy`: frío `muslo` 0,38–2,34 ms vs caliente 0,12–0,21 ms (no ejecutado).

## No verificado

Máquina parada/GPU; spawns reales en navegador; GLB/`enemymodels`, jefes y rama sin look fuera de muestra; frío con proceso cargado. `tsc` 0; test 3/3.
