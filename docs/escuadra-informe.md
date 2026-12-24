# Escuadra

Método: `tools/escuadra.ts 2000 1`, 9.539 salas reales (semillas 1–2000), kinds de cada sala, jugador en puerta, centro y punto interior: 28.617 escenarios. Solo invariantes declarados en código.

|Invariante|Promete|Antes/1000|Después/1000|
|---|---|---|---|
|Presión ≤2 (`assignTactics`)|`squadai.ts:16-17,48`|0|0|
|Flancos de tácticas opuestos|`squadai.ts:44-46,61-72`|0|0|
|Avance ≤2 (`assignRoles`)|`squadai.ts:244-245`|0|0|
|Flancos de roles opuestos|`squadai.ts:253-265`|0|0|
|Supresores ≤2 (llamador)|`squadai.ts:324-325`; `squad.ts:198`|0|0|
|Torreta pura ≤1|`squadai.ts:121-128`|0|0|
|Cobertura ≤`maxDist`, no ocupada|`squadai.ts:287-303`|0|0|
|Cobertura fuera de toda caja|`squadai.ts:287`|43,1 (7.978)|0|
|Asomarse fuera de su caja|`squadai.ts:315-320`|0|0|
|Granada: aleja a radio+1|`squadai.ts:105-119`|0|0|
|Cúpula: heridos ≥0,5 en alcance|`squadai.ts:130-143`|0|0|

Denominadores: presión 28.617; flancos 27.963/19.883; supresión 9.539; torreta pura 80.334; cobertura 184.960→181.344; granada 62.447; cúpula 3.333.

## Arreglos

1. `squadai.ts:304` (`pickCoverSpot`): la cara oculta de una caja solapada caía dentro de la vecina (p. ej. s2 sala1). Ahora ese candidato se descarta; sin alternativa válida devuelve `null`.
2. `raid.ts:1797` (`spawnIn`): los spawns tardíos de incursión no tenían `chase.clamp` y `waves.ts:437` no recortaba sus destinos de escuadra. Se asigna el mismo recorte de `populate` (`raid.ts:256`).

## Destinos y llamador

Puros fuera de sala: `sniperPost` 600,7/1000, `retreatPoint` 255,3, `flankTarget` 103,5, `medicPost` 0,04, `surroundPoint`/`escortPoint` 0. En incursión los recorta `chase.clamp` (`waves.ts:437`; en `populate` y ahora en todo `spawnIn`); en campo abierto no hay sala y manda la colisión de `steer`. `MAX_SUPPRESSING` lo cumple el llamador (`squad.ts:198`, `slice`), no el predicado puro. Torreta por combate: ninguna sala de 2.000 semillas trae ≥2 comandantes (0 escenarios); `Squad` da 1 por comandante (`squad.ts:166`), diseño declarado en `squad.ts:25`.

## Pruebas

`tsc --noEmit` = 0. Verdes: escuadra 9, squadai 18, squad 11, ia 14, ia-fase3 5, e12 6, waves 1, raid 5.

## Peticiones

Ninguna bloqueante.

## No verificado

Partida real sin captura: datos puros sin Three; la suite completa no se ejecutó (máquina compartida).
