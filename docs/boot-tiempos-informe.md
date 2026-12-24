# Tiempos de arranque — informe (carril A, boot-tiempos)

## Medido

`tools/boot-tiempos.mjs` (nuevo, CDP puro, patrón de lanzamiento del robot de la otra rama): Chrome
del sistema por arranque en frío (perfil nuevo), vite propio en 5199 (comprobado libre, precalentado
de `main.ts` una vez por tanda), semilla 7, calidad baja, headless/SwiftShader. Sin `performance.mark`
en `src/game` (0 hits), los hitos se sondean desde fuera cada 200–500 ms: título = `#start` visible
con botón `[data-menu="new"]` enfocado; hall/incursión = `state=play` con `loading.active=false`
sostenido. Ruta real: clic en Nueva partida (`ui/start.ts:72`) y `startRaid()` expuesto
(`main.ts:2319,3572`). Datos en `docs/boot-tiempos-resultado.json`.

| ruta real, tramo | mediana* | rango | cita del tramo |
|---|---|---|---|
| proceso→HTML | 2,0 s | 0,8–3,2 s | `index.html:107` (módulo); vite spawn→listo 2,1 s una vez |
| HTML→título | 44,1 s | 33,0–55,2 s | `main.ts:3528-3529` (`openStart` al final del módulo; def. `1114-1117`) |
| título→hall | 44,1 s | 21,7–66,6 s | `main.ts:1131,1709-1714`; fases `1676-1703`; suelo `loading.ts:7,170` |
| hall→incursión | 56,7 s | 54,9–58,5 s | `main.ts:2319-2332`; `warmed` por clave `1673,1685-1688` |
| **total** | — | **135,0–158,9 s** | n=2 completos (+1 fallo CDP citado abajo) |

\*n=2: mediana = media de ambos. Camino B (anula `compileAsync` al ver el título, n=2): HTML→título
52,2–52,2 s, título→hall 56,8–69,3 s, hall→incursión 43,0–43,4 s, total 155,7–169,5 s.

## Dónde se va el tiempo

- **HTML→título (el mayor tramo estable)**: ejecución síncrona del módulo principal (imports,
  construcción de mundo/escena/sistemas) hasta `openStart()` (`main.ts:3529`); la cáscara de
  `index.html:46` no tiene botones hasta `ui/start.ts:73`. No es la compilación de arranque: el
  título se pinta antes y la carrera `compileScene` va con tope de 6 s (`main.ts:3552-3555`), tras
  lo cual recién aparecen `loop()`/`__game` (`3556,3570`). El camino B no lo acorta (52,2 s).
- **Transiciones**: fases declaradas `main.ts:1676-1703` — precarga GLB con caché de promesas
  (`enemymodels.ts:518-526,544`, sin duplicar red) y calentamiento de shaders con fotograma diminuto
  real (`1695-1701`), que compila al dibujar aunque `compileAsync` esté anulado; de ahí que B no
  ahorre en título→hall. En hall→incursión B sí baja ~13 s (43,2 vs 56,7): ahí `compileAsync` pesa.
  Suelo declarado por transición: 1200 ms (`loading.ts:7,39-40`) + 320 ms (`loading.ts:170`).
- **Varianza**: título→hall oscila 21,7–69,3 s: contención de CPU (SwiftShader/otros carriles),
  no un tramo fijo.

## Arreglos

Ninguno en `src/`: nada rompe lo declarado de forma medible (esperas mínimas con consumidor visual,
caché GLB, `warmed` por clave de shader, tope de 6 s declarado). Solo se corrigió mi herramienta
(espera del 9223 libre entre arranques).

## Bloqueos

Dos arranques sin target CDP en 40 s (real run 3 y B run 2 inicial), citados en el JSON, sin
reintentos en bucle; por eso n=2 por condición. El 5199 estaba libre en cada lanzamiento (solo
`TIME_WAIT` residuales); sin puertos ajenos tocados.

## No verificado

El arranque en frío en la máquina del usuario (GPU real, build, caché de navegador): esto es vite
dev + SwiftShader en calidad baja, con hitos por estado/DOM vía CDP (±0,5 s de sondeo), no visual.
