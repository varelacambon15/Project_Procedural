# Cola de DeepSeek

> **28/12:** cola parada. Los niveles 1-1 a 2-10 se terminan de principio a fin con el robot. Antes de lanzar un encargo de aquí, comprueba que el fallo sigue existiendo.

Dirección: Muse Ember 1.1, en `kimi/direccion`. Ejecutor: DeepSeek V4.1 Flash 1214, esfuerzo máximo, en una rama `deepseek/<tarea>` por encargo. La rama base es `kimi/direccion`; hay que hacer `git fetch` y comprobar antes que nadie haya cambiado ya esos archivos.

Estados: **listo** (se puede empezar), **en curso** (ya asignado), **por validar** (rama subida), **devuelto** (falta algo concreto), **unido** (revisado y fusionado por dirección). DeepSeek no edita esta cola: dirección la actualiza al asignar y al revisar las ramas.

Reglas comunes para todos los encargos:

- Lee `RELEVO.md`, `docs/POR-REVISAR.md` y `docs/DELEGAR.md` §4 antes de empezar. Esto es A1: arreglar recorridos y fallos, no rediseñar niveles ni añadir contenido.
- Un commit por cambio, números antes→después en el mensaje o la entrega, `git add` solo por rutas concretas. Sube únicamente a tu rama `deepseek/<tarea>`; no unas ni empujes a otras ramas y no abras PR.
- No instales dependencias, no cambies valores esperados de tests existentes, no toques `main.ts`, `CREDITS.md`, `assets/weapons/CREDITS.md`, paquetes ni configuración. Sin historia, voces, nombres, luces reales nuevas ni textos nuevos salvo que sean imprescindibles para corregir un objetivo confuso; en ese caso, ES y EN.
- Reutiliza `Guion`, `Red`, `cajasDe` y las herramientas existentes. No cambies el motor compartido para arreglar un solo nivel: si el fallo está fuera de tu lista, para ese arreglo y documéntalo.
- Comprueba con dos semillas (7 y 101) cuando uses el juego real. Toda corrección visible necesita capturas propias a 1280×720 y 960×470, además del recorrido funcional. Si falta Playwright, no lo instales: entrega las pruebas lógicas y declara lo visual sin comprobar.
- Ejecuta `npx tsc --noEmit -p .`, `npx vitest run tests/niveles-mano.test.ts`, `npx vitest run tests/niveles-pasos.test.ts` y el test nuevo de tu encargo. Entrega en ≤200 palabras: rutas/casos antes→después, archivos:líneas, salidas de comprobación y qué no comprobaste. Tras dos intentos fallidos, para y explica el bloqueo.

## 1. Rutas y pasos del 1-1 al 1-4 — **listo**

Rama: `deepseek/e1-rutas-1-4`.

**OBJETIVO:** las rutas alternativas del 1-1 y los recorridos del 1-2 al 1-4 se pueden completar y revertir sin caídas sin vuelta, puertas bloqueadas ni salidas tapadas; los pasos del 1-3 que midas por debajo de 1 m quedan ensanchados solo donde el fallo esté demostrado.

**CONTEXTO:** `src/data/niveles/e1n1.ts`–`e1n4.ts`; imita las comprobaciones de `tests/niveles-mano.test.ts` y la medida de huecos de `tests/niveles-pasos.test.ts`. `tools/relevo/monta.mjs` muestra cómo cargar un nivel hecho a mano en el juego real. No basta con que el robot alcance el objetivo principal: registra las rutas alternativas y la vuelta desde cada zona alcanzable.

**PUEDES TOCAR:** solo `src/data/niveles/e1n1.ts`, `e1n2.ts`, `e1n3.ts`, `e1n4.ts`, un test nuevo `tests/e1-rutas-1-4.test.ts` y una herramienta nueva `tools/relevo/rutas-1-4.mjs`.

**ENTREGA MÍNIMA:** tabla de rutas probadas con semillas 7/101; anchura antes→después de cada paso corregido; regresión automática para cada fallo arreglado. Si no aparece ningún fallo, entrega solo pruebas nuevas y no cambies geometría.

## 2. Rutas alternativas del 1-5 al 1-7 — **listo**

Rama: `deepseek/e1-rutas-5-7`.

**OBJETIVO:** completar las rutas alternativas del 1-5 al 1-7 y volver desde sus zonas laterales sin atascos; conservar el arreglo ya unido del montacargas del 1-5.

**CONTEXTO:** `src/data/niveles/e1n5.ts`–`e1n7.ts`, `tests/maquinas.test.ts` y `tools/relevo/monta.mjs`. El commit `11632c83` ya corrige la vuelta del montacargas: repite esa prueba, no lo rediseñes. Usa `tests/niveles-mano.test.ts` como patrón para recorrer con las puertas y marcas reales.

**PUEDES TOCAR:** solo `src/data/niveles/e1n5.ts`, `e1n6.ts`, `e1n7.ts`, un test nuevo `tests/e1-rutas-5-7.test.ts` y una herramienta nueva `tools/relevo/rutas-5-7.mjs`.

**ENTREGA MÍNIMA:** rutas alternativas antes→después con semillas 7/101, montacargas 1-5 todavía correcto, una regresión por fallo corregido y capturas si cambia algo visible. El rendimiento del 1-6 es otro encargo: aquí solo registra un bajón reproducible si lo encuentras, sin optimizar.

## 3. Cargas del 1-9 en distinto orden y ruta de huida — **listo**

Rama: `deepseek/e1-cargas-1-9`.

**OBJETIVO:** las tres cargas del 1-9 (`c1`, `c2`, `c3`) funcionan en órdenes distintos y, tras detonar, siempre hay una ruta transitable hasta la salida, incluida la alternativa y al repetir con otra semilla.

**CONTEXTO:** `src/data/niveles/e1n9.ts`; el nivel declara las cargas y sus aparatos, la marca `ruina`, el puente que cae y las puertas `hundida`, `hundida2`, `muro` y `salida`. Usa `Guion` y `Red` como en `tests/niveles-mano.test.ts`; no simules únicamente marcas si puedes recorrer también las cajas resultantes. Prueba al menos `c1→c2→c3`, `c3→c1→c2` y `c2→c3→c1`, con semillas 7/101 en el juego real.

**PUEDES TOCAR:** solo `src/data/niveles/e1n9.ts`, un test nuevo `tests/e1-cargas-1-9.test.ts` y una herramienta nueva `tools/relevo/cargas-1-9.mjs`.

**ENTREGA MÍNIMA:** matriz orden×semilla antes→después, evidencia de llegada a la salida tras `ruina`, una regresión por fallo corregido y capturas a los dos tamaños si cambia geometría, iluminación u objetivos. No alteres dificultad, número de cargas ni guion salvo para corregir un bloqueo demostrado.

## Registro

- 2026-12-25: creados los tres primeros encargos de A1. Siguen **listos**, no asignados ni empezados por DeepSeek; no había ramas `deepseek/*` publicadas al cerrar este relevo.
- 2026-12-25: una exploración independiente de solo lectura revisó 1-8/1-10 (70/70 en `niveles-mano`, 20/20 en `niveles-pasos`). Sus resultados y límites están en `RELEVO.md` §4.7. Prioridad física: cruzar de vuelta por `norte` del 1-10 durante el cierre de `dentro` y comprobar el retorno; también caídas del puente del 1-8 y de las pasarelas del 1-10. No se ha cambiado geometría ni se han creado encargos adicionales para esos niveles.
