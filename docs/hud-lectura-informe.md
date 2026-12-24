# HUD lectura — Carril C

Umbrales míos (antes de medir): secundario ≥12 px, solape 0 px², contraste ≥4,5:1 vs fondo del panel (si gradiente/3D, vs `--panel`). Método: `%TEMP%\opencode\kimi-c-hud-measure.mjs` por CDP; JSON y capturas en `%TEMP%\opencode\kimi-c-hud\`. Hall con `__game.resume()`; estrés inyectado (jefes, tarjeta real) medido en el mismo tick. Tamaños idénticos a 1280×720 y 960×470 (sin encogido responsivo en escritorio).

## Tabla

| Elemento | Tamaño antes→después | Solapes antes→después |
|---|---|---|
| Escudo 11→12, nivel arma 11→12, huecos 10/11→12, calor 10→12, unidad créditos 10→12 (vida 15, munición 52, nombre 12, créditos 13 quedan) | 15 textos <12 px → 0 (calor incluido) | Hall: 0→0 en ambos tamaños |
| Objetivo etiqueta/reto 11/10→12, pista 10/9→12, tensión 11→12, XP pequeño 11→12 (texto objetivo/estado 15, aviso 20, interacción 13 quedan) | Contraste mínimo 6,93:1, resto ≥9,2:1; nada <4,5, paleta intacta | Estrés: 1280 4 pares→0; 960 8 pares→0 |
| Súper cifra 10→12, equipo pequeño/tecla 11/9→12 |  | Prompt/tarjeta real (sonda): 3058→0 px² a 960 |

Pares a 960 antes (px²): súper-interacción 680, objetivo-estado 4158, objetivo-jefe 10120, objetivo-aviso 5720, objetivo-botín 5344, estado-jefe 4158, jefe-XP 270, aviso-botín 7582.

## Commits (todo `game.css`; `main.ts`: 0 líneas)

- `c9597bfd` C1: textos de 9–11 px a 12 px; pista con interlineado 1,3 y más ancha a ≤1100 px.
- `4965dbc5` C2: botín bajo el aviso; objetivo/estado bajo la 2ª barra de jefe y apilados; aviso a esquina inferior con jefe; XP bajo el jefe; interacción al 57 % a ≤520 px de alto y a la izquierda con tarjeta; tarjeta con jefe baja a 45 %/zoom 0,7.
- `953035c6` C3: combo jefe+estado+objetivo+tarjeta: tarjeta a la izquierda; XP y consejo esperan.

## Pruebas

`tsc` 0→0. Antes 36/36 (hud, e36-hud, hude08, bossbar, reticles); después 62/62 en 10 ficheros (+settings, ajustes, dedos, mapa, i18n), por fichero `--minWorkers=1 --maxWorkers=2`.

## Capturas, no verificado, peticiones

Leídas con read: hall final 1280/960 y estrés en ambos tamaños, sin solapes visibles. **No verificado:** móvil/táctil real (medido escritorio sin `touch`; reglas táctiles intactas) ni partida real completa. Cinta del radar (8 px) fuera del umbral: decorativa. Sin peticiones de `main.ts`. `#loot` no se usa en `src/` (ningún `$("loot")`): medido inyectado, queda tras la tarjeta. Bloqueos: ninguno; Chrome reacio se cerró por CDP y 5199/9223 pasaron a otro carril, intacto.
