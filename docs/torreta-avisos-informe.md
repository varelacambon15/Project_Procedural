# Avisos de torreta — informe

Medición: `tools/torreta-avisos.ts 2000 1` (Squad real por semilla). Entidad: Dummy `turret` (`dummies.ts:86`, fija al suelo), desplegada por la escuadra (`squad.ts:165-171` comandante; `:242-247` cibercapitán) y puesta en escena en `waves.ts:449-456`.

| Invariante | Promete (cita) | Antes | Después |
|---|---|---:|---:|
| Despliegue del cibercapitán con aviso en su tick (2000 sem.) | mismo cue que el comandante, `squad.ts:170` | 2000/2000 | 0/2000 |
| Avisos repetidos por episodio | una emisión por despliegue, `squad.ts:246` | 0/2000 | 0/2000 |
| Mudos que hablan (emisor puro, 9 tipos) | guarda `MUTE`, `squad.ts:36` | 2/9 | 0/9 |
| Intactos: comandante, SHAFT, wind 0,4 s, banco | `squad.ts:170`; `shaftevents.ts:227`; `enemyai.ts:164`; `radio.ts:8` | 0/204 | 0/204 |

## Inventario y arreglo

- **Despertar real**: cada despliegue de `out.turrets` (comandante una vez por combate; cibercapitán a ~6 s y cada 30 s). `waves.ts:452` lo spawnea con anillo ámbar: aviso visual del sitio, no sonoro del despertar.
- **Hueco medido**: el comandante anunciaba su torreta con `order_suppress` si no era mudo (`squad.ts:170`); el cibercapitán, sin callout: 2000/2000 mudos.
- **Arreglo**: emisor puro `turretWakeCallout(kind)` en `squadai.ts` (junto a `wantsTurret:126`): `order_suppress` solo a quien despliega torreta y puede hablar (`MUTE_KINDS`, misma lista que `squad.ts:36`); `null` en otro caso. Relevo en `squad.ts:170` (idéntico) y `:246` (nuevo): un callout por despliegue, cero fuera de ese tick.
- **Sin audio nuevo**: se reusa `order_suppress` del banco (`radio.ts:8`), con su puerta de 6 s (`squadai.ts:363`): sin spam. El relevo `waves.ts:476` no se toca.
- **Otras, sin tocar**: oleada ya avisa por disparo (`robotWind("turret")=0,4 s`); SHAFT ya dice `sh.sentry` por fases (`shaftevents.ts:227`).

## Heredados citados sin recontar

- Guarda `MUTE` de `squad-avisos`/`avisos-kill-taunt`: no están en esta base; se cita su patrón sin ejecutar sus ramas.
- **Pose fina articular** (`animHumanoid`, `dummies.ts:1527`): citada sin recontar.

## Peticiones renovadas

Ninguna en `main.ts`: emisor, relevo y banco ya viven en `squadai.ts`/`squad.ts`/`radio.ts`.

## No verificado

Avisos de torreta en partida: la voz de `order_suppress` al desplegarse la mini-torreta del cibercapitán (a ~6 s de ver al jugador) y las siguientes cada 30 s.

Pruebas: `tsc --noEmit` 0; `torreta-avisos` 6/6 + `squad` 11/11 + `e12` 6/6 existentes (23 en total, secuencial). Sin suites.
