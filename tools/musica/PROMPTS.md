# Banda sonora: plan y etiquetas (02/12/2026)

El usuario quiere una banda sonora **muy variada**, que cambie según el modo de juego, el hall y la situación. Le gusta tanto la electrónica **luminosa y con energía** (referencias analizadas: tonalidades mayores, 80–170 BPM, sonido brillante y comprimido) como la **electrónica oscura y fría**.

## Reglas
- **Dos familias de sonido** que se alternan por modo:
  - **LUZ:** electrónica brillante y con energía, en tonalidad mayor.
  - **SOMBRA:** electrónica oscura e industrial, en tonalidad menor.
- **Capas compatibles:** dentro de cada «juego de capas» (exploración / alerta / combate de un mismo modo), todas las pistas comparten tempo y tonalidad, para poder cruzarlas sin cortes. Entre modos distintos se cambia con un fundido.
- **Sin nombres de juegos ni artistas en las etiquetas.** Las referencias se usan solo para describir el estilo; nunca se suben a un generador.
- **Generación:** etiquetas en inglés. Instrumental siempre. Pide 2–3 variantes de cada pista y quédate con la mejor.
- **Entrega:** WAV o MP3 en `tools/musica/entrada/`, con el código de la pista en el nombre (`H1_hall_base_a.mp3`…).

## Mapa de pistas

| Código | Dónde suena | Familia | Tempo / tonalidad | Duración |
|---|---|---|---|---|
| T1 | Pantalla de título y menús | SOMBRA | 90, re menor | 2:00 bucle |
| L1 | Pantalla de carga (entrar a la simulación) | SOMBRA | libre | 0:30 bucle |
| H1 | Hall: base | LUZ suave | 92, fa mayor | 2:30 bucle |
| H2 | Hall: capa armería | LUZ | 92, fa mayor | 2:30 bucle |
| H3 | Hall: capa junto a la sala de mando | SOMBRA suave | 92, fa mayor (modal) | 2:30 bucle |
| R1 | Campo de tiro | LUZ | 128, do mayor | 2:00 bucle |
| S1 | Sala de mando (elegir misión) | SOMBRA | 92, re menor | 2:00 bucle |
| I1–I3 | Incursión: exploración / alerta / combate | LUZ con tensión | 150, la menor | 2:30 bucle cada una |
| P1–P3 | Into the ProcNet: exploración / alerta / combate | SOMBRA | 140, re menor | 2:30 bucle cada una |
| P4 | ProcNet: nivel 5 (antes del jefe final) | SOMBRA épica | 140, re menor | 2:30 bucle |
| J1 | Jefe (fase 1) | SOMBRA épica | 160, re menor | 2:30 bucle |
| J2 | Jefe (fase 2) | SOMBRA épica, caótica | 160, re menor | 2:00 bucle |
| D1–D2 | Defensa / supervivencia: entre oleadas / oleada | LUZ con tensión | 172, sol menor | 2:00 bucle cada una |
| E1–E5 | Momentos: subir de nivel, victoria, derrota, legendaria, nivel completado | mixta | — | 0:05–0:15 |

Total: 22 pistas, de las cuales 17 son bucles.

## Etiquetas

### SOMBRA
- **T1 (título):** `instrumental, dark ambient electronic, cold digital atmosphere, slow evolving synth pads, deep sub bass, glitch textures, distant metallic echoes, mysterious, cinematic intro, 90 bpm, D minor, seamless loop`
- **L1 (carga):** `instrumental, short digital transition, rising synth swell, data stream glitches, cold sci-fi interface sounds, tension build, seamless loop`
- **S1 (sala de mando):** `instrumental, dark minimal electronic, tactical briefing mood, low pulsing bass, soft ticking percussion, cold FM synth arpeggio, focused, sci-fi command center, 92 bpm, D minor, seamless loop`
- **P1 (ProcNet, exploración):** `instrumental, dark industrial ambient, cyberpunk virtual world, tense low pulse, cold arpeggiated FM synth, eerie pads, glitchy digital noise, sparse percussion, 140 bpm, D minor, seamless loop`
- **P2 (ProcNet, alerta):** igual que P1 + `driving hi-hats, rising tension, ticking percussion, half-time drums`
- **P3 (ProcNet, combate):** `instrumental, aggressive industrial techno, cyberpunk, distorted FM bass, breakbeat drums, fast synth arpeggios, metallic hits, glitch stutters, high energy, 140 bpm, D minor, seamless loop`
- **P4 (ProcNet, nivel 5):** P3 + `epic, choir-like synth pads, ominous, final level`
- **J1 (jefe, fase 1):** `instrumental, epic dark industrial electronic, heavy distorted bass, pounding drums, menacing synth leads, choir-like pads, boss battle, 160 bpm, D minor, seamless loop`
- **J2 (jefe, fase 2):** J1 + `faster feel, more distorted, chaotic glitch breakdowns, climax`

### LUZ
- **H1 (hall, base):** `instrumental, bright chill electronic, warm synth pads, gentle plucked arpeggios, soft sidechained beat, optimistic, futuristic base, relaxed, 92 bpm, F major, seamless loop`
- **H2 (hall, armería):** H1 + `light metallic percussion, mechanical clicks, workshop groove`
- **H3 (hall, sala de mando):** H1 + `darker pads, subtle tension, low drone, mysterious undertone`
- **R1 (campo de tiro):** `instrumental, upbeat electronic, punchy drums, bright synth stabs, energetic training montage, clean bass, 128 bpm, C major, seamless loop`
- **I1 (incursión, exploración):** `instrumental, energetic electronic, bright but tense synth arpeggios, rolling bass, light percussion, sci-fi action game exploration, 150 bpm, A minor, seamless loop`
- **I2 (incursión, alerta):** I1 + `full drums, rising energy, urgent stabs`
- **I3 (incursión, combate):** `instrumental, fast action electronic, drum and bass drums, bright aggressive synth leads, heavy bass, adrenaline, shooter combat, 150 bpm, A minor, seamless loop`
- **D1 (defensa, entre oleadas):** `instrumental, tense electronic, preparing for battle, steady pulse, bright synth hits, countdown feel, 172 bpm half-time, G minor, seamless loop`
- **D2 (defensa, oleada):** `instrumental, high energy drum and bass, bright aggressive synths, heavy bass, relentless, wave defense, 172 bpm, G minor, seamless loop`

### Momentos (E1–E5)
- **E1 (subir de nivel):** `instrumental, short uplifting synth fanfare, bright FM arpeggio, digital sparkle, F major, 8 seconds`
- **E2 (victoria):** `instrumental, short triumphant electronic sting, synth brass, punchy drums, C major, 12 seconds`
- **E3 (derrota):** `instrumental, short somber electronic sting, descending detuned synth, glitch fade out, D minor, 10 seconds`
- **E4 (legendaria):** `instrumental, short magical electronic shimmer, rising sparkling synths, rare item reveal, 6 seconds`
- **E5 (nivel completado):** `instrumental, short heroic electronic sting, bright synth chords, data upload sound, 10 seconds`

## Orden recomendado (si la cuota no da para todo)
1. H1, I1–I3, J1 (lo que más se oye).
2. P1–P3, T1, R1.
3. El resto.
