# Ficha del clon en el catálogo — informe

Medición: `tools/clone-ficha.ts 2000 1` (datos puros ejecutados; calentamiento y spawn por parseo citado). Cierra la petición de `clonehunt-sano`.

| Invariante | Promete (cita) | Antes | Después |
|---|---|---:|---:|
| «clone» en `KINDS` estático, sin registro runtime con cast | `dummies.ts:71`; antes `clonehunt.ts:371-372` | 2/85 | 0/87 |
| Campos del literal válidos para `Kind` (unión de `gun`, `cy<top`) | `dummies.ts:46-57` | 6/6 | 0/6 |
| Modelo `soldado_base` con altura y silueta declaradas | `enemymodels.ts:23,27-35,236,454` | 4/28 | 0/29 |
| Voz decidida en exactamente una vía | `foedefs.ts:20-24`; `audio-enemigos.test.ts:60` | 1/95 | 0/98 |
| Consumidores sanos: subconjuntos, sin voz y `MANIQUI` | `main.ts:1689`; `e12.test.ts:68` | 0/4 | 0/4 |
| La ficha resuelve igual en 2000 semillas (spawn, arma, modelo) | `dummies.ts:225`; `clonehunt.ts:375` | 2000/2000 | 0/2000 |

## Arreglos

- **Ficha al catálogo** (`dummies.ts:75`): el literal exacto que se registraba en runtime (2000 de vida, nivel 20, fusil, `cy` 1,08, `top` 1,91), ya medido válido para `Kind` en `clonehunt-sano`.
- **Modelo** (`enemymodels.ts:28,243-244`): `clone: "soldado_base"` y silueta neutra `{ torso: [1, 1, 1] }` (sin prendas ni estirón: el clon lo visten los brazos del jugador, como cuando la entrada no existía y `humanoidSilhouette` retornaba).
- **Registro retirado** (`clonehunt.ts:370`): fuera el cast y los dos imports huérfanos; el spawn no cambia.
- **Voz decidida: entra con la receta `soldado`.** Existe sin inventar audio: `soldado`/`soldado_ay` en `foesynth.ts:93`, ya usada por `basic`/`medic`/`mirror`/`cyberrifle` (`foedefs.ts:20,24-25`). El clon comparte modelo (`soldado_base`) y fusil con `cyberrifle`, así que entra con esa receta (`foedefs.ts:24`): paso media, voz y dolor de soldado. El conjunto sin voz no se mueve: sigue en 6 y `audio-enemigos.test.ts:60` queda intacto (19/19).

## `warm-clone` aceptado (medido)

`main.ts:1689` enumera `Object.keys(KINDS)` (41 → 42): creará un `warm-clone` una vez por juego de luces, fuera de vista, y lo desecha en `main.ts:1694`. `main.ts` no se toca. Conteos exactos ajustados solo por la entrada (commit propio): `soldado_base` 3 → 4 tipos (`variedad1712`, `granadero1712`) y humanoides 24 → 25 (`silueta1612`, ejecutada 4/4 con el GLB real).

## No verificado

Clonehunt jugado con el clon en catálogo: cazarlo y matarlo con su silueta/voz nuevas, y el arranque creando el `warm-clone`.

Pruebas: `tsc --noEmit` 0; `clone-ficha` 9/9; `cloneai`+`huntterm`+`variedad1712`+`granadero1712` verdes (33 con el nuevo); `audio-enemigos` 19/19; `silueta1612` 4/4, secuencial.
