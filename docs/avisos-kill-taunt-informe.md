# Avisos kill/taunt con emisor — informe

Medición: `tools/avisos-kill-taunt.ts 2000 1` (puro ejecutado; relevo y disparo por parseo citado). Banco existente, sin audio nuevo (`radio.ts:7`; 3 líneas por voz en `indice.json`).

| Invariante | Promete (cita) | Antes | Después |
|---|---|---:|---:|
| Emisores citados: kill puro, relevo y taunt | `squadai.ts` `killCallout`; `waves.ts:521`; `main.ts:1891`; `squad.ts` | 3/6 | 0/6 |
| Kill: habla el vivo con voz más cercano (2000 semillas) | `squadai.ts` `killCallout` | 2000/2000 | 0/2000 |
| Taunt: 1 por episodio escondido (2000 semillas) | `squadai.ts` `TAUNT_*`; `squad.ts:199-201` | 2000/2000 | 0/2000 |
| Mudos nunca hablan kill/taunt | `squad.ts` `MUTE` (warden, boss, glitch, caster) | 0/0 (sin emisores) | 0/3996 |
| Cue, man_down, lost, repliegue y spot intactos | `squad.ts`; `squadai.ts:211-219` | 0/8 | 0/8 |

## Emisores y guarda

- **Kill**: los textos del banco («Target down») son la baja del jugador. Ya había relevo Three en `waves.playerDown()` (`waves.ts:521`, disparado en `main.ts:1891`), pero la selección vivía inline y fuera de la escuadra. Ahora es pura: `killCallout` (`squadai.ts`) elige al hablante vivo más cercano y `waves.playerDown` la releva con el predicado `!MUTE.has(k)` (la misma guarda medida en `squad-avisos`, citada de su rama: en esta base llega en la unión). Humanoide vivo no jefe, como antes.
- **Taunt**: en `Squad.tick`, tras el «lost»: si nadie ve al jugador desde hace más de 6 s (`TAUNT_AFTER_SECONDS`), el miembro con voz, no supresor y a ≤30 m (`TAUNT_RADIUS`) del último sitio visto restriega una vez («You can't hide forever!»). Se rearme al volver a verlo y en `resetCombat`. Una por episodio, nunca un mudo.

## Peticiones renovadas (exactas)

- **Pose fina articular** de `telegrafos-rol` (`dummies.ts:1527`): citada sin recontar; sigue exigiendo revisión visual.
- El disparo del kill ya existe en `main.ts:1891`; solo falta oírlo en partida (abajo).

## No verificado

Avisos oídos en partida: el «kill» al morir el jugador y la chulería tras 6 s escondido, con la radio compitiendo con el resto de avisos.

Pruebas: `tsc --noEmit` 0; `avisos-kill-taunt` 7/7; `radio`+`squad`+`squadai` verdes (41 en total, secuencial).
