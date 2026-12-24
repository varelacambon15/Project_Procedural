# Escuadra por tick (`squad.ts`) — informe

Medición: `tools/squad-costes.ts`, dt 1/60, calentamiento excluido, 600 ticks/estado ×2 (contención de A ±5–10 %). Sonda `squadProbe` (`squad.ts:48`) solo DESPUÉS; suma = total (dif. 0 µs). Llamador: `Waves.squadTick(dt)` (`waves.ts:565→427→434`), por tick (dt de frame), solo humanoides con chase (`:429`); tras `tick()` no se cuenta y `squadai.ts` es caja negra en su tramo.

| Bloque/estado | Tiempo/llamada y por tick | Cita | Trabajo |
|---|---|---|---|
| Prep+memoria | 0–2 µs/tick | `squad.ts:82-102` | vivos, timers, `lastSeen` |
| Roles (cada 0,5 s = 30 ticks) | 0–1 µs/tick; 10–22 µs/llamada (20) | `:105-169` | `goals`/roles; `covers()` solo si >1 vivo (`:112`) |
| Dinámicos | 1–3 µs/tick | `:173-210` | retreat, charge, torreta, cúpula, mina |
| `peekTick`/`hurtTick` | ~0 µs/tick | `:211-214,281,297` | sin `spots` no avanza |
| `threatTick` | 0; 1–2 µs con amenaza | `:215-216` | `running` |
| Holding+supresión | 0–1 µs/tick | `:217-226` | `holding`/`suppress` |
| Avisos | 1–2 µs/tick | `:228-250` | escaneo `callouts` (0 tras calentar) |
| Granadas+minitorretas | 0–1 µs/tick | `:253-274` | 1 granada y 1 torreta en combate/amenaza |
| **Total tick** | **combate 8–10; sinver 8; amenaza 4–5; solo 2–3 µs** | `:82-278` | 600/600; ANTES 2–7 µs (mediana) |

**Población:** rig 56/57/35/35 enemigos, `blockers=0` (covers sin cajas). Reproducidos: 6 que ven (capitán, comandante, médico, francotirador, fusilero `hurt` 0,9, guardián), sinver, amenaza y solo 1; `goals` 6/6/6/1. Sin duplicado medido en el tick.

**Sonda apagada:** 2–6 µs/tick frente a ANTES 2–7 µs, en varianza. Magnitud (ref. sin recontar): ~0,5 % del techo del turno 54.

## Heredado citado sin recontar

`dummytick-costes` (54): 900–1840 µs/caso, solo `Dummy.update`. `anim-costes` (53): 2–9 µs. `deathbar-costes` (55): final 12–22 µs. `stepfeet-costes` (56): 10–14 µs. `poselegs-costes` (57): 0 % repetidos en mover. `softfall-costes` (58): dormido <1 µs. `combatmove-costes` (59): 3–4 µs. `upkeepmisc-costes` (60): Upkeep 1–2, Misc 0–4 µs. Construcción 30–52. Pose fina pendiente, visual intacta.

## Peticiones

Dueño de `footwork.ts` (evidencia 57) y de `softfall.ts`; pose fina con capturas para el director; kit/`coverMeshes` (`props/mesh.ts:82`), `decalMesh` (`surfmesh.ts:39`), luces y `buildSigns` (`signage.ts:143`) para D; barra `bossbar.ts` para C; matriz temporal en `fuse`; deco archivada sin ejecutar; caché de hojas (52).

## No verificado

Máquina parada/GPU; partida real con navegador/jugador y covers con cajas (holding/supresión/cúpulas/minas/avisos frescos); estados no reproducidos por el rig; muestra reducida. Pruebas: `tsc` 0; test 2/2.
