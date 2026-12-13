# Propuesta de diseño y lectura de los enemigos actuales

Encargo «LISTA_PENDIENTES punto 30». Revisión del plantel que hoy existe en `src/game/dummies.ts` (`KINDS`), cómo se
lee en combate y qué cambiar. No propone modelos nuevos: dice qué pieza, color, animación o señal conviene tocar en los
que ya hay. Presupuestos vigentes: robots ≤3.500 tris, jefes ≤6.000 (`CLAUDE.md`).

## Criterios de lectura (lo que falla casi en todo el plantel)

1. **Silueta > color.** A 15 m, con el HUD de barras encima, el jugador distingue al enemigo por su contorno y su
   postura, no por el tono del traje. Hoy varias parejas comparten el *mismo GLB* (`src/game/enemymodels.ts`,
   `HUMANOID_FOR_KIND`): `small`/`glitch` = `humanoide_asesino`, `large`/`sturdy`/`guardian` = `soldado_pesado`,
   `elite`/`commander` = `soldado_comandante`, `boss`/`warden` = `humanoide_berserker`, `caster` = `humanoide_invocador`.
   Lo único que los separa son pegotes procedurales de `dressKind` (antenas, hombreras, capa, penacho) que a distancia
   se pierden. Es el fallo número uno del plantel.
2. **Señal → respuesta.** Cada ataque peligroso necesita una señal legible *antes* (visor que se enciende, amago,
   círculo en el suelo). Ya hay telegrafía buena: amago melee (`meleeWind`), láser del francotirador, `charge` del
   centinela/mech/bombardero, círculos de `strike`. Falta en los tiradores normales (ver mejora de código de este
   encargo: `shotWind`) y en el caster/lanzador.
3. **Color como rango, no como decoración.** El básico de oleada va en rojo óxido (`WAVE_SUIT`) para no confundirse
   con el blanco naranja del campo de tiro (`waves.ts`, notas 04/12), pero el resto de humanoides se tiñe con
   `randomLook()`, que cambia traje/chaleco al azar por instancia. Resultado: dos «élites» pueden parecer reclutas y el
   comandante no destaca. El color debería ser del *tipo* (como los rangos de Halo o las facciones de Destiny), y el
   azar quedarse en detalles.
4. **Postura según rol.** Un tirador se lee por el arma al hombro y el cuerpo erguido; un cargador, por la inclinación
   adelante; un apoyo, por quedarse atrás. Hoy casi todos comparten la zancada genérica (`animHumanoid`).
5. **Sonido y voz.** La radio de escuadra (`squadai.ts`, `radio.ts`) ya avisa de flanqueos y granadas, pero no hay
   *firma sonora por tipo* (el «gorgoteo» del Boomer o el silbido del Smoker son la mitad de su lectura).

## Por enemigo

### Humanoides

**small** (explorador, GLB `humanoide_asesino`, 0,72×)
- Falla: es el más pequeño del plantel pero comparte modelo con el fallo de código y con el asesino; sus antenas y
  visor amarillo (`dressKind`) son de 5 cm y no se ven a distancia. Se lee como «un soldado bajito».
- Cambio: darle una silueta baja y ancha de verdad (agachado permanente, brazos largos, mochila-antena grande que
  sobresalga del casco), visor amarillo con dos «ojos» separados y paso rápido con balanceo exagerado. Que el color
  del traje sea siempre el mismo (gris claro con amarillo).
- Refs: Halo 3 (Grunts: silueta baja + mochila de metano); Left 4 Dead (Hunter: postura agachada inconfundible);
  Doom Eternal (Imp: contraste de tamaño con el resto).

**basic** (soldado base, `soldado_base`)
- Falla: es el enemigo más repetido y el más genérico: sin arma visible en mano (el arma es un `gunProp` pegado),
  sin rasgo propio. En oleadas solo se distingue por el rojo óxido.
- Cambio: es el que más veces se ve, así que su lectura debe ser la más limpia: casco con visor horizontal ancho,
  hombrera asimétrica (izquierda más grande, del lado del arma), correas y una luz de estado en el pecho que cambie de
  color según esté buscando/atacando. Postura: arma al hombro con el codo marcado.
- Refs: Half-Life 2 (soldado Combine: casco y visor como única lectura a distancia); Halo 3 (Marine: silueta limpia
  pero identificable); `.delegaciones/referencias_fps` (para comparar el *encuadre* del arma, no el diseño).

**large** (pesado, `soldado_pesado`, 1,4×)
- Falla: comparte GLB con `sturdy` y `guardian`; su hombrera extra (`dressKind`) es un cajo de 30 cm que desaparece a
  contraluz. Camina como un básico escalado.
- Cambio: separarlo de `sturdy` por **proporción**: piernas más cortas, torso mucho más ancho, brazos que cuelgan
  separados del cuerpo y andar lento con caída de peso lateral. Añadir un punto débil visible (radiador en la espalda o
  junta del hombro con luz) para que se lea «pesado con costuras».
- Refs: Halo 3 (Hunters: masa y punto naranja); Destiny 2 (Cabal Legionary/Phalanx: volumen frontal); Doom Eternal
  (Mancubus: silueta ancha con depósitos visibles).

**sturdy** (resistente, `soldado_pesado`, 1,04×)
- Falla: es el caso más grave: **mismo modelo y misma escala casi** que `large`. En pantalla solo cambia el tamaño
  (1,4 vs 1,04), así que o se ve un pesado pequeño o un básico gordo. No hay lectura de «este aguanta más».
- Cambio: darle un rasgo *de material*: placas de blindaje encima del traje base (como remaches visibles), casco
  cerrado sin visor (una rendija) y un escudo balístico plegado en el antebrazo. Postura: se cubre la cara con el
  antebrazo al recibir daño. Que el blindaje sea de otro metal (gris azulado) para no confundirlo con `large`.
- Refs: Titanfall 2 (Reapers/Stalkers: blindaje como lectura); Halo 3 (Brutes con casco: cambios de material, no de
  tamaño); Left 4 Dead (Charger vs Tank: el blindaje se lee por placas, no por escala).

**elite** (élite, `soldado_comandante`, 1,08×)
- Falla: comparte GLB con `commander`; su cresta rosa y capa son detalles delgados que se pierden. No se lee «más
  peligroso» hasta que pega.
- Cambio: convertirlo en el **duelo legible**: dos cuchillas/guanteletes que brillan, casco con cresta ancha (no un
  pincho), capa más corta y rígida que se mueva con el paso. Postura de guardia alta (ya está en `animStyle`) y ataque
  con giro del torso para que el golpe sea coreografiado.
- Refs: Halo 3 (Elites: cresta y mandíbula como firma); Doom Eternal (Marauder: guardia alta + aviso luminoso);
  Destiny 2 (Captains con capa y espada: el rango se ve por el arma).

**caster** (lanzador, `humanoide_invocador`, 0,95×)
- Falla: usa el modelo del **invocador** (otro rol aprobado) y lo tapa con una túnica cilíndrica y dos esferas de 7 cm.
  A distancia se lee como soldado con falda. Además lanza esferas de 22 cm que van rectas: el ataque se ve tarde.
- Cambio: separar su silueta del invocador con capucha grande y hombros altos (triángulo invertido), manos fuera de la
  túnica con las esferas orbitando a 20-30 cm y un anillo de carga en el pecho antes de lanzar (amago ya implementado
  en código: `shotWind` + brazos recogidos en `animStyle`). Que las esferas cambien de color al cargar (azul → blanco).
- Refs: Doom Eternal (Cacodemon: brillo de boca como aviso); Destiny 2 (Wizards de la Colmena: capucha y anillo);
  Returnal (proyectiles con núcleo brillante, fáciles de leer en el aire).

**gunner** (artillero, `soldado_base`)
- Falla: su único rasgo es una cinta de munición de 2,5 cm cruzada en el pecho. Dispara ráfagas y hoy lo hace **sin
  aviso** (lo corrige `shotWind` en este encargo, pero el aviso es solo el visor).
- Cambio: cinta ancha y visible (de hombro a cadera, no pegatina), cargador de tambor en la cadera y bípode plegado;
  arma larga con freno de boca grande. Amago de ráfaga con el arma subiendo 10° y hombro atrás antes del primer
  disparo.
- Refs: Halo 3 (Grunt con plasma pistol: arma sobredimensionada como lectura); Destiny 2 (Dregs con arma larga);
  `.delegaciones/referencias_fps` (Aportes propios, solo para el ángulo de arma en primera persona).

**sniper** (francotirador, `soldado_francotirador`, 0,97×)
- Falla: la capa y la antena se ven poco; el láser de aviso es excelente pero **no** hay lectura de dónde está el
  tirador hasta que dispara, y el cañón no se distingue del de un gunner.
- Cambio: óptica grande fuera del casco (tubo de 15 cm), capa con patrón de camuflaje en bloques (no un plano verde) y
  una luz de alcance en el visor que parpadea al fijar. Mientras apunta, el cuerpo baja a la rodilla (ya existe en
  `animStyle`) pero con el cañón *levantado* para leerse a contraluz.
- Refs: Halo 3 (Jackal Sniper: escudo y óptica); Left 4 Dead (Smoker: el aviso es un rayo fino antes del golpe);
  Team Fortress 2 (Sniper: punto láser como contrato de lectura).

**medic** (médico, `soldado_base`)
- Falla: cruces de 5 cm y un maletín; se confunde con el básico. Su haz de cura verde sí se lee, pero el *porqué* del
  haz (quién cura) no: el blanco de la curación no se marca.
- Cambio: mochila de apoyo alta con dos antenas y luz verde, brazalete emisor en el antebrazo que se enciende al curar
  (ya hay gesto), y un hilo verde **con origen claro** en el emisor (hoy el haz sale del pecho). Bajar su agresividad
  visual: cuerpo erguido, sin arma en mano.
- Refs: Left 4 Dead (la señal de apoyo se ancla al objeto, no al pecho); Destiny 2 (Warlock con rift: aura verde
  anclada); XCOM 2 (Specialist: dron/mochila como lectura de rol).

**commander** (comandante, `soldado_comandante`, 1,12×)
- Falla: comparte GLB con `elite`; penacho y estandarte son finos y su anillo de buff en el suelo (10 m) a veces queda
  tapado por la hierba/decorado. No se lee que su presencia potencia a los demás.
- Cambio: estandarte grande con tela rígida y emblema luminoso (que sea la fuente del buff, con el anillo saliendo de
  él), hombreras doradas y casco sin visor con voz (radio). Que el buff se vea también en **los buffados**: una marca
  dorada pequeña sobre su barra.
- Refs: Destiny 2 (jefes con aura de daño y estandarte); Halo 3 (Elite Ultra: color de rango como aura); XCOM 2
  (oficial con aura de +AIM sobre los marcados).

**glitch** (fallo de código, `humanoide_asesino`)
- Falla: los fragmentos luminosos azules y el parpadeo son un buen concepto, pero comparte GLB con `small`, así que su
  silueta es la de un explorador con basura flotante. El salto (`glitchT`) no tiene señal: aparece detrás sin aviso.
- Cambio: romper la silueta a propósito: piezas separadas por huecos (brazos/torso flotantes), ausencia de un hombro y
  «píxeles» grandes que orbitan en planos distintos. Antes del salto, un segundo de ruido digital en su silueta y un
  zumbido: se convierte en un enemigo de *aviso sonoro*.
- Refs: Destiny 2 (Taken: distorsión y contorno roto); Returnal (enemigos glitch con zumbido previo); Doom Eternal
  (Spirit: señal luminosa antes de moverse).

**boss** (jefe de simulación, `humanoide_berserker`, 1,7×)
- Falla: usa el GLB del berserker (enemigo normal del plan) con corona de pinchos; su lectura es «berserker grande».
  Los jefes de arena (`warden`) comparten exactamente el mismo modelo, y eso ya se nota tras dos jefes.
- Cambio: reservar el berserker **solo** para el jefe de arena y dar al `boss` de simulación una silueta de campeón
  distinta (casco con cuernos laterales, martillo/puño de energía grande que ocupe el espacio negativo del cuerpo).
  Mantener la corona pero como parte del casco, no pegotes.
- Refs: Doom Eternal (Marauder vs Tyrant: dos jefes, dos siluetas); Halo 3 (Chieftain: casco + arma enorme);
  Destiny 2 (jefes con arma única como lectura).

**warden** (jefe de arena, `humanoide_berserker`, 2,0×)
- Falla: idéntico al `boss` salvo escala; sus ráfagas de esferas (`volleyEvery`) salen del pecho, así que no hay
  lectura de arma.
- Cambio: cañones/guanteletes en los dos brazos como origen de las ráfagas (que el proyectil nazca en el puño), corona
  más baja y hombros más altos; andar con arrastre de un pie (cojera) para que suene a «pesado distinto». Fase 2 visual
  cuando baja del 50 % (placas abiertas, luz interior).
- Refs: Halo 3 (Brute Chieftain: armadura que se rompe por fases); Doom Eternal (fases de jefe con cambio de material);
  Left 4 Dead (Tank: andar y sonido propios).

### Robots (GLB propios, `MODEL_SHAPES`)

**drone** (procedural) — el **dron reparador** (`repairer`) sí es GLB; el dron de combate sigue procedural.
- Falla: caja esférica con 4 brazos y un ojo delantero: correcto pero genérico; a distancia se lee como «punto con
  aspas girando». No hay lectura de que va a disparar (no tiene `charge`).
- Cambio: darle inclinación de morro al apuntar (como el bombardero), luz del ojo que cambie de azul a naranja al
  cargar, y un cañón ventral más largo que sobresalga del contorno. Sustituirlo por GLB cuando haya presupuesto (ya hay
  4 modelos de robot GLB; el dron es el candidato natural).
- Refs: Destiny 2 (Shanks: ojo central + rotores); Titanfall 2 (Drones: inclinación como anticipación);
  Doom Eternal (Lost Soul: luz frontal como estado).

**spider** (procedural)
- Falla: seis patas y visor continuo están bien; el salto (`pounceT`) no tiene aviso y el abdomen es una esfera lisa.
- Cambio: agacharse 0,3 s antes del salto (como el sabueso con `pounceState`, ya implementado), abdomen con placas y
  un elemento alzado (aguijón/batería) que rompa la esfera. Patas con la articulación más marcada.
- Refs: Halo 3 (Skirmishers: salto con anticipación); Deep Rock Galactic (Glyphid: agacharse antes de saltar);
  Destiny 2 (Shanks/Exploder: cuerpo con módulo visible).

**roller** (kamikaze, procedural)
- Falla: la banda de luz que parpadea más rápido al acercarse es buena idea, pero el cuerpo es una esfera limpia; el
  aviso de que va a explotar es solo el parpadeo.
- Cambio: hacerlo estallar visualmente antes: grietas que se abren con la luz, velocidad de parpadeo + sonido de
  pitido creciente y un círculo de aviso en el suelo en el último medio segundo (reusar `strike` sin daño o un anillo
  fino). Añadir «aletas» laterales que giren con la rueda para leer dirección.
- Refs: Halo 3 (Brute Shot / plasma grenade glow); Doom Eternal (Cueball/Exploder: luz y pitido antes del estallido);
  Left 4 Dead (Boomer: sonido inconfundible antes del ataque).

**turret** (procedural)
- Falla: trípode + dos cañones + núcleo trasero; bien de lectura, pero dispara cada 0,9 s a 70 m sin aviso visible
  (su `charge` existe en el HUD interno pero no se usa en su animación de torreta estática).
- Cambio: encender el aro del núcleo (o la franja del visor) en los 0,5 s previos y retrasar el cañón 2 cm como
  retroceso; añadir una fase de «plegado» al morir para que no quede flotando.
- Refs: Halo 3 (Shade turret: visor que se enciende); Destiny 2 (Fallent turret: núcleo como punto débil); Titanfall 2
  (Turret: retroceso y aviso).

**hound** (GLB `hound`) — sabueso
- Falla: es de los mejores del plantel (galope, agacharse, salto). Lo que falla es la lectura del flanco: no hay pista
  de que está rodeando, y su mordisco sale de un cuerpo sin boca articulada visible a distancia.
- Cambio: mantener; añadir que el lomo se erice/luz de lomo pase a rojo al agacharse antes del salto (ya hay `glow` con
  `ps.phase === "crouch"`: hacerlo también en la luz del lomo, no solo en los ojos), y un aullido por radio al empezar
  el flanqueo (`flankPoint` ya lo hace).
- Refs: Halo 3 (Brute con salto: agacharse como aviso); Left 4 Dead (Hunter: agacharse + rugido); Doom Eternal
  (Prowler: lomo luminoso).

**repairer** (GLB `repairer`) — dron reparador
- Falla: rotores y haz de soldadura funcionan, pero no se lee que es *prioridad de objetivo* (queda a la altura del
  resto de drones) y el haz se ancla al pecho como en el médico.
- Cambio: mantener el modelo; marcar visualmente el rol (luz verde fija en el casco, independiente de la acción) y que
  el haz salga del brazo emisor. Añadir anillo de «no disparo» (no ataca) para que se lea como apoyo.
- Refs: Destiny 2 (Shanks de apoyo: luz de color por rol); XCOM 2 (Specialist: mochila como firma); Deep Rock Galactic
  (enemigos de apoyo con luz propia).

**sentinel** (GLB `sentinel`) — centinela flotante
- Falla: el escudo frontal y el giro lento ya son una mecánica clara; el problema es que el escudo no dice «por aquí no»
  con material (el jugador aprende pegándole). Además la carga (`chargeLevel`) se usa en el aro, no en el cañón.
- Cambio: material del escudo con reflejo/patrón distinto del casco y borde luminoso que se apaga cuando el cañón está
  apuntando a otro lado (así se lee «escudo inútil por detrás»); cañón con luz de carga propia.
- Refs: Doom Eternal (Shield Soldier: el escudo tiene lectura de material); Halo 3 (Jackal: escudo con borde visible);
  Returnal (enemigos con escudo frontal: borde brillante).

**gunroller** (GLB `gunroller`) — rodante artillero
- Falla: la rueda y la torreta se leen bien; lo que no se lee es su ráfaga de 4 (sale de golpe tras `charge` de 0,5 s,
  pero el cañón no se mueve).
- Cambio: mantener; que la torreta retroceda con cada disparo de la ráfaga y el cañón encare 5° arriba al cargar. Un
  chirrido de rueda al girar la torreta.
- Refs: Doom Eternal (Cueball: rodadura + luz); Destiny 2 (Servitor: ojo y carga); Titanfall 2 (Reaper: giro de torreta
  con anticipación).

**bomber** (GLB `bomber`) — dron bombardero
- Falla: la bahía se vacía y el círculo del suelo avisa: buena mecánica. Falla la altura: a 4,2 m el modelo se ve
  pequeño y su luz de carga compite con el círculo.
- Cambio: mantener; añadir estela/sombra proyectada del dron sobre el punto de caída (mancha oscura bajo él) para
  atarlo al círculo, y una luz de bahía que parpadea al recargar las cargas.
- Refs: Destiny 2 (Warsat: sombra y carga); Halo 3 (Phantom/Banshee: sombra como lectura de altura); Doom Eternal
  (Gargoyle: sombra bajo el volador).

**swarmling** (GLB `swarmling`) — arañita
- Falla: patas rápidas y muy pequeña; en grupos de 6+ el jugador solo ve una masa. No hay jerarquía: todas iguales.
- Cambio: mantener el modelo; alternar dos colores (una «reina» de enjambre más grande con luz) y que el grupo se mueva
  en formación laxa, no en línea. Al morir, que las cercanas se dispersen 0,5 s.
- Refs: Deep Rock Galactic (Swarmers: masa + una destacada); Halo 3 (Flood infection forms: enjambre con jerarquía);
  Left 4 Dead (horda: la lectura es el volumen, no el individuo).

**mech** (GLB `mech`) — mini-jefe
- Falla: es el robot más grande y su lectura es buena (torso, brazos, salva avisada). Falla que la ametralladora y el
  lanzamisiles comparten brazo derecho en el espacio.
- Cambio: mantener; separar visualmente las dos armas (ametralladora en el brazo derecho, lanzamisiles en el hombro
  izquierdo, ya orientado con `salvoK`), y que la recarga se vea (brazo izquierdo bajando y luz de recarga).
- Refs: Titanfall 2 (Tone/Northstar: armas en hombros distintos); Halo 3 (Scarab/Wraith: puntos de arma claros);
  Doom Eternal (Arachnotron: torreta sobre el lomo).

### Jefes especiales

**core** (GLB `core`) — Núcleo
- Falla: esfera blindada con pétalos: buen concepto y buena lectura de apertura (`openK`). Falla el lenguaje de ataque:
  el láser y las invocaciones salen de un centro sin indicador propio más allá del brillo.
- Cambio: sin tocar el modelo; añadir un módulo de carga que se encienda en el hemisferio que va a atacar (luz direccional
  en `charge`), y que los pétalos abiertos muestren el interior con luz propia.
- Refs: Destiny 2 (jefes con núcleo expuesto); Doom Eternal (Khan Maykr: alas y núcleo); Returnal (jefes con fases por
  apertura de coraza).

**coremod** (GLB `coremod`) — módulo del Núcleo
- Falla: es un octaedro con anillo; se lee como «objeto», no como enemigo que dispara. En medio del combate del núcleo
  se confunde con decorado.
- Cambio: protuberancias de cañón y ojo que mire al jugador; giro del anillo más rápido al cargar. Mantener tamaño.
- Refs: Destiny 2 (módulos de Vex: ojo central); Doom Eternal (drones de apoyo con ojo); Halo 3 (centinelas Forerunner:
  ojo único).

**pylon** (GLB/procedural) — antena de campaña
- Falla: es un objetivo estático y cumple (no se mueve, núcleo débil), pero no comunica que es objetivo de misión
  frente a decorado.
- Cambio: marcador de misión sobre él (rombo) y luz de núcleo con pulso; al destruirlo, colapso de la antena (ya hay
  desintegración, pero conviene una caída física).
- Refs: Destiny 2 (objetivos con rombo y rombos de misión); Halo 3 (generadores con marcador); XCOM 2 (objetivos con
  resaltado).

## Prioridad propuesta (coste/impacto)

1. **Separar `large` de `sturdy` y `elite` de `commander`** (hoy comparten GLB y escala casi idéntica): es lo que más
   confunde al jugador y no exige modelos nuevos, solo piezas de `dressKind` y valores de `kind.scale`.
2. **Color por tipo en vez de `randomLook`** para humanoides: barato (`randomLook` por tipo) y con el mayor efecto de
   lectura a distancia.
3. **Aviso de disparo en tiradores** (hecho en este encargo en código; queda pulir el gesto del arma en `gunner`/
   `sniper`).
4. **Torreta y dron procedural → GLB** o, al menos, luz de carga: son los dos que más «juguete» se ven.
5. Robots GLB y jefes: están a buen nivel; quedan detalles de señal (luz direccional, sombras, origen de los haces).

## Referencias usadas

- **Halo 3** (Bungie, 2007): lectura por silueta y rango (Grunt/Elite/Brute/Hunter/Jackal) y escudos con borde visible.
- **Doom Eternal** (id Software, 2020): telegrafía de ataque por luz (Marauder, Cacodemon) y jefes con fases de
  material.
- **Left 4 Dead** (Valve, 2008): infectados especiales con silueta y sonido únicos; la lectura precede al ataque.
- **Destiny 2** (Bungie, 2017): identidad de facción por material/color y marcadores de rol y objetivo.
- **Titanfall 2** (Respawn, 2016) y **Returnal** (Housemarque, 2021): robots legibles y proyectiles con núcleo brillante.
- `.delegaciones/referencias_fps` (Aportes propios del usuario): solo para comparar el encuadre del arma en primera
  persona de `gunner`/`sniper`; no aporta lenguaje de diseño de enemigos.