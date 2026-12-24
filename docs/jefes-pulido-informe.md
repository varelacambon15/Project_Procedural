# Jefes pulidos

Método: `tools/jefes-pulido.ts 2000 1` — 2.000 mapas `generateRaid` (semillas 1–2000) y simulación pura de las máquinas del Núcleo y de etapa (2.000/8.000 instancias). Solo invariantes declarados.

|Invariante|Promete|Antes/1000|Después/1000|
|---|---|---|---|
|Exactamente 1 sala boss|`raidgen.ts:168`|0|0|
|Alcanzable por puertas (BFS)|`raidgen.ts:170`|0|0|
|Tamaño boss 32–40|`raidgen.ts:156-157`|0|0|
|Altura boss 9–11|`raidgen.ts:244`|107,5 (215)|0|
|Estilo boss nunca pit|`raidgen.ts:255-257`|0|0|
|Un solo warden en la sala|`raidgen.ts:498`|0|0|
|Umbrales de fase en (0,1), decrecientes|`coreboss.ts:27-28`; `stageboss.ts:24-25`|0|0|
|HP>0 con `maxHp≤0` (clamp)|`coreboss.ts:105`; `stageboss.ts:148`|0|0|
|Fase monótona y HP en rango|`coreboss.ts:188-202`; `stageboss.ts:229-253`|0|0|
|Aviso mínimo antes del fuego|`coreboss.ts:29-30`; `stageboss.ts:23`|0|0|
|Láser barre 180°; hueco gira 90°|`coreboss.ts:30-32`|0|0|
|Muere con daño correcto|ambas máquinas|0|0|
|HP no decreciente con nivel/dificultad|`progress.ts:38-60`; `raid.ts:1688`|0|0|

Denominadores: mapas/salas 2.000; avisos 8.000 (núcleo) y 20.000 (etapa); barrido/hueco 4.000; instancias 2.000/8.000.

## Arreglo

`raidgen.ts:567` (`verticalRoom`): una sala boss `atrium` recibía `h=8`, pisando lo declarado en `:244` (215/2.000, p. ej. s14). Ahora la sala boss conserva su altura 9–11; las salas normales no cambian (`atrium` 8, `plaza` 11), con test directo.

## Pruebas

`tsc --noEmit` = 0. Verdes: jefes-pulido 7, stageboss 14, coreboss 5, bossbar 4, raidvertical 3, raid 5, raidvariedad 9.

## Peticiones

Ninguna. Lo que cumple el llamador: el escalado de HP por dificultad (`raid.ts:1688,1712`), medido por fórmula; el daño al jugador vive en `bossfight.ts`/`waves.ts` (Three), fuera de datos puros.

## No verificado

Combate real sin captura: datos puros; la suite completa no se ejecutó (máquina compartida).
