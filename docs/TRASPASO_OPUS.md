# Traspaso a Opus 5.5 (01/12/2026)

Lee antes `CLAUDE.md`. Aquí va lo que no está allí. La memoria de la cuenta anterior no la verás: lo importante está copiado abajo.

## Ramas (todas locales en este PC; `push` y unir, solo preguntando)
| Carpeta | Rama | Estado |
|---|---|---|
| `C:\Github\Project_Procedural-ccr-9154dbc6-lqpjb5` | `opus/campana` | Principal: pack de armas, ProcNet por etapas, sala de mando, soldados, módulos 83, granada de tiempo 94, ragdoll y, desde el 01/12, opus/brazos. Falta unir armas-notas. |
| `C:\Github\PP-brazos` | `opus/brazos` | 16 commits propios: mano y agarres 88–92b, recarga de pistolas 91c, accesorios 77b. **El ejecutable de `release/` no los lleva.** |
| `C:\Github\PP-armas` | `opus/armas-notas` | 8 commits propios: doble mira 84, carcasas 85, cuerpos sin mira 86. |

`.delegaciones/` está ignorada por git: `pack_kermet/` (cortes, scripts, hojas, selección) solo existe en este PC.
Sin versionar a propósito (no meter en commits): `raw/pack19_kermet` (773 MB, modelos de origen), «Armas separadas/», «Armas simplificadas/», `assets/sonidos/voces/`, `raw/pack18_soldados_seg`, capturas sueltas. `.delegaciones/LISTA_PENDIENTES.md` tiene cambios del usuario.

## Reglas y decisiones cerradas
- Ningún arma sale entera: siempre mezcla de piezas. Lo que no se despiece o no encaje se omite y se lista. Armas duales fuera. Los créditos los lleva el usuario.
- Pistolas: unas apuntan con una mano y otras con dos. Mano: se mantiene la 68f con falanges. Animaciones de armas: poses clave simples; nada de recorridos remapeados (`REAL_PATHS_OFF` no se toca).
- No tocar balanceo, respiración ni dispersión de escopetas. Accesorios sin rarezas; módulo en todas las armas; selectores fijos.
- Todo modelo, de Blender en lo posible (faltan dron, torreta, pilón). Sin luces reales nuevas.
- Voces de enemigos por radio, siempre en inglés. IA del hall: holograma sobre plataforma que aparece al acercarte, voz calmada en inglés nativo.
- Prueba con partida nueva: las partidas son desechables, sin migraciones.
- Commits locales sí, encadenando etapas sin pedir confirmación. Push, unir ramas, dependencias y borrados masivos, preguntando.
- Claves: no leer ni escribir ninguna (`clave_*.txt`, `.env`, `opencode auth export`). Cuenta o proveedor nuevo: mensaje mínimo y confirmación del usuario en su panel antes de gastar. Saldo Go: 5 $ al mes. Z.ai principal agotado hasta 06/12; la de prueba caduca el 08/12. OpenCode se lanza con `</dev/null` o se cuelga.
- Mirar siempre las capturas a 960×470 y 1280×720 y decir lo que se ve mal.

## Cómo se hace
- **Servidor**: `npx vite --port 5206 --strictPort` (campaña) o 5208 (brazos). 5199 es de PP-armas.
- **Convertir armas del pack**: Blender `-b -P .delegaciones/pack_kermet/juega95.py -- ids` (cortes en `cortes95.json`, gira normales invertidas por pieza), después `node tools/build-assets.mjs x-k-` (admite filtros por comas; necesita Playwright en `NODE_PATH`: `%LOCALAPPDATA%/npm-cache/_npx/e41f203b7505f1fb/node_modules`).
- **Hojas**: `node .delegaciones/pack_kermet/hojas/hojak.mjs @ salida id1,id2` (servidor 5206; imprime enteras/total y las que nunca salen). Primera persona: `fp.mjs` de la misma carpeta. Otras herramientas de agarre en `%TEMP%/sonda` (hip, rec2, clr2; descritas en `PP-brazos/.delegaciones/encargos/92_restos_agarres.md`).
- **Tests**: por fichero. Los de armas (generator, handhold, grip) tardan 5–10 min; no lances dos tandas a la vez y, si paras una, mata sus procesos `node … vitest`, que se quedan vivos.
- **Ejecutable**: `npx vite build` y copiar `dist/` a `release/ProvingGrounds-pack95/resources/app/dist` (Electron 33.2.1 de la caché, ya montado). `hojas/exe.cjs` lo abre y saca captura.
- **Filtros de armas**: `src/weapons/generator.ts` → `RETIRED`, `BASE_OUT`, `PART_OUT`, `jointOk`, `shortMix`.

## Armas: dónde quedó
53 armas nuevas `x-k-*` (57 convertidas, 4 retiradas) y 33 antiguas despiezadas. 0 enteras en 9.163. Listas en `.delegaciones/pack_kermet/seleccion.md`.
Conocido y sin arreglar: varilla bajo el cañón (whisper-6 con morava-52), helvet-5 con frente de escopeta inclinado, en albion-m el raíl tapa al apuntar, kestrel-9 con alza muy grande al apuntar, mpk con cargador de 3.400 tri, cañón de sako. El bípode apoyado se cambió por código y no se ha vuelto a ver. Primera persona solo mirada en 9 armas y con los brazos de `opus/campana`.

## Bloques (en este orden)
1, 4, 5 y 6 en serie. 2 y 3 pueden ir en paralelo si van en worktrees distintos. Si la cuota no llega, lanzadores al final.

**1. Armas en mano** (Opus alto, grande). «En `opus/brazos`: revisa en primera persona (cadera, apuntando, recarga) una muestra de cada familia, incluidas las `x-k-*` cuando el usuario autorice unir `opus/campana`. Arregla agarres que falten, la muñeca derecha de Drover al recargar, recargas raras, los NaN de geometría vistos en PP-armas y la animación de lanzar granada. Poses simples. Pasan tsc, gripclear, arms, grip, gunplay, anim, vmfit.»

Mano de apoyo rota en `opus/campana` (visto por el usuario en albion-m): en cadera, 35 de 86 bases largas (17 subfusiles, 7 fusiles, 9 de precisión, 1 bullpup, 1 ametralladora) salen con la muñeca doblada ~77° y los dedos hacia abajo. Medido con `hojas/mano.mjs` (una semilla por base). En 8 de las antiguas miradas en `opus/brazos` no se ve ese doblez; pero x-subfusil-2 y x-ar70 salieron con una manga tapando la pantalla (`docs/capturas/pack95/mano_brazos.jpg`), causa sin mirar (puede ser un gesto a medias).

**2. IA de enemigos y voces** (Opus alto, grande). «Flanqueo, uso de cobertura y granadas según `PLAN_ENEMIGOS.md` y `PLAN_COMBATE_Y_CAMPANA.md`; avisos por radio en inglés con el banco del encargo 76 (`assets/sonidos/voces/`, `tools/voces`). Prueba con simulación y en partida nueva; mide el coste por fotograma.»

**3. Hall 79/80** (Opus medio, medio). «Encargos 79 y 80: mobiliario y rediseño, holograma de la IA con voz. Sin luces reales nuevas, dentro del presupuesto de triángulos.»

**4. Taller tandas 4 y 5 y accesorios 77a/77b** (Opus medio, medio). «Termina el taller y los accesorios de Blender; parte del 77b está en `opus/brazos`.»

**5. Lanzadores** (Opus medio, medio). «Hoy solo queda `a-launcher` y es de un bloque: despieza o sustituye para que cumpla la regla de mezclar piezas.»

**6. Miras 63, modo ascensor 81, miras fundidas y armaduras 22b** (Opus medio, medio). «Encargos 63, 81 y 22b; para las miras fundidas, partir de los commits 84–86 de `opus/armas-notas`.»

**7. Pulido** (Opus medio, pequeño). «Granada de tiempo: sonido sin escuchar, lente apenas visible, dron y robots dentro de la cúpula. Tirón de la primera muerte en móvil. Detalles de armas de arriba. Punto 16 de la lista de pendientes.»

**8. Unir ramas y release final** (Opus medio). «Pregunta antes de unir y antes de subir. Une brazos y armas-notas en campaña, tests por fichero, ejecutable y prueba completa.»

## Sin comprobar
- El ejecutable: arranca y llega al menú sin errores; no se ha jugado una partida con él.

## Tests (01/12, en `opus/campana`)
`tsc` limpio. Pasan: grip, workshop, workshopflow, pack7, pistols, kit, compat, handhold, polish22b.
Con permiso del usuario se actualizaron tres pruebas (01/12) y pasan: `pack6` no busca x-p6-mauser; `generator` admite cuerpos sin culata o sin empuñadura suelta (el usuario: «no todas tienen que tener culata»); pistolas y revólveres usan su margen propio. De `generator` se relanzó solo «armas largas despiezadas»; el resto ya pasaba.
Vitest también recorre las copias de `.claude/worktrees/`: añade `--exclude ".claude/**"` y tarda bastante menos.
