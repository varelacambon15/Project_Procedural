# Precio con sentido: datos (nada aplicado)

Resumen: `docs/precio-con-sentido-informe.md`. Ingresos estimados (no medidos en partida): sim nivel 10 + escalado declarado del premio.

## Ingreso en 10 min por nivel (estimación declarada)
Base: tabla A de `docs/economia-sim-datos.md` (200 partidas, nivel 10): incursión normal 6 salas 629 CR/partida (premio 285), pesadilla 6 salas 860 (premio 440), defensa 159,9 CR/min, supervivencia 50,4 CR/min.
Escalado: solo el premio de incursión escala con nivel, `(120+12·nivel)·cr·salas/6` (`main.ts:1986`, `RAID_DIFF` en `:1934`); el resto (bajas `shop.json income` 5/40, objetivos) se toma fijo. Defensa/supervivencia sin fórmula de nivel en el código leído: banda fija de la sim.

| Nivel | Incursión N6 (10 min) | Incursión P6 | Defensa (10 min) | Supervivencia |
|---|---|---|---|---|
| 1 | 501 | 662 | ≈1599 (fijo, banda sim) | ≈504 |
| 5 | 558 | 750 | ≈1599 | ≈504 |
| 10 | 629 | 860 | ≈1599 | ≈504 |
| 15 | 700 | 970 | ≈1599 | ≈504 |
| 20 | 772 | 1080 | ≈1599 | ≈504 |

## Qué compra (precios `shop.json:54-106`, `shop.ts:89-92`, `forge.ts:21-32`)

| Nivel jugador | Cáps. común 120 | Cáps. avanzada 850 | Cáps. élite 2600 | Escaparate épica* | Forja épica |
|---|---|---|---|---|---|
| 1 (501 CR raid) | 4,2 | 0,59 | 0,19 | 1080 (no) | 1800 CR + 110 DT |
| 10 (629 CR) | 5,2 | 0,74 | 0,24 | 1620 (no) | ídem |
| 20 (772 CR) | 6,4 | 0,91 | 0,30 | 2220 (no) | ídem |

*`showcasePrice` = base·(1+(nivel arma−8)·0,04) redondeado a 5 (`shop.ts:91`); bases común 45/poco 120/rara 420/épica 1500. Nivel de arma ≈ nivel de jugador.
Forja: subir a épica 1800 CR + 110 DT, a rara 700+45, a poco 250+15 (`forge.ts:25`); DT solo de campaña/hack (`forge.ts:31`, sim: 0 DT en incursión/defensa/supervivencia) ⇒ **inaccesible a cualquier precio en CR** fuera de campaña/hack. Reforja 120 CR+8 DT ×1,5 por intento (`:23`). Cápsula equipo 300 y piezas 250 (`shop.json:82-96`).

## Valor esperado contando SOLO venta/desguace (sin valor de uso)
Venta `shop.json:99` (12/25/50/100/200), desguace `:100-106` (5/10/20/40/80). EV = odds (`shop.json:57-79`) × venta:

| Cápsula | Precio | EV venta | EV desguace | EV/precio |
|---|---|---|---|---|
| Común | 120 | 33,6 | 13,5 | 0,28 |
| Avanzada | 850 | 70,0 | 28,0 | 0,082 |
| Élite | 2600 | 118,0 | 47,2 | 0,045 |
| Escaparate épica (niv.10) | 1620 | 100 (venta de la épica) | 40 | 0,062 |

## Dominados («nunca sale a cuenta» contando solo recuperación)
1. **Élite**: recuperas 4,5 % del precio en EV de venta; ni con pity (5.ª garantizada: 200 de venta por 5×2600=13000 máximo) se acerca.
2. **Avanzada**: 8,2 %; peor que la común (28 %) para la misma rareza rara/épica, pese a costar 7,1× más. Su valor real es solo la legendaria (4 %).
3. **Escaparate épica**: 1620 CR a nivel 10 por un arma que se vende a 100; dominada por la cápsula avanzada si solo importa el EV (y por la común si importa el CR).
4. **Forja en incursión**: imposible sin DT (0 DT/modo en sim A); el CR no sustituye.
5. Tras la primera legendaria, el comprador de la sim deja de comprar (política de la sim de economía): todo precio posterior es gasto sin retorno en ese modelo.

## Propuestas (sin aplicar; dueño entre paréntesis)
1. Élite 2600→900 CR (`shop.json:74`): EV/precio 0,045→0,13; a 10 min de incursión ≈1,4 cápsulas en vez de 0,24.
2. Avanzada 850→450 (`shop.json:64`): EV/precio 0,08→0,16.
3. Escaparate épica base 1500→700 (`shop.json:50`): a nivel 10, 1620→755 CR.
4. Forja: épica DT 110→60 (`forge.ts:25`) o vía CR×3 sin DT; campaña DT/nivel 12→20 (`forge.ts:31`).
5. Venta legendaria 200→500 (`shop.json:99`) si se quiere EV positivo en élite sin bajar tanto el precio.

## Órdenes ejecutadas
Cálculos en Python (script en %TEMP%) desde `shop.json`, `shop.ts:89-92`, `forge.ts:21-32` y tabla A de `docs/economia-sim-datos.md`. Sin suite ni navegador; ningún valor aplicado.
