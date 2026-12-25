Repositorio varelacambon15/Project_Procedural (GitHub). Escribe en español. Juego FPS «Proving Grounds» (Three.js + TypeScript + Vite, tests con Vitest). La versión estable es la rama sonnet/integra-20-12 (0.26.0).

Reglas: trabaja en ramas claude/<id> y haz push solo de ellas. Nada de merge ni push a sonnet/*, main ni otras ramas, ni PR a main. Un commit por cambio, con los números antes→después en el mensaje. En cada tarea: npx tsc --noEmit -p . con 0 errores y los tests que toques en verde (npx vitest run <ficheros>; la suite completa solo al final, excluyendo tests/effects.test.ts). No toques la primera persona (gun.ts en la posición del arma y las manos, arms.ts, anim.ts, vmfit.ts, hipframe.ts). Nunca subas raw/pack19_kermet/. Antes de empezar cada tarea mira git log --all --grep para no rehacer nada.

Hay ramas a medias de subagentes que se pararon por falta de RAM en el portátil. El último commit «WIP …» de cada una NO está verificado: revísalo, quédate con lo bueno y descarta lo demás.

Tareas, por prioridad:

1. claude/e35-armas-rotas (desde sonnet/e35). Arreglar armas rotas: AT-762, TSF-6845N (también su mira), Finch 57-A, EJR-155, 48V (solo el modelo), PC-10C («¿qué es eso de arriba?») y A7 Ironjaw («un palo»). Además, las bases sin empuñadura (noGrip) que diagnosticó E15 (git log --grep=E15). Encuentra cada arma por nombre recorriendo semillas con el generador de src/weapons/generator.ts. Explica la causa (pieza mal elegida, ancla, escala, pieza flotante…) y arréglala POR REGLA en src/weapons (assembler.ts, longgen.ts, pistolgen.ts), con un test que lo fije. sonnet/e35 tiene ya cambios WIP en esos ficheros y tests/e35armas.test.ts.

2. claude/e31-piezas (desde sonnet/e31). AK866 y armas con piezas mal integradas (huecos, solapes, escalas distintas entre cuerpo, guardamanos, cargador, culata y cañón). La rama ya tiene la herramienta de medida (65332c58) y una regla de grosor de piezas ajenas (cd38f09b). Termínalo: tabla de las peores bases antes→después en mm (escanea ≥300 armas) y test que lo fije.

3. claude/detalle-armas (desde sonnet/integra-20-12, cuando 1 y 2 estén). Más detalle en TODOS los modelos de arma procedurales (src/weapons/*mesh.ts, procparts.ts, loft.ts, acabado/textures): biseles, más segmentos en piezas curvas, ranuras, tornillos, estrías, juntas, cantos gastados; con presupuesto de triángulos por arma medido antes→después y sin pasar de ×2. Hazlo por familias (pistola, revólver, subfusil, fusil, escopeta, francotirador, ametralladora), un commit por familia.

4. claude/e36-hud (desde sonnet/e36). Terminar: barras de vida de enemigos lejanas o mal colocadas al aparecer; número del escudo en el HUD; las explosiones propias no deben dañar al jugador (salvo cohete a quemarropa, documéntalo); el inventario sube y baja solo; icono de arma duplicado en el HUD. Ya hechos en la rama: el «dummy» de ProcNet y las traducciones gd.*.

Verificación visual: si en tu entorno puedes renderizar con Chrome/Playwright (aunque sea SwiftShader), saca capturas antes/después del arma suelta (el banco de armas, src/bench, sirve) y descríbelas. Si no puedes, dilo claramente: el Claude local revisará con GPU.

Entrega por tarea: push de su rama e informe de ≤400 palabras en docs/<id>-informe.md (commits, números, tests; separa lo verificado de lo no visto en juego).
