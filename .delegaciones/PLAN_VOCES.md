# Plan de voces (enemigos e IA del hall)

Decisiones del usuario (29/11/2026): voces SIEMPRE en inglés; soldados estilo radio de F.E.A.R., bastante distorsionadas;
voces Kokoro `am_onyx` (base) + `am_adam`, `bm_george`, `bm_lewis` (una por soldado). IA del hall: `af_heart`, calmada,
sin filtro (holograma sobre plataforma; ver memoria del director).

## Referencia (`Aportes propios/sound/human/talk/usa/`, 314 WAV del usuario)
SOLO inspiración: son de otro juego, **no se usan ni se copian en el nuestro**. Medido:
- Frases cortas: **0,7–1,9 s** (media ~1,3 s). Gritos de muerte ~0,9 s; de dolor ~1,9 s.
- Banda útil (90 % de energía): **~600–3.700 Hz** → nuestro filtro de radio debe centrarse ahí (lo actual de
  `tools/voces/radio.py` «medio» 450–2.800 es algo más estrecho; «fuerte» 600–2.400 más aún).
- Compresión moderada (factor de cresta ~5,5): voz alta y pareja, no saturación extrema → la «distorsión» va más por
  banda estrecha, saturación suave y ruido de radio que por destrozar la señal.
- Muchas variantes por situación (p. ej. 110 gritos de combate, 30 de muerte, 32 de dolor) → la variedad importa.

## Situaciones (adaptadas a nuestra IA; 3-6 variantes cada una por voz)
| Id | Cuándo | Ejemplos (originales nuestros) |
|---|---|---|
| `spot` | ve al jugador | "Contact! Two o'clock!" |
| `lost` | lo pierde | "Lost visual. Fan out." |
| `flank` | va a flanquear | "Flanking left, cover me!" |
| `suppress` | fuego de cobertura | "Suppressing fire!" |
| `advance` | avanza / jugador recarga | "He's reloading, push!" |
| `reload` | recarga | "Reloading!" |
| `grenade_out` | lanza granada | "Frag out!" |
| `grenade_in` | ve una granada del jugador | "Grenade! Move!" |
| `hit` | recibe daño (dolor) | gruñidos/"Agh, I'm hit!" |
| `death` | muere | grito corto (TTS flojo aquí: probar o sintetizar) |
| `man_down` | cae un compañero | "Man down!" |
| `retreat` | se retira / queda poco | "Fall back!" |
| `last` | último en pie | "I need backup, now!" |
| `kill` | mata al jugador / remate | "Target down." |
| `taunt` | ocioso en combate | "Come out, come out…" |
| `sniper` / `heavy` | avisos del jugador con arma pesada | "Sniper!" / "Watch the big gun!" |

**Regla del usuario (29/11): cada tipo solo dice frases coherentes con CÓMO ataca** (p. ej. uno cuerpo a cuerpo no
habla de cubrirse ni de recargar; un francotirador no grita «¡a por él!» al cargar). Antes de generar, sacar del código
(IA de `dummies.ts`) el estilo de ataque real de cada tipo (cuerpo a cuerpo, rifle, francotirador, escudo, invocador,
médico, comandante…) y asignar a cada uno solo las situaciones que le cuadren (tabla tipo → situaciones).

Reglas: una frase a la vez por escuadra, prioridades (granada > baja > contacto > resto), espera por situación,
filtro de radio en runtime (Web Audio: paso de banda ~600–3.700 Hz, saturación, bitcrush suave, ruido, chasquidos).
Gritos de muerte/dolor: Kokoro los hace mal; alternativas: sintetizar con ruido+formantes, o grabarlos el usuario.

## Reparto APROBADO (29/11/2026, sobre `.delegaciones/VOCES_TIPOS.md`)
- Radio completa: `gunner` (spot, lost, suppress, man_down), `sniper` (spot, lost, kill), `medic` (man_down + nueva
  `healing`), `commander` (spot, lost, órdenes advance/flank/suppress/retreat como sabor, man_down, kill, taunt).
- Voz corta (carga/dolor/muerte): `small`, `basic`, `large`, `sturdy` (grave), `elite` (+taunt), `guardian`.
- Sin radio: `warden`, `boss` (gruñidos), `glitch` (voz corrompida opcional), `caster` (mudo o casi).
- Sin comportamiento en el código: reload, grenade_out/in, advance, retreat. No se usan salvo como órdenes del
  comandante. Ganchos baratos a añadir en la IA: man_down, last (`Waves.living`), kill (`PlayerHealth.hit`).
