# Mapa: textos y leyenda — informe

Método: `node tools/mapa-inventario.mjs` cruza las 15 claves `map.*` (EN/ES, consumo en `main.ts:2813-2825`, dinámicas `map.${kind}` y `map.role.*`) con los símbolos de `floorplan.ts`/`mapdraw.ts` y la leyenda `LEGEND` (`main.ts:2811`, filtrada a tipos presentes en la planta).

| Símbolo/texto | Pinta (cita) | Leyenda/clave antes | Después |
|---|---|---|---|
| `objective` (diana) | `floorplan.ts:92`; `mapdraw.ts:37` | `map.objective` EN+ES | igual |
| `extract` (flecha en aro) | `floorplan.ts:92,102`; `mapdraw.ts:38` | `map.extract` EN+ES | igual |
| `goal` (calavera) | `floorplan.ts:89`; `mapdraw.ts:34` | `map.goal` Boss/Jefe | igual |
| `terminal` (pantalla) | `floorplan.ts:101`; `mapdraw.ts:31` | `map.terminal` (ES=EN cognado) | igual |
| `locked` (cuadrado+aspa) | `floorplan.ts:87`; `mapdraw.ts:30` | `map.locked` EN+ES | igual |
| `door` (cuadrado) | `floorplan.ts:60,87,109`; `mapdraw.ts:29` | `map.door` EN+ES | igual |
| `chest` (caja) | `floorplan.ts:24,91`; `mapdraw.ts:32` | `map.chest` EN+ES | igual |
| `loot` (rombo, color rareza) | `floorplan.ts:24,91`; `mapdraw.ts:33` | `map.loot` EN+ES | igual |
| Título/contadores/cierre/sin mapa | `main.ts:2813-2825` | `map.title/rooms/lootLeft/close/none` EN+ES | igual |
| Rótulo de sala INICIO/BOTÍN | `main.ts:2820` (fight/boss suprimidos) | `map.role.start/loot` EN+ES | igual |

Total: 15/15 claves con par, 0 vacías, 8/8 tipos de salida con icono y leyenda; sin leyenda sin símbolo (la leyenda solo lista tipos presentes). Sin arreglos de código: no hay clave errónea ni entrada muerta que retirar.

Peticiones: símbolos sin leyenda —jugador (`mapdraw.ts:79`), enemigos/jefe/dron aliado (`:69-72`), sala actual y estados sin visitar/vista/despejada con ✓ (`:57-60`), pasillos (`:49`), edificios (`:55`), sala secreta (`floorplan.ts:84`) y punta de borde (`mapdraw.ts:74`)—; el minimapa tampoco tiene sección de leyenda. Añadirlos exige pintar iconos no-`PlanExitKind` en la leyenda: fuera de «solo textos», no se rediseña.

No verificado: mapa y minimapa vistos en juego; verificación por inventario, tests y `tsc`.

Pruebas: `vitest` mapa+floorplan+i18n 14/14 (`--minWorkers=1 --maxWorkers=2`). `npx tsc --noEmit -p .` → 0.
