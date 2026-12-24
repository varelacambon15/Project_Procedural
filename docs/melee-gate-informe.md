# Gate de meleeWind — informe

Medición: `tools/melee-gate.ts 2000 1` (gate ejecutado sobre Dummy fresco por semilla; tabla pura; guarda con modelo; consumidor citado). Cierra la petición de `dummies-sanos` sobre `dummies.ts:1490-1491`.

| Invariante | Promete (cita) | Antes | Después |
|---|---|---:|---:|
| Humanoide sin arma a ≤2,6 m ejecuta su amago declarado | `dummies.ts:1489-1493`; `enemyai.ts:151-153` | 597/2000 | 0/2000 |
| Tabla de ritmos por tipo y suelo `WARN_MIN` (41 kinds) | `enemyai.ts:150-153` | 0/41 | 0/41 |
| Con GLB cargado, arma y alcance siguen cerrando | `dummies.ts:1490-1492` (guarda) | 0/41 | 0/41 |
| Consumidor intacto: wind → aviso y golpe al expirar; telégrafo de rol | `dummies.ts:2015,2104-2105`; `squadai.ts` `roleTelegraph` | 0/10 | 0/10 |

## Condiciones del gate

- **Declarado**: amago para «humanoides sin arma», con ritmo por tipo (0,5 s grandes/jefes, 0,42 guardián, 0,35 `WARN_MIN` pequeños y mando, 0,38 resto) y nunca menos de `WARN_MIN` (`enemyai.ts:151-153`). Cierra con arma o a más de 2,6 m (`dummies.ts:1490-1492`).
- **Defecto medido**: el gate exigía además `model.humanoid` (GLB cargado). Ningún Dummy fresco lo cumple (0/41): el humanoide procedural o previo a la carga ejecutaba 0 —golpe instantáneo, mudo por construcción— aunque cumpliera lo declarado. Los 597 casos abiertos de la medición eran exactamente ese hueco.
- **Arreglo** (`dummies.ts:1491-1493`): abre por humanoide de datos (`humanoidFor`, `enemymodels.ts:27-35`) además de por modelo cargado; arma y alcance siguen cerrando igual. Así el primer golpe tras aparecer ya avisa ≥350 ms, como prometió `avisos-ataque`.
- **Consumidor citado sin tocar**: `wind` se pide en `update` (`dummies.ts:2104`), anuncia con `onWind(wind, melee)` si no cura (`:2105`) y al expirar golpea si el objetivo sigue en alcance (`:2015`).

## Heredados citados sin recontar

- Wind de rol de `telegrafos-rol`: en esta base (`49e9068d`) su rama no está; se citan sus valores (`roleTelegraph`, 0,5 s) solo como intactos, sin ejecutar su suite.
- **Pose fina articular** (`animHumanoid`, `dummies.ts:1527`): citada sin recontar; sigue exigiendo revisión visual. El amago en sí se sigue animando donde ya se animaba.

## Peticiones renovadas (exactas)

- Ninguna nueva en `main.ts`: el gate y su consumidor viven en `dummies.ts`. Queda por oír en partida (abajo).

## No verificado

Aviso de melee oído en partida: el amago de 0,35-0,5 s (imagen y sonido) del primer golpe de un humanoide recién aparecido, sin GLB aún cargado.

Pruebas: `tsc --noEmit` 0; `melee-gate` 6/6; `avisos-ataque` existente 1/1 (7 en total, secuencial). Sin suites.
