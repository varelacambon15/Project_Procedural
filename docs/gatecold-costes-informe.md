# Frío por ancho de `prepare()` — informe

Medición: `tools/gatecold-costes.ts` + `gatecold-child.ts`. Sin sonda en `gates.ts` (cronometraje externo del hijo, que no contamina el frío). Paralelo (×2), hijos secuenciales.

| Ancho | Frío 1ª proceso fresco (ronda 1/2) | Caliente mismo hijo | Mallas hoja |
|---|---|---|---|
| 5 | 67,95 / 67,76 ms | 0,39 / 0,42 ms | 20 |
| 6 | 66,21 / 69,63 ms | 1,23 / 0,47 ms | 20 |
| 7 | 69,10 / 66,73 ms | 1,16 / 1,14 ms | 20 |
| 8 | 71,05 / 70,71 ms | 0,99 / 0,99 ms | 20 |
| 9 | 71,71 / 68,98 ms | 0,57 / 0,60 ms | 20 |

Suma: 346,02 / 343,81 ms. Por mapa: t0 (5,6) ≈134–138 ms; t5 (6,7,8) ≈206–211; secretas ≈210–212.

## Inventario y método

Caché `shared` (`gates.ts:101-105`): clave `` `${kind}|${w}` `` (`parts:100`); guarda `[geometría, material]` de `coverMeshes(gateFrame|gateLeaf(w),0)` (`:103`), devuelve `Mesh` nuevas. Se llena al construir (`marco`, `:119`) y en la 1ª `prepare()` (`hoja`, `:132`).

Anchos (suma de casos): 5→6, 6→18, 7→20, 8→14, 9→8 (66; t0 20, t5 18, secretas 14+14).

Hijos secuenciales: `npx vite-node tools/gatecold-child.ts <ancho>` ×2 rondas. Cada hijo importa, construye una `Gate`, cronometra solo `prepare()`, repite con otra del ancho. Arranque (~5,5 s) fuera del cronómetro (`wall`). Bloqueo: `spawnSync npx.cmd` EINVAL; `shell:true`, mismo comando.

## Hallazgos

- **Frío aislado ≈66–72 ms/ancho**, casi plano: manda el fijo de la 1ª `coverMeshes(gateLeaf(w))` (`gates.ts:65`, negro D).
- **No es el coste en partida**: el hijo solo construyó el marco antes. Tras `buildMap` lo heredado fue ≈3–9 ms/ancho. 344–346 ms = techo en proceso casi vacío.
- Caliente en el hijo: 0,4–1,2 ms (heredado en juego: 0,15 ms).

## Heredado citado sin recontar

`gateprep-costes` (49): caliente 0,15 ms/compuerta, repetición ~0, 1ª pasada 11,3–21,2 ms. `doors-costes` (46): constructor 2–3 ms. Cierre de `buildMap`: turnos 30–48. Pose fina (`dummies.ts:1527`), pendiente.

## Peticiones

- Interior de `coverMeshes`/`gateLeaf` para D (`props/mesh.ts:82`): ahí vive el fijo de ~67 ms.
- Kit por tema; luces (`raidlum.ts`, `luminaires.ts`, `lummesh.ts`); `decalMesh` (`surfmesh.ts:39`); `props`; `buildSigns` (`signage.ts:143`) para D.
- Matriz en `fuse`; deco archivada, sin ejecutar; frío de materiales (48). Decisión pedida: precargar anchos en `buildMap` (prohibido aquí).

## No verificado

Tiempos con máquina parada; varios anchos mezclados en un cierre en juego; hijo aislado vs proceso cargado; muestra reducida.

Pruebas: `tsc --noEmit` 0; `gatecold-costes` 2/2 (sin lanzar hijos). Sin suites.
