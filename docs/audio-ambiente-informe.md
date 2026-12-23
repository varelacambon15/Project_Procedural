# Ambiente sonoro por sitio y por sala

**Nadie lo ha oído: solo está medido.** Falta escucharlo.

## Qué cambia en el juego
- 17 sitios con ambiente propio (10 temas, hall, mando, tiro, noche, ciudad, supervivencia, ascensor). Antes: un zumbido por tema.
- Cambia con la sala y el combate.
- **Disparos y pasos ahora reverberan** según la sala; los avisos suenan secos.
- Sucesos sueltos con posición y reacciones a explosiones, barreras y ascensor.
- El ambiente baja 12 dB con disparos y 18 con avisos (los sucesos, 34).
- El sonido de inyección ya obedece al volumen.
- Sigue el volumen general, sin control propio.

## Niveles (LUFS, calma)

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
| citadel | −46 | −41,5 |
| otros siete | nada | −36 a −42 |

## Margen sobre el ambiente (peor sitio y banda)

| Sonido | dB |
|---|---|
| Fusil | 24 |
| Pistola silenciada | 15 |
| Avisos (botín, armadura, pitido, jefe, herido) | 10 |
| Clic de menú | 3 |

Si un suceso a 5 m coincide con un aviso, el margen baja, en las peores parejas, a 1–10 dB (estimado): **puede taparlo en parte**.

Pico de disparo en el ascensor (peor caso): −4,0 → −1,4 dB. Nodos de audio: 35 al entrar, 38 tras seis incursiones; en pausa, ninguna fuente viva. CPU: 0,9–1,2 % de un núcleo.

## Verificado
- En navegador: hall, mando, tiro, noche, fundición, biolab y nexus, sin errores. Después solo ajusté niveles.
- `tsc` limpio; tests del ambiente y vecinos en verde.

## No visto en juego
- Cómo suena.
- Ascensor, ciudad, supervivencia y otros siete temas: solo medidos aparte.
- La versión compilada se generó sin ejecutarla.

## Encontrado de paso
- La música por defecto (≈ −22 LUFS) suena más que los avisos (−30 a −42).
- Escopeta, francotirador y revólver ya saturaban algo a volumen 1.
- El zumbido de corrupción de `synthsurf.ts` sigue sin conectar.

Medidor: `tools/audio/`
