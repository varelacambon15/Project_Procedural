# Delegar en subagentes

Para quien dirija el proyecto desde OpenCode con varios modelos conectados. El objetivo es que el modelo que dirige gaste sus tokens en decidir y revisar, y que el trabajo voluminoso lo hagan otros.

**Quién es quién, por decisión del usuario (25/12):** dirige **Muse Ember 1.1, con el esfuerzo al máximo**, en la rama `kimi/direccion` (conserva el nombre). Relevó a Kimi K3.1 Pro, que queda como segundo revisor en lo importante o visual. Ya no hay subdirector: el director lanza a los baratos directamente. Los demás puestos los asigna el director con agentes baratos, según lo que haya disponible.

La sintaxis sale de la documentación de OpenCode (<https://opencode.ai/docs/agents/>) y de Command Code (<https://commandcode.ai/docs/headless>) a 25/12/2026, leída pero no probada. Si tu versión pide otra, manda la documentación.

## 1. Antes de repartir nada

1. `/models` enseña los modelos conectados y sus variantes de esfuerzo. Copia de ahí los identificadores (`proveedor/modelo#variante`); no los escribas de memoria.
2. Mira en el panel de cada suscripción cuánto queda y cuándo se renueva. En OpenCode Go el cupo es común a todos sus modelos: uno caro agota también el de los baratos.
3. **Averigua qué modelos ven imágenes.** Pasa a cada candidato una captura del juego cuyo contenido conozcas y pídele que cuente cinco detalles. Si inventa alguno, ese modelo no revisa nada visual. Si el que dirige no ve, necesita un subagente que sí vea; sin él, lo visual se le enseña al usuario como «sin revisar». **Hecho el 25/12 con el director (Muse Ember 1.1):** describió la comparativa `e35` (subfusil suelto arriba, primera persona en el campo de tiro en medio y, al apuntar, una mira negra enorme que después deja de tapar) sin inventar detalles; sí ve. Quedan por probar los demás candidatos con visión (`nemotron-3.5-super-vl`, `deepseek-v4-flash-vision-exp`).
4. Haz una prueba corta y real por modelo y apunta el resultado en §7. Los puestos se dan por lo que hacen aquí, no por su fama.

## 2. Puestos

| Puesto | Para qué | Candidatos por los que empezar |
|---|---|---|
| **director** (principal) | Hablar con el usuario, elegir, escribir encargos, revisar, unir. También lo difícil que falló dos veces en otros | Muse Ember 1.1, esfuerzo máximo |
| **fuerte** (escalón intermedio) | Lo que falló dos veces en un barato, y la segunda revisión de lo importante o visual | Kimi K3.1 Pro; DeepSeek V4 Pro; GLM-5.4 |
| **explorador** (solo lee) | Buscar en el código, resumir documentos y salidas largas | DeepSeek V4.1 Flash, Qwen3.8 Flash, Kimi K3.2 Flash |
| **peón** | Cambios mecánicos: textos ES/EN, datos, tests, renombrados, guiones de medida | Los mismos |
| **programador** | Una pieza cerrada con su comprobación | Los mismos; si fallan dos veces, DeepSeek V4 Pro o GLM-5.4, y si no, el subdirector |
| **revisor** (solo lee) | Primera revisión de lo que hizo otro, de una familia distinta a la de quien lo escribió. Dirección lee después el cambio entero y repite la comprobación | GLM-5.3 Flash (`.opencode/agents/revisor.md`) |
| **ojos** (solo lee) | Mirar capturas y decir qué está mal | Muse Ember 1.1 (pasó la prueba de §1.3 el 25/12); en lo importante o visual, además Kimi K3.1 Pro (`.opencode/agents/ojos.md`) |

Los candidatos son un punto de partida por nombre y tamaño; ninguno está medido en este proyecto, salvo que Muse Ember y Kimi Flash ya hicieron aquí informes de rendimiento útiles.

Cada puesto es un fichero `.opencode/agents/<puesto>.md`. Si falta `model`, el subagente **hereda el del director** y no se ahorra nada: ponlo siempre.

### Inventario de suscripciones (25/12)

Sin saldos ni gastos en el repositorio (es público): solo qué hay y cuándo se renueva. Lo que no se puede ver desde aquí queda marcado «por confirmar por el usuario».

| Suscripción | Modelos baratos de partida | Fuertes | Renovación / cupo |
|---|---|---|---|
| OpenCode Go (cupo común: un modelo caro agota también el de los baratos) | `deepseek-v4.1-flash-fast`, `kimi-k3.2-flash`, `glm-5.3-flash`, `mimo-v2.6-flash`, `qwen3.8-flash`, `minimax-m3.1-flash`, `hy4-flash` | `kimi-k3.1-pro-fast`, `deepseek-v4-pro` | Por confirmar por el usuario |
| Command Code (GOAT) | `deepseek/deepseek-v4.1-flash-fast`, `tencent/hy4-flash`, `minimax/minimax-m3.1-flash`, `z-ai/glm-5.3-flashx`, `xiaomi/mimo-v2.6-flash`, `Qwen/Qwen3.8-Flash` | `moonshotai/Kimi-K3.1-Pro` | Por confirmar por el usuario |
| Alibaba Token Plan | `qwen3.8-flash`, `glm-5.4`, `deepseek-v4.1-flash-1214` (cuota mensual agotada el 25/12; reposición indicada el 13/01, ver §7) | `kimi-k3.1-pro` (no contratado: dio 403 al probarlo) | 13/01 (solo el dato ya apuntado en §7) |
| NVIDIA | `glm-5.3-flash` (ya probado aquí, ver §7) | — | Por confirmar por el usuario |
| Vercel AI Gateway (Token Pass, proveedor `vercel-tp`) | `deepseek/deepseek-v4.1-flash` (en el selector sale con esfuerzo High), `deepseek-v4.1-flash-1017`, `deepseek-v4.1-flash-1214`, `zai/glm-5.3-flash`, `amazon/ergo-1.0` | `zai/glm-5.3`, `moonshotai/kimi-k3`, `moonshotai/kimi-k3.1-pro` | Ciclo mensual hasta el 20/01/2027 (confirmado por el usuario el 25/12, sin saldos). Además tiene una ventana corta de 5 horas con reinicio diario: se gasta primero lo de esa ventana |

Visión probada: solo el director (§1.3). El resto, por probar modelo a modelo antes de usarlo para mirar capturas.

```markdown
---
description: Busca y resume en el código. No escribe.
mode: subagent
model: <proveedor/modelo exacto de /models>
steps: 25
permissions:
  - { action: edit, resource: "*", effect: deny }
---
Respondes en español. Devuelves solo lo pedido, en 200 palabras como mucho, con `fichero:línea` en cada afirmación.
No pegues ficheros enteros. Si no lo encuentras, dilo; no lo supongas.
```

### El subdirector

```markdown
---
description: Subdirector. Parte un bloque en encargos, los reparte entre agentes baratos, revisa y entrega comprobado.
mode: subagent
model: <Muse Ember 1.1 de Command Code, tal como salga en /models>#<la variante de esfuerzo más alta>
permissions:
  - { action: subagent, resource: "*", effect: allow }
---
Eres el subdirector de Proving Grounds. Lees RELEVO.md y docs/DELEGAR.md antes de empezar.
Recibes un bloque con su objetivo. Lo partes, das los trozos a los agentes más baratos que puedan con ellos, revisas cada
entrega con la lista de §6 y arreglas lo que haga falta. No empujas, no unes a la rama principal y no hablas con el usuario.
Devuelves al director, en 300 palabras: qué queda hecho, cómo lo has comprobado, qué no has podido comprobar y qué decisión falta.
```

- **Comprueba el esfuerzo.** Si Muse no ofrece variante `max`, usa la más alta y dile al usuario cuál es.
- **Comprueba si puede lanzar subagentes.** La documentación no lo aclara para un subagente propio. Si no puede, te devuelve los encargos escritos y los lanzas tú tal cual.
- **Si no está en `/models`**, se conecta como proveedor propio, compatible con OpenAI, con la dirección `https://api.commandcode.ai/provider/v1` y la clave en `CMD_API_KEY`. También vale su programa de consola, en su carpeta de trabajo: `cmdc -p "encargo" -m meta/muse-ember-1.1 --effort <máximo>` (`cmd` en vez de `cmdc` fuera de Windows). Sin `--yolo` no escribe ni lanza órdenes; activarlo es decisión del usuario. La clave no va nunca al repositorio.

### Cómo asignar el resto

1. Mira el cupo que queda en cada suscripción. Gasta primero la que antes se renueve y la que más sobre.
2. Empieza siempre por el más barato que ya lo haya hecho bien aquí (§7). Si no hay ninguno, prueba uno con un encargo pequeño.
3. Dos fallos en el mismo encargo: sube un escalón, contando qué se probó. Barato → fuerte → director.
4. Si una suscripción se agota, pasa el encargo tal cual a otro modelo del mismo puesto. Por eso se escriben completos.
5. Reserva a Kimi y a Muse para decidir, revisar, lo visual importante y lo que haya fallado dos veces. Si los ves leyendo registros o buscando ficheros, algo está mal repartido.

El reparto normal: el director lanza directamente a los baratos. Los que solo leen, tres o cuatro a la vez; los que escriben, dos a la vez (tres o cuatro si hay abasto revisando), cada uno en su carpeta de trabajo y sin compartir ficheros. Mientras trabajan, el director revisa la entrega anterior o escribe el encargo siguiente, sin esperar mirando.

## 3. Qué se delega y qué no

**Sí:** barrer el código, resumir documentos largos, leer registros y salidas de tests, textos en los dos idiomas, tests nuevos, datos, medidas de rendimiento, una sala o un evento de SHAFT// con el molde de otro ya hecho, revisión de cambios.

**No:** hablar con el usuario, decidir diseño o economía, unir ramas, compilar y entregar, dar por bueno algo visual y y todo lo que se tarda más en explicar que en hacer. Lo pequeño en ficheros que ya tienes leídos, hazlo tú.

## 4. El encargo

El subagente no ha leído esta conversación. Todo lo que no esté en el encargo no existe para él.

```
OBJETIVO: una frase con lo que tiene que ser verdad al acabar.
CONTEXTO: lo mínimo; ficheros y líneas que tiene que leer, y el ejemplo que debe imitar.
PUEDES TOCAR: lista cerrada de ficheros.
NO TOQUES: main.ts, valores esperados de tests, CREDITS, package.json, nada fuera de la lista.
REGLAS: textos en ES y EN; sin dependencias ni luces reales nuevas; sin historia, nombres ni voces.
COMPROBACIÓN: órdenes exactas que deben acabar bien (tsc y los tests que tocan).
ENTREGA: ≤200 palabras: qué cambió (fichero:línea), números antes→después, salida de la comprobación, qué NO comprobaste.
SI TE ATASCAS: a los dos intentos fallidos, para y cuenta qué probaste.
```

## 5. Trabajar en paralelo sin pisarse

- Los que solo leen pueden ir varios a la vez.
- Los que escriben, **uno por carpeta de trabajo**: `git worktree add ../pg-<tarea> -b <rama>/<tarea>`. Dos escritores nunca comparten ficheros. `main.ts` lo tocan solo el director o el subdirector, y nunca a la vez.
- Empieza con dos escritores y sube solo si das abasto revisando.
- Un único navegador a la vez en todo el equipo: con la máquina cargada, las capturas salen en blanco y las medidas mienten.
- Los subagentes no empujan. Quien dirige revisa, une y empuja.

## 6. Ahorrar de verdad

- Pide conclusiones, nunca volcados. Las salidas largas van a un fichero y se lee la cola o lo que se busque.
- Una exploración, una vez: guarda la respuesta en el encargo siguiente en vez de volver a preguntar.
- Primero el modelo barato. Si falla dos veces, sube de puesto con lo aprendido escrito; no repitas el mismo encargo.
- Junta los trabajos pequeños del mismo tipo en un solo encargo.
- Sesión nueva por bloque de trabajo: `RELEVO.md` es la memoria, no la conversación.
- La suite completa tarda alrededor de una hora: por ficheros mientras trabajas y entera antes de entregar.

**Revisa siempre, porque lo barato mal hecho sale caro:**
1. `git diff --stat`: ¿ha tocado solo lo permitido?
2. Lee el cambio entero. Desconfía de tests borrados o aflojados, de `any` y de fallos tragados.
3. Repite tú la comprobación. «Los tests pasan» no cuenta hasta que lo ves.
4. Si se ve en pantalla, captura a 1280×720 y 960×470, mirada por quien sepa ver.

## 7. Qué tal lo hace cada uno

Rellenar con pruebas reales; así el siguiente no empieza de cero.

| Modelo | Encargo | Resultado | ¿Repetir? |
|---|---|---|---|
| Muse Ember 1.1, Kimi K3.2 Flash | Informes de rendimiento acotados | Buenos; uno acabó en el juego (precarga de compuertas) | Sí, encargo cerrado y revisión |
| DeepSeek V4.1 Flash (Alibaba Token Plan) | Exploración de tiendas SHAFT//, 25/12 | No llegó a empezar: cuota mensual agotada; reposición indicada el 13/01 | No hasta que renueve; encargo trasladado sin cambios |
| GLM-5.3 Flash (NVIDIA) | Exploración de tiendas SHAFT//, 25/12 | Bueno: localizó lógica, UI, escena, textos y pruebas; propuso dos encargos. El director descartó repartirlos tal cual porque compartían `main.ts` e i18n | Sí, exploración y piezas cerradas |
| Muse Ember 1.1 (Command Code) | Configuración y primer reparto del subdirector, 25/12 | `max` confirmado; leyó el relevo y devolvió dos encargos separados. No puede lanzar subagentes aquí: los lanza el director, según §2 | Sí, para partir y revisar bloques |
| Muse Ember 1.1 | Revisión de torretas con vida, 25/12 | Útil: encontró restos de escuadra, prioridad incorrecta del núcleo y exceso de raycasts; correcciones y regresiones añadidas. Segunda pasada sin hallazgos bloqueantes | Sí, revisión conectada y solo lectura |
| Peón (subagente) | Arsenal de bolsillo, 25/12 | Lógica y 6/6 pruebas llegaron, pero el usuario lo movió a B10: detenido, sin commit ni integración. No reanudar sin aprobación | Solo si el usuario aprueba el contenido |
| GLM-5.3 Flash | Acotar parpadeo, 25/12 | Solo lectura: propuso Z-fighting, LOD por FOV y sustitución placeholder→GLB; sin reproducción ni causa confirmada | Sí, con un caso concreto del usuario |
| Kimi K3.1 Pro (explorador) | Auditoría estática A1 de 1-8/1-10, 25/12 | Útil: rutas y distancias, 70/70 y 20/20; detectó guiado ambiguo del rehén y de los cortes, y un posible retorno imposible durante el cierre `norte` del 1-10. Falta reproducción física; detalles en `RELEVO.md` §4.7 | Sí, solo lectura con alcance cerrado |
| DeepSeek V4.1 Flash Fast (OpenCode Go), GLM-5.3 Flash (OpenCode Go), MiMo V2.6 Flash (OpenCode Go) | Exploraciones del relevo de dirección: documentos, preparación A1 y agentes, 25/12 | Buenos: resúmenes fieles cortos con fichero:línea. Confirmaron que A1 está listo para DeepSeek y que `.opencode/agents/` sí existe en git | Sí, lectores en paralelo (tres o cuatro a la vez) |
| Muse Ember 1.1 (director) | Guardar el trabajo sin subir de Kimi (torretas con vida) y corregir el relevo, 25/12 | Cambio leído entero por dirección, `tsc` limpio y 15/15 repetidos; commit `5b06c741` subido a `kimi/direccion`. Sigue pendiente de decisión del usuario por ser contenido jugable, y no visto en juego por él | — |
