# Jefes por tick — informe

Medición `tools/boss-costes.ts`, dt 1/60, calentamiento excluido, 600 ticks/estado ×2 (contención A ±5–10 %). Sondas `coreProbe` (`waves.ts:670`) y `stageProbe` (`bossfight.ts:35`) solo DESPUÉS; suma = total (dif. 0–1 µs). Llamador `raid.ts:1644-1645` (construcción `:1691`/`:1715`); lógica pura (`coreboss.ts`/`stageboss.ts`) como caja negra en `step`.

| Bloque/fase | Tiempo/llamada·tick | Cita | Trabajo |
|---|---|---|---|
| Core total p1/p2/p3 | 11–25 / 12–14 / 5–8 µs/tick | `waves.ts:747-847` | láser, onda, módulos (hits 14/3/9) |
| Core: daño+`step` puro | 0–1 + 0–6 µs/tick | `:759-762` | daño; `coreBossStep` |
| Core: eventos+fx | 0–5 + 0–3 µs/tick | `:764-766` | orbes de módulos |
| Core: núcleo+módulos | 0–3 + 0–2 µs/tick | `:778-788` | escudo/pétalos, órbita |
| Core: láser+onda | 0–5 + 0–3 µs/tick | `:829-847` | haces, anillo, hueco |
| Etapa carrion p1/p2 | 7 / 4–6 µs/tick | `bossfight.ts:107-161` | vómitos; nódulos p2 |
| Etapa butcher/overcharge/polymorph p1 | 3–4 / 2–3 / 2–4 µs/tick | `:107-161` | pared, franjas, clon |
| Etapa: daño+`step` | 0–1 + 0–2 µs/tick | `:121-125` | daño; `stageBossStep` |
| Etapa: eventos+cuerpo | 0–1 + 0–2 µs/tick | `:127-141` | sfx, altura/invulnerabilidad |
| Etapa: partes+avisos+golpe | 0–1 + 0–1 + 0 µs/tick | `:152-161` | órbita, marcas, daño |

**Por evento (ticks únicos, ×2):** core→p2 0,1–0,5 ms, core→p3 0,8–2,2 ms (2 módulos), carrion→p2 1,0–3,7 ms (3 nódulos); 2 transiciones/pelea. Fases 66/33 %: núcleo (`coreboss.ts:28`,190), etapa (`stageboss.ts:24-25`,231).

**Tipos:** `core` y etapa `carrion/butcher/overcharge/polymorph` cubiertos; `warden/boss/mech` (`boss:true`) por `raid.bossPhases` (`raid.ts:1800-1810`, no reproducido sin `Raid`) y volleys (62: ~0 sin jefe).

**No reproducidos:** invocación p2 (15 s; 0 en ventana), clon polymorph expuesto, `down` butcher, muerte (`killAll`/`dispose`), UI `bossbar.ts` (C).

**Sonda apagada:** 1–3 µs externas frente a 2–10 µs ANTES, en varianza.

## Heredado citado sin recontar

`waves-costes` (62): 62–80 µs oleada. `squad-costes` (61): 2–10 µs. `Dummy.update` 53–60: 15–56 µs. Construcción 30–52. Pose fina pendiente, visual intacta.

## Peticiones

Dueño `footwork.ts` (evidencia 57) y `softfall.ts`; pose fina con capturas para director; kit/`coverMeshes` (`props/mesh.ts:82`), `decalMesh` (`surfmesh.ts:39`), luces, `buildSigns` (`signage.ts:143`) para D; barra `bossbar.ts` para C (heredado 55); matriz temporal en `fuse`; deco archivada sin ejecutar; caché de hojas (52).

## No verificado

Máquina parada/GPU; peleas reales navegador/jugador; fases/tipos no reproducidos; `Dummy.update` jefes en partida (negra 53–60); muestra reducida. `tsc` 0; test 2/2.
