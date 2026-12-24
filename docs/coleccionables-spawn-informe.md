# Coleccionables en incursión

## Política de spawn

`collectibleSpot(map, seed)` (`collectspawn.ts`), puro y determinista (RNG sembrado de `raidgen.ts`): elige al azar una sala `fight` o `loot` (nunca `start` ni `boss`: son las que el jugador recorre sin cerrar el mapa) y un punto con ≥1 m a los muros, fuera de **toda** caja de `room.covers` (0,6 m de margen, incluidas las sin colisión) y fuera de las bocas de puerta (`doorLanes`, 0,6 m). En `loot` se evita el centro (el cofre, `raid.ts:1273`). Si ningún hueco sirve devuelve `null`. Como máximo 1 por incursión, opt-in con `RaidOptions.collectibles` (apagado por defecto, como `secrets`/`objectives`).

## Invariantes (2000 semillas, `tools/coleccionables-spawn.ts`)

|Invariante|Antes|Después|
|---|---|---|
|Con punto válido|sin función (0/2000)|2000/2000, `null` 0|
|En cobertura / en puerta / fuera|—|0/2000 en cada una|
|Más de 1 por mapa|—|0 (1 exacto con opt-in)|
|Ids del catálogo vistos|—|12/12 de `hallcollect.ts`|

Reparto: `fight` 1812, `loot` 188. Determinismo: misma semilla, mismo punto e id (0 fallos).

## Presupuesto y hook

Una malla procedural emisiva según la familia de la pieza (cilindro/cono/caja/disco/ico/aro), flotando a 1,1 m como el registro de campaña: **1 malla, 1 draw call, 0 colliders nuevos** (verificado: con/sin opt-in, mismo nº de colisionadores). Nombre estable `collectible:<id>`. Recogida por cercanía (<1,8 m, patrón de cofres/registro en `raid.ts`): retira la prop y llama **una vez** a `hooks.onCollect?(id)` (`raid.ts`, junto a `onRecord`). Sin guardado aquí.

## Petición exacta (`main.ts`, no tocado)

1. Añadir `onCollect: (id) => { …guardar (carril A)… }` junto a `onRecord` en el objeto de hooks de `new Raid` (`main.ts:1936`, tras `main.ts:1952-1956`).
2. Pasar `collectibles: true` en las opciones de incursión (`main.ts:2326`); en campaña, en `campaignRaidOptions` (`campaign.ts`, carril dueño).

## Pruebas

`tsc --noEmit` = 0. Verdes: coleccionables-spawn 6, hallcollect 3, raid 5, raidmissions 15, raidvertical 3, raidvariedad 9.

## No verificado

Recoger y guardar en partida real (hooks de `main.ts` y persistencia pendientes: carril A). Sin navegador ni captura; la suite completa no se ejecutó (máquina compartida).
