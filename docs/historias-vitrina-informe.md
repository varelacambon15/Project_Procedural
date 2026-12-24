# Historias en la vitrina: la placa que cuenta los 12 coleccionables

**Selección** (`hallcollect.ts nextStory`, puro): siguiente poseído en orden de catálogo tras el actual, con salto al primero al final; `null` sin poseídos; ids desconocidos (en el conjunto o como actual) se ignoran y un actual no poseído cuenta por su posición de catálogo. Determinista y sin estado.

**Placa** (`hallprops.ts drawStory` + rotación en `update`): plano canvas de 5,2×0,73 m bajo la vitrina ★3 (misma pared x 17,5, z 27,8; centro y 0,82, trasera sobre 0,38 m), que muestra `hc.<id>.name` + `hc.<id>.story` del seleccionado. **Rotación automática cada 12 s** (tiempo de leer nombre y dos líneas, frente a los 7 s de las noticias de la TV con texto más corto). No hay punto de uso «leer historia»: el prompt del hall se despacha en `main.ts` (fuera de esta tarea), así que sin tocarlo la placa rota sola con el tiempo del hall. Al llamar `setCollectibles`, si el actual deja de estar poseído la placa vuelve al primero poseído —o a la vacía— y reinicia el temporizador.

**Placa vacía:** título `hc.title` + línea de pista nueva `hc.hint` (ES/EN, al final de la sección `hc.*` en `i18n-menus.ts`); ninguna historia existente cambia. El panel de trofeos ★4 queda en x −17,5, sin solape.

**Presupuesto:** vitrina en unión-1 = 50 mallas. La placa añade 2 (trasera + plano) siempre visibles: **50 → 52 mallas, +2 draw calls**. Sin collider nuevo, sin tocar puestos ni el centro decorable.

**Órdenes.** `npx tsc --noEmit -p .` → 0. `vitest hallcollect` → 9/9 (3 previos + 6 del selector/pista). `hallkit+hallatrezo+hallreact` → 16/16 (`--minWorkers=1 --maxWorkers=2`). Sin expectativas cambiadas.

**No verificado.** Sin captura (34 procesos de navegador ajenos; no lancé otro): la placa no está vista en partida. En partida aún no se puede recoger nada (spawn del carril B y guardado del carril A siguen pendientes), así que hoy solo se vería la placa vacía; su estado (ninguno poseído → `null` → título+pista) sí queda cubierto por tests.
