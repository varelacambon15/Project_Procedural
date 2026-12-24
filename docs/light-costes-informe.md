# Bloque light — informe

Medición: `tools/light-costes.ts` (vite-node sobre `rig()`), con otro carril en paralelo (`rig()` ×2). Muestra de A: temas 0/5 `rooms:8` y secretas `rooms:6`, ×2. Bloque `raid.ts:1080-1084`; sonda en `:103`.

| Subbloque | Tiempo y share | Cita | Trabajo generado |
|---|---|---|---|
| `prep` (args `RoomSite`) | 0 ms; 0 % | `raid.ts:1081` | 14–20 puertas y 10–40 tops por caso |
| `call` (`lightRoom`, negro) | 9–38 ms; ~100 % | `raid.ts:1083` | 34–176 luminarias colocadas por caso |
| Total light | 9–39 ms; 0,8–1,6 % de `rig()` | `raid.ts:1084` | 6–11 salas, 3–7 selladas |

## Hallazgos

- **Todo el coste es la llamada**: preparar el `RoomSite` en B (puertas con ancho, tops, sellada, rótulo) mide 0 ms en los cuatro casos. El trabajo vive dentro de `lightRoom` (`raidlum.ts:15`: reparto en `luminaires.ts` y pintado `put`/`pool`/`wash` en `lummesh`), ficheros de luces no editables en esta tarea.
- **Sin duplicado en B**: una llamada por sala; la lista devuelta (34–176 luminarias) se usa aquí solo para contar. En temas salen ~16–17 por sala; en arena, ~6.
- **Magnitud heredada**: 9–39 ms frente a 8–38 ms citados; 0,8–1,6 % de `rig()` frente a 0,3–1,0 % (ligero exceso en arena por denominadores pequeños y contención). Dif de suma: 0 ms.

## Instrumentación

Sonda `lightProbe` (`raid.ts:103`), apagada por defecto. Sacar el objeto de argumentos exigió anotar `(t: number, len: number)` en el cierre `keep` para `tsc`, sin cambio de comportamiento. Coste apagada: sin sonda 4346/4672 ms (t0) vs apagada 4419/4640 y encendida 4619/4627, en varianza.

## Heredado citado sin recontar

`rooms-costes`: light 2,4–6,2 % de salas. Cadenas `covers`, `surf`/`gear` y `walls` (37–41) cerradas. Cadena `mergeStatic` (32–35) cerrada. Pose fina (`dummies.ts:1527`), pendiente.

## Peticiones

- Interior de `lightRoom`/`raidlum.ts` y de `luminaires.ts`/`lummesh.ts` para su dueño: es el ~100 % medido aquí como bloque negro.
- Interior de `kit.wallRelief` por tema, de `coverMeshes` (`props/mesh.ts:82`) y de `decalMesh` (`surfmesh.ts:39`).
- Interior de `kit.cover`, de `props` y de `buildSigns` (`signage.ts:143`) para D.
- Matriz temporal en vez de `inv.clone()` por pieza en `fuse` (turno 33).

## No verificado

Tiempos con máquina parada (paralelo: ×2); interior de luces sin abrir (prohibido en esta tarea); rótulos de sala dentro de `lightRoom` (la vuelta solo expone luminarias); muestra reducida.

Pruebas: `tsc --noEmit` 0; `light-costes` 1/1 (apagada sin acumular; luminarias/puertas/tops idénticos ×2; rig idéntico). Sin suites.
