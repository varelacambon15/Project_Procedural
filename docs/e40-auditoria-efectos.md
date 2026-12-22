# E40 · Auditoría de efectos de arma (22/12/2026, base 0.26.0)

Cruce de `.delegaciones/IDEAS_EFECTOS.md` (51 ideas: la numeración salta la 25, la 29 y la 32) con `src/data/effects.json`,
`src/data/recipes.json`, `src/weapons/effects.ts` y `git log -i --grep="efectos"`. Pone al día la del 17/12
(`docs/AUDITORIA-EFECTOS-ARMA-17-12.md`), que se escribió antes de la tanda 5.

**Resumen al empezar:** 31 hechas, 1 parcial, 19 sin hacer. De esas 20, esta tarea hace 13; las otras 7 quedan descartadas
o a la espera de una decisión tuya (abajo).

## Hecho antes de esta tarea (no se toca)

| # | Idea | Nivel | Id | Commit o tanda |
|---:|---|---|---|---|
| 1 | Eco de recarga | A | `reloadecho` | tanda 5 (472b9f0c, 70fdbf68) |
| 2 | Pulso de salto | A | `jumpulse` | tanda 4 (5ae1d99e) |
| 3 | Mano derecha | A | `righthand` | tanda 5 |
| 4 | Rastreador | B | `tracker` | tanda 1 (f4b0d476) |
| 5 | Cierre rápido | A | `quickclose` | tanda 5 |
| 6 | Parapeto | A | `bulwark` | tanda 3 (c222115b) |
| 8 | Cazador de élites | A | `elitehunter` | tanda 4 |
| 9 | Recarga de oportunidad | A | `emptyreload` | tanda 3 |
| 10 | Residuo | A | `residue` | tanda 3 |
| 11 | Gatillo templado | A | `tempered` | tanda 5 |
| 12 | Reflejos | A | `reflexes` | tanda 3 |
| 16 | Rebote de cargador | B | `magbounce` | tanda 4 |
| 17 | Mina de bala | B | `bulletmine` | tanda 3 |
| 19 | Ruptura | B | `rupture` | tanda 3 |
| 20 | Tiro de gracia | A | `executioner` | tanda 1 |
| 21 | Sobrecarga | L | `overcharge` (versión de carga; la de calor es `rc-l-forge`) | tanda 1 |
| 26 | Sinfonía de plomo | L | `rc-l-symphony` | receta |
| 27 | Marca de cazador | L | `quarry` | tanda 3 |
| 30 | Resonancia | L | `rc-l-resonance` | receta |
| 31 | Tormenta de cristal | L | `rc-l-glassstorm` | receta |
| 35 | Carga por cabeza | A | `headcharge` | tanda 5 |
| 36 | Doblete | A | `doublekill` | tanda 4 |
| 37 | Aéreo | A | `aerial` | tanda 5 |
| 38 | Cabeza fría | B | `coldhead` | tanda 3 |
| 41 | Ataque orbital por racha | L | `rc-l-orbital` | receta |
| 42 | Cazador-asesino | L | `rc-l-hunterkiller` | receta |
| 45 | Recarga detonante | L | `partingshot` | tanda 3 |
| 46 | Lanzada (lanzable) | L | `throwaway` | tanda 1; reconstrucción en mano en E14 |
| 50 | Rebote crítico | L | `rc-l-critricochet` | receta |
| 51 | Puntería creciente | A | `growingaim` | tanda 5 |
| 52 | Cargador creciente | B | `growingmag` | tanda 4 |

Fuera de la lista de ideas, también existían: **Núcleo de Plasma** (`suncore`, antes «Núcleo Solar»), que ya es la legendaria de esferas de energía con
sobrecalentamiento, y otras dos armas lanzables, **Sabueso** (`bloodhound`) y **Racimo** (`scatterbrain`).

## Faltaba y se hace aquí

| # | Idea | Nivel | Id | Tanda |
|---:|---|---|---|---|
| 7 | Aliento de combate | A | `battlebreath` | 6 |
| 13 | Munición perforante-térmica | B | `thermal` | 6 |
| 15 | Cadena de bajas | B | `killchain` | 6 |
| 54 | Conversión elemental (era parcial: `alternator`) | B | `elemcycle` | 6 |
| 18 | Doble recarga | B | `doublereload` | 7 |
| 22 | Ventana de oportunidad | B | `opportunity` | 7 |
| 23 | Lluvia ácida | B | `acidrain` | 7 |
| 39 | Modo de ruptura | B | `breakmode` | 7 |
| 53 | Modo por apuntado | B | `aimmode` | 7 |
| 28 | Cañón fantasma | L | `ghostcannon` | 8 |
| 47 | Patas (lanzable) | L | `legs` | 8 |
| 48 | Bumerán (lanzable) | L | `boomerang` | 8 |
| 49 | Órbita (lanzable) | L | `orbit` | 8 |

Ninguna de las 13 se podía hacer solo con datos: todas necesitan un estado propio (temporizador, marca, contador o vuelo).
Por eso se ordenan de menos a más código: la tanda 6 solo toca `src/weapons/effects.ts`, la 7 añade acciones al juego y la 8,
vuelos nuevos.

## Descartado o pendiente de una decisión tuya

| # | Idea | Motivo |
|---:|---|---|
| — | Segunda oportunidad, Aliado del vacío, Pacto de sangre | Descartadas por ti (22/11): los efectos de arma no curan, reviven ni invocan |
| 14 | Escarcha | Ralentizar y congelar son estados de control pendientes de tu decisión (`controlStates` en `recipes.json`) |
| 33 | Quiebre del tiempo | Igual: ralentiza a los enemigos |
| 34 | Ancla de gravedad | Solo aprobaste la atracción para Event Horizon, y `tests/recipes.test.ts` lo exige |
| 24 | Pantalla de humo | La puntería de los enemigos no distingue zonas |
| 43 | Sombra | Necesita IA de detección |
| 40 | Prueba de talla | Cambia los accesorios del arma durante la incursión: choca con el guardado |
| 44 | Tirada del destino | Reescribe el efecto B del arma: choca con el guardado y la forja |
