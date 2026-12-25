# Delegar en subagentes

Para quien dirija el proyecto desde OpenCode con varios modelos conectados. El objetivo es que el modelo que dirige gaste sus tokens en decidir y revisar, y que el trabajo voluminoso lo hagan otros.

**Quién es quién, por decisión del usuario:** dirige **Kimi K3.1 Pro**. El subdirector es **Muse Ember 1.1, de Command Code, con el esfuerzo al máximo**. Los demás puestos los asigna el director con agentes baratos, según lo que haya disponible.

La sintaxis sale de la documentación de OpenCode (<https://opencode.ai/docs/agents/>) y de Command Code (<https://commandcode.ai/docs/headless>) a 25/12/2026, leída pero no probada. Si tu versión pide otra, manda la documentación.

## 1. Antes de repartir nada

1. `/models` enseña los modelos conectados y sus variantes de esfuerzo. Copia de ahí los identificadores (`proveedor/modelo#variante`); no los escribas de memoria.
2. Mira en el panel de cada suscripción cuánto queda y cuándo se renueva. En OpenCode Go el cupo es común a todos sus modelos: uno caro agota también el de los baratos.
3. **Averigua qué modelos ven imágenes.** Pasa a cada candidato una captura del juego cuyo contenido conozcas y pídele que cuente cinco detalles. Si inventa alguno, ese modelo no revisa nada visual. Si el que dirige no ve, necesita un subagente que sí vea; sin él, lo visual se le enseña al usuario como «sin revisar».
4. Haz una prueba corta y real por modelo y apunta el resultado en §7. Los puestos se dan por lo que hacen aquí, no por su fama.

## 2. Puestos

| Puesto | Para qué | Candidatos por los que empezar |
|---|---|---|
| **director** (principal) | Hablar con el usuario, elegir, escribir encargos, revisar, unir | Kimi K3.1 Pro |
| **subdirector** | Partir un bloque en encargos, repartirlos, revisar lo que vuelve y entregar al director un resultado comprobado. También lo difícil que no conviene dar a un barato | Muse Ember 1.1 (Command Code), esfuerzo máximo |
| **explorador** (solo lee) | Buscar en el código, resumir documentos y salidas largas | DeepSeek V4.1 Flash, Qwen3.8 Flash, Kimi K3.2 Flash |
| **peón** | Cambios mecánicos: textos ES/EN, datos, tests, renombrados, guiones de medida | Los mismos |
| **programador** | Una pieza cerrada con su comprobación | Los mismos; si fallan dos veces, DeepSeek V4 Pro o GLM-5.4, y si no, el subdirector |
| **revisor** (solo lee) | Buscar fallos en lo que hizo otro. De una familia distinta a la de quien lo escribió | El subdirector, o el director si lo escribió el subdirector |
| **ojos** (solo lee) | Mirar capturas y decir qué está mal | El que pase la prueba de §1.3 |

Los candidatos son un punto de partida por nombre y tamaño; ninguno está medido en este proyecto, salvo que Muse Ember y Kimi Flash ya hicieron aquí informes de rendimiento útiles.

Cada puesto es un fichero `.opencode/agents/<puesto>.md`. Si falta `model`, el subagente **hereda el del director** y no se ahorra nada: ponlo siempre.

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
3. Dos fallos en el mismo encargo: sube un escalón. Barato → fuerte → subdirector → director.
4. Si una suscripción se agota, pasa el encargo tal cual a otro modelo del mismo puesto. Por eso se escriben completos.
5. Reserva a Kimi y a Muse para decidir, revisar y lo difícil. Si los ves leyendo registros o buscando ficheros, algo está mal repartido.

El reparto normal: director → subdirector con un bloque entero → dos a cuatro baratos con trozos. Para algo suelto, director → un barato, sin pasar por el subdirector.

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
