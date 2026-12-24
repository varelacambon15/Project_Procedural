# Navegación coherente — Carril C

## Inventario antes (10 inconsistencias, 12 superficies)

1. Inventario: Tab/I, View y Volver cerraban directo, saltando soltar el arma cogida que sí hacen Esc/Ⓑ.
2. Tienda: Volver cerraba con la revelación en curso; cualquier tecla en revelación saltaba y además actuaba.
3. Diálogo: flechas/Tab/Espacio no navegaban el teclado en pantalla.
4. Escribiendo un nombre: flechas movían el foco de menús, Retroceso volvía y Q/E disparaban atajos.
5. Logros, contratos, mobiliario, forja y modos: sin pie común de ayudas (logros, ninguno).
6. Mobiliario/forja: pestañas solo por clic/Enter, sin Q/E ni LB/RB.
7. Mapa grande: Esc/Start pausaba en vez de cerrar el mapa.
8. Elección tras el guardián (hack): Esc/Ⓑ cerraban una pantalla obligatoria.
9. Pausa: Start reanudaba saltando el panel abierto.
10. Inventario: Enter/Espacio en un hueco `data-nav` no lo activaba; solo Ⓐ.

## Qué unifiqué

Esc/Retroceso/Ⓑ/View/Start y Volver hacen `back()` paso a paso en todo (excepción: la elección obligatoria del hack). Enter/Espacio = Ⓐ; flechas/cruceta mueven; Q/E = LB/RB pestañas (inventario, mobiliario, forja). Pie común nuevo en contratos, mobiliario, forja, modos y logros. El mapa se cierra antes de pausar. En texto mandan caret/Tab nativos (solo Esc vuelve). En el diálogo, flechas/Tab/Espacio mueven y activan su teclado. `main.ts`, commit aparte: 29 líneas tocadas.

## Tests: antes → después

Antes: `tsc` 0; 90/90 en 13 ficheros UI. Después: `tsc` 0; 133/133 en 18 (añadidos hack, campaign, forge, furnplace, logros). CDP con Chrome del sistema a 1280×720 y 960×470 (11 PNG en `%TEMP%\opencode\kimi-c-capturas\`): pie en las 5 pantallas; Q/E intercambian pestaña en mobiliario/forja; en Ajustes, Retroceso/flecha no salen del panel y el foco sigue en el nombre; la flecha mueve el foco en el diálogo.

## Órdenes exactas

`npx tsc --noEmit -p .` · `npx vitest run tests/<fichero> --minWorkers=1 --maxWorkers=2`, por fichero · dev en 5199 solo con PID propio, muerto al terminar.

## Peticiones

Campaña Q/E + LB/RB, pie de construcción en defensa y pista táctil del mapa: retirados por el límite de <30 líneas en `main.ts`; turno 2. Resumen de misión: solo teclado, sin cruceta/Ⓑ. Mapa en escritorio: sin botón DOM de cerrar (en móvil sí, `t-map`).

## No verificado

Mando físico y dedo en móvil real (solo simulación). Capturas comprobadas por DOM/foco, no en dispositivo real.
