# Recompensas textos: cada tipo con nombre declara su cantidad una vez y la cobra igual

Alcance: los tipos de recompensa cuyo nombre se pinta al cobrar (`main.ts` solo lectura). Heredado sin recontar: `economia-100h`, `precio-con-sentido` y `desguace-justo` (importes en el tiempo). Barrido completo de `src/**` incluida `ui/`.

| Tipo | Textos ES/EN | Consumidor (cita) | Antes | Después |
|---|---|---|---|---|
| Contratos: `kills/headshots/longKills/fistKills/wave/waveClean/bossKills` | `ct.<kind>` sí, huecos ⊆ `{n,w,d}`; pago `ct.done`/`ct.paid` | Nombre `main.ts:525`; cobro `:523,1111`; `goal/reward` en `contracts.ts:33-50` | 0 | 0 |
| Desafíos de campaña (14 tipos) | `cp.ch.<type>` sí, huecos ⊆ `{n}`; pago `cp.chWon` | Nombre `main.ts:1929`; pago `:2222,2242`; base en `campaign.ts:434-438`, fórmula `:499` | 0 | 0 |
| Buffs de hack: `damage/rate/health/speed/crit` | `hk.buff.<id>` sí, sin huecos; pago `hk.gotBuff` | Nombre `main.ts:2593,2616`; valores en `hackgen.ts:10,12` | 0 | 0 |

Declarado y cobrado coinciden: en 120 días se generan los 7 contratos con `reward > 0` y `claimAll` paga exactamente la suma declarada; `rollChallenge` (300 semillas) devuelve `CHALLENGE_BASE_REWARD × (1+0,18·etapa) × (1+0,06·nivel)`; los 5 buffs valen (0,1) y se pintan como +N %. Sin clave de tipo sin tipo en `cp.ch.*`/`hk.buff.*`; la familia `ct.*` incluye claves ajenas a contratos, ignoradas a propósito.

Declaradas aparte, sin nombre por tipo: las rachas y la cadena diaria pagan con etiqueta genérica (`streak.reached`, `ch.paid`, `ch.weekPaid`), verificadas ES+EN con sus huecos; no se inventan nombres por umbral.

**Arreglos: ninguno.** Completo sin tocar. No ejecutados los tests existentes de contratos/campaña/hack: no se tocan sus datos y basta la muestra ligera de lo medido.

**Peticiones:** ninguna.

**Órdenes.** `node tools/recompensas-textos.mjs` → sin violaciones, repetida tras commits. `npx tsc --noEmit -p .` → 0. `npx vitest run tests/recompensas-textos.test.ts --minWorkers=1 --maxWorkers=2` → 7/7.

**No verificado.** Recompensas vistas al cobrar: avisos de contrato, desafío y buff en partida.
