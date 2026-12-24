# Interior de prep/fuse — informe

Medición: `tools/merge-prep-costes.ts` (vite-node sobre `rig()`). Muestra de A:`rooms:8` temas 0/5 y secretas `rooms:6`, ×2. `fuse`: `merge.ts:18`; `prep`, su bucle `:26-37`.

| Subfase | Share de prep | Share de `rig()` (=`buildMap`) | Cita (esta base) | Trabajo generado |
|---|---|---|---|---|
| `header` | 1,1–2,3 % | 0,1–0,4 % (1–2 ms) | `merge.ts:20-23` | Inversa del grupo + chequeos `uv`/`color` |
| `clone` | 31,1–46,5 % | 2,3–6,7 % (14–53 ms) | `merge.ts:27` | Clona/desindexa 3927–7444 piezas, 0,8–1,4 M vértices |
| `attrs` | 0,9–2,3 % | 0,1–0,4 % (1–2 ms) | `merge.ts:29-31` | Borra atributos sobrantes; rellena color si falta |
| `apply` | 55,8–66,7 % | 2,8–11,1 % (30–70 ms) | `merge.ts:33-34` | Aplica matriz por pieza + chequeo de reindexado |
| Total prep | 100 % | 5,0–18,0 % (45–117 ms) | `merge.ts:38` | 1 llamada, 155–226 grupos |

## Hallazgos

- **`apply`+`clone` son prep** (87–97 %): copiar, desindexar (1966–6156 piezas) y transformar cada pieza una sola vez. Inherente, no duplicado.
- **`attrs` no pesa** (1–2 ms); `computeVertexNormals` nunca corre (`normals` = 0).
- El re-chequeo de índice (`merge.ts:34`) nunca reindexa (la copia ya sale desindexada); va dentro de `apply`.
- Suma de subfases: dif 0–1 ms. Total en magnitud heredada (45–117 ms frente a 45–127 citados).

## Instrumentación

Sonda `mergeProbe` (`merge.ts:9-15`), apagada por defecto, armada solo en `raid.ts:1413-1415`. Coste apagada: sin sonda 2126/2236 ms (t0) vs apagada 2119/2187 y encendida 2276/2171, dentro de la varianza.

## Heredado citado sin recontar

`merge-costes`: prep 58,4–75,4 % de `mergeStatic`. `buildmap-costes`: mergeStatic 7–26 %. `buildSigns` 76–99 % de Vestido; su interior (`signage.ts:143`) es petición a D. Pose fina (`dummies.ts:1527`).

## Peticiones

- Matriz temporal en vez de `inv.clone()` por pieza (`merge.ts:33`): exige reescribir `fuse`; sin duplicado medido aquí.
- Interior de `buildSigns` para D (`signage.ts:143`).

## No verificado

Tiempos con la máquina parada (solo esta máquina, otros carriles en paralelo); muestra reducida (4 casos ×2).

Pruebas: `tsc --noEmit` 0; `merge-prep-costes` 1/1 (apagada sin acumular; grupos/piezas/vértices idénticos ×2 encendida; rig idéntico). Sin suites enteras.
