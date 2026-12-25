# fp-dedos: cómo envuelven los dedos los agarres (2026-12-20)

Rama `sonnet/fp-dedos` (desde `sonnet/fp-cortas`), worktree `[ruta local quitada]`. Sin push ni merge.

## Commits
- `37554083`: cherry-pick de `c9b374e1` (fp-largas). La mano de apoyo coge el guardamanos más atrás.
- `0b3c65ce`: **pulgar de apoyo sin «cuerno»**. Regla: con el apoyo bajo el guardamanos, el pulgar no puede subir por encima del lomo de la sección medida (`supportThumbTop` = `section.top − 1 cm`). El sesgo es `supportThumbBias`: 22 de coste por cada cm que suba. Antes no había límite; en bullpup-3 el pulgar L quedaba en [-0,15, 0,5, 0,3] y asomaba sobre el arma.
- `bc7bbb78`: **agarre en C de pistolas y revólveres**:
  - dirección de los dedos de apoyo `(0,9,-0,12,0,42)` → `WRAP_FINGERS (0,55,-0,65,0,5)`;
  - dorso `(-0,42,0,1,-0,9)` → `WRAP_BACK (-0,75,0,1,-0,6)`;
  - desplazamiento `y` −0,004 → −0,012.

  Antes, los dedos iban casi paralelos al cañón. No podían cerrarse sin entrar en la otra mano y quedaban como garra: falanges de revólver-14 L ≈[0,6, 0,42, 0,38]. Ahora se cierran bajo el guardamonte. También se quita un knob de depuración que se había colado en 0b3c65ce.

No se ha tocado la posición ni el encuadre del arma.

## Verificado (capturas)
Las capturas están en `puente\capturas\dedos\`. Las hojas `HOJA-01..04.png` comparan 32 armas (4 por clase) en columnas: referencia | R antes | R después | L antes | L después. También hay `pulgar-apoyo-antes-despues.png`, `agarre-C-antes-despues.png` y `agarre-C-ads-antes-despues.png`. Las he revisado arma por arma.
- Pistola, revólver con C-grip (pistol-1, pistol-2, revolver-14): ya no hay garra. Las yemas quedan bajo el guardamonte, más cerca de la referencia de Destiny/CoD. En ADS el antebrazo izquierdo entra desde abajo.
- Bullpup-3, rifle-7, bullpup-5, shotgun-9 L: desaparece el pulgar levantado; la mano abraza el guardamanos como en la referencia del AK.
- smg, lmg, sniper, shotgun 1/6/11: prácticamente iguales. Ninguna clase empeora.
- Tests: 16 ficheros, 108/108 en verde (arms, dedos, fistsgun, grip, grip89, grip90, grip_cortas, grip_support, grip_target, gripclear, gunplay, handhold, poses, pump_anim, vgrip_alcance, vmpose). `fistpose.test.ts` no existe en esta rama. tsc limpio.

## Pendiente / no visto en juego
- Pulgar derecho en pistolas: sigue estirado hacia delante sobre el armazón. Lo causa el sesgo de avance cuando `thumbSide` es −1.
- Mano del gatillo en armas largas (smg-2 R, rifle-7 R): parece una pala. El índice está recto fuera del gatillo a propósito.
- smg-2 L: un trozo del guante sigue asomando por encima del arma.
- Nota del 48V (los dedos desaparecen al disparar): no se ha reproducido; no se conoce la semilla. Las capturas son en reposo, no disparando.
- P7 (armas torcidas): ya se informó en fp-cortas.

Vite 5285 detenido. Pendiente de integrar.
