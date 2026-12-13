# Propuesta de contenido y diversión por modo (punto 36 de `LISTA_PENDIENTES.md`)

Fecha: 13/12/2026. Encargo: "el juego está falto de contenido, especialmente de juego; que sea más divertido en sus
distintos modos, que añada más cosas a los modos que ya hay".

Escala de esfuerzo usada en el resto del proyecto: **S** = una tanda corta de código y datos sin arte nuevo; **M** = una
o dos tandas con integración de HUD/menús; **L** = sistema nuevo con contenido y balance propios.

> **Implementado en este encargo** (las tres de mejor efecto/esfuerzo sin arte nuevo; marcadas abajo con ✅):
> 1. **Rachas de bajas** para Supervivencia, Defensa de núcleo e Incursiones (`src/game/streaks.ts`,
>    `tests/streaks.test.ts`; enganchado al `onKill` común de `main.ts`).
> 2. **Objetivos secundarios por oleada** en Supervivencia (`src/game/waveobjectives.ts`,
>    `tests/waveobjectives.test.ts`; avisos al empezar y al cerrar cada oleada).
> 3. **Bonificaciones de la galería de tiro** (ronda perfecta, puntería, rehenes) (`src/game/gallery.ts`,
>    ampliación de `tests/gallery.test.ts`).
>
> Textos en `src/i18n.ts` (en/es): `streak.*`, `wo.*`, `gl.b.*`. No se ha tocado generación de niveles, IA de
> enemigos, armas en mano, puños, gráficos, umbrales de Spirit Nova ni el desafío.

---

## 1. Supervivencia (oleadas infinitas en la arena)

**Bucle actual.** Entras en la arena, salen oleadas cada vez más grandes desde `src/data/waves.json` y, pasadas las de
diseño, `extraWave()` genera más. A partir de la 3.ª oleada un 40 % lleva modificador (`wavemods.ts`). Entre oleada y
oleada hay una pausa corta y el jefe cada `BOSS_EVERY` cambia la arena. Pagas créditos por baja y por oleada.

**Por qué aburre.** La única decisión del jugador es *dónde estar y a quién disparar*; no hay nada que elegir ni que
perseguir dentro de la partida. Las oleadas se parecen entre sí y la muerte llega por acumulación de daño, no por una
decisión mala. Además, el premio (créditos y PE) es idéntico si juegas fino o a lo bruto: no premia el riesgo.

**Añadidos propuestos**

| # | Añadido | Qué aporta | Esfuerzo |
|---|---|---|---|
| 1.1 | ✅ **Rachas de bajas**: encadenar bajas en 4 s multiplica y paga umbrales (5/10/15/20/30). | Ritmo y "una más": incentiva moverse y no recargar a destiempo. | S |
| 1.2 | ✅ **Objetivo extra por oleada** (sin daño, N a la cabeza, en menos de X s, sin recargar) que paga créditos. | Da una segunda razón para jugar cada oleada y premia estilos. | S–M |
| 1.3 | **Mejoras a elegir entre oleadas** (3 cartas: daño, cadencia, movilidad, súper, botín), solo para el intento. | Convierte la partida en un roguelite ligero; cada run se siente distinta. | M |
| 1.4 | **Élites con recompensa marcada**: un enemigo de la oleada sale con aura y suelta un accesorio/módulo garantizado. | Crea un objetivo móvil al que vale la pena arriesgarse. | M |
| 1.5 | **Evento de arena cada 5 oleadas** (tormenta, lluvia de suministros, cacería): el escenario cambia la regla. | Rompe la monotonía sin generar mapas nuevos. | M–L |

**Referencias de convención.** *Risk of Rain 2* (escalado por tiempo y objetos que se acumulan), *Killing Floor 2*
(oleadas con "Scrake/Fleshpound" como amenazas marcadas y tienda entre oleadas), *Vampire Survivors* / *Halls of
Torment* (mejoras a elegir en cada nivel). Fuentes consultadas: Choost Games ("Best Horde Survival Games", 2026) y
IndieDB ("Top Horde Survival Games", 2025).

---

## 2. Defensa de núcleo (CORE//)

**Bucle actual.** `defense.ts` ofrece 20 construibles en 4 categorías con 3 niveles cada uno; `coreWave()` genera
oleadas y cada 5 aparece el guardián. Construyes en las pausas (20 s la primera, 12 s entre oleadas), cobras por baja y
por oleada y puedes adelantar la oleada con E a cambio de créditos (`EARLY_BONUS`).

**Por qué aburre.** La economía manda demasiado pronto: con una torreta buena en el sitio correcto la partida se juega
sola. Las oleadas no piden respuestas distintas y el jugador apenas abandona la zona del núcleo. El "adelantar oleada"
es la única decisión con riesgo, y se aprende a exprimirla.

**Añadidos propuestos**

| # | Añadido | Qué aporta | Esfuerzo |
|---|---|---|---|
| 2.1 | **Oleadas con "clave"**: una oleada blindada, otra aérea, otra de enjambre, anunciada con icono la anterior. | Obliga a diversificar torres en lugar de una torreta dominante. | S–M |
| 2.2 | **Objetivo secundario de oleada** (no perder el 20 % del núcleo, matar al portador antes de que llegue, no vender torres). | Da algo que hacer además de mirar la barra. | S–M |
| 2.3 | **Recompensa por oleada limpia** y racha de oleadas sin fugas (multiplicador de créditos). | Premia planificar y no solo sobrevivir. | S |
| 2.4 | **Mejora de núcleo a elegir cada 5 oleadas** (escudo, reparación pasiva, radio de torretas). | Progresión dentro de la partida y decisión entre oleadas. | M |
| 2.5 | **Jefe con fases y puntos débiles anunciados** (hoy el guardián es un bicho grande). | Hito claro cada 5 oleadas y clímax rejugable. | L |

**Referencias de convención.** *Kingdom Rush* (llamar oleada antes por oro y torres con roles que se contrarrestan),
*Defense Grid 2* (vista previa de la siguiente oleada), *X-Morph: Defense* (defensa con torres y shooter en el mismo
bucle). Fuente: Game Developer, "Combining tower defense with a shooter" (2018).

---

## 3. Incursión (salas procedurales + extracción)

**Bucle actual.** `raid.ts` + `raidgen.ts` montan 6 salas (dificultad 0–2), con objetivos de sala, cofres, jefe y
botín al ganar (`onWin` en `main.ts`); las incursiones alimentan el botín raro/épico/legendario y los módulos.

**Por qué aburre.** La incursión es una secuencia de combates correctos pero sin tensión de decisión: entras, limpias
sala, repites. No hay nada que perder a mitad de camino (la muerte solo cuesta créditos) ni motivos para desviarse de
la ruta principal. El cofre y el jefe son los únicos picos.

**Añadidos propuestos**

| # | Añadido | Qué aporta | Esfuerzo |
|---|---|---|---|
| 3.1 | **Contrato de incursión** con 1–3 condiciones (arma obligada, sin curarte, contra reloj) y pago extra. | Rejugabilidad inmediata con el mismo contenido. | S–M |
| 3.2 | **Sala opcional de riesgo** (zona de tensión): más enemigos, botín garantizado, pero si caes pierdes lo recogido. | La decisión "entro o no" que hace adictiva la extracción. | M |
| 3.3 | **Cacería dentro de la incursión**: un enemigo élite con nombre que patrulla y suelta módulo si lo matas. | Objetivo secundario que mueve al jugador por el mapa. | M |
| 3.4 | **Evento de sala** (apagón, alarma que llama refuerzos, terminal que abre atajo) sorteado con la semilla. | Variedad sin mapas nuevos. | M |
| 3.5 | **Botín condicionado a la ejecución** (jefe sin daño, sala limpia en X s) con tirada extra. | Premia jugar bien, no solo llegar. | M |

**Referencias de convención.** *Escape from Tarkov* y *Hunt: Showdown* (riesgo de perder el botín y extracción),
*Deep Rock Galactic* (misión procedural con objetivos secundarios y extracción), *Remnant II* (dungeons procedurales
con secretos opcionales).

---

## 4. Hack / ProcNet y SHAFT//

**Bucle actual.** `hackgen.ts` encadena sectores de 5 salas con guardián final y mejoras entre sectores
(`HACK_BUFFS`); `shaftevents.ts` añade eventos de planta y `shaftrun.ts` lleva la carrera. La campaña (`campaign.ts`)
reutiliza esa estructura con 5 etapas × 5 niveles, estrellas y jefe.

**Por qué aburre.** La decisión "extraer o bajar" está bien, pero el contenido entre decisiones es siempre el mismo
combate de sala; los eventos de SHAFT// son la excepción. Las estrellas de la campaña son un objetivo lejano y no
cambian cómo juegas la planta.

**Añadidos propuestos**

| # | Añadido | Qué aporta | Esfuerzo |
|---|---|---|---|
| 4.1 | **Elección de ruta entre plantas** (2 de 3 nodos: combate / evento / tesoro), estilo mapa de nodos. | Cada bajada es distinta y el jugador decide su riesgo. | M |
| 4.2 | **Contrato de sector** ("sin usar súper", "recoge 3 datos ocultos") pagado al extraer. | Motivos para explorar y no correr. | S–M |
| 4.3 | **Eventos con decisión** (reparar el ascensor, hackear una torreta aliada) con coste/beneficio. | Convierte las plantas en algo más que pasillos de tiros. | M |
| 4.4 | **Mejoras de sector con sinergia** (encadenar dos buffs concretos da un bonus de conjunto). | Profundidad de build dentro de la carrera. | M–L |
| 4.5 | **Jefe de etapa con mecánica propia** y recompensa legendaria garantizada (ya previsto en la campaña). | Cierre claro y botín memorable. | L |

**Referencias de convención.** *Hades* (elección de puerta y bendiciones entre salas), *Slay the Spire* (mapa de
nodos con riesgo/beneficio), *Cyberpunk 2077* (breach protocol como minijuego de hackeo con recompensa).

---

## 5. Caza de clones (CITY//)

**Bucle actual.** `districtgen.ts` genera un distrito de 200 × 200 m con terminales y extracción; `cloneai.ts` hace
que el clon te busque, te oiga, se retire y se regenere; `clonehunt.ts` monta la ciudad. Ganas abatiéndolo, extraes si
vas perdiendo.

**Por qué aburre.** Hay una sola partida posible: buscar terminales y esperar el duelo. El clon es una amenaza, pero
no hay objetivos intermedios que te hagan mover con propósito, y el distrito se recorre igual en cada cacería.

**Añadidos propuestos**

| # | Añadido | Qué aporta | Esfuerzo |
|---|---|---|---|
| 5.1 | **Contratos de cacería** (matarlo sin usar terminales, a menos de 40 m, con su arma) con pago extra. | Formas distintas de jugar el mismo mapa. | S–M |
| 5.2 | **Zonas de datos** que, al hackearlas, revelan su posición o le quitan una ventaja (sobremarcha, curación). | Carrera de información: dos jugadores compitiendo por el mapa. | M |
| 5.3 | **Trampas y señuelos del clon** en el distrito (minas, hologramas) que delatan su ruta. | Convierte la cacería en un duelo de información. | M |
| 5.4 | **Evento de distrito** (apagón de neones, refuerzos del clon) según la semilla. | Rejugabilidad visual y táctica sin mapa nuevo. | M |
| 5.5 | **Doble objetivo: robar el núcleo y extraer** vs. matarlo; recompensas distintas. | Dos finales con decisiones, no solo un duelo. | L |

**Referencias de convención.** *Deathloop* (rival que aprende y objetivos en bucle), *Metal Gear Solid V* (cazar a un
objetivo que reacciona), *Evolve* / *Predator: Hunting Grounds* (cacería asimétrica con información como recurso).

---

## 6. Campo de tiro / Galería

**Bucle actual.** `gallery.ts` lanza una ronda de 60 s con 12 blancos abatibles (placa, rápida, blindada, rehén),
puntos por acierto/cabeza/reacción, multiplicador por racha y récord único.

**Por qué aburre.** Es un minijuego cerrado: una vez tienes el récord, no hay motivo para volver; todas las rondas se
juegan igual y el fallo solo resta puntos, sin consecuencias ni objetivos.

**Añadidos propuestos**

| # | Añadido | Qué aporta | Esfuerzo |
|---|---|---|---|
| 6.1 | ✅ **Bonificaciones de fin de ronda** (perfecta, puntería ≥ 90 %, sin rehenes) que suman al marcador. | Objetivos claros por ronda y motivo para repetir. | S |
| 6.2 | **Modificadores de ronda** sorteados (solo cabeza, blancos rápidos, sin rehenes, tiempo reducido) con premio extra. | Cada ronda se juega distinto. | S–M |
| 6.3 | **Récord por arma** además del global y tabla local de mejores rondas. | Progresión personal y excusa para probar armas. | S–M |
| 6.4 | **Ronda contrarreloj de 30 s** o "supervivencia" con blancos que no se acaban. | Dos formatos con ritmos distintos. | M |
| 6.5 | **Prueba semanal del campo** con semilla fija y premio de créditos. | Cita semanal y comparación entre intentos. | S–M |

**Referencias de convención.** *Aim Lab* y *Kovaak's* (escenarios con puntuación y modificadores), *CS2* (mapas de
aim con récords), *Call of Duty: Modern Warfare* (campo de tiro con tiempos y estrellas).

---

## 7. Vestíbulo (hall)

**Bucle actual.** El hall es el hub: armería, taller, forja, tablero de contratos, ordenadores de incursión, galería y
zona de pruebas. Todo el contenido se elige desde puestos fijos.

**Por qué aburre.** Es un menú con cuerpo: una vez has visto los puestos, no pasa nada. No hay vida propia ni razones
para quedarse; los NPCs y el mobiliario son decorado.

**Añadidos propuestos**

| # | Añadido | Qué aporta | Esfuerzo |
|---|---|---|---|
| 7.1 | **Desafío del hall** (tiro al blanco, carrera con gancho, rotura de tiempo) con marcador y premio diario. | Da uso lúdico al hub y enseña mecánicas. | S–M |
| 7.2 | **Encargos del bot del hall**: pide un arma concreta o una estadística y paga al entregarla. | Objetivo pasivo que conecta el loot con el hub. | S–M |
| 7.3 | **Eventos ambientales** (anuncios de la ProcNet, visitas, apagones) que cambian el hall por un rato. | Sensación de mundo vivo sin arte nuevo. | M |
| 7.4 | **Trofeos físicos** de hitos (jefes, récords) colocados en el hall. | Progreso visible y coleccionable. | M |
| 7.5 | **Sala de entrenamiento con escenarios** (defensa de una puerta, oleada sorpresa) lanzables desde el hall. | Micro-modos de 2–3 minutos para calentar. | M–L |

**Referencias de convención.** *Warframe* (Orbiter con estaciones y encargos), *Deep Rock Galactic* (Space Rig con
bromas y terminales), *Hades* (House of Hades como hub narrativo que cambia entre runs), *Monster Hunter World*
(Astera con encargos y entregas).

---

## Orden recomendado

1. ✅ Rachas (1.1) + objetivos de oleada (1.2) + bonificaciones de galería (6.1): hechos, sin arte, efecto inmediato.
2. Defensa: claves de oleada (2.1) y recompensa por oleada limpia (2.3) reutilizan los datos actuales.
3. Incursión: contratos (3.1) y sala opcional de riesgo (3.2), que es donde más se nota la falta de tensión.
4. ProcNet: elección de ruta (4.1) y eventos con decisión (4.3).
5. Caza: contratos (5.1) y zonas de datos (5.2).
6. Campo de tiro: modificadores y récord por arma (6.2–6.3).
7. Hall: desafío y encargos del bot (7.1–7.2) cuando el resto esté estable.

Las mejoras a elegir entre oleadas (1.3) y las de núcleo (2.4) comparten el mismo sistema de cartas; conviene hacer
una y reutilizarla en la otra.