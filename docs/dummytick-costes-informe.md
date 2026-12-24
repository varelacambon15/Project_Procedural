# Coste de `Dummy.update` por tick — informe

Medición: `tools/dummytick-costes.ts`, Dummy reales (GLB/procedurales), dt 1/60, 60 ticks de calentamiento excluidos, ANTES + 2 pasadas DESPUÉS. Contención de A: rangos ±5 %. Sonda `tickProbe` (`dummies.ts:252`) solo en DESPUÉS.

| Bloque | Por llamada | Cita | Trabajo |
|---|---|---|---|
| Upkeep | 0–3 µs | `dummies.ts:1976-2015` | timers, `cutTick`, marcas, estasis, suelo, caída |
| Combate+movimiento | 1–5 µs | `:2016-2167` | persecución/LOS/strafe, disparo, giro, zancada |
| Animación | humanoide 3–13 µs; robot 1–2 | `:2168-2180` | `animRobot`/`animStyle`/`animModel` (heredado dentro) |
| Misc | 0–2 µs | `:2181-2237` | glitch, patrulla, burn, muelles de impacto |
| Muerte/barra | humanoide 11–19 µs; robot 3–5 | `:2238-2332` | pose, loop `mats`, `stepFeet`, scan, barra |
| **Total** | externa 15–56 µs; sonda 7–36 | `:1976` | suma de bloques = total (dif. 0 µs) |
| **Tick completo** | **900–1840 µs/caso** | población abajo | 1 `update` × Dummy del caso (techo) |

## Frecuencia, población y dt

Recorrido por frame en `main.ts:3511-3513`: una llamada por Dummy, dt escalado (0 si parado), cámara y viewport reales. Herramienta: dt=1/60, cámara 800×600, persecución fija sin LOS (dt escalado/cámara real no reproducibles fielmente; acotado a dt fijo). Población: t0 56 (41 humanoides), t5 57 (43), secretas 35+35 (23+23). Tick-techo ≈5–11 % del frame a 60 fps.

## Hallazgos

- **Muerte/barra manda en humanoides vivos**, no el combate (barato en persecución recta; LOS cada 0,3 s).
- **Sonda apagada**: tick 951–1841 µs frente a 901–1730 sin sonda; varianza entre pasadas, sin sobrecoste aislable.
- Sin duplicado aislado medido (`querySelector`/`mats` candidatos, no aislados): nada optimizado.

## Heredado citado sin recontar

`anim-costes` (53): `animHumanoid` 2–3/7–9 µs (sin/con arma), vía `update`→`animModel` (`dummies.ts:2179,1408,1535`). Cadenas: `buildMap` 30–48; compuertas 49–52. Pose fina (`:1535`): petición visual intacta.

## Peticiones

- Pose fina articular con capturas antes/después para el director.
- Kit y `coverMeshes` (`props/mesh.ts:82`) para D; `decalMesh` (`surfmesh.ts:39`); luces; `buildSigns` (`signage.ts:143`) para D.
- Matriz en `fuse`; deco archivada, sin ejecutar; memoria de caché de hojas (52).

## No verificado

Máquina parada/GPU; bucle completo con navegador/jugador real; población viva vs techo del rig; barra con DOM falso; muestra reducida.

Pruebas: `tsc` 0; `dummytick-costes` 2/2. Sin suites.
