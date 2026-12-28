# AGENTS.md: reglas de Proving Grounds

OpenCode lee este fichero al empezar. Donde choque con `CLAUDE.md` (más antiguo), manda este. El estado, las tareas y el modo de trabajar están en **`RELEVO.md`: léelo entero antes de tocar nada.**

Juego de disparos en primera persona con botín y armas por generador. TypeScript, Three.js r160, Vite, Vitest; Electron para PC y Capacitor para Android.

## Siempre
1. **Español de España, de tú**, claro y sin jerga. Los textos del juego, en español e inglés (`src/i18n.ts`, `src/i18n-menus.ts`).
2. **Lo que cuente el usuario de sus pruebas va delante de todo.** Si pide algo, se hace eso, no una versión parecida.
3. **Mira las capturas con tus ojos** a 1280×720 y 960×470 antes de dar nada por bueno. Si tu modelo no ve imágenes, no puedes cerrar cambios visuales: pásaselos a uno que sí. Tests verdes con un resultado feo es un fallo.
4. **Di lo que no has comprobado.** Los sonidos no los puede oír ningún modelo: se miden y se avisa.
5. Antes de cada commit: `npx tsc --noEmit -p .` limpio y los tests de lo tocado en verde. La suite entera, antes de cada versión.
6. Un commit por cambio, en español, con números de antes y después. `git add` con rutas concretas, **nunca `git add -A`**.
7. No cambies el valor esperado de un test sin avisar al usuario y explicar por qué. Nunca quites ni aflojes un test para que pase.
8. Mira `git log --all --grep=<palabra>` antes de empezar: mucho ya está hecho.

## Nunca
- **El repositorio es PÚBLICO.** Nada de rutas de equipos, correos, IP, claves, enlaces firmados, saldos ni gastos; tampoco enlaces de sesión en los commits.
- Empujar o unir a `main`, `sonnet/*`, `opus/*`, `astra/*` o `claude/*`; abrir PR; forzar subidas; publicar la release. Salvo que el usuario lo pida.
- Subir `raw/pack19_kermet/`, claves de firma ni fotos de terceros.
- Tocar `CREDITS.md`, `assets/weapons/CREDITS.md`, añadir dependencias o luces reales nuevas.
- Tocar lo que le gusta: balanceo al andar, respiración, dispersión de escopetas al apuntar, munición de reserva, posición del bullpup en cadera, altura de las miras, desmembramiento en píxeles, `REAL_PATHS_OFF`.
- Escribir historia, personajes, voces o registros: la historia la escribe el usuario.
- Gastar créditos o activar pagos (Tripo incluido) sin decir antes cuánto cuesta y tener su sí.
- Borrar en bloque, o borrar algo que no has creado tú sin mirarlo y preguntar.

## Trampas técnicas
- Nada de osciladores en el sonido (`tests/mezclas.test.ts`) ni bucles sin límite en `src/` (`tests/search.test.ts`).
- `Material.clone()` no copia `onBeforeCompile`.
- Un solo navegador a la vez, y no mientras corren tests. No edites `src/` durante una captura.
- Topes de triángulos: soldado 4.000 (de cerca, 8.000 los de Tripo), robot 3.500, objeto 3.000, equipamiento 3.000, jefe 6.000, arma corta 22.000, larga 32.000.
- Modelos propios: metros, +X al frente, +Y arriba, origen en el suelo, piezas móviles `mov_*`, sin luces ni cámaras. Los de fuera entran solo con `tools/importar-modelo.mjs` (guía `docs/TRIPO.md`).
