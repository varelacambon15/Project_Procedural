# Avisos de torreta — informe

Medición: `tools/torreta-avisos.ts 2000 1` (Squad real por semilla). Entidad: Dummy `turret` (`dummies.ts:86`, fija al suelo), desplegada por la escuadra (`squad.ts:165-171` comandante; `:242-247` cibercapitán) y puesta en escena en `waves.ts:449-456`.

| Invariante | Promete (cita) | Antes | Después |
|---|---|---:|---:|
| Despliegue del cibercapitán con aviso en su tick (2000 sem.) | mismo cue que el comandante, `squad.ts:170` | 2000/2000 | 0/2000 |
| Avisos repetidos por episodio | una emisión por despliegue, `squad.ts:246` | 0/2000 | 0/2000 |
| Mudos que hablan (emisor puro, 9 tipos) | guarda `MUTE`, `squad.ts:36` | 2/9 | 0/9 |
| Intactos: comandante, SHAFT, wind 0,4 s, banco | `squad.ts:170`; `shaftevents.ts:227`; `enemyai.ts:164`; `radio.ts:8` | 0/204 | 0/204 |

## Inventario y arreglo

- **Despertar real**: cada despliegue de `out.turrets` en `squad.tick` (el comandante una vez por combate; el cibercapitán a los ~6 s y luego cada 30 s). `waves.ts:452` lo spawnea con su anillo ámbar: eso ya era aviso visual del sitio, no del despertar sonoro.
- **Hueco medido**: el comandante anunciaba su torreta con `order_suppress` si no era mudo (`squad.ts:170`); el cibercapitán empujaba su mini-torreta sin callout alguno — 2000/2000 despliegues mudos.
- **Arreglo**: emisor puro `turretWakeCallout(kind)` en `squadai.ts` (junto a `wantsTurret:126`): devuelve `order_suppress` solo a quien despliega torreta y puede hablar (`MUTE_KINDS` exportado allí mismo, misma lista que `squad.ts:36`); `null` en otro caso. Relevo en `squad.ts:170` (comandante, idéntico) y `:246` (cibercapitán, nuevo): un callout por despliegue, cero fuera de ese tick.
- **Sin audio nuevo**: se reusa `order_suppress`, cue ya en el banco (`radio.ts:8`) y con su puerta de 6 s (`squadai.ts:363`), así que no hay spam: despliegues cada 30 s y una voz por escuadra. El relevo `waves.ts:476` (`radio.say`) no se toca.
- **Otras torretas citadas sin tocar**: las de oleada (`waves.json`) ya avisan por disparo (`robotWind("turret")=0,4 s`, carga visual); las de SHAFT (`sentryWake`) ya dicen `sh.sentry`/`sh.sentryPhase` al despertar por fases (`shaftevents.ts:227`).

## Heredados citados sin recontar

- Guarda `MUTE` de `squad-avisos`/`avisos-kill-taunt`: en esta base aún no están; se cita su patrón (lista de mudos en un solo sitio) sin ejecutar sus ramas.
- **Pose fina articular** (`animHumanoid`, `dummies.ts:1527`): citada sin recontar; sigue exigiendo revisión visual.

## Peticiones renovadas

Ninguna en `main.ts`: emisor, relevo y banco ya viven en `squadai.ts`/`squad.ts`/`radio.ts`.

## No verificado

Avisos de torreta en partida: la voz de `order_suppress` al desplegarse la mini-torreta del cibercapitán (a ~6 s de ver al jugador) y las siguientes cada 30 s.

Pruebas: `tsc --noEmit` 0; `torreta-avisos` 6/6 + `squad` 11/11 + `e12` 6/6 existentes (23 en total, secuencial). Sin suites.
