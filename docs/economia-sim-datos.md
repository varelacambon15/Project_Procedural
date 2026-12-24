# Economía por modo: datos completos de la simulación

Resumen y propuestas: `docs/economia-sim-informe.md`. Guion: `tools/sim-economia.ts`. **Ningún valor del juego está cambiado**; las propuestas se prueban en memoria.

Se repite con `npx vite-node tools/sim-economia.ts 200 10 --md salida.md` (unos 2 minutos). Las semillas son fijas: la misma orden da el mismo fichero. Las tablas A-L de abajo son esa salida sin retocar.

## 1. Desajustes con docs/ECONOMIA.md

«Código» = se lee directamente en el fichero. «Simulado» = depende también de las hipótesis del punto 2.

| # | Documento | Juego hoy | Origen |
|---|---|---|---|
| 1 | Escaparate de 5 ranuras: 2 blanca/verde, 2 verde/azul, 1 azul/morada | 6 ranuras: 3, 2 y 1 | Código: `shop.json:45` |
| 2 | Bajas de 3, 5, 15 y 40 CR; mezcla 30/60/10 | Pequeño y grande no salen: 98,9 % normales (5) y 1,1 % jefes (40) | Código (`main.ts:566` y tamaños de `KINDS`) y tabla K |
| 3 | 30 armas del suelo por hora; todo botín es un arma | Solo ≈54 % de los hallazgos son armas (el resto: equipamiento, granadas, armadura, lanzadores, módulos). Supervivencia: 17 armas en la 1.ª hora | Código (`main.ts:2836-2867`) y tabla C |
| 4 | Primera legendaria ≈2,5 h; 20 % en 1 h | Su propio modelo da hoy 2,9 h (1.000 partidas de 8 h). Por modos: de 31 min (Pesadilla de 4 salas) a 3,9 h (supervivencia) | Simulado: C y E |
| 5 | Incursión, 27 % con legendaria en 1 h; «no cuenta el arma garantizada» | Pesadilla da legendaria el 50 % de las victorias, igual con 4 que con 8 salas y abierta desde el principio: 73 % en 1 h con 4 salas | Código (`main.ts:1828`, `1874`) y tabla C |
| 6 | Campaña ≈55 CR/min extra; morada a los 18-19 min | Primera vuelta: 91-112 CR/min extra y morada a los 11,4 min. Repetida: 52, como dice el documento | Simulado: A y C |
| 7 | Cacería ≈45 CR/min extra; morada a los 20 min | 63 CR/min extra, pero casi sin bajas ni botín: morada a los 45 min. El documento le suma 5 bajas/min que no tiene | Código (`main.ts:2169`) y simulado |
| 8 | Incursión ≈30 CR/min extra | 27-37 CR/min extra: **cuadra** | Simulado: A |
| 9 | Oleadas: morada a los 30 min | 43 min, por los puntos 2 y 3, las muertes y las visitas al hall | Simulado: C |
| 10 | Ascensor con +50 % de créditos | Las bajas sí; el premio de salida no (se cobra con el modo vacío) | Código: `main.ts:2322` |
| 11 | Al morir en el ascensor: 15 % y mochila | Además se pierden todos los créditos acumulados en el pozo (el juego sí lo avisa) | Código: `shaft.ts` |
| 12 | Nada sobre Defensa | El modo que más paga: 160 CR/min, de ellos 44 por rachas | Simulado: A. Muy sensible a las torretas (G) |
| 13 | Nada sobre la forja (DT) | Los DT solo salen de campaña y cacería: con los demás modos no se puede forjar nunca | Código: `forge.ts`, `main.ts` |
| 14 | Solo desguace (5/10/20/40/80) | También se vende en la tienda a 12/25/50/100/200, 2,5 veces más | Código: `shop.json` |
| 15 | Nada sobre rachas, objetivos de oleada, contratos, reto diario y cadena semanal | Contratos y retos ofrecen hasta ≈1.070 CR al día | Código y tabla F |
| 16 | Jefe final de la campaña, 1.200 CR | 1.600, en una etapa que aún está cerrada | Código: `campaign.json` |
| 17 | Hack con `DEATH_LOSS` 0,6 | El modo sigue en el código, pero no encontré ningún botón que lo abra. No se ha simulado | Código: `main.ts` (`data-hack`) |
| 18 | El jugador empieza con una blanca y sin cápsula | Empieza sin armas y con la primera cápsula común gratis | Código: `shop.ts` (`freeUsed`) |

## 2. Hipótesis (lo que el código no fija)

| Hipótesis | Valor | De dónde sale |
|---|---|---|
| Daño útil | 100 de vida por segundo, a ritmo 1,0 | De dos números del juego: 3,2 s por enemigo en las salas a contrarreloj (≈330 de vida media) y +90 s por jefe en el desafío de tiempo |
| Ritmo del jugador | 1,5 veces más lento que ese reto; varía entre jugadores (sigma 0,25) | Estimación. Da 6 bajas/min en supervivencia; el documento supone 5 |
| Pausas | 1 s entre bajas, 6 s al entrar en una sala, 15 s entre salas, 60 s de hall entre partidas | Estimación |
| Riesgo de morir | 4,6·10⁻⁴ por segundo de combate con 8 enemigos; sube con el número y el daño de los enemigos | Ajustado para ganar ≈80 % de las incursiones normales. **No hay datos reales de victorias** |
| Botín recogido | 90 % (cofres de sala, 95 %; cofre escondido de campaña, 60 %) | Estimación |
| Defensa | Las torretas multiplican el daño +25 % por oleada, hasta ×4 | Estimación, la más floja junto con la cacería |
| Ascensor | El 40 % sale en la planta 5, el 40 % en la 10 y el 20 % en la 20 | Estimación |
| Cacería | 5 min; 60 % gana, 15 % se retira, 25 % muere | Estimación: **su resultado es casi todo hipótesis** |
| Compras | La misma política que `economy.ts`, pero solo en el hall; vende lo que sobra | `economy.ts:58-72` |

No se cuentan contratos, retos, ventajas de fortuna, muebles ni galería. Las trayectorias juegan siempre al mismo modo.

**Sensibilidad (tablas G-I).** Aguantan en todos los supuestos probados: Pesadilla de 4 salas es la vía más rápida a la legendaria (23-47 min), supervivencia y cacería son las más lentas, y la campaña paga más por minuto que la incursión. Lo que más mueve los números es el ritmo: con ×1,0 o ×2,25 los CR/min cambian entre un −43 % y un +82 %. La Defensa va de 90 a 291 CR/min.

**Ruido (tabla L).** Con 200 trayectorias, la mediana de la legendaria baila hasta un ±15 %. En la tabla J, las diferencias menores que eso no significan nada. Los «—» de campaña son porque J la mide por trayectoria.

## 3. Qué es del juego y qué está copiado

Se importan las funciones reales: botín, escaparate, cápsulas y garantías, tensión, pérdida al morir, experiencia, mapas, enemigos y su vida, oleadas y modificadores, objetivos, rachas, campaña y desafíos, eventos y premios del ascensor, forja, contratos y retos.

Copiado porque vive dentro de `main.ts` o `raid.ts` y no se puede importar (constante `REPLICA`; el guion avisa si cambian las líneas de premios de `main.ts`, no las del reparto del botín):

| Qué | Dónde |
|---|---|
| Premio de incursión por dificultad y salas | `main.ts:1828`, `1870-1884` |
| Reparto del botín (arma u otra cosa) y cofres | `main.ts:2836-2867`, `1866` |
| Créditos, experiencia y botín por baja | `main.ts:544-570` |
| Fin de oleada | `main.ts:1686-1688` |
| Cacería, Defensa y ascensor (premios y enemigos) | `main.ts:2169-2170`, `2382`, `2421-2422`, `2213-2223`, `2263`, `2317-2327` |
| Refuerzos, eventos y cofre de contrarreloj | `raid.ts:415-440`, `454`, `461`, `1436`, `1491`, `1588` |
| Eventos del ascensor, simplificados | `shaftevents.ts` |

## 4. Tablas

### A. 200 partidas sueltas por modo (jugador de nivel 10)

| Modo | Éxito | Min | Bajas | Bajas/min | CR | CR p10–p90 | CR/min | de bajas | de rachas | fin de oleada | objetivos | premio | Extra CR/min | DT |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Incursión normal, 4 salas | 85 % | 7,1 | 21,2 | 3,0 | 423 | 112–492 | 59,7 | 215 | 3 | 0 | 0 | 204 | 29,3 | 0 |
| Incursión normal, 6 salas | 79 % | 9,5 | 36,1 | 3,8 | 629 | 184–782 | 66,4 | 331 | 13 | 0 | 0 | 285 | 31,5 | 0 |
| Incursión normal, 8 salas | 75 % | 12,7 | 54,3 | 4,3 | 871 | 280–1.118 | 68,9 | 475 | 20 | 0 | 0 | 377 | 31,4 | 0 |
| Incursión difícil, 4 salas | 75 % | 8,5 | 26,9 | 3,2 | 551 | 120–718 | 64,8 | 257 | 5 | 0 | 0 | 289 | 34,5 | 0 |
| Incursión difícil, 6 salas | 68 % | 11,4 | 43,8 | 3,8 | 806 | 104–1.107 | 70,5 | 389 | 10 | 0 | 0 | 407 | 36,5 | 0 |
| Incursión difícil, 8 salas | 57 % | 14,6 | 62,1 | 4,2 | 1.010 | 176–1.525 | 69,1 | 529 | 16 | 0 | 0 | 464 | 32,8 | 0 |
| Incursión pesadilla, 4 salas | 64 % | 11,9 | 31,4 | 2,6 | 665 | 88–969 | 56,0 | 289 | 1 | 0 | 0 | 374 | 31,6 | 0 |
| Incursión pesadilla, 6 salas | 49 % | 15,5 | 48,6 | 3,1 | 860 | 104–1.488 | 55,5 | 419 | 1 | 0 | 0 | 440 | 28,5 | 0 |
| Incursión pesadilla, 8 salas | 42 % | 18,9 | 66,3 | 3,5 | 1.061 | 144–2.021 | 56,2 | 555 | 5 | 0 | 0 | 502 | 26,8 | 0 |
| Campaña, etapa 1 | 90 % | 5,8 | 24,9 | 4,3 | 781 | 460–1.111 | 134,4 | 128 | 3 | 0 | 0 | 650 | 112,4 | 22 |
| Campaña, etapa 2 | 82 % | 6,8 | 28,4 | 4,2 | 870 | 85–1.355 | 128,0 | 145 | 3 | 0 | 0 | 722 | 106,7 | 39 |
| Campaña, etapa 3 | 76 % | 8,9 | 29,2 | 3,3 | 962 | 50–1.620 | 107,9 | 149 | 0 | 0 | 0 | 813 | 91,2 | 54 |
| Campaña, etapa 3 repetida | 76 % | 8,9 | 29,2 | 3,3 | 609 | 50–1.071 | 68,2 | 149 | 0 | 0 | 0 | 460 | 51,6 | 27 |
| Supervivencia | oleada 8 | 19,6 | 120,1 | 6,1 | 988 | 273–1.877 | 50,4 | 648 | 39 | 187 | 115 | 0 | 7,8 | 0 |
| Defensa del núcleo | oleada 8 | 16,4 | 189,7 | 11,6 | 2.621 | 640–5.398 | 159,9 | 983 | 716 | 0 | 0 | 922 | 100,0 | 0 |
| Ascensor (SHAFT//) | 74 % sale (planta 8) | 13,3 | 33,5 | 2,5 | 616 | 212–1.043 | 46,4 | 293 | 2 | 0 | 0 | 321 | 24,3 | 0 |
| Cacería del clon | 65 % | 5,3 | 0,7 | 0,1 | 335 | 0–505 | 63,5 | 3 | 0 | 0 | 0 | 332 | 62,9 | 20 |

### B. Armas con las que se vuelve por partida (media de 200)

| Modo | Blanca | Verde | Azul | Morada | Legendaria | Total | Armas del suelo por 100 bajas |
|---|---|---|---|---|---|---|---|
| Incursión normal, 4 salas | 0,66 | 0,70 | 1,25 | 0,14 | 0,01 | 2,8 | 9,3 |
| Incursión normal, 6 salas | 1,04 | 1,15 | 1,43 | 0,18 | 0,04 | 3,8 | 9,0 |
| Incursión normal, 8 salas | 1,57 | 1,60 | 1,68 | 0,29 | 0,06 | 5,2 | 8,9 |
| Incursión difícil, 4 salas | 0,72 | 0,76 | 0,37 | 0,89 | 0,03 | 2,8 | 8,2 |
| Incursión difícil, 6 salas | 1,11 | 1,12 | 0,56 | 0,83 | 0,01 | 3,6 | 7,5 |
| Incursión difícil, 8 salas | 1,55 | 1,28 | 0,76 | 0,78 | 0,04 | 4,4 | 7,3 |
| Incursión pesadilla, 4 salas | 0,76 | 0,80 | 0,43 | 0,41 | 0,35 | 2,7 | 7,6 |
| Incursión pesadilla, 6 salas | 0,96 | 0,90 | 0,47 | 0,46 | 0,25 | 3,0 | 7,1 |
| Incursión pesadilla, 8 salas | 1,22 | 1,25 | 0,66 | 0,43 | 0,22 | 3,8 | 6,8 |
| Campaña, etapa 1 | 0,74 | 0,50 | 1,15 | 0,13 | 0,00 | 2,5 | 6,1 |
| Campaña, etapa 2 | 1,02 | 0,58 | 0,98 | 0,07 | 0,00 | 2,6 | 6,4 |
| Campaña, etapa 3 | 0,97 | 0,67 | 0,27 | 0,90 | 0,00 | 2,8 | 6,7 |
| Campaña, etapa 3 repetida | 0,97 | 0,67 | 0,27 | 0,90 | 0,00 | 2,8 | 6,7 |
| Supervivencia | 2,85 | 2,04 | 0,75 | 0,13 | 0,02 | 5,8 | 4,8 |
| Defensa del núcleo | 3,90 | 2,00 | 0,68 | 0,05 | 0,01 | 6,6 | 3,5 |
| Ascensor (SHAFT//) | 0,72 | 0,68 | 1,61 | 0,81 | 0,10 | 3,9 | 12,8 |
| Cacería del clon | 0,01 | 0,01 | 0,00 | 0,00 | 0,00 | 0,0 | 3,1 |

### C. 200 trayectorias por modo desde partida nueva (medianas, hasta 10 h)

| Modo | 1.ª azul | 1.ª morada | 1.ª legendaria | Leg. en 1 h | Vía de la morada | Vía de la legendaria | CR ganados 1 h | Saldo 1 h | Perdido al morir 1 h | Armas 1 h | Compras 1 h | Nivel 1 h |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Incursión normal, 6 salas | 6,0 min | 22,0 min | 1,8 h | 28 % | botín 58 %, cápsula 23 % | cápsula 63 %, botín 37 % | 3.826 | 577 | 83 | 21 | 4 | 11 |
| Incursión difícil, 6 salas | 6,5 min | 16,0 min | 1,8 h | 30 % | premio 63 %, botín 37 % | cápsula 65 %, botín 36 % | 3.909 | 621 | 153 | 16 | 3 | 11 |
| Incursión pesadilla, 4 salas | 10,8 min | 18,3 min | 31,0 min | 73 % | premio 77 %, botín 23 % | premio 91 %, botín 6 % | 2.614 | 1.987 | 201 | 11 | 1 | 9 |
| Incursión pesadilla, 6 salas | 7,5 min | 24,1 min | 47,4 min | 61 % | premio 60 %, botín 38 % | premio 85 %, botín 10 % | 2.481 | 1.835 | 270 | 10 | 1 | 10 |
| Campaña (etapas 1-3 en orden) | 3,3 min | 11,4 min | 85,3 min | 32 % | escaparate 60 %, cápsula 27 % | cápsula 95 %, botín 5 % | 8.050 | 599 | 84 | 24 | 8 | 12 |
| Supervivencia | 6,3 min | 43,4 min | 3,9 h | 11 % | cápsula 36 %, botín 33 % | cápsula 86 %, botín 15 % | 2.613 | 608 | 533 | 17 | 2 | 13 |
| Defensa del núcleo | 4,6 min | 25,2 min | 91,5 min | 25 % | escaparate 44 %, cápsula 37 % | cápsula 95 %, botín 6 % | 7.557 | 638 | 1.335 | 22 | 6 | 18 |
| Ascensor (SHAFT//) | 0,4 min | 12,8 min | 1,7 h | 25 % | botín 73 %, premio 21 % | premio 45 %, cápsula 34 % | 2.740 | 705 | 111 | 16 | 2 | 10 |
| Cacería del clon | 6,1 min | 44,6 min | 3,5 h | 9 % | cápsula 51 %, escaparate 48 % | cápsula 100 % | 2.855 | 540 | 181 | 0 | 3 | 10 |

### D. Tiempo hasta poder pagar cada mejora sin gastar en nada más (mediana)

| Modo | Cápsula avanzada (850) | Cápsula de élite (2600) | Forja a verde (250+15 DT) | Forja a azul (700+45 DT) | Forja a morada (1800+110 DT) |
|---|---|---|---|---|---|
| Incursión normal, 6 salas | 13,2 min | 46,1 min | nunca (sin DT) | nunca (sin DT) | nunca (sin DT) |
| Incursión difícil, 6 salas | 18,5 min | 50,9 min | nunca (sin DT) | nunca (sin DT) | nunca (sin DT) |
| Incursión pesadilla, 4 salas | 20,4 min | 64,5 min | nunca (sin DT) | nunca (sin DT) | nunca (sin DT) |
| Incursión pesadilla, 6 salas | 27,9 min | 66,5 min | nunca (sin DT) | nunca (sin DT) | nunca (sin DT) |
| Campaña (etapas 1-3 en orden) | 9,8 min | 28,9 min | 5,3 min | 10,7 min | 34,2 min |
| Supervivencia | 28,0 min | 81,2 min | nunca (sin DT) | nunca (sin DT) | nunca (sin DT) |
| Defensa del núcleo | 20,4 min | 35,1 min | nunca (sin DT) | nunca (sin DT) | nunca (sin DT) |
| Ascensor (SHAFT//) | 24,5 min | 65,4 min | nunca (sin DT) | nunca (sin DT) | nunca (sin DT) |
| Cacería del clon | 18,2 min | 67,3 min | 8,6 min | 18,2 min | 45,5 min |

### E. El modelo del documento (`economy.ts`), repetido hoy (200 partidas de 1 h)

| Modo (extra CR/min) | 1.ª azul | 1.ª morada | Legendaria en 1 h | Ganado | Saldo | Armas del suelo |
|---|---|---|---|---|---|---|
| Oleadas (0) | 4,7 | 30,0 | 21 % | 2.553 | 625 | 30 |
| Incursión (30) | 2,7 | 22,5 | 27 % | 4.376 | 389 | 31 |
| Cacería (45) | 2,6 | 20,0 | 31 % | 5.296 | 326 | 30 |
| Campaña (55) | 2,5 | 18,0 | 31 % | 5.908 | 571 | 31 |

Primera legendaria (1000 partidas de 8 h de oleadas): mediana 2,9 h.

### F. Ingresos por día que el documento no cuenta (máximo, 200 fechas)

| Fuente | CR |
|---|---|
| 3 contratos diarios | 431 |
| Reto diario (oleada 8) | 320 |
| 2 contratos semanales ÷ 7 | 252 |
| Cadena semanal (3 etapas, 500 CR y una epica) ÷ 7 | 71 |
| **Total por día** | 1.074 |

### G. Sensibilidad: CR/min de partida

| Supuesto | Incursión normal, 6 salas | Incursión pesadilla, 4 salas | Campaña, etapa 2 | Supervivencia | Defensa del núcleo | Ascensor (SHAFT//) | Cacería del clon |
|---|---|---|---|---|---|---|---|
| Base | 66,4 | 56,0 | 128,0 | 50,4 | 159,9 | 46,4 | 63,5 |
| Ritmo un 33 % más rápido (×1,0, el de los retos) | 95,9 | 85,9 | 190,0 | 77,2 | 290,6 | 63,6 | 63,5 |
| Ritmo un 50 % más lento (×2,25) | 42,7 | 32,7 | 89,5 | 34,1 | 90,4 | 31,3 | 63,5 |
| Riesgo a la mitad | 68,1 | 59,7 | 134,2 | 45,2 | 166,4 | 47,5 | 63,5 |
| Riesgo al doble | 63,5 | 45,9 | 119,3 | 54,9 | 146,3 | 42,1 | 63,5 |
| Torretas flojas (tope ×2) | 66,4 | 56,0 | 128,0 | 50,4 | 114,4 | 46,4 | 63,5 |
| Recoge el 60 % del botín | 64,1 | 55,7 | 132,4 | 50,3 | 161,2 | 45,3 | 63,5 |
| Desguaza en vez de vender | 66,4 | 56,0 | 128,0 | 50,4 | 159,9 | 46,4 | 63,5 |
| Sin tiempo de hall | 66,4 | 56,0 | 128,0 | 50,4 | 159,9 | 46,4 | 63,5 |

### H. Sensibilidad: minutos hasta la 1.ª morada / 1.ª legendaria

| Supuesto | Incursión normal, 6 salas | Incursión pesadilla, 4 salas | Campaña (etapas 1-3 en orden) | Supervivencia | Defensa del núcleo | Ascensor (SHAFT//) | Cacería del clon |
|---|---|---|---|---|---|---|---|
| Base | 22,0 min / 1,8 h | 18,3 min / 31,0 min | 11,4 min / 85,3 min | 43,4 min / 3,9 h | 25,2 min / 91,5 min | 12,8 min / 1,7 h | 44,6 min / 3,5 h |
| Ritmo un 33 % más rápido (×1,0, el de los retos) | 16,3 min / 77,0 min | 12,3 min / 22,9 min | 8,9 min / 65,8 min | 29,7 min / 2,5 h | 17,6 min / 51,7 min | 9,9 min / 65,0 min | 44,6 min / 3,5 h |
| Ritmo un 50 % más lento (×2,25) | 33,3 min / 2,6 h | 27,1 min / 46,7 min | 15,9 min / 1,9 h | 60,9 min / 5,1 h | 33,3 min / 2,5 h | 15,1 min / 3,0 h | 44,6 min / 3,5 h |
| Riesgo a la mitad | 21,6 min / 93,7 min | 16,8 min / 25,5 min | 11,3 min / 80,9 min | 45,2 min / 4,1 h | 28,3 min / 86,4 min | 13,8 min / 83,1 min | 44,6 min / 3,5 h |
| Riesgo al doble | 22,7 min / 1,9 h | 24,0 min / 45,9 min | 12,1 min / 90,3 min | 42,6 min / 4,0 h | 23,6 min / 97,7 min | 12,5 min / 2,1 h | 44,6 min / 3,5 h |
| Torretas flojas (tope ×2) | 22,0 min / 1,8 h | 18,3 min / 31,0 min | 11,4 min / 85,3 min | 43,4 min / 3,9 h | 26,9 min / 1,8 h | 12,8 min / 1,7 h | 44,6 min / 3,5 h |
| Recoge el 60 % del botín | 22,8 min / 2,1 h | 17,7 min / 32,1 min | 11,5 min / 84,5 min | 52,9 min / 4,1 h | 25,5 min / 91,0 min | 14,6 min / 1,9 h | 44,1 min / 3,6 h |
| Desguaza en vez de vender | 22,4 min / 2,1 h | 18,3 min / 30,9 min | 11,5 min / 86,7 min | 43,9 min / 4,3 h | 25,3 min / 94,4 min | 13,1 min / 1,9 h | 46,0 min / 3,9 h |
| Sin tiempo de hall | 20,7 min / 98,4 min | 17,7 min / 29,2 min | 9,4 min / 68,9 min | 41,0 min / 3,6 h | 23,5 min / 86,0 min | 11,8 min / 91,2 min | 38,0 min / 3,0 h |

### I. Sensibilidad: éxito (u oleada mediana) y bajas por minuto

| Supuesto | Incursión normal, 6 salas | Incursión pesadilla, 4 salas | Campaña, etapa 2 | Supervivencia | Defensa del núcleo | Ascensor (SHAFT//) | Cacería del clon |
|---|---|---|---|---|---|---|---|
| Base | 79 % / 3,8 | 64 % / 2,6 | 82 % / 4,2 | ol. 8 / 6,1 | ol. 8 / 11,6 | 74 % / 2,5 | 65 % / 0,1 |
| Ritmo un 33 % más rápido (×1,0, el de los retos) | 82 % / 5,2 | 71 % / 3,8 | 91 % / 5,7 | ol. 9 / 8,6 | ol. 9 / 16,7 | 78 % / 3,3 | 65 % / 0,1 |
| Ritmo un 50 % más lento (×2,25) | 68 % / 2,6 | 44 % / 1,8 | 80 % / 2,9 | ol. 8 / 4,3 | ol. 7 / 7,8 | 64 % / 1,9 | 65 % / 0,1 |
| Riesgo a la mitad | 88 % / 3,8 | 78 % / 2,7 | 90 % / 4,2 | ol. 9 / 5,8 | ol. 10 / 12,3 | 84 % / 2,4 | 65 % / 0,1 |
| Riesgo al doble | 63 % / 3,9 | 38 % / 2,6 | 70 % / 4,2 | ol. 7 / 6,3 | ol. 5 / 10,5 | 59 % / 2,7 | 65 % / 0,1 |
| Torretas flojas (tope ×2) | 79 % / 3,8 | 64 % / 2,6 | 82 % / 4,2 | ol. 8 / 6,1 | ol. 9 / 9,6 | 74 % / 2,5 | 65 % / 0,1 |
| Recoge el 60 % del botín | 76 % / 3,7 | 61 % / 2,7 | 86 % / 4,2 | ol. 8 / 6,2 | ol. 9 / 11,6 | 76 % / 2,5 | 65 % / 0,1 |
| Desguaza en vez de vender | 79 % / 3,8 | 64 % / 2,6 | 82 % / 4,2 | ol. 8 / 6,1 | ol. 8 / 11,6 | 74 % / 2,5 | 65 % / 0,1 |
| Sin tiempo de hall | 79 % / 3,8 | 64 % / 2,6 | 82 % / 4,2 | ol. 8 / 6,1 | ol. 8 / 11,6 | 74 % / 2,5 | 65 % / 0,1 |

### J. Propuestas probadas en memoria (antes → después)

- **P1.** Legendaria al ganar en Pesadilla: 50 % siempre → 15 % (4 salas), 30 % (6), 50 % (8)
- **P2.** DT fuera de la campaña: incursión 0 → 15/25/40 (× salas/6), oleada de supervivencia o defensa 0 → 3, planta del ascensor 0 → 3
- **P3.** Premio de salida del ascensor con el +50 % de tensión
- **P4a.** Defensa: premio por oleada 60 + 4·nivel → 40 + 2·nivel
- **P4b.** P4a y rachas de la defensa ×1,2 → ×0,4
- **P5a.** Campaña: primera vez ×2 → ×1,5
- **P5b.** P5a y créditos de los niveles −25 %
- **P6.** Fin de oleada 25 → 40

| Prop. | Modo | CR/min de partida | CR ganados 1 h | 1.ª morada | 1.ª legendaria | Leg. en 1 h | Forja a azul pagable |
|---|---|---|---|---|---|---|---|
| P1 | Incursión pesadilla, 4 salas | 56,0 | 2.614 → **2.690** | 18,3 min | 31,0 min → **78,1 min** | 73 % → **40 %** | nunca (sin DT) |
| P1 | Incursión pesadilla, 6 salas | 55,5 | 2.481 → **2.574** | 24,1 min | 47,4 min → **65,5 min** | 61 % → **45 %** | nunca (sin DT) |
| P1 | Incursión pesadilla, 8 salas | 56,2 | 2.396 | 34,5 min | 63,9 min | 49 % | nunca (sin DT) |
| P2 | Incursión normal, 6 salas | 66,4 | 3.826 | 22,0 min | 1,8 h | 28 % | nunca (sin DT) → **40,0 min** |
| P2 | Incursión difícil, 6 salas | 70,5 | 3.909 | 16,0 min | 1,8 h | 30 % | nunca (sin DT) → **36,1 min** |
| P2 | Incursión pesadilla, 6 salas | 55,5 | 2.481 | 24,1 min | 47,4 min | 61 % | nunca (sin DT) → **69,4 min** |
| P2 | Supervivencia | 50,4 | 2.613 | 43,4 min | 3,9 h | 11 % | nunca (sin DT) → **54,0 min** |
| P2 | Defensa del núcleo | 159,9 | 7.557 | 25,2 min | 91,5 min | 25 % | nunca (sin DT) → **44,6 min** |
| P2 | Ascensor (SHAFT//) | 46,4 | 2.740 | 12,8 min | 1,7 h | 25 % | nunca (sin DT) → **34,5 min** |
| P3 | Ascensor (SHAFT//) | 46,4 → **58,5** | 2.740 → **3.432** | 12,8 min → **11,8 min** | 1,7 h → **91,8 min** | 25 % → **28 %** | nunca (sin DT) |
| P4a | Defensa del núcleo | 159,9 → **136,8** | 7.557 → **6.174** | 25,2 min → **26,7 min** | 91,5 min → **1,7 h** | 25 % → **19 %** | nunca (sin DT) |
| P4b | Defensa del núcleo | 159,9 → **107,7** | 7.557 → **5.360** | 25,2 min → **28,6 min** | 91,5 min → **2,1 h** | 25 % → **17 %** | nunca (sin DT) |
| P5a | Campaña (etapas 1-3 en orden) | — | 8.050 → **6.749** | 11,4 min → **12,5 min** | 85,3 min → **94,0 min** | 32 % → **30 %** | 10,7 min → **10,5 min** |
| P5b | Campaña (etapas 1-3 en orden) | — | 8.050 → **5.876** | 11,4 min → **14,9 min** | 85,3 min → **2,0 h** | 32 % → **22 %** | 10,7 min → **10,5 min** |
| P6 | Supervivencia | 50,4 → **56,1** | 2.613 → **2.880** | 43,4 min → **39,9 min** | 3,9 h → **3,3 h** | 11 % → **14 %** | nunca (sin DT) |

### K. Tamaño de los enemigos que salen (todas las partidas de A)

| Pequeño (3 CR) | Normal (5 CR) | Grande no jefe (15 CR) | Jefe (40 CR) |
|---|---|---|---|
| 0 (0,0 %) | 167.246 (98,9 %) | 0 (0,0 %) | 1.904 (1,1 %) |

### L. Ruido: mínimo y máximo de la mediana en 5 tandas de 200 trayectorias con otras semillas

| Modo | 1.ª azul | 1.ª morada | 1.ª legendaria | Leg. en 1 h | CR ganados 1 h |
|---|---|---|---|---|---|
| Incursión normal, 6 salas | 6,0 min – 7,3 min | 20,6 min – 22,5 min | 93,4 min – 2,0 h | 27 % – 33 % | 3.787 – 3.851 |
| Incursión difícil, 6 salas | 5,9 min – 9,1 min | 14,9 min – 16,0 min | 1,7 h – 2,1 h | 23 % – 32 % | 3.888 – 4.083 |
| Incursión pesadilla, 4 salas | 7,7 min – 10,8 min | 16,6 min – 18,3 min | 31,0 min – 33,9 min | 73 % – 79 % | 2.614 – 2.770 |
| Incursión pesadilla, 6 salas | 7,3 min – 9,8 min | 24,1 min – 26,4 min | 42,1 min – 51,8 min | 57 % – 67 % | 2.462 – 2.993 |
| Campaña (etapas 1-3 en orden) | 3,1 min – 3,5 min | 11,3 min – 12,4 min | 81,0 min – 88,5 min | 27 % – 35 % | 8.050 – 8.251 |
| Supervivencia | 2,9 min – 7,7 min | 38,7 min – 45,6 min | 3,7 h – 4,1 h | 7 % – 11 % | 2.606 – 2.698 |
| Defensa del núcleo | 4,6 min – 7,2 min | 22,9 min – 25,2 min | 86,8 min – 95,2 min | 22 % – 31 % | 7.210 – 7.760 |
| Ascensor (SHAFT//) | 0,4 min – 0,9 min | 11,4 min – 12,8 min | 1,7 h – 1,9 h | 20 % – 28 % | 2.611 – 2.887 |
| Cacería del clon | 5,4 min – 6,8 min | 40,2 min – 46,4 min | 3,4 h – 3,5 h | 7 % – 12 % | 2.640 – 3.040 |

