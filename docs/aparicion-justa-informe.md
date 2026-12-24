# Aparición justa

## Defectos (antes)

- `raid.ts:1784-1789` (`spawnIn`): 12 candidatos sin semilla; si caían en cobertura, `best` quedaba `(0,0,0)`. Margen fijo +1 sin radio y sin distancia mínima.
- `raid.ts:1790`: jefe forzado al centro sin mirar coberturas.
- `raid.ts:1792-1794`: apostados al azar sobre superficies, sin distancia ni parapetas.
- `waves.ts:205`: x al azar (±24 m, z=−4) sin mirar al jugador: podía nacer pegado.
- `shaftevents.ts:429-431` (`roomPoint`): azar sin distancia ni coberturas (Petición 2).

## Medición antes → después

`tools/aparicion-justa.ts 2000 1`: 84.737 intentos (semillas 1–2000, salas y enemigos reales, jugador en una puerta). Lo viejo es **réplica** sembrada fiel (el original usaba `Math.random`); lo nuevo, tal cual.

|Violación|Antes/1000 (n)|Después/1000 (n)|
|---|---|---|
|Pegado <2 m|0,2 (18)|0 (0)|
|Dentro de cobertura|5,0 (421)|0 (0)|
|Fuera de sala|1,4 (116)|0 (0)|
|Origen|1,4 (116)|0 (0)|

Del «dentro» viejo, 420 son jefes forzados al centro ocupado (210/1000 de jefes). Origen implica fuera de sala: solapan.

## Mínimos garantizados (`spawnpoint.ts`)

Margen de paredes/coberturas: radio 0,45 m (el de `RoomGrid`) + holgura 0,25 = **0,70 m**; jefe 0,90+0,25 (escala ×2). Distancia XZ: **6 m** normal/jefe, **4 m** apostado; si la sala no da tanto, la rejilla (0,5 m) devuelve el máximo y `dist` lo declara. Apostado: conserva 65 % de intentos y superficies ≥2 m, ya con distancia. Jefe: centro solo libre y a ≥6 m; si no, el válido más cercano al centro. Nunca origen: último recurso, el centro.

Auditoría: `waves.ts` tenía el mismo defecto (pegado) y se arregló con `pickSpawnOnLine` (1 commit); `shaftevents.ts:429`, sin arreglo posible hoy (Petición 2).

## Pruebas

`tsc --noEmit` = 0. Verdes: aparicion-justa 8/8, raid 5, raidvariedad 9, raidmissions 15, raidvertical 3, puertas 6, puertas-libres 11, waves 1. Sin tocar `populate`/`wake`, la IA ni expectativas.

## Peticiones

1. `main.ts:2507-2509` (defensa): `u` se acota con `room.w` también variando z (sale si `d<w`), sin cobertura ni distancia al jugador/núcleo. Aplicar `pickSpawnPoint` a `rooms[1]`, o acotar `u` por eje y rechazar <6 m.
2. `shaftevents.ts`/`main.ts:2376`: exponer en hooks al jugador actual y las coberturas de `rooms[1]`; así `roomPoint()` = `pickSpawnPoint(...)` también en `begin()`.

## No verificado

Partida real sin captura: datos puros sin Three; el aspecto al nacer no se vio en juego. Suite completa no ejecutada (máquina compartida).
