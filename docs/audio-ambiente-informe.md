# Ambiente sonoro por sitio y por sala

**Nadie lo ha oído: solo está medido.** Hace falta una escucha antes de darlo por bueno.

## Qué cambia en el juego
- 17 sitios con ambiente propio (10 temas, hall, mando, tiro, noche, ciudad, supervivencia, ascensor). Antes: un zumbido fijo por tema y nada fuera.
- Cambia según tamaño y tipo de sala, combate o sala despejada.
- **Los disparos y pasos ahora reverberan** según la sala. Los avisos suenan secos.
- Sucesos sueltos con posición (goteos, chispas, golpes...) y reacciones a explosiones, barreras, sala despejada y ascensor.
- El ambiente baja 12 dB con disparos y 18 con avisos (los sucesos, 34).
- El sonido de inyección ya obedece al volumen; antes lo ignoraba.
- Sin control propio: sigue el volumen general.

## Niveles (LUFS, volumen 1, sala en calma)

| Sitio | Antes | Después |
|---|---|---|
| datacore | −41 | −38 |
| foundry | −40 | −37 |
| labyrinth | −54 | −41 |
| arena | −51 | −38 |
| biolab | −52 | −39 |
| archive | −54 | −41 |
| reactor | −46 | −38 |
| skyline | −44 | −38 |
| nexus | −57 | −40 |
| citadel | −46 | −41,5 (calculado) |
| otros siete | sin sonido | −36 a −42 |

Ninguna cama satura.

## Margen sobre el ambiente (peor sitio, banda más floja)

| Sonido | dB |
|---|---|
| Fusil | 24 |
| Pistola silenciada | 15 |
| Botín, armadura, pitido, jefe, herido | 10 |
| Clic de menú (35 ms) | 3 |

Si un suceso a 5 m coincide con un aviso, el margen baja a 1–10 dB: **ahí un aviso puede quedar parcialmente tapado**.

| Otros | Antes | Después |
|---|---|---|
| Pico de disparo, ascensor (peor) | −4,0 dB | −1,4 dB |
| Volumen de disparo | — | +0,1 a +0,7 dB |
| Nodos de audio en el hall, tras 6 incursiones | 35 | 38 |
| Nodos en pausa | — | 27, ninguna fuente |
| CPU de audio | 0,1 % | 0,9 % |

## Verificado
- Partida real en navegador: hall, mando, tiro, noche, fundición con tres salas, explosión, pausa y salida, sin errores.
- `tsc` limpio y tests del ambiente y vecinos en verde.
- Reverberación calculada: 0,2 a 3,2 s.

## No visto en juego
- Cómo suena. Ascensor, ciudad y supervivencia solo se midieron aparte; ocho temas no se jugaron.
- La versión compilada se generó, pero no se ejecutó.

## Encontrado de paso
- La música al volumen por defecto (≈ −22 LUFS) suena más que los avisos (−30 a −42). No lo he tocado.
- Escopeta, francotirador y revólver ya saturaban algo a volumen 1.
- El zumbido de corrupción del ascensor (`synthsurf.ts`) sigue sin conectar.

Medir de nuevo: `tools/audio/`.
