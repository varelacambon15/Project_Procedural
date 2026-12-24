# Reacción enemiga (`ia-reaccion`)

Medición (`tools/ia-reaccion.ts 2000 1`): funciones puras de `enemyai.ts` sembradas y la cadena del llamador `dummies.ts:2104` (`meleeWind || shotWind || robotWind`, con la puerta de modelo GLB `dummies.ts:1491`), con KINDS y el `range` real de `waves.json` (26 tipos atacantes; fuera roller/pitido, curadores, sin ataque y francotirador/láser).

|Invariante|Promete|Antes/1000|Después/1000|
|---|---|---|---|
|Aviso compuesto ≥ `WARN_MIN` 0,35 s|`enemyai.ts:137-138`, `:153-155`|209,3|0|
|`shotWind`: 0,38 a distancia; 0 robot/francotirador|`enemyai.ts:147-152`|0|0|
|`meleeWindOf`/`robotWind` ≥ `WARN_MIN`|`enemyai.ts:153-170`|0|0|
|Alerta: `ALERT_SECONDS` solo en flanco de subida sin enfriamiento|`enemyai.ts:93`, `:101-108`|0|0|
|Salto: agachado 0,38 s y salto 0,38 s|`enemyai.ts:53-58`|0|0|
|Carga 0 fuera de la ventana, 1 al disparar|`enemyai.ts:44-47`|0|0|
|Flanco ≤0,8 m cerca (≤5 m), tope 4,5 m|`enemyai.ts:11-17`|0|0|
|Cura: vivo, >2 %, <11 m, el más herido|`enemyai.ts:23-31`|0|0|
|Separación ≤ `maxPush`; alcance `MELEE_MAX_DY` 1,2; pitido >14 m callado|`enemyai.ts:66-80`, `:172`, `:193-201`|0|0|
|Derribo: 0,5 + 0,55 + 1,0 s|`enemyai.ts:285-295`|0|0|

## Arreglo

Sin modelo GLB humanoide (reserva de primitivas, `dummies.ts:997-999`), `meleeWind` devolvía 0 y `shotWind` también a alcance ≤2,6: los 9 cuerpo a cuerpo de oleada (`small`, `basic`, `large`, `sturdy`, `elite`, `warden`, `guardian`, `commander`, `glitch`) pegaban sin aviso. Ahora `shotWind` devuelve `WARN_MIN` en ese alcance (`enemyai.ts:150`); con GLB sigue mandando el ritmo exacto por tipo. Nada más roto: el resto quedó medido y con test, sin tocar.

## Cumplido por el llamador

Detección <35 m con línea de visión cada 0,3 s (`dummies.ts:2044`); `cd` inicial 0,8 s (`waves.ts:228`); retraso Paso fantasma 0,5 s (`armor.ts:49`, aplicado en `dummies.ts:2103`); láser 1,2 s (`waves.ts:398-405`), ráfaga 0,55 y andanada 0,8 (`waves.ts:21`); memoria `lastSeen`/`lostT` (`squad.ts:64`, `:83`) con supresión 0,25–5 s medida en frontera (`squadai.ts:329-330`); roles cada 0,5 s (`squad.ts:88-89`).

## Peticiones

1. `dummies.ts:1491`: quitar la puerta de modelo para que el amago exacto por tipo también rija con primitivas (hoy: suelo 0,35 s).
2. `roleTelegraph` promete 0,5 s (`squadai.ts:25`, `:222-232`) pero `squad.ts:141` solo lee `cue`: aplicar pose/espera o corregir el comentario.

## Pruebas

`tsc --noEmit` = 0. Verdes: ia-reaccion 15, enemyai 19, squadai 18.

## No verificado

Combate real sin captura; `avisos-ataque` (simula `Dummy`/`Waves`) no se ejecutó: solo funciones puras y tests cortos.
