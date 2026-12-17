# Auditoría de ambiente del hub (17/12/2026)

Alcance: pasos 06 (campo de tiro y recepción), 17 (gradación de ambiente por zona en el hub) y 07 (barrido holográfico de materialización, no abordado en esta tanda). Rama `sonnet/ambiente-hub-17-12` desde `ee3469e`; los números de línea son los del árbol tras los commits `256d25c` y `3301543`.

Método y límites:

- Validación estática con `npx tsc --noEmit` y tests puros con Vitest (`--minWorkers=1 --maxWorkers=2`), 11 archivos / 40 tests en verde.
- No se lanzó Chrome ni se abrieron capturas en esta máquina; no hay medida de draw calls en navegador. El coste de abajo es estimado por construcción (materiales y cajas).
- No se tocaron `src/game/arms.ts`, el escudo de `dummies.ts` ni `generator.ts`. Sin push ni merge.
- REFUSAL: sin REFUSAL.

## Matriz hecho / falta

| Paso | Hecho | Falta | Evidencia (archivo:línea) | Propuesta |
|---|---|---|---|---|
| **06** Campo de tiro y recepción | Raíles de blancos en el techo con colgantes y carros (6 calles); focos emisivos por calle y línea de distancia (42); paneles acústicos laterales con textura procedural de cuñas; mostrador de recepción en el hall con colisión y bloqueo de mobiliario; calles y distancias unificadas con el resto de `world.ts` | Capturas 06 (línea de tiro día/noche, paneles laterales, mostrador desde el centro del hall); comprobar en navegador solapes finos, cuñas repetidas y draw calls reales | Layout puro: `src/game/rangeprops.ts:5-14,20-36,40-58`; colocación: `src/game/world.ts:21,75,316,343-358,536-540`; bloqueo de muebles: `src/game/furnplace.ts:42-43`; tests: `tests/rangeprops.test.ts:10-102` | Pasada de capturas en equipo con GPU (06: línea de tiro y mostrador) y anotar `renderer.info.render.calls` antes/después. Estimado: 194 cajas de campo y 9 de mostrador (≈2.440 triángulos); materiales nuevos `acust` y `spotLens` (fusionados por `mergeStatic`, `world.ts:951`), el mostrador reutiliza `dark`, `steel`, `neonC` |
| **17** Atmósfera por zonas del hub | Tabla pura por zona y día/noche: hall conserva la base (0x8b99a6 / 0x2a1f40, hemi 0,95 / 0,85), campo de tiro cálido, sala de mando cian; `applyAtmo` solo cambia `hemi` (colores e intensidad) y `scene.fog` (color, near, far); se aplica al cambiar de zona en `update` y al fijar día/noche; fuera del hub (arena) vuelve a la base; no pisa niebla ajena (`instanceof THREE.Fog`) | Capturas 17 por zona de día y de noche; confirmar que la sala de mando de noche no quema con bloom y que la bruma cálida del campo de tiro no oculta los blancos a 75 m | Tabla y límites: `src/game/hubatmo.ts:13-17,26-37,40-52`; integración: `src/game/world.ts:20,910-917,944,974-975`; tests: `tests/hubatmo.test.ts:9-60` (incluye recuento de luces de `world.ts` sin `SpotLight`/`RectAreaLight`/`AmbientLight` nuevos) | Capturas 17 (hall, campo de tiro, sala de mando; día y noche) y ajuste solo de constantes en `src/game/hubatmo.ts:26-37` si hiciera falta |
| **07** Materialización de sala | Nada en esta tanda: se priorizaron 06 y 17 por ser verificables con tests puros y cambio pequeño | Barrido holográfico corto (~0,6 s, desactivable en calidad Bajo) al entrar en sala; queda solo el escaneo de enemigos y objetos | Punto de partida: `src/game/dummies.ts:662-671,1693-1710` (escaneo de aparición), `src/game/pickups.ts:86`, `src/game/raid.ts:696-698,919-932`, `src/game/roomsets.ts` | Efecto emisivo/aditivo por sala (plano de barrido o recorte con progreso 0→1 en 0,6 s, sin luces), condicionado a la calidad; test puro de la curva de progreso y de que en Bajo no se activa; captura después |

## Verificación ejecutada

- `npx tsc --noEmit`: código 0 tras el paso 17 y tras el paso 06.
- `npx vitest run tests/rangeprops.test.ts tests/hubatmo.test.ts tests/hallkit.test.ts tests/hallatrezo.test.ts tests/hallbot.test.ts tests/furnplace.test.ts tests/salas_sentido.test.ts tests/i18n.test.ts tests/themes.test.ts tests/envmap.test.ts tests/notas-entorno.test.ts --minWorkers=1 --maxWorkers=2`: 11 archivos, 40 tests, 0 fallos.
- Tests puros nuevos: `tests/hubatmo.test.ts` (5: clasificación de zonas, base del hall, tinte cálido/cian, contrato solo niebla+hemisferio, recuento de luces en `world.ts`) y `tests/rangeprops.test.ts` (7: raíles y colgantes bajo techo, 42 focos despejados >4,5 m, paneles acústicos sin tapar rótulos, uso real del layout en `world.ts`, mostrador dentro del hall y fuera de puertas/puestos/zona central, bloqueo en `HALL_BLOCKERS`, coherencia de la geometría).
- Commits en la rama: `256d25c` (17: atmósfera por zona) y `3301543` (06: atrezo del campo de tiro y recepción). Este documento va en un commit aparte.

## Coste y riesgos

- Sin luces nuevas: se mantienen los mismos constructores de luz en `world.ts` (hemi, direccional, terminal, banco y lámparas); los focos del campo de tiro son material emisivo (`world.ts:355-357`).
- Todo lo añadido es estático, usa `box()` como el resto de la sala y no está en el conjunto de exclusión de `mergeStatic` (`world.ts:951`), así que se fusiona por material y sombras.
- Riesgo visual no verificado: los paneles acústicos (y 0,4–1,9 m, z −3 a −79 m) quedan por debajo de los rótulos de distancia (desde y 1,95 m) y de los paneles de datos; de noche los focos cálidos siguen encendidos sobre la estética de calle urbana; el mostrador (x 17, z 2,2) queda a más de 3 m de la puerta derecha y a más de 10 m de la del fondo, fuera de la zona central y sin solapar otros bloqueadores.
