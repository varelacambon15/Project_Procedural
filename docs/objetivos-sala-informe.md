# Reparto de objetivos por sala: lo declarado — informe

Medición: `tools/objetivos-sala.ts 2000 1` sobre `generateRaid` puro (tamaños 6/8/10, dificultades 0–2). Heredado sin recontar: `campana-reparto` midió «objetivos dentro de límites» y «nunca en la primera sala» a 0/1000; el test existente (`tests/objetivos-sala.test.ts:149-161`) ya cubre ≤mitad, ≥1 con ≥3 salas y mapa geométrico intacto.

| Invariante | Promete | Antes/1000 | Después/1000 |
|---|---|---:|---:|
| Cada tarea supera la huella de su sala (`taskFits`) | `roomtask.ts:261`; `raidgen.ts:516-517` | 53,5 | 0 |
| Escolta solo con recorrido ≥24 m | `raidgen.ts:517` | 0 | 0 |
| Sin repetir tipo mientras queden otros en la bolsa | `raidgen.ts:504-518` | 0 | 0 |
| Conteo: ≤ mitad de salas de combate; ≥1 si hay ≥3 | `raidgen.ts:509-512` | 0 | 0 |
| `goal` dentro del conjunto; tareas solo en salas `fight` | `raidgen.ts:22,173`; `roomtask.ts:11-13` | 0 | 0 |
| Mapa idéntico con o sin objetivos salvo `goal/limit/event` | `raidgen.ts:505` | 0 | 0 |
| Forzado sobre contrarreloj: como mucho uno | `raidgen.ts:512` | 0 | 0 |
| Eventos afines: exclusiones, sin repetir, ≤1 de cada 3 salas | `raidgen.ts:521-530` | 0 | 0 |

Antes de la 1.ª fila: por 1.000 tareas asignadas (4.504); el resto, por incursión.

## Arreglos

1. **Huella por tarea** (`raidgen.ts:507,517`): el reparto solo filtraba la escolta por recorrido y débilmente; reactor/defend/etc. caían en salas pequeñas y `raid.ts:393` remapeaba el tipo al empezar la sala. Ahora toda la bolsa exige `(w·d)·0,25 >` umbral de `taskFits`.
2. **Sin repetir** (`raidgen.ts:518`): con la huella aplicada, el repuesto `hunt` repetía el tipo ya repartido (12,0/1000 incursiones tras el arreglo 1). Si ningún tipo de la bolsa cabe, la sala queda limpia.

## Cumplido por el llamador

- El suelo alcanzable real (con coberturas) lo mide `taskFits` en partida (`raid.ts:392-393`): la huella `w·d` del reparto es cota optimista; un remapeo ocasional allí sigue siendo posible.
- Campaña reparte sus objetivos por nivel, no por `assignTasks` (`procnetlevels`/`campaign`, fuera de esta medición).

## No verificado

Objetivos jugados en partida: colocación de piezas, rutas y HUD en cada sala.

Pruebas: `tsc --noEmit` 0; bloque nuevo de `objetivos-sala` 3/3 por filtro (suite pesada saltada); su reparto existente 1/1 por filtro; `eventos` reparto 1/1 por filtro.
