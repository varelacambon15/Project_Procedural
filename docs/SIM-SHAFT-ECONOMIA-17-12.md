# SHAFT// — simulación económica (300 partidas, estratos 1–2)

- **Script:** `tools/sim-shaft-economia.mjs`. Es reproducible (semilla 1812, misma salida byte a byte) y no usa código ni datos del juego.
- **Ejecución:** `node tools/sim-shaft-economia.mjs`. Con `--n 3000` comprueba la estabilidad, con `--sens` mide la sensibilidad y con `--json` saca los datos.
- **Fuente:** `_docs/DISENO_SHAFT_TORRE.md`, §4, §6 y §10. **No se ha cambiado nada del juego**: esto solo simula y recomienda.

## Qué se modela

- **Bloque `DISENO`** (cifras del documento):
  - FG por baja (2/6/20), sala (10), planta (30 + 5 × planta), cofre gris (25–40), eco (4) y jefe (150), ×1,1 por estrato;
  - Codicia de 1 + corrupción × 0,8;
  - corrupción de +1 % cada 3 s (×1,06 por estrato), −2 % por sala y −5 % por élite, con el arrastre del 15 %;
  - precios de tienda (×1,15 por estrato) y tienda garantizada en la planta 4;
  - transportador (§2);
  - conversión §6.6: salir 1 CR por FG; morir 0,5 CR por FG; a partir de 4.000 FG, 0,5 y 1/3.
- **Bloque `SUPUESTOS`** (lo que el diseño no fija; son las cifras más discutibles): 38 s por sala de combate, riesgo de morir por sala según la fase de corrupción, riesgo en el jefe y en el Purgador, llaves y cofres.
- **Perfiles**, 100 partidas cada uno:
  - **Cauto:** baja al 40–55 % de corrupción, gasta el 35 % y sale tras el primer jefe en el 70 % de las partidas.
  - **Consumista:** baja al 55–70 % y gasta el 80 %.
  - **Codicioso:** apura hasta el 85–100 % merodeando, gasta el 45 % y casi siempre sigue al estrato 2.

## Resultado con el diseño actual

Medido con 3.000 partidas; las 300 dan lo mismo ±3 puntos, salvo el cociente muriendo/saliendo, que con 300 sale 60 %.

| | todos | cauto | consumista | codicioso |
|---|---|---|---|---|
| muertes | 32 % | 14 % | 18 % | 64 % |
| minutos por partida | 23,8 | 19,3 | 26,3 | 25,7 |
| FG ganados / gastados por min | 80 / 51 | 81 / 40 | 87 / 67 | 73 / 41 |
| **CR/min saliendo** (objetivo ≥35) | **28,5** | 40,9 | 19,7 | 27,6 |
| CR/min muriendo | 16,8 | 19,8 | 11,7 | 17,6 |
| CR/hora saliendo / muriendo | 1.709 / 1.008 | 2.452 / 1.185 | 1.179 / 699 | 1.657 / 1.058 |
| **muriendo / saliendo** (objetivo ≈50 %) | **59 %** | 48 % | 59 % | 64 % |
| armas extraídas saliendo / muriendo | 1,3 / 0,1 | 1,3 / 0,1 | 1,0 / 0,0 | 1,8 / 0,2 |
| llaves por planta | 1,4 | 1,4 | 1,7 | 1,1 |

**Lectura de los datos:**
- El ritmo de FG (80/min) cae dentro de lo previsto (60–80).
- Saliendo, el pozo paga **un 19 % menos que Supervivencia**.
- Morir paga **demasiado en proporción** (59 %): las partidas en que se muere son más cortas y no gastan lo del final.
- El consumista convierte FG en poder: paga menos en créditos, pero llega más hondo (planta 7,8).

## Propuesta (tabla antes/después)

| Palanca | Cambio | CR/min saliendo | muriendo/saliendo |
|---|---|---|---|
| — | diseño actual | 28,5 | 59 % |
| **A (recomendada)** | §6.6: salir a **1,2 CR por FG** (0,6 a partir de 4.000). Morir no cambia | **34,2** | **49 %** |
| B | §6.1: jefe del estrato de 150 a **250 FG** | 32,6 | 53 % |

**Recomiendo A.** Toca un único número, no altera el ritmo de juego y premia justo lo que se quiere premiar: llegar al punto seguro y salir. B también paga a quien sigue y muere.

Sensibilidad (`--sens`, 3.000 partidas por caso):

| supuesto | muertes | A: salir CR/min | A: muriendo/saliendo |
|---|---|---|---|
| base | 32 % | 34,2 | 49 % |
| muerte ×0,5 / ×2 | 19 % / 48 % | 33,9 / 34,6 | 49 % / 50 % |
| salas 25 % más lentas / más rápidas | 34 % / 32 % | 32,9 / 36,7 | 53 % / 47 % |

A se mantiene en el objetivo (33–37 CR/min y 47–53 %) aunque la muerte o el ritmo cambien mucho.

## Hallazgo: la Codicia no compensa tal como está

- El codicioso gana **menos FG por minuto** que los demás (73 frente a 81–87) y muere en el 64 % de las partidas, con 0,8 Purgadores por partida.
- La causa: una vez limpias las salas, solo quedan los ecos (4 FG cada 30 s). El multiplicador ×1,8 apenas tiene sobre qué actuar, y la espera solo da riesgo.
- **Propuesta para discutir; no está simulada como cambio de cifras:** desde el 70 % de corrupción, que salgan élites o cofres «de codicia» en salas ya limpias, para que quedarse tenga botín que multiplicar.

## Lo que no se ha modelado (pendiente de juego)

Santuarios, robo en tiendas, mercado negro, módulos (más allá de «equipo» que reduce el riesgo), PE/DT, la regla general de muerte de `tension.ts` (−15 % del saldo del hall), estratos 3+ y la habilidad real del jugador. Los riesgos de muerte y los tiempos por sala son supuestos sin datos de partida: conviene recalibrarlos cuando exista telemetría de SHAFT T1.
