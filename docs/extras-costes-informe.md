# Fase de extras — informe

Medición: `tools/extras-costes.ts` (vite-node sobre `rig()`), carril paralelo (×2). Muestra de A: temas 0/5 y secretas `rooms:6`, ×2. Fase: llamada `raid.ts:1384`, despacho `raidextras.ts:96`; sonda en `:43`.

| Bloque | Tiempo y share | Cita | Trabajo generado |
|---|---|---|---|
| `secret` (`buildSecret`) | 19 ms en secretas-con; 0 en el resto | `raidextras.ts:101` (`:115`) | 1 secreta, 12 hijos de grupo (solo con plan) |
| `shortcut` (`buildShortcut`) | 0 ms; 0 % | `raidextras.ts:104` (`:168`) | 0 llamadas (sin atajo en el plan) |
| `dare` (`buildDare`) | 0 ms; 0 % | `raidextras.ts:107` (`:182`) | 0 llamadas (sin reto en el plan) |
| Total extras | 19 ms con plan; 0 sin plan; 2,94 % de `rig()` en con | `raid.ts:1384` | 0–1 extras por caso |

## Hallazgos

- **Solo existe con `secrets`**: sin esa opción ni se crea `RaidExtras` (`raid.ts:281`); en 3 de 4 casos mide 0 exacto.
- **Plan previo, otra fase**: `planExtras` (`secretplan.ts:134`) corre en `raid.ts:281`, antes de construir; puede añadir el pasillo del atajo (`secretplan.ts:137`). No medido aquí (0,2 % en el carril A).
- **Dentro de la secreta** (19 ms): cajón del kit, mecanismo vía `coverMeshes` (`raidextras.ts:132`, negro D), luz, polvo, interior con `propGroup`+`mergeStatic` (`:164`) y cofre (`:165`).
- **Sin duplicado**: cada constructor corre como mucho una vez, solo si el plan lo trae; dif de suma 0 ms.
- **Magnitud heredada**: 0 sin plan y 19 ms con secreta; el 2,94 % de `rig()` en arena es sobre denominador pequeño (lo heredado era % de `buildMap`).

## Instrumentación

Sonda `extrasProbe` (`raidextras.ts:43`), apagada, solo en ese fichero B. Coste apagada: sin sonda 4405/4643 ms (t0) vs apagada 4427/4688 y encendida 4560/4672, en varianza.

## Heredado citado sin recontar

`buildmap-costes` (30): extras 0–2,1 % de `buildMap`. `a-raidstart-coste`: plan 0,2 %. Salas/pasillos/`doors`/`mergeStatic`/Vestido cerrados. `decogen` (44): 0–1 ms. Pose fina (`dummies.ts:1527`).

## Peticiones

- Interiores del kit (`doorFrame`, `cover`, `wallRelief`) para D.
- `lightRoom`/`lightLeg` (`raidlum.ts`), `luminaires.ts`, `lummesh.ts` para su dueño.
- `coverMeshes` (`props/mesh.ts:82`, también en la secreta) y `decalMesh` (`surfmesh.ts:39`); `props`; `buildSigns` (`signage.ts:143`) para D.
- Hojas de compuerta en runtime (`gates.ts:127`); matriz temporal en `fuse`. Decisión deco archivada, sin ejecutar.

## No verificado

Tiempos con máquina parada (paralelo: ×2); atajo/reto con plan; muestra reducida.

Pruebas: `tsc --noEmit` 0; `extras-costes` 1/1 (apagada sin acumular; plan y conteos ×2; rig idéntico). Sin suites.
