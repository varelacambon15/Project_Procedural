# Coste de `animHumanoid` por frame — informe

Medición: `tools/anim-costes.ts` sobre Dummy reales (GLB de `assets` vía `tests/glb1612.ts`), tras calentamiento caminando; ×2 pasadas con contención de A. Sonda `animProbe` (`dummies.ts:252`) solo en la segunda.

| Bloque | Por llamada | Cita | Trabajo |
|---|---|---|---|
| Zancada (piernas + cabeceo) | ≈1 µs en todos | `dummies.ts:1549-1554` | 4 `rot()` de muslo/espinilla |
| Rama por tipo (armas a guardianes) | <1 µs | `:1555-1618` | ángulos bL/bR/fL/fR, `pose` |
| Aplicación (brazos, cabeza, glow) | resto: 1–8 µs | `:1619-1647` | 5 `rot()` + `holdWeapon` + glow |
| — de ella, `holdWeapon` | 4–6 µs (con arma); 0 (sin) | `:1625` | agarre del arma por IK |
| Total por llamada | 2–3 µs sin arma; 7–9 µs con arma (ext.: 2–15) | `:1535` | ~9 `rot()` + `holdWeapon` |
| **Tick-equivalente por caso** | **≈150–290 µs** | población abajo | 1 llamada × Dummy del caso |

Suma de bloques = total por llamada (dif. 0 µs a la resolución de 1 µs).

## Frecuencia real y población

`Dummy.update` → `animModel` una vez por tick si hay modelo, vivo y no congelado (`dummies.ts:2179`); `animModel` → `animHumanoid(moving, a, glow)` si `model.humanoid` (`:1408`). Población (humanoides en `room.enemies`): t0 41, t5 43, secretas 23+23. El tick-equivalente es ese techo: en partida, solo spawneados vivos con GLB. A 60 fps, 150–290 µs ≈1–2 % del frame.

## Hallazgos

- **Con arma manda `holdWeapon`** (4–6 de 7–9 µs); sin arma, 2–3 µs. Rama y zancada, casi gratis.
- **Sonda apagada**: medianas sin/con sonda en varianza con contención (161–271 → 148–232 µs).
- Sin duplicado medido: nada que optimizar; la pose fina es petición visual, no de coste.

## Heredado citado sin recontar

Consumo `pose`+`wind` cerrado en `telegrafos-rol`. Cadenas de coste: `buildMap` turnos 30–48; compuertas 49–52. Pose fina articular vía `animHumanoid` (`dummies.ts:1535` en esta base): petición visual pendiente e intacta.

## Peticiones

- Pose fina articular con capturas antes/después para el director.
- Kit y `coverMeshes` (`props/mesh.ts:82`) para D; `decalMesh` (`surfmesh.ts:39`); luces; `buildSigns` (`signage.ts:143`) para D.
- Matriz en `fuse`; deco archivada, sin ejecutar; memoria de caché de hojas (52).

## No verificado

Tiempos en máquina parada/GPU real; coste dentro del bucle completo con navegador; muestra reducida y población como techo (no spawneados vivos por tick).

Pruebas: `tsc --noEmit` 0; `anim-costes` 1/1 (apagada sin acumular; rotaciones y pose idénticas encendida). Sin suites.
