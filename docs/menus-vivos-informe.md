# Menús vivos — informe

Método: `node tools/menus-inventario.mjs` cruza `data-*` pintados (plantillas + `index.html`) contra `closest()` de cada manejador, y pantallas `.screen` contra quién las abre. Valores `data-act`/`slot-act`/`warn`/`dev` revisados a mano.

| Entrada/pantalla | Abre (cita) | Antes | Después |
|---|---|---|---|
| Principal/pausa | ramas `start.ts:198-206` | vivas | igual |
| Ajustes, controles, partidas | paneles `start.ts:83-85,206` | vivas | igual |
| Inventario | `main.ts:925-927` (Tab/I, terminal, armero) | viva | igual |
| Taller | terminal `main.ts:3347` | viva | igual |
| Tienda | terminal `main.ts:3341` | viva | igual |
| Contratos / logros | `main.ts:3344,1108` y pausa `877` | vivas | igual |
| Forja / mobiliario | `main.ts:3345,3337` | vivas | igual |
| Menús de modo, construcción, resumen (`#raidmenu`) | `main.ts:3346,2514,2013` | vivas | igual |
| Diálogo de texto | `main.ts:857,1207` | viva | igual |
| Modo Hack por sectores | rama `data-hack` `main.ts:2698` sin botón | **huérfano** | **Petición** |
| Variante inspect del taller | `bench.inspect` (`workshop.ts:200`) | **huérfana** | **Petición** |

Total: 10 pantallas alcanzables, **0 entradas pintadas muertas** y **0 pantallas huérfanas**. Duplicadas declaradas y vivas: idioma (menú y chips de ajustes), logros (pausa y contratos), venta en lote (dos botones, `shop.ts:163,271`), filtro de ranura del taller (visor y filas, `workshop.ts:237,645`) e inventario (tecla y terminales).

Arreglos por commit: `1a8a6bea` inventario reproducible. Ningún arreglo de código: no hay entrada pintada muerta que cablear.

Peticiones: (1) El modo Hack por sectores solo arranca por debug `__game.startHack` (`main.ts:3572`); su terminal abre la campaña, que según `main.ts:2651` lo sustituye: decidir si se retira el modo o se le da entrada propia sin desplazar la campaña. (2) La variante inspect del taller nunca se enciende: `bench.inspect` solo se pone a `false` (`main.ts:3347`); encenderla desde una entrada o retirar sus ramas (`workshop.ts:160-213`).

No verificado: menús navegados en juego, mando y táctil reales; verificación por inventario, tests y `tsc`.

Pruebas: `vitest` i18n+ajustes+tienda 27/27 y taller+inventario 21/21 (`--minWorkers=1 --maxWorkers=2`). `npx tsc --noEmit -p .` → 0. Script final: 0 pintadas muertas.
