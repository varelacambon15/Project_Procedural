# Generador de armas: combos gemelos (17-12)

Rama `sonnet/generator-twins-17-12`, desde `201f090`.

**Resultado: no se aplica ningún cambio al generador.** Las dos reglas generales que probé o bien no bajaban los gemelos, o bien cambiaban semillas buenas y metían errores duros nuevos. Entrego la medición y la siguiente palanca con su coste.

## Barrido

El encargo citaba `tools/check-generator.ts`, pero no existe en ninguna rama. El barrido equivalente del repo es
`tools/armas-scan-17-12/scan.ts`, de la rama `sonnet/armas-scan-17-12` (commit 977cd1d). Aquí se trae tal cual:

```
node_modules/.bin/vite-node tools/armas-scan-17-12/scan.ts -- --out <salida.json>
```

Qué hace:
- regenera los 372 combos de la galería (`galeria/resultados/armas/combinaciones/bases-*.json`) con su semilla;
- comprueba que coinciden con el JSON;
- marca `COMBO_TWIN` cuando dos combos de la misma base tienen un parecido de silueta mayor que 0,97;
- marca `CROSS_BASE_TWIN` cuando dos combos de bases distintas de la misma categoría pasan de 0,965.

Tarda 68 s.

## Tabla antes / después

| Variante | COMBO_TWIN | CROSS_BASE_TWIN | Combos cambiados | Errores duros nuevos | Decisión |
|---|---:|---:|---:|---:|---|
| **Antes** (201f090, generador intacto) | **288** (187 combos, 144 pares) | **194** | — | — | — |
| A: «variación en un tope = gemela → siguiente semilla» (+ comparación con la semilla anterior en todos los layouts) | 168 | 66 | 70+ | **68 PART_MISSING_MANIFEST + 72 MISMATCH** (cambian de base y de layout) | Rechazada |
| B: re-tirada SOLO de la variación (misma base y donantes, RNG aparte, tope reflejado) | 286 | 190 | 54 (4 no eran gemelos) | 1 (R052 cambia de layout) | Rechazada |
| **Entregado** (sin cambios) | 288 | 194 | 0 | 0 | — |

Las dos reglas se probaron en el generador y se revirtieron. No queda nada de ellas en la rama.

## Por qué no baja (medido)

- **De los 144 pares gemelos, 67 tienen exactamente las mismas piezas**: misma base y mismos donantes. Los otros 77 cambian algún donante, pero dan la misma clase de silueta.
- **El único ajuste propio de las armas cortas despiezadas es la longitud del guardamanos o la corredera.** Además está topado: en 38 de los 54 pares gemelos de pistola, y en 11 de los 19 de revólver, los dos combos tienen el ajuste clavado en su tope (0,82 o 1,25).
- **Variar ese ajuste no se ve.** Con la variante B la longitud pasa a valores distintos (por ejemplo 1,05 y 0,95), pero el parecido sigue en 1,000. La métrica de silueta, con su tolerancia de ±celda en una caja normalizada, no ve ±10 % de corredera.

  Es decir, el espacio de variación de pistolas y revólveres despiezados es demasiado estrecho para dar tres siluetas distintas.
- **Comprobación por selección.** Tomé las semillas 1..250 de cada categoría y busqué, para cada base, 3 combos con parecido ≤ 0,97 entre sí (`tools/palanca-twins.ts`):
  - **76 de 124 bases** lo consiguen;
  - 48 no lo consiguen. Algunas no salen en 250 semillas, pero otras sí tienen 13–14 candidatas y aun así no dan tres distintas (revólveres `x-p4-nagant` y `x-p2-rb-454`).

## Semillas que no cambian (10 de muestra; en la entrega no cambia ninguna de las 372)

En el barrido de entrega, `MISMATCH_*` es 0: las 372 regeneraciones coinciden con su JSON. Muestra:

| Combo | Categoría | Semilla |
|---|---|---|
| B001 | bullpup | 4 |
| B002 | bullpup | 107 |
| B004 | bullpup | 41 |
| M001 | lmg | 67 |
| M004 | lmg | 606 |
| R067 | pistol | 162 |
| R068 | pistol | 202 |
| V019 | revolver | 3 |
| V020 | revolver | 120 |
| S014 | smg | 48 |

## Comprobaciones

- `tsc --noEmit`: 0.
- `generator.test.ts` filtrado con `-t`, porque entero tarda más de 30 min: 3 de 3 en verde.
  - la misma semilla produce la misma arma;
  - un lote no repite base;
  - en un lote, armas de la misma base no son casi iguales.

## Siguiente palanca y coste estimado

1. **Selección en la galería: sin cambiar el juego.**
   - *Qué es:* elegir los 3 combos de cada base exigiendo un parecido ≤ 0,97 entre ellos, como `generateDistinct` pero dentro de la misma base.
   - *Efecto medido:* 76 de 124 bases quedan sin gemelos con N = 250, y más con N mayor.
   - *Riesgo:* no cambia ninguna semilla del juego.
   - *Coste:* unas 2 h en el guion de la galería, más regenerarla.
2. **Ampliar las operaciones de variación de pistolas y revólveres despiezados: arregla la causa.** Hoy solo tienen «front». Se añadirían:
   - ángulo de la empuñadura, o empuñadura de otro donante;
   - largo del cargador;
   - compensador o raíl por código;
   - culata corta en las «carabina».

   Pros y contras:
   - *Pros:* sí mueve la silueta.
   - *Contras:* **cambia las semillas de todos los combos pistola y revólver modular-long**, que son unos 93 de 372.
   - *Coste:* ~1 día de desarrollo, regenerar la galería (~2 h), revisión visual del director y ajustar los tests del generador.
3. **Métrica.** Si el director considera que ±10 % de corredera **sí** se ve, entonces el gemelo es un falso positivo del barrido: lo que habría que cambiar es la tolerancia de `similarity` en `scan.ts`, no el generador.
   - *Coste:* 30 min.
   - *Requisito:* que el director decida mirando las fotos.

## No visto en juego

Nada. No hay cambios en el generador.
