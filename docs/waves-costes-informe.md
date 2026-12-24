# Oleadas por tick (`waves.ts`, clase `Waves`) — informe

Medición: `tools/waves-costes.ts`, dt 1/60, calentamiento excluido, 600 ticks/estado ×2 (contención de A ±5–10 %). Sonda `wavesProbe` (`waves.ts:136`) solo DESPUÉS; suma = total (dif. 0–1 µs). Llamador: `waves.update(wdt*ts)` (`main.ts:3442`; dt escalado `:3441`; `mobs` en raid/hunt `:3446-3447`). `Dummy.update` va aparte (`main.ts:3513`).

| Bloque | Tiempo/llamada y por tick | Cita | Trabajo |
|---|---|---|---|
| Paint | ~1 µs/tick | `waves.ts:553-559` | tiñe soldados al aparecer |
| Orbes+puffs+beams | 7–12 µs/tick | `:559-582` | proyectiles e impactos |
| Buff comandante | 1–3 µs/tick | `:582-585` | vivos a <10 m |
| **`squadTick` (negra)** | **oleada 23–24; directos 43–47; entre 4–15; inactiva 1 µs/tick** | `:585-587` | orquestación tras `Squad.tick` |
| Domo/minas | 0–1 µs/tick | `:587-589` | escudos y minas |
| Tell+keepApart | 0–30 µs/tick | `:589-592` | aviso y separación |
| Bursts | 0–18 µs/tick | `:592-599` | ráfagas (orbes) |
| Aims/strikes | 0–5 µs/tick | `:599-630` | láser y avisos al suelo |
| Salvos/volleys | 0–1 µs/tick | `:630-652` | mech/jefe (sin jefe aquí) |
| Spawn | ~0/tick; **3,2–3,4 ms/llamada** | `:654-655` | crea el `Dummy` (0,45 s) |
| Progreso | 0–2 µs/tick | `:655-665` | limpieza, fin, pausa, `next()` |
| **Total propio** | **oleada 62–80; directos 42–55; entre 4; inactiva 3–4 µs/tick** | `:553-665` | total con negra: 86–104 / 85–102 / 8–19 / 4–5 |

**Con negras (sin recontar):** `Dummy.update` externo 120–317 µs/tick (6–8 vivos); frame rig ≈200–390 µs/tick. Escuadra interior: turno 61, 2–10 µs.

**Estados:** oleada 0 de diseño (6 enemigos, vivos 6), entre (`pauseT` enorme, `waveEnd` 1), inactiva (sin `start()`), directos (6 de `spawnAt`). Campo abierto; rig 56/57/35/35 citado. Sin duplicado propio.

**Sonda apagada:** medianas externas 30–75 µs en varianza entre pasadas (A), sin sobrecoste aislable.

## Heredado citado sin recontar

`squad-costes` (61): tick 2–10 µs. Mapa `Dummy.update` 53–60: 15–56 µs/llamada, techo 900–1840 µs/caso. Construcción 30–52. Pose fina pendiente, visual intacta.

## Peticiones

Dueño de `footwork.ts` (evidencia 57) y de `softfall.ts`; pose fina con capturas para el director; kit/`coverMeshes` (`props/mesh.ts:82`), `decalMesh` (`surfmesh.ts:39`), luces y `buildSigns` (`signage.ts:143`) para D; barra `bossbar.ts` para C; matriz temporal en `fuse`; deco archivada sin ejecutar; caché de hojas (52).

## No verificado

Máquina parada/GPU; partida real con navegador/jugador (`CoreBossFight` fuera de alcance); raid/hunt con `mobs`; jefe/volleys y covers con cajas en vivo; muestra reducida. Pruebas: `tsc` 0; test 2/2.
