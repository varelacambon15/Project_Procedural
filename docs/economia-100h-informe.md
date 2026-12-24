# Economía a 100 h: medianas iguales; la cola larga no la mide la herramienta

**Corrida.** Sonda n=20: 18,9 s. Completa: `npx vite-node tools/sim-economia.ts 200 100 --sin-sens --md docs/economia-100h-datos.md --json %TEMP%\opencode\kimi-d-economia-100h.json` → 200/modo, horizonte 100 h, 59,4 s, un proceso. Pero `trayecto()` para con legendaria+ahorro de élite (+forja épica o sin DT): casi ninguna juega 100 h; 1.ª legendaria mediana: 31 min–3,9 h.

| Modo | Azul/Morada/Legendaria | CR/min partida |
|---|---|---|
| Incursión normal 6 | 6,0min/22,0min/1,8h | 66 |
| Incursión difícil 6 | 6,5min/16,0min/1,8h | 71 |
| Pesadilla 4 salas | 10,8min/18,3min/31min | 56 |
| Pesadilla 6 salas | 7,5min/24,1min/47min | 56 |
| Campaña 1-3 | 3,3min/11,4min/85min | 108–134 (1.ª vez) |
| Supervivencia | 6,3min/43,4min/3,9h | 50 |
| Defensa | 4,6min/25,2min/92min | 160 |
| Ascensor | 0,4min/12,8min/1,7h | 46 |
| Cacería | 6,1min/44,6min/3,5h | 64 |

Saldo 1 h: 540–705 CR; Pesadilla, 1.835–1.987.

**Persisten de 10 h.** Pesadilla: legendaria 31 min, 73 % en 1 h (documento: 27 % incursión). Campaña: morada 11 min (documento: 18–19). Oleadas: 43 min (documento: 30). Ascensor sin +50 % en el premio. Defensa, 160 CR/min, sin documentar. Forja: nunca sin DT en 6 de 9 variantes.

**Cola larga (derivado de A/B y garantías documentadas, no de la sim).** Pesadilla-4: 0,35 legendarias/partida ≈170 en 100 h. Avanzada garantiza legendaria tras 15 sin salir (~12.750 CR en 15 cajas): 80 min en Defensa, 4,6 h en Ascensor. Tras la primera legendaria el comprador deja de comprar; el escaparate nunca vende legendarias: solo queda la cápsula. Campaña repetida decae a 71 CR/min; Defensa no.

**Propuestas.** 1.ª **P1** (Pesadilla 31→78 min). 2.ª **P2**: sin DT fuera de campaña/cacería la forja sigue muerta a 100 h. 3.ª **P4b**: P4a deja Defensa en 137 CR/min, aún primera. 4.ª **P3**. **P5b** se queda corta (morada 14,9 min < 18–19 del documento); P5a sobra ante P5b. **P6** marginal: Supervivencia seguiría última (3,3 h).

**Peticiones al carril A.** 1) Foto final por trayectoria (saldo/nivel/compras/DT al parar, legendarias totales, % sin legendaria): hoy `Trayecto` solo guarda primera/ahorro/foto-1h (`tools/sim-economia.ts:339-356,389-391`). 2) Opción sin la parada tras legendaria (línea 373). 3) Hack sigue sin simular.

**No verificado.** Jugador humano, ritmo/riesgo supuestos (Defensa: 90–291 CR/min); inflación real; hack. `tsc` → 0; `src/` intacto.
