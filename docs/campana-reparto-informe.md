# Campaña: reparto declarado — informe

Medición: `tools/campana-reparto.ts 2000 1` (200.000 niveles generados; firma/variedad por etapa-semilla: 20.000; manos: 30). Violaciones por 1.000 intentos de cada categoría.

| Invariante | Promete | Antes | Después |
|---|---|---:|---:|
| Salas 3–6 | `campaign.ts:90,305` | 0 | 0 |
| Boss exacto solo en l10, jefe de la tabla, sin extract | `campaign.ts:304-305,340` | 0 | 0 |
| Cadena 2–4 distintos del pool → extract; l10: 1–2 cortos + boss | `campaign.ts:190-191,219,304` | 0 | 0 |
| e1-l1: solo clear/hack/destroy, ≤4 salas | `campaign.ts:218,345` | 0 | 0 |
| Variedad: ≥8 tipos por etapa, sin combos seguidas | `campaign.ts:206-208` | 0 | 0 |
| Firma: ≥3 veces cada objetivo firma | `campaign.ts:244` | 58,9 | 0 |
| Dificultad = etapa, no decrece | `campaign.ts:347` | 0 | 0 |
| Sucesos 0–2 (jefe ≤1), sala distinta en 1..rooms | `campaign.ts:286-287` | 0 | 0 |
| Recompensa n<10: base + paso·(n−1) | `campaign.ts:75`; `procnetlevels.ts:354-358` | 888,7 | 0 |
| planLevel: orden, jefe en última, cofre en rango | `campaign.ts:378-379` | 0 | 0 |
| Tipos: 4 especiales, no seguidos, l1/l10 normales | `campaign.ts:147-149` | 0 | 0 |
| Manos (30): campos completos, completables, válidos | `procnetlevels.ts:1-6` | 0 | 0 |

## Arreglos

1. **Recompensa** (`campaign.ts`, `generateLevel`): el paso se escalaba ×3/8, contra `creditsStep` declarado (p. ej. e1-l2: 191 en vez de 210). Ahora entero por nivel, como la tabla y los niveles a mano.
2. **Firma** (`campaign.ts`, `stageObjectiveTypes`): los reemplazos de variedad quitaban la última casilla sin mirar y dejaban firmas por debajo de 3 (s1 e1: zone 1/3). Pase final con víctima segura: nunca el único ejemplar de su tipo, nunca una firma en su mínimo, sin igualar combos vecinas.

## Cumplido por el llamador

- Semilla nueva por intento y nivel a mano/generado: `main.ts:2207,2211`; punto único en `procnetlevels.ts:385-387`. `planLevel` se llama en `main.ts:2214`.
- Etapas 4–10 bloqueadas: `isUnlocked` (`campaign.ts:552`) lo impone y selector/arranque lo respetan (`main.ts:2210,2656,2666,2704`).

## Peticiones

Ninguna nueva.

## No verificado

Niveles jugados en partida: mapa de raid construido desde el plan, colocación en salas reales y HUD. Solo datos puros.

Pruebas: `tsc --noEmit` 0; vitest `campana-reparto` + `campaign` + `campaignrun` + `procnetlevels`: 102/102.
