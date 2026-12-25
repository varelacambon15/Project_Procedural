# 01-biseles — revisión de las dos notas sobre las capturas b2 (15/12)

## Veredicto en una línea

Los datos de la caja chaflanada están sanos: ni el diente de sierra de la silueta superior
ni el contorno «raro» de la banda naranja son un defecto de `propBevel`/`mergeVertices`.
**No se ha tocado código de juego** (`src/` intacto); solo se añade el test de medición
`tests/detalle-biseles.test.ts` (commit `76787f8`) y las capturas de evidencia
(commit `1d3b024`). El diente de sierra es el aliasing de silueta de un chaflán de
1 segmento visto a ras de suelo, y la banda es un torus de 6×20 segmentos (estilo
low-poly del juego, previo al chaflán).

## 1) Medición sin navegador — `npx vitest run tests/detalle-biseles.test.ts`

Caja típica 4,4×3,2×4,4 m, radio 0,06 (`RoundedBoxGeometry(…,1,0.06)` + `mergeVertices`,
exactamente como `box()` en `src/game/raid.ts:749-758`):

| Magnitud | Valor |
|---|---|
| Vértices / triángulos | 92 / 108 |
| Normales NaN / nulas / posiciones NaN | 0 / 0 / 0 |
| Desviación máx. de |normal| respecto a 1 | 1,8×10⁻⁸ |
| Índices fuera de rango | 0 |
| Triángulos degenerados / área mínima | 0 / 6,16×10⁻⁴ m² |
| AABB medida vs. nominal | 4,4×3,2×4,4 exacta |
| (i) Caras planas grandes: tris / ángulo máx. vértice↔normal geométrica | 12 tris / **8,5×10⁻⁷ °** (~0) |
| (ii) Chaflán/esquina: tris / ángulo máx. | 96 tris / **32,44 °** |

El ángulo grande vive solo en los tris del chaflán y las esquinas (donde la normal de
vértice es radial y la geométrica es la del plano del segmento); **no se filtra a las
caras planas**: los 12 tris centrales de cada cara tienen ángulo ~0. Mismo resultado en
1,6×1,2×1,6 / 2,8×3,2×2,8 / 0,9³ / 6,5×0,55×2,0 (plano máx. 0°). Conclusión (a): sin
defecto de normales ni de índice; el «diente» en la foto es aliasing de la faceta de
chaflán (una sola banda de 0,042 m de ancho con su arista) en vista rasante a 1,51 m.

## 2) Identidad de la caja negra y de la banda naranja

- Caja fotografiada (4,4×3,2×4,4, centro mundo 700, 1,6, −6,1): es la **caja de colisión
  del crisol de fundición**, `src/game/themes/foundry.ts:175`
  (`world.box(4.4, 3.2, 4.4, px, 1.6, pz, bodyMat, true)`), construida con el mismo
  `box()` de `raid.ts`, así que sale chaflanada. Confirmado con el generador: semilla
  777001 → tema `foundry`, paleta 2, sala 0 (16×21, puertas n/w) → crisol en (0, −6,1)
  y balsa en (1,4, −6,1) — este último es el segundo candidato 2,8×3,2×2,8 de las
  capturas. El cuerpo cilíndrico del crisol (`foundry.ts:160-161`, r arriba 2,1) queda
  dentro de la huella de la caja y asoma 0,2 m sobre su techo (3,2).
- Banda naranja: el **aro del crisol**, `foundry.ts:162-163`
  (`TorusGeometry(2.15, 0.18, 6, 20)`, `world.glow(0xff6a20, 1.1)`, `rotation.x = π/2`,
  y = 3,4). Medido en el mismo test: radio de tubo **0,18 exacto en los 147 vértices**
  (min = máx = 0,18, 0 NaN) → vértices uniformes, sin geometría rota. Su fondo queda a
  **3,22**, es decir **2 cm sobre el techo 3,20 de la caja: no la toca, no hay
  superficie coplanaria ni z-fighting con la caja chaflanada**. El borde poligonal y el
  grosor cambiante que se ven son las facetas de un tubo hexagonal (6 radiales) con
  20 segmentos alrededor, apoyado sobre el cilindro de 12 lados del crisol (esa
  intersección aro↔cilindro es preexistente y no la toca el chaflán).

## 3) Capturas (solo esta caja, `--reuse b2_despues`)

- `despues_cerca.png` / `despues_rasante.png`: corrida nueva del arnés
  (`biseles_despues`, puerto 5317) con `--reuse b2_despues`; delta de cámara
  **(0,0,0) / yaw 0 / pitch 0** en los tres planos; 92 cajas chaflanadas, mismas
  llamadas (471 snapshot / 143 cerca / 82 rasante), cámara fuera de cajas, sin capas
  DOM; el arnés mató solo sus 5 procesos (vite + 4 chrome-headless), 0 vivos.
- `antes_cerca.png` / `antes_rasante.png`: copias de las b2 rev B ya validadas (misma
  cámara, `raid.ts` sin chaflán en ee3469e). No se repitió la corrida «antes» porque
  no cambió `src/` (el único commit de código es el test, que el juego no importa).

## Verificación

- `npx tsc --noEmit` → limpio (TSC_OK en remoto).
- `npx vitest run tests/detalle-biseles.test.ts tests/raid.test.ts` → **2 ficheros, 8 pruebas, OK**
  (log remoto `biseles-final-tests.log`).

## Qué NO se ha visto / riesgos

- No se han abierto las imágenes (por encargo): el juicio visual fino (¿se lee el
  chaflán como detalle o como ruido a 1,5 m?) queda para el director con las PNG aquí.
- Solo Chromium/SwiftShader a cámara fija; sin GPU real ni framerate. El aliasing
  medido aquí puede verse distinto (mejor) con MSAA en GPU real.
- El aro naranja (6×20) y el cilindro de 12 lados seguirán leyéndose poligonales: es
  el estilo low-poly previo, no un defecto del chaflán. Subir segmentos sería un cambio
  de arte aparte, fuera de este arreglo.
