# Voces por tipo: cómo atacan de verdad los 14 humanoides (sacado del código)

Levantamiento de solo lectura (29/11/2026) para aplicar la regla de PLAN_VOCES.md: «cada tipo solo dice frases
coherentes con CÓMO ataca». Fuentes: `src/game/dummies.ts` (definición de KINDS y animación de ataque de cada tipo),
`src/game/waves.ts` (la IA de ataque real: `Waves.spawnAt` monta el `chase` de cada uno), `src/data/waves.json`
(velocidad/daño/alcance/ranged por tipo), `src/game/enemyai.ts`, `src/game/raid.ts` (fases de jefe) y
`src/game/main.ts` (multiplicadores de escudo).

## Cómo funciona la base común (lo que comparten TODOS)

- Todos persiguen al objetivo (jugador, señuelo o núcleo en defensa) y golpean/disparan al llegar a su alcance
  (`d.chase`, waves.ts:152; bucle de persecución en dummies.ts:1033-1058).
- Los que disparan a distancia SOLO disparan con línea de visión (`needsLos`, waves.ts:144; comprobación en
  dummies.ts:1053). Sin visión se mueven de lado buscando ángulo (dummies.ts:1055).
- **No existe en el código**: cubrirse, retirarse, flanquear (el `flankPoint` de enemyai.ts:11 solo lo usa el
  sabueso, no hay humanoide), recargar (nadie tiene munición), lanzar granadas (`grenades.ts` es equipo del
  JUGADOR; ningún enemigo granada), reaccionar a la recarga del jugador, ni reaccionar a armas pesadas del jugador.
- El médico y el comandante no pegan con arma: el médico cura y el comandante pega a puñetazos (ver tabla).

## Tabla tipo → comportamiento real y situaciones de voz

| Tipo | Cómo ataca (prueba en el código) | Qué hace además (solo lo que está en el código) | Situaciones que SÍ le cuadran | Las que NO y por qué |
|---|---|---|---|---|
| **small** | Cuerpo a cuerpo rápido: corre (3,2 m/s), se para a 1,6 m y mete dos jabs alternos (waves.json speed/damage; animación «dos golpes rápidos alternos» dummies.ts:850-854 y 722-726). Sin ranged en waves.json → nunca dispara. | Nada más: ni flanquea ni se cubre. Es el más rápido andando de los humanoides. | `spot`, `hit`, `death`, `taunt` (grito corto al cargar). | `reload` (no tiene arma), `suppress`/`flank` (no dispara ni flanquea), `grenade_out`/`grenade_in` (nadie lanza granadas ni las detecta), `advance` (nadie reacciona a la recarga del jugador), `man_down`/`last` (no hay evento de baja aliada en el código). |
| **basic** | Cuerpo a cuerpo estándar: puñetazo con el brazo derecho (caso `default`, dummies.ts:891-894). 2,4 m/s, 9 de daño, alcance 1,6 m. Sin ranged. | Nada más. Es el soldado genérico sin rasgos propios. | `spot`, `hit`, `death`, `man_down` (como voz de escuadra básica, si se añade el gancho de baja). | Las mismas que `small` (sin arma, sin granadas, sin retirada). |
| **large** | Melee pesado: golpe a DOS MANOS por encima de la cabeza (dummies.ts:856-862 y 727-731). 1,6 m/s, 18 de daño. HP 1600. | Blindado: los impactos en cuerpo suenan a metal y saltan chispas (`armored`, dummies.ts:173). Anda lento. | `hit`, `death` (graves/guturales), `spot`. | Todo lo de armas (`reload`, `suppress`, `sniper`), `flank` (va recto), `retreat` (no hay lógica de retirada), granadas, `advance`. |
| **sturdy** | Igual que `large`: mismo grupo de animación de smash a dos manos (dummies.ts:856 case compartido). 2,2 m/s, 12 de daño, HP 750. | Blindado (`armored`, dummies.ts:173). | `hit`, `death`, `spot`. | Idem `large`: nada de armas, flanqueo, retirada ni granadas. |
| **elite** | Melee de duelo: guardia alta y gancho con el derecho, y SE MUEVE DE LADO mientras avanza (dummies.ts:864-867, «se mueve de lado mientras avanza»; GLB 732-735). 2,6 m/s, 14 de daño, HP 1400. | Blindado y con capa/cresta (estética). Ese pase lateral es lo único parecido a «jugar con el ángulo», pero NO es flanqueo (no hay código de flanqueo para humanoides). | `spot`, `hit`, `death`, `taunt` (es el duelista del cuerpo a cuerpo). | `suppress` (no dispara), `reload`, `flank` (el lateral no es flanqueo real), granadas, `advance`, `retreat`. |
| **boss** | Melee pesado, mismo smash que `large` (dummies.ts:856). OJO: no tiene entrada en `speed` ni `damage` de waves.json → cae a los valores por defecto 2,4 m/s y 8 de daño (waves.ts:140, `?? 2.4` / `?? 8`). Sin `ranged` → sin ráfagas de esferas (solo el warden tiene `volleyEvery`). | En la práctica es una DIANA: solo aparece como blanco fijo del campo de tiro (spawnDummies, dummies.ts:1233) y de entrenamiento; los jefes reales de oleadas/incursiones son `warden` y `core` (raidgen.ts:186, raid.ts:158). | Ninguna de radio: si acaso `hit`/`death` como gruñido. | Todas las de escuadra: no lidera nada, no dispara, no da órdenes; además casi nunca pelea de verdad. |
| **caster** | A DISTANCIA: se para a 17 m y lanza una esfera de energía cada 2,4 s (waves.json `ranged.caster`; disparo genérico en waves.ts:164 `if (rg && !k.boss) this.orb(...)`). Necesita línea de visión; si no la tiene, se mueve de lado buscando ángulo (dummies.ts:1053-1055). | Animación de canalización: los dos brazos al frente al lanzar (dummies.ts:869-872); capucha, túnica y esferas flotando junto a las manos (estética, dummies.ts:949-954). | `spot`, `lost` (cuadra con la búsqueda de ángulo al perder visión), `hit`, `death`. | `suppress` (sus orbes son su ataque, no fuego de cobertura para aliados), `reload` (no recarga), `flank`, granadas, `advance`, `kill` (remata a distancia pero no hay gancho de muerte por tipo). |
| **warden** | Jefe híbrido: smash melee a 2,4 m (28 de daño, 1,6 s) y CADA 3,5 s una ráfaga en abanico de 5 esferas (waves.json `volleyEvery`; waves.ts:168 y 330-338, dispersiones ±0,22 rad). La ráfaga espera a tener ángulo libre de columnas (waves.ts:336). `needsLos=false` para el melee (waves.ts:144). | Barra de jefe siempre visible (`alwaysBar`, waves.ts:168). FASES de incursión: al 66 % y 33 % de vida anuncia fase y trae refuerzos al azar de guardian/gunner/drone/spider/caster/elite (raid.ts:571-582). HP 9000. | Ninguna de radio (ver propuesta final): si acaso gruñidos de `hit`/`death` sintetizados. | Todas: es un jefe que no forma escuadra ni coordina; darle líneas de «man down» o «flanking» rompe el rol. Las órdenes de la sala las puede dar un comandante, no él. |
| **guardian** | Cuerpo a cuerpo DETRÁS DE UN ESCUDO frontal: embiste inclinado con el escudo por delante (dummies.ts:848 y 744-747), 24 de daño (el melee más duro tras jefes), lento (1,5 m/s). El escudo es zona `shield`: las balas hacen solo el 8 % y sin críticos, y sus piernas reciben ×1,5 (main.ts:278; escudo en dummies.ts:482-488 y 564-573, «hay que rodearlo o darle en las piernas»). | Nada más: ni se cubre dinámicamente (el escudo siempre está delante) ni se retira. | `spot`, `hit`, `death`. Frases de empujón tipo «no vas a pasar» no existen en la lista; si se quiere, sería una situación nueva. | `suppress`/`reload` (no dispara NADA: su `ranged` no existe), `flank`, `grenade_out`, `advance`, `lost` (no busca ángulos: va siempre a ti). |
| **gunner** | Fusil en ráfagas: se para a 16 m y cada 2,2 s dispara una RÁFAGA DE 3 balas (waves.json `ranged.gunner`; waves.ts:159 `if (k.gun === "rifle" && rg) { this.bursts.push({ d, n: 3, ... }) }`, balas cada 0,13 s en waves.ts:291), 5 de daño por bala, 38 m/s. Con línea de visión (needsLos). | MIENTRAS dispara se mueve de lado, «para no ser un blanco fijo» (dummies.ts:1055, condición explícita para `gun === "rifle"`). Retroceso del arma al disparar (animación, dummies.ts:842-846). Cinta de munición (estética). | `spot`, `lost`, `suppress` (sí cuadra: ráfagas sostenidas es lo más parecido a fuego de cobertura que hay), `hit`, `death`, `man_down`. | `reload` (NO hay munición ni recarga en el código: sería puro sabor sin respaldo; si se quiere, solo como frase entre ráfagas, anotado aquí), `flank` (va recto y se cimbrea lateral, no flanquea), granadas, `advance`, `retreat`. |
| **sniper** | Francotirador: se para a 42 m y cada 4,2 s enciende un LÁSER ROJO que te sigue 1,2 s y remata con UNA bala rapidísima (110 m/s, 28 de daño) (waves.json `ranged.sniper`; waves.ts:163 → `aimAt` waves.ts:249-256 y disparo en 293-299). Sin visión ni enciende el láser (waves.ts:253) y si hay pared al disparar, cancela (waves.ts:299). | Se AGACHA al apuntar parado (dummies.ts:845 y 717-721). Es frágil (HP 240). En defensa, es «hunter»: va a por ti en vez de al núcleo (defense.ts:80 `HUNTERS`, main.ts:1130). | `spot`, `lost` (cuadra literal: sin línea de visión no actúa), `hit`, `death`, `kill` («Target down» le pega más que a nadie… si se añade el gancho de muerte). | `suppress` (tiro único lento, no cobertura), `reload` (los 4,2 s entre tiros NO son recarga), `flank`, granadas, `advance`. La situación `sniper` del plan («avisos del jugador con arma pesada») no cuadra para NINGÚN tipo: ningún enemigo reacciona al arma del jugador en el código. |
| **medic** | NO ATACA AL JUGADOR, CURA: cada 0,5 s lanza un haz verde al aliado más herido a menos de 11 m y le devuelve el 6 % de su vida máxima (waves.json `ranged.medic`; waves.ts:156 `if (kind === "medic") { this.healBeam(d); return; }` — sale ANTES de golpear; haz y curación en waves.ts:194-207; elección del objetivo `pickHealTarget` en enemyai.ts:23-31). Va hacia el jugador pero sin needsLos (waves.ts:144). | Se agacha y extiende el brazo al curar (dummies.ts:874-878). Pintado blanco/verde con botiquín. Sus 6 de «daño» de waves.json nunca se aplican al jugador. | `man_down` (su situación natural), `hit`, `death`, `spot`. Y haría falta una situación NUEVA tipo `healing` («Hang in there, patching you up») que es la que mejor cuadra con `healBeam`. | `suppress`, `reload`, `grenade_out`, `kill`, `taunt` de amenaza: nunca ataca. Cualquier frase de combate ofensivo cuadra mal. |
| **commander** | Cuerpo a cuerpo con puñetazo (case `default` + guiño propio: señala al frente de vez en cuando, dummies.ts:880-884). Sin `ranged` → melee de 20 de daño, 2,4 m/s, HP 1600. | AURA DE MANDO: cada frame, los aliados a menos de 10 m reciben `buffT` (waves.ts:287) que les da +25 % de velocidad (dummies.ts:1049) y +30 % de daño de ataque (dummies.ts:1058). Anillo naranja bajo él (waves.ts:166). Es el objetivo «eliminar» de la campaña (raid.ts:538). | Es el que MÁS soporta: `spot`, `lost`, `flank`/`advance`/`suppress`/`retreat` como ÓRDENES (cuadran temáticamente con la aura de mando, pero OJO: el código no emite órdenes reales, la aura es pasiva y de proximidad — las frases serían sabor, no reflejo de IA), `man_down`, `kill`, `taunt`, `hit`, `death`. | `reload`/`grenade_out` (no usa arma ni granadas: sus órdenes de recarga/granada no tendrían base). |
| **glitch** | Melee + TELETRANSPORTE: puñetazo (14 de daño, 3,0 m/s) y cada 2,2-3,8 s salta cerca del jugador (hasta 6 m hacia él y ±4 m lateral) quedándose INTOCABLE 0,35 s (dummies.ts:1084-1093; mientras salta las balas lo atraviesan sin daño, dummies.ts:1007). Parpadea invisible al azar y sus materiales ciclan colores de fallo (dummies.ts:1091-1092). | Tics en los brazos (animación, dummies.ts:886-889). En defensa también es «hunter» (defense.ts:80). | Prácticamente ninguna: solo `hit`/`death`, y muy procesadas. | Todo el repertorio de radio de escuadra: no es un soldado, es una «anomalía» (fallo de código); no coordina, no dispara, no cura. Darle «Flanking left» rompe el personaje (ver propuesta final). |

## Datos que faltan en el código para varias situaciones del plan

Estas situaciones de PLAN_VOCES.md no tienen comportamiento que las dispare para NINGÚN tipo (habría que añadir
ganchos o asumirlas como puro sabor):

- `grenade_out` — ningún enemigo lanza granadas (`grenades.ts` es del jugador).
- `grenade_in` — ningún enemigo detecta granadas del jugador.
- `reload` — los enemigos no tienen munición ni recarga (el gunner dispara ráfagas infinitas cada 2,2 s).
- `advance` («He's reloading, push!») — nadie reacciona a la recarga del jugador.
- `retreat` — no existe lógica de retirada o huida en ninguna IA.
- `kill` — no hay evento «este enemigo te ha matado» por tipo (se podría derivar de `PlayerHealth.hit`).
- `man_down` / `last` — no hay evento de baja aliada ni recuento «último en pie» (el dato existe: `Waves.living`,
  waves.ts:175, pero no se emite ningún aviso).
- `sniper` / `heavy` (avisos por arma del jugador) — ningún enemigo mira qué arma llevas.

## Propuesta: quién NO debería hablar por radio

1. **warden y boss (jefes): sin radio.** El warden es una fuerza de la naturaleza con fases y refuerzos
   (raid.ts:571-582); el `boss` ni siquiera pelea (es diana del campo de tiro). Un jefe que suelta «Man down!» por
   la radio de su propia escuadra rompe el rol. Solo gritos de dolor/muerte sintetizados (el plan ya prevé que el
   TTS va flojo en gritos: mejor ruido+formantes).
2. **glitch: sin voz de radio.** Es un «fallo de código» que se desfasa de la realidad (intocable 0,35 s, se vuelve
   invisible, cicla colores). Si necesita sonido de voz, que sea una voz corrompida por el mismo filtro de fallo
   (bitcrush fuerte + saltos), nunca frases de escuadra inteligibles.
3. **caster: el más dudoso, propuesta de silencio casi total.** Es un lanzador con túnica, capucha y esferas
   flotantes: el menos «soldado de radio» de los humanoides. Máximo `hit`/`death` con filtro distinto, o directamente
   mudo. Decisión del usuario.
4. **quieto y corto:** `small`, `large` y `sturdy` con 2-3 situaciones (gritos de carga, dolor y muerte); la radio
   «de verdad» (spot/lost/suppress/man_down/órdenes) para `gunner`, `sniper`, `medic` y sobre todo `commander`, que
   es el único cuyo rol de mando está en el código (aura de proximidad que potencia a los suyos).

Recuento: hablarían 10 de 14 (small, basic, large, sturdy, elite, guardian, gunner, sniper, medic, commander; con
set de radio completo solo gunner, sniper, medic y commander) y callarían 4 (boss, warden, glitch, caster).
