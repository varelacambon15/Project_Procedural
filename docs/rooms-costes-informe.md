# Fase de salas de buildMap — informe

Medición: `tools/rooms-costes.ts` (vite-node sobre `rig()`), otro carril en paralelo (`rig()` ×2). Muestra de A: temas 0/5 y secretas `rooms:6`, ×2. Bucle `raid.ts:1056-1298`; sonda en `:103`.

| Bloque | Share de salas | Share de `rig()` | Cita | Trabajo generado |
|---|---|---|---|---|
| `setup` | 0 % | 0 % | hasta `:1070` | Puertas/carriles |
| `surf` | 4,8–25,5 % (16–150 ms) | 0,6–3,4 % | hasta `:1084` | Suelo/techo en paños |
| `light` | 2,4–6,2 % (8–38 ms) | 0,3–1,0 % | hasta `:1087` | Luminarias (llamada) |
| `walls` | 2,2–6,7 % (15–34 ms) | 0,4–4,1 % | hasta `:1121` | Muros con huecos |
| `doors` | 0,7–2,3 % (5–9 ms) | 0,1–1,4 % | hasta `:1175` | Suciedad, umbrales, compuertas |
| `covers` | 27,6–44,9 % (92–317 ms) | 3,5–17,4 % | hasta `:1247` | 69–129 coberturas |
| `decoKit` | 2,5–18,6 % (15–63 ms) | 0,3–10,8 % | hasta `:1274` | 239–455 deco + shell |
| `props` | 27,1–39,9 % (132–188 ms) | 3,3–22,9 % | hasta `:1297` | 100–170 props, estado/cofre |
| Total salas | 100 % | 12,6–56,5 % (333–716 ms) | `:1298` | 6–11 salas, 14–20 puertas |

## Hallazgos

- **`covers`+`props` mandan** (62–72 % por caso), construidos una vez: sin duplicado. `propGroup` es de D; se mide la llamada en `raid.ts`.
- **`surf`** pesa en temas (18–26 %), poco en arena (5–6 %); `decoKit`, al revés (18 % arena).
- **`setup` ≈ 0**; `walls`+`doors`+`light` suman 5–15 %.
- Dif de bloques: 0–1 ms. Total en magnitud heredada (12,6–56,5 % frente a 13–60 % citado), todo inflado ×2 por contención.

## Instrumentación

Sonda `roomsProbe` (`raid.ts:103`), apagada por defecto. Coste apagada: sin sonda 4355/4656 ms (t0) vs apagada 4388/4688 y encendida 4617/4669, en varianza.

## Heredado citado sin recontar

`buildmap-costes`: salas 13–60 %. `buildmap-vestido`: buildSigns 76–99 %. Cadena `mergeStatic` (32–35): prep 58–75 %, mergeGeometries 11,8–21,7 %, mesh/detach, sin duplicado. Pose fina (`dummies.ts:1527`).

## Peticiones

- Matriz temporal en vez de `inv.clone()` por pieza en `fuse` (turno 33).
- Interior de `buildSigns` para D (`signage.ts:143`).
- Textura de suciedad compartida: `doors` la recrea por sala (`raid.ts:1133`); el bloque vale 5–9 ms.

## No verificado

Tiempos con máquina parada (paralelo: ×2); muestra reducida.

Pruebas: `tsc --noEmit` 0; `rooms-costes` 1/1 (apagada sin acumular; conteos idénticos ×2; rig idéntico). Sin suites.
