# Aparición en SHAFT//

Defecto: `roomPoint` (`shaftevents.ts:429-431`) elegía ±(w−4)/2 al azar sin mirar al jugador ni las coberturas. Lo usan los glitches del espejo (`shaftevents.ts:210`), las torretas centinela (`:226`) y los que salen poco a poco (dos puertas/contrato, `:254`).

## Mínimos (`spawnpoint.ts`, los de `aparicion-justa`)

Margen a paredes/coberturas: radio 0,45 + holgura 0,25 = 0,70 m (`spawnpoint.ts:24-26`); distancia al jugador: **6 m** normal (`:27-28`), o el máximo alcanzable si la sala no da tanto (`dist` lo declara); repliegue por rejilla, nunca el origen (`:74-96`).

## Medición (`tools/shaft-aparicion.ts 2000 1`, 8000 intentos/modo)

Sala de nodo real (`startNode`: `rooms[1]` con `verticalRoom`), jugador en entrada, centro y dos puntos interiores. Lo viejo es réplica sembrada.

|Violación|Antes vertical|Antes clara|Después|
|---|---|---|---|
|A <2 m del jugador|14,4|17,4|0|
|A <6 m|119,9|128,6|0|
|Dentro de cobertura|232,9|n/a (sin coberturas)|0|
|Fuera de la sala / origen|0 / 0|0 / 0|0 / 0|

## Cómo quedó `roomPoint`

`roomPoint(near?)` delega en `pickSpawnPoint(..., "normal", Math.random)` sin reimplementar márgenes: en `begin()` el «jugador» es la puerta de la cabina (`cabin(2.1,0,0)`); en `update()`, el jugador real que ya pasa `main.ts` a `ShaftEvents.update`. Hook nuevo opcional `covers?()` en `ShaftEvHooks` (coords. del mundo).

## Pruebas

`tsc --noEmit` = 0. Verdes: shaft-aparicion 7, shaftevents 15, shaft 8+12+7+20+6+5, aparicion-justa 8, waves 1.

## Peticiones

1. Cablear `covers()` en el objeto de hooks de SHAFT (`main.ts:2376-2429`): devolver `raid.map.rooms[1].covers` con `x/z + RAID_ORIGIN`. Hasta entonces se asume sala despejada: distancia y muros sí; dentro de cobertura quedaría en **45,1/1000** (medido sin coberturas).
2. La Petición 1 de `aparicion-justa` (defensa en `main.ts`) sigue abierta, sin tocar.

## No verificado

Partida SHAFT real sin captura: datos puros; la suite completa no se ejecutó (máquina compartida).
