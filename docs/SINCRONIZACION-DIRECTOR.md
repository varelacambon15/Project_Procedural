# SINCRONIZACIÓN DEL DIRECTOR — Project Procedural (13/12/2026)

Documento de puesta al día para el chat que dirige el proyecto. Fija una sola numeración de tareas (**U-xx**), las decisiones vigentes, las reglas de trabajo y el backlog unificado con criterios de aceptación.

Procedencia de los datos: `docs/HANDOFF-CLAUDE.md` y `.delegaciones/LISTA_PENDIENTES.md` (rama `handoff/claude-traspaso`), y el trabajo del día en las ramas `sonnet/*`.

**[sin verificar]** = no comprobado contra el repositorio; hay que mirarlo en el equipo de trabajo antes de darlo por cierto.

---

## 1. Resumen: qué hay que corregir primero

1. **Una sola numeración: U-xx** (§3). Las listas A (la del usuario) y B (la del 05/12 del equipo de trabajo) quedan como referencia histórica.
2. **Peticiones recientes sin recoger** (§5.1): música dinámica que entra cortada, pulir comportamiento y diseño de los enemigos actuales, más variedad en la generación de niveles y mejora gráfica importante.
3. **Auditoría visual**: recuperar los 7 puntos de la revisión visual y los fallos sin número (§5.2).
4. **Audio procedural permitido** (§6): el handoff lo da por excluido y ya no es así.
5. **Decisiones del usuario pendientes** (§7).
6. **Verificar procesos y parada de agentes** antes de abrir lotes nuevos (§8).
7. **Pendientes antiguos** sin cerrar por el usuario (§5.5).

---

## 2. Estado del proyecto

- **Versión publicada:** v0.25.1 (05/12). Rama de trabajo: `opus/campana`. `handoff/claude-traspaso` = `opus/campana` + traspaso.
- **Rama por defecto:** se quedó en la 0.20.0 (22/11). Nada de `opus/campana` está fusionado ahí; no fusionar sin OK del usuario.
- **Catálogo:** 376 bases de armas (40 excluidas, 3 en cuarentena), 124 piezas de kit, 75 efectos (fuente: `assets/weapons/manifest.json`).
- **Jugador con armadura por piezas:** casco, torso y parte inferior (aprobadas el 03/12). «Sin armadura» se refiere solo a los enemigos.
- **Enemigos: solo vida.**
- **Guardado:** 3 ranuras, versión 4; las partidas se consideran desechables.
- **Tests:** línea base 99 ficheros / 730 tests en verde sobre `handoff/claude-traspaso`. El trabajo del día reporta 736 y luego 743 sobre su propia base: no mezclar cifras.

### 2.1 Ramas del trabajo del día

| Rama | Qué es |
|---|---|
| `wip/otro-chat-campo-tiro` | Trabajo ajeno sin commit guardado aparte (sombras y línea de visión del campo de tiro). Sin revisar |
| `sonnet/mano-apoyo` | Agarres y mano de apoyo |
| `sonnet/pruebas` | Fusión de apuntado, destellos y nombres para poder jugar |
| `sonnet/animaciones` | Esprint, retroceso, sacar arma |
| `sonnet/corredor` | Pasillos con módulos |
| `sonnet/recarga` | Recarga de doble cañón |
| `sonnet/efectos` | Conexión de `combatfx.ts` |
| `opus/brazos`, `opus/armas-notas` | Ya fusionadas en `opus/campana` |
| `opus/integracion` y otras `opus/*`, `trabajo-24-11` | Superadas o desfasadas: no usar |

### 2.2 Commits citados por el trabajo del día [sin verificar]

`ce8f049` (L-1B / SD 45), `98cf984` y `b6641f1` (destellos), `f298f83` (apuntado), `2db5c0a` (gráficos, casi invisible), `8c95e2c` (animaciones), `a13863c` (corredor), `2499756` y `f1be6da` (suites en verde), `908f9bd` (último exe de pruebas). Una luz pintada (`0ad1990`) se descartó por no traer capturas.

### 2.3 Exe de pruebas

Se genera en `release/ProvingGrounds-pruebas/`; el exe de uso habitual no se toca. El panel de ajuste de puños se abre con **F4** (F9 ya lo usa `main.ts`).

---

## 3. Numeración única U-xx y equivalencias

La lista A es la que aprobó el usuario; la B es la del 05/12 del equipo de trabajo. Se adopta **U-xx** como única.

**Orden aprobado:** previo (guardar trabajo ajeno) → U01+U02 → U08 → U05 → U06 → U16 → U03+U09 → U43/U44/U45 → U46, con auditoría gráfica, destellos, animaciones y agarres en transversal.

| U | Tarea | A | B |
|---|---|---|---|
| U01 | Agarres de subfusiles y PMs | 1 | 3 |
| U02 | Mano de apoyo: pistolas con culata, bombeo, empuñadura vertical | 3 | 25 |
| U03 | Brazos y mano con volumen | 2 | 8 |
| U04 | Combo de puños de 3 golpes | 16 | 20 |
| U05 | Miras telescópicas hundidas en la malla | 4 | 10 |
| U06 | Recarga de doble cañón | 5 | 11 |
| U07 | Rediseñar SPAS-12, GB3, 3KB, Basilisk, K79-RB | 6 | 12 |
| U08 | L-1B y SD 45 | 7 | 4 |
| U09 | Barrido de armas deformes por categoría | 8 | 26 |
| U13 | Efectos faltantes, 4 legendarias, arma de esferas | 9 | 16 |
| U14 | Montura de raíl instalable | 10 | 17 |
| U15 | Donantes M4A1, AK15, AR-15 Hera, LAM del MK23 | 11 | 18 |
| U16 | Fogonazo, casquillos, trazadoras, impactos por material | 12 | 14 |
| U17 | Conectar los 70 sonidos | 13 | 21 |
| U18 | Caída hacia atrás de enemigos grandes | 14 | 13 |
| U19 | Cortar un cadáver ya ragdoll | 15 | 5 |
| U23 | Física de cuerpos más ligera | — | 7 |
| U31 | Modelos de dron, torreta, pilón, escudo, cúpula, mina, gancho | 17 | 22 |
| U32 | Armaduras por categoría y rareza | 18 | 24 |
| U33 | Reclasificar 5 equipamientos como granadas, 4.º hueco, animaciones | 19 | 19 |
| U34 | Personajes con esqueleto y pasillos sci-fi | 20 | 23 |
| U35 | IA de enemigos fases 2–3 | 21 | 28 |
| U36 | Jefes y escenarios de ProcNet más allá de 10 etapas | 22 | 28 |
| U40 | Fichas de súper y Spirit Nova | 23 | 15 |
| U41 | Mobiliario del hall (radio, música, TV) | 24 | 9 |
| U43 | Jugar a mano lo nuevo | 25 | 2 |
| U44 | Rendimiento en móvil | 26 | 1 |
| U45 | Registro de sesión (F10) | 27 | 27 |
| U46 | Fusionar `opus/campana` en la rama por defecto | 28 | 6 |

Las tareas U10–U12, U20–U22, U24–U30, U37–U39, U42 y U47–U55 no estaban en A ni en B: se definen en §9.

---

## 4. Lo hecho el 13/12 (resumen)

- **Apuntado:** el arma ya no tapa la pantalla (ojo de 6,5 a 16 cm; con óptica de 8,5 a 18 cm). Real y visible.
- **Armas quemadas en blanco:** topes de brillo (algunos subfusiles seguían blancos en la última pasada).
- **Destellos:** suavizados, con ajuste «Reducir destellos». Sin verificar jugando.
- **Animaciones** de esprint, retroceso y sacar arma: sin verlas en movimiento.
- **Corredor con módulos** (pilares, zócalos, paneles, conductos).
- **Efectos de combate:** `combatfx.ts` estaba escrito y sin usar; ya está conectado. Mejora moderada.
- **Recarga de doble cañón:** cartucho visible en la mano, vainas al abrir, mira en su sitio.
- **Caída de enemigos grandes:** el mecha vuelca hacia atrás y queda tumbado (verificado de lado).
- **Animación de muerte** (mano desintegrándose en primera persona): rehecha con sonido por capas. A validar por el usuario.
- **Puños:** guante rediseñado, guardia aprobada, golpe nuevo, panel de ajuste (F4). Falta textura y verificar la palma girada.
- **L-1B y SD 45:** nombre «SD-45 SD» corregido; la L-1B es rarísima (~2 por millón); el agarre sin confirmar.
- **ED-410:** mano izquierda corregida.
- **Sonidos:** sacar puños, corredera, cuchillo y disparo lejano conectados.

---

## 5. Lo que faltaba o estaba mal en la lista del director

### 5.1 Peticiones recientes del usuario

1. **Música dinámica que entra cortada:** revisar la transición de entrada (fade, cuantización a compás, solapado). Criterio: sin cortes bruscos en las entradas de combate e incursión.
2. **Pulir comportamiento y diseño de los enemigos actuales:** distinto de «IA fases 2–3». Parte del material previo ya existe (siluetas por tipo, paso natural, volumen de soldado); los cuerpo a cuerpo no alcanzan al jugador sobre pasarela.
3. **Más variedad en la generación de niveles:** que no parezca siempre el mismo pasillo. Ya hay temas por incursión, plantas en L/T/U/cruz, pasarelas y ProcNet 10×5; el corredor con módulos es un primer paso. Criterio: contactos de 10 incursiones distintas sin repetir pasillo.
4. **Mejora gráfica importante:** «que empiece a parecer un juego más profesional y serio y no un juego plano».

### 5.2 Auditoría visual: 7 puntos y fallos sin número

| # | Propuesta | Estado |
|---|---|---|
| 1 | Iluminación y sombra de contacto pintadas en la geometría (`world.ts`, `nightcity.ts`) | Fallido y descartado; replantear con captura |
| 2 | Primera persona: poses por modelo y guantes con más detalle | Guante nuevo; poses por modelo pendiente |
| 3 | Armas quemadas: limitar reflejo de entorno, rugosidad mínima (`finish.ts`, `envmap.ts`) | Hecho en parte |
| 4 | Menos brillo global (`post.ts`) | Primera pasada casi invisible |
| 5 | Corredores con módulos | Prototipo hecho |
| 6 | Animaciones con más peso y continuidad | Primera pasada, sin ver |
| 7 | Materiales distintos en suelo y paredes (sin suelo espejo del campo de tiro) | Pendiente |

No se aplicó tal cual: respiración asimétrica (gusta la actual) ni bloom a 1,05 (podría apagarlo).

**Fallos sin número:** hueco del corte visible al apuntar en JWM y BG2; varios bullpups sin miras visibles al apuntar; cuadraditos turquesa sueltos en capturas, causa desconocida.

### 5.3 Incoherencias a corregir

- **L-1B:** unas veces «hecho» (solo era rara) y otras «a medias» (agarre sin corregir). Fijar cuál es, y decidir si sube su frecuencia.
- **Miras hundidas (U05):** la lista dice «necesito el nombre del arma», pero ya se nombraron Sentry, Longshot, ED-16 y T-5J; los nombres son generados y hay que reproducirlos por semilla desde partidas guardadas.
- **«Hecho» sin commit citado:** cada «hecho» debe llevar rama/commit y captura.
- **Storm Caller:** se anotó «Storm Caller corregida» en los cambios de apuntado. Comprobar que no se tocó nada de `src/data/showcase-weapon.json`.

### 5.4 Aprendizajes técnicos del día (no repetir errores)

- En `gun.ts:207` el antebrazo que se pasa se descarta; el juego lo recalcula desde la mano.
- `handScale 1.24` hacía la mano un 24 % mayor que el antebrazo (escalón en la muñeca).
- El modelo de mano generado en Blender no es idéntico al que carga el juego; presupuesto ≤ 4.000 triángulos por brazo.
- El mecha «flotaba» solo por perspectiva; la caída excluía a los enemigos con forma propia (`dummies.ts`).
- La recarga basculante ya existía; faltaba verla bien.
- `combatfx.ts` y buena parte de los sonidos ya estaban hechos pero sin conectar: **auditar antes de reimplementar.**
- Las sondas de captura necesitan tiempo de carga del juego; los scripts de consola deben ir en UTF-8 con marca para no romper las tildes.

### 5.5 Pendientes antiguos

- **Hitos 06/07/08, secciones A–L, hoja 90/80/70, simulación de 1.000 kills, script de Blender para trocear, arquetipos LMG/escopetas/bullpup de la memoria:** sin rastro en el repo. Cerrar solo con confirmación del usuario, o traerlos al repo.
- **Pendientes de la ronda 38 sin confirmar** [sin verificar]: sonidos propios del equipamiento, enemigos cuerpo a cuerpo sobre pasarela, miras en LMG y escopetas generadas por código, mejoras del asistente del hall, mira trasera «rústica» de algún subfusil, LPM1 con culata rara, versiones limpias de TAR-21 y ARX.
- **Pendientes de la lista del 29/11** [sin verificar]: pantallas de carga, zonas de tensión, accesorios nuevos, mobiliario con radio y TV. Ya hay commits de lanzadores bajo el cañón, taller, ProcNet 10×5, ascensor SHAFT// y voces.

---

## 6. Decisiones cerradas y corregidas

**Cerradas:**

- Enemigos solo con vida; elementos fuego, eléctrico y explosivo; sin escudos; sin cel shading.
- **Jugador con armadura por piezas** (casco, torso, parte inferior).
- Rarezas y economía: no tocar fuera de lo pedido.
- 4 eras (clásica, moderna, rústica, sci-fi realista); sin fabricantes reales en nombres visibles.
- Ninguna arma entera, siempre mezcla de piezas; una sola mira por arma; miras de hierro como accesorios desmontables; retículas unificadas; dispersión de escopetas al apuntar: no tocar; luces de color solo en legendarias.
- **Storm Caller intocable** (`src/data/showcase-weapon.json`).
- Apuntado estilo Black (arma a un lado + zoom): descartado.
- Balanceo al andar y respiración: no tocar.
- Brazos: manga `#4b5462`, guante `#43392f`, parche naranja, sin verde.
- Campaña: ProcNet por niveles con jefe y legendaria garantizada; asalto a jefes descartado.
- Límites técnicos: soldado ≤ 4.000 triángulos, robots ≤ 3.500, props y equipamiento ≤ 3.000, jefes ≤ 6.000; convención GLB; no editar `CREDITS.md`.

**Corregidas respecto al handoff:**

| Tema | Handoff decía | Vigente |
|---|---|---|
| **Audio procedural** | Excluido | **SÍ, si sale de calidad y «punchy»**; también se pueden reaprovechar otros audios modificándolos (a criterio del director) |
| **Armadura** | «Sin armadura» | Existe para el jugador, por piezas. «Sin armadura» solo aplica a enemigos |
| **Enemigos** | Solo vida | Se mantiene |

Acción: actualizar `docs/HANDOFF-CLAUDE.md §5` con estas líneas.

---

## 7. Reglas vigentes de trabajo

### 7.1 Jerarquía y autonomía

1. Manda el usuario; las sugerencias de los asistentes se contrastan.
2. Un solo director toca el repositorio del equipo de trabajo; los demás no ejecutan en paralelo sobre las mismas ramas.
3. El director no pide al usuario abrir chats ni hacer de mensajero: compacta o cierra su sesión y abre la siguiente él mismo.
4. Nada reversible se pregunta: se ejecuta, se muestra captura o resultado y se sigue. Solo se para por gasto sobre techo, push/merge, decisión irreversible o bloqueo real con evidencia.
5. Diagnosticar y repartir; lotes independientes en paralelo en worktrees separados. No cerrar turno con trabajo independiente pendiente.
6. Si un apartado exige confirmación expresa, queda en espera y se sigue con otro.
7. Antes de interpretar una pose u orientación: verificar en referencias (`POSES_OBJETIVO.md`, `referencias_fps`, juegos triple A) y en captura. **Sin referencia no se edita.**
8. Entregas visuales: capturas antes/después por cambio; el usuario valida antes de fusionar. **Sin captura no hay entrega.**
9. Exe de pruebas solo cuando haya una tanda de mejoras que se note.

### 7.2 Parada verificada de sesiones y supervisión

- **Línea roja:** ningún modelo caro puede llevar 15 minutos sin dejar edición o evidencia. Si el usuario pregunta qué hace un modelo caro, se corta y se audita; no se explica.
- **Parar una sesión =**
  1. cancelarla dentro de OpenCode (interrupt/stop),
  2. borrar las sesiones a medias del lote (el registro queda en fichero),
  3. comprobar dos veces que no queda sesión abierta ni activa y que no hay procesos vivos,
  4. no reiniciar el servicio con sesiones a medias.
  **Cerrar la consola no vale** (una sesión «parada» así resucitó al reiniciar el servicio).
- **Roles:** un script vigilante sin modelo cuenta los 15 minutos y cancela; el subdirector (modelo gratuito) es dueño del ticket (modelo, hora, cuota inicial por pool, checkpoint) y del parte. Sin ticket no hay lote; sin parte no hay siguiente lote.
- **Cada informe de lote:** procesos vivos al cerrar, % antes→después por pool («no legible» si no se puede leer, nunca un número inventado), y REFUSAL literal o «sin REFUSAL».
- **Tiempos:** checkpoint a los 15–18 min; nunca un agente más de 30 min sin commit ni evidencia; tope por lote ~40 min.
- **Pendiente:** probar en un lote real, con modelo gratuito, el paso de borrado de sesiones del vigilante.

### 7.3 Techos de consumo

- **Salvaguarda por ventana en cada pool:** al **70 %** el pool pasa a solo modelos baratos (Flash #low, gratuitos, locales); al **85 %** queda congelado y se avisa. Aviso inmediato al cruzar cualquiera de los dos.
- Los pools congelados siguen congelados hasta orden expresa del usuario.
- Lotes ≤ 5 % del pool; semana ≤ 20 %; lote potente puntual ≤ 2 % semanal; ningún pool sube más de ~8 puntos semanales al día de media ni ~3 puntos mensuales al día.
- Orden de uso: pagos baratos (Flash #low) para explorar y programar; gratuitos solo en paralelo no bloqueante con checkpoint; escalón intermedio solo cuando marque diferencia en un lote corto y acotado; modelos potentes solo por excepción aprobada por lote.
- Nada de sesiones largas del director, de releer repos enteros en el modelo caro ni de suites completas repetidas sin causa (tests dirigidos por lote; suite completa solo en hitos o si el cambio la exige, aislada para evitar falsos timeouts).
- Todo gasto fuera de guion necesita OK expreso del usuario con el % estimado delante.
- Si un modelo gratuito falla por cupo o no edita en el checkpoint, se sustituye por un Flash de pago sin parar la cola.

### 7.4 Negativas de modelos

REFUSAL literal en el informe, sin jailbreaks ni reformulaciones engañosas; escala al subdirector con alcance mínimo → worker abierto → lote bloqueado documentado; la cola sigue con los independientes.

### 7.5 Calidad

- Evidencia ejecutada (tests, logs, capturas), cambios pequeños en rama o worktree, nada destructivo sin OK, secretos solo por variables de entorno y nunca impresos.
- Lógica separada de Three.js; contrato del kit (bounds, triángulos, IDs) y Storm Caller intocables.
- Commits locales en rama por lote tras tests verdes; push y merge a principal solo con OK.
- No copiar mallas ni sonidos de juegos de referencia: solo comparar proporciones y ritmo.
- `release.yml` corre la suite completa: un test roto bloquea el exe y el AppImage.

---

## 8. Verificación inmediata antes de lanzar nada nuevo

Estado al cortarse la conexión del chat de dirección: agente de retículas parado pero «no verificado» (el contador de consumo seguía subiendo); cadena de anclajes → suite completa → hueco trasero de JWM/BG2 con el subdirector, interrumpida [sin verificar].

1. Listar sesiones activas y procesos de agentes; comprobar con dos lecturas que el consumo de retículas ha parado.
2. Si queda una sesión viva: cancelarla en OpenCode, borrar las sesiones a medias, comprobar dos veces.
3. Revisar qué dejó cada agente (`git status`, `git log` en las ramas de retículas, textos y anclajes). Lote sin cambios ni evidencia = «sin cambios», no «hecho».
4. Comprobar si la cadena llegó a ejecutarse o hay que relanzarla.
5. Solo entonces abrir lotes con ticket y vigilante.

---

## 9. Backlog unificado U-xx

Estado: ✅ hecho y comprobado · 🟡 a medias o a validar · ⬜ pendiente · 🙋 depende del usuario.

### 9.1 Armas y brazos

| U | Tarea | Estado | Qué falta | Criterio de aceptación |
|---|---|---|---|---|
| U01 | Agarres de subfusiles y PMs | 🟡 | ED-410 y puños hechos; en SMG, tres intentos fallidos (mejora parcial: 3,2→2,2 cm, 2,3→1,3; objetivo < 1 cm) | Sonda `smg` a 960×470 y 1280×720: la mano izquierda toca el arma en cadera y ADS en 12/12; sin regresión en `rifle`, `shotgun`, `pistol`; `tsc` limpio; tests de armas verdes |
| U02 | Mano de apoyo: pistolas con culata, bombeo, empuñadura vertical | 🟡 | Resto tras el agente de anclajes | Misma sonda con `pistol` |
| U03 | Brazos y mano con volumen | 🟡 | Textura, costuras, sombra entre dedos; palma girada hacia el otro puño sin probar en juego | Aprobación visual del usuario junto a su referencia |
| U04 | Combo de puños de 3 golpes | ⬜ | Hay golpe único nuevo | 3 golpes encadenados con ritmo, sin deformar la muñeca |
| U05 | Miras hundidas en la malla (Sentry, Longshot, ED-16, T-5J) | 🙋/⬜ | Reproducir por semilla | Una sola mira visible por arma en captura ADS |
| U06 | Recarga de doble cañón | ✅ | — | Secuencia de capturas |
| U07 | Rediseñar SPAS-12, GB3, 3KB, Basilisk, K79-RB | ⬜ | — | Aprobación visual |
| U08 | L-1B y SD 45 | 🟡 | Agarre de la L-1B; decidir frecuencia | Semilla reproducible con captura; SD 45 una sola vez |
| U09 | Barrido de armas deformes por categoría | 🟡 | Blanco quemado y apuntado hechos; retículas unificadas sin verificar | Hojas de contacto por clase sin armas deformes |
| U10 | Hueco del corte visible al apuntar (JWM y BG2) | ⬜ | — | Sin hueco en ADS |
| U11 | Bullpups sin miras visibles al apuntar | ⬜ | — | Mira visible en ADS |
| U12 | Cuadraditos turquesa en capturas | ⬜ | Origen desconocido | Origen identificado y eliminado |

### 9.2 Contenido de armas

| U | Tarea | Estado | Criterio |
|---|---|---|---|
| U13 | ~17 efectos nivel A/B, 4 legendarias de mecánica nueva, arma de esferas de energía que se sobrecalienta | ⬜ | Uno por lote, con test y captura |
| U14 | Montura de raíl instalable | ⬜ | Se monta y desmonta en el taller |
| U15 | Donantes M4A1, AK15, AR-15 Hera, LAM del MK23 | ⬜ | En el manifiesto, cumpliendo el contrato del kit |

### 9.3 Gráficos, combate y sonido

| U | Tarea | Estado | Notas |
|---|---|---|---|
| U16 | Fogonazo, casquillos, trazadoras, impactos por material | ✅ | Mejora moderada |
| U17 | Conectar los 70 sonidos | 🟡 | Quedan: preparar el puño y detalles menores. Codazo y rodillazo no existen como acción; humo, espada y hacha no tienen disparador |
| U18 | Caída de enemigos grandes | ✅ | Verificado de lado |
| U19 | Cortar un cadáver ya ragdoll | ⬜ | `sliceKill` sobre ragdoll separa segmento y cuerpo físico sin errores |
| U20 | Destellos | 🟡 | Sin verificar jugando |
| U21 | Animaciones de esprint, retroceso, sacar arma | 🟡 | Sin verlas en movimiento |
| U22 | Animación de muerte (mano que se desintegra) | 🟡 | A validar por el usuario, con sonido |
| U23 | Física de cuerpos más ligera | 🟡 | Medir en móvil |

### 9.4 Mejora gráfica global

| U | Tarea | Estado |
|---|---|---|
| U24 | Iluminación y sombra de contacto pintadas | ⬜ (primer intento descartado) |
| U25 | Materiales distintos en suelo y paredes | ⬜ |
| U26 | Brillo global, niebla, bloom, tono | ⬜ |
| U27 | Corredores con módulos: más estilos y salas | 🟡 |
| U28 | Poses por modelo y guantes con más detalle | ⬜ |
| U29 | Animaciones con más peso y continuidad | ⬜ |
| U30 | «Juego profesional y serio, no plano»: objetivo medible = hojas de contacto antes/después por modo (hall, campo, incursión, ProcNet) | ⬜ |

### 9.5 Equipamiento y personajes

| U | Tarea | Estado |
|---|---|---|
| U31 | Modelos de dron, torreta, pilón, escudo, cúpula, mina, gancho | ⬜ |
| U32 | Armaduras por categoría y rareza, con efectos | 🟡 (piloto de la variante Mediana y primeros enganches) |
| U33 | Reclasificar 5 equipamientos como granadas, 4.º hueco, animaciones de lanzar | ⬜ |
| U34 | Personajes con esqueleto y pasillos sci-fi | ⬜ |

### 9.6 Modos, enemigos y música

| U | Tarea | Estado |
|---|---|---|
| U35 | IA de enemigos fases 2–3 | ⬜ |
| U36 | Jefes y escenarios de ProcNet más allá de 10 etapas | ⬜ |
| U37 | Pulir comportamiento y diseño de los enemigos actuales | ⬜ |
| U38 | Generación de niveles con mucha más variedad | ⬜ |
| U39 | Música dinámica: entradas cortadas | ⬜ |
| U40 | Fichas de súper y Spirit Nova (umbrales, desafío, ficha 21) | 🙋 |
| U41 | Mobiliario del hall con radio, música y TV | ⬜ |
| U42 | Textos en español e inglés | 🟡 agente lanzado, sin verificar |

### 9.7 Cierre

| U | Tarea | Estado | Criterio |
|---|---|---|---|
| U43 | Jugar a mano lo nuevo | 🙋 | Notas de F10 recogidas |
| U44 | Rendimiento en móvil (físicas, ~50 enemigos dormidos, desmembramiento) | ⬜ | Cifras por fotograma (media, p95, máximo) en ProcNet con 16 muertes seguidas; si el máximo pasa de 33 ms, proponer topes |
| U45 | Registro de sesión (F10) | 🙋 | — |
| U46 | Fusionar `opus/campana` en la rama por defecto | 🙋 | Tras U43 y U44; suite completa en verde; OK del usuario |
| U47 | Publicar versión (0.26.0) | 🙋 | Al cerrar el bloque |

### 9.8 Antiguos a verificar

| U | Tarea | Estado |
|---|---|---|
| U48 | Hitos 06/07/08, A–L, 90/80/70, 1.000 kills, script de troceo | 🙋 cerrar o traer al repo |
| U49 | Pantallas de carga, zonas de tensión, accesorios nuevos, mobiliario con radio y TV | ⬜ verificar contra commits |
| U50 | Sonidos propios del equipamiento; cuerpo a cuerpo sobre pasarela; miras en LMG y escopetas generadas; asistente del hall | ⬜ verificar |
| U51 | Revisar `wip/otro-chat-campo-tiro` y decidir si se integra | ⬜ |

### 9.9 Operación

| U | Tarea | Estado |
|---|---|---|
| U52 | Verificar procesos vivos y parada de agentes (§8) | ⬜ inmediato |
| U53 | Probar el borrado de sesiones del vigilante en un lote real con modelo gratuito | ⬜ |
| U54 | Actualizar `docs/HANDOFF-CLAUDE.md` (audio procedural, armadura, numeración U-xx, ramas `sonnet/*`) y subir `LISTA_PENDIENTES.md` | ⬜ |

---

## 10. Orden recomendado

1. **Primero:** U52, U54, y consolidar `sonnet/*` en una rama de integración. Sin lotes nuevos hasta tener el parte del subdirector.
2. **Carril A, manos y armas:** U01 → U02 → U05 → U08 → U10/U11.
3. **Carril B, gráficos (lotes cortos con captura):** U25 → U24 replanteada → U26 → U27 → U28.
4. **Carril C, peticiones nuevas, en paralelo y con modelos baratos:** U39, U37, U38.
5. **Después:** U03 → U04 → U09 → U33/U31/U32.
6. **Del usuario:** U43, U44, U45 y las decisiones de §7.
7. **Al final:** U35/U36, U46, U47.

Decisiones abiertas del usuario: frecuencia de la L-1B; umbrales de Spirit Nova; qué hacer con los pendientes antiguos de U48; si la animación de muerte (U22) y el golpe de puños (U04) le convencen en movimiento.

---

## 11. Mensaje corto para el chat del director

> Sincronización con el estado del handoff y con lo último pedido. Lee `docs/SINCRONIZACION-DIRECTOR.md`:
>
> 1. Numeración única **U-xx**; repite siempre el nombre de la tarea junto al número.
> 2. Añade a la cola: música dinámica que entra cortada, pulir comportamiento y diseño de enemigos actuales, más variedad en la generación de niveles y mejora gráfica importante.
> 3. Recupera la auditoría visual (7 puntos) y los fallos sin número.
> 4. Audio procedural: SÍ si es de calidad y «punchy»; también reaprovechando otros audios modificados. Jugador con armadura por piezas; enemigos solo vida.
> 5. Antes de lanzar nada: verifica procesos vivos y la parada de agentes; cancela dentro de OpenCode, borra sesiones a medias y comprueba dos veces.
> 6. Mantén las reglas: manda el usuario; solo tú tocas el repo; sin pedir chats nuevos; nada reversible se pregunta; lotes en paralelo; referencias antes de editar poses; vigilante + parte con checkpoint a 15 min; techos 70/85 % por pool; sin captura no hay entrega.
>
> Modelo y esfuerzo al final de cada respuesta.
