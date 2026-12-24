# Precio con sentido: qué compra 10 minutos de juego por nivel

**Ingreso (estimación declarada).** Sim a nivel 10 (tabla A de `economia-sim-datos.md`) escalando solo el premio `(120+12·nivel)·cr·salas/6` (`main.ts:1934,1986`); el resto, fijo. Incursión normal 6 salas en 10 min: **501 CR (nivel 1) → 629 (10) → 772 (20)**; pesadilla 6: 662→1080. Defensa ≈1599 CR/10 min a cualquier nivel (sin fórmula de nivel: banda de sim). Detalle: `docs/precio-con-sentido-datos.md`.

| Nivel | 10 min (incursión N6) | Compra |
|---|---|---|
| 1 | 501 CR | 4 cápsulas comunes; ni 1 avanzada (850) ni escaparate épica (1080) |
| 10 | 629 CR | 5 comunes o 0,74 avanzadas |
| 20 | 772 CR | 6 comunes o 0,91 avanzadas |

**Dominados (contando solo venta/desguace, `shop.json:99-106`).** Valor esperado/precio: común 33,6/120 = 28 %; avanzada 70/850 = **8 %**; élite 118/2600 = **4,5 %**; escaparate épica a nivel 10: 100/1620 = 6 %. La avanzada está dominada por la común para rara/épica; la élite nunca se acerca ni con pity. La forja a épica (1800 CR + 110 DT, `forge.ts:25`) es **inaccesible a cualquier precio en CR** fuera de campaña/hack: esos modos dan 0 DT.

**Propuestas (sin aplicar).** 1) Élite 2600→900 CR (`shop.json`). 2) Avanzada 850→450. 3) Escaparate épica base 1500→700. 4) Forja épica DT 110→60 o vía solo-CR (`forge.ts`). 5) Venta legendaria 200→500.

**Órdenes.** Cálculos Python en %TEMP% desde `shop.json`, `shop.ts:89-92`, `forge.ts:21-32` y tabla A de la sim.

**No verificado.** Jugador humano, suerte real de cápsulas sin tolerancia al riesgo, valor de uso de las armas (aquí solo se cuenta venta/desguace), partida real y móvil.
