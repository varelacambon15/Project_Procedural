# E36 · HUD (rama `claude/e36-hud`, desde `sonnet/e36`)

El commit WIP se revisó entero y se queda: hacía lo que decía.

| Punto | Estado | Números |
|---|---|---|
| 1. Barras de vida | Hecho | Incursión con 39 enemigos, barrido de 360°: de 7 barras visibles, 6 eran de enemigos **tras una pared** → 0. Altura sobre la malla: condensador 1,05 → 0,11 m; dron 0,53 → 0,13; araña 0,34 → 0,12; el pilón y cuatro humanoides la tenían metida en la cabeza. A 50 m, 82 → 57 px, y desde 32 m sin nombre |
| 2. «dummy» de ProcNet | Venía hecho | `a02a7402` |
| 3. Número del escudo | Hecho (WIP) | Cifra azul encima de la de vida, solo si las piezas dan escudo |
| 4. Explosiones propias | Hecho | Solo dañaba «Carga inestable»: 6 de vida por bala a menos de 4 m → menos de 1,5 m |
| 5. Inventario que sube y baja | Hecho (WIP) | Al refrescar: desplazamiento 60 → 0 y salto de 14 px → 60 → 60 y 0 px |
| 6. Icono duplicado | **Sin reproducir**; causa posible cerrada | Tras un fallo de dibujo, el icono siguiente tenía 48.565 px pintados (dos piezas) → 21.531, igual que uno limpio |
| 7. Traducciones `gd.*` | Venía hecho | `e2a7319a` |

**Excepción documentada del punto 4.** No hay lanzacohetes. El único daño propio que queda es la contrapartida de «Carga inestable» a quemarropa, y la carta lo dice en ES y EN.

**Decisiones.** Una barra se oculta si una pared tapa a la vez la cabeza y el centro del enemigo (se comprueba cada 0,15 s). La mejora que enseña todas las barras sigue atravesando muros. Con el enemigo encima, la barra se queda en el borde superior.

**Tests.** `tsc` limpio. Nuevos: `e36-barras` (5) y `e36-explosiones` (3), más los tres del WIP e `i18n-equipo`. Ningún valor esperado cambiado.

**Verificado en el juego** (Chrome con SwiftShader, 960×470 y 1280×720): barras, cifra del escudo e inventario. **No visto:** el punto 6 en una partida normal, el modo táctil y nada con GPU real. Si el icono vuelve a salir doble, hace falta una captura.

**Encontrado y no tocado.** Con la física activada, `main.ts` envuelve `gun.explode` y pierde el radio: todas las explosiones del arma dañan a 2,2 m, aunque pidan 2,6-3,2. Arreglarlo cambia el equilibrio, así que lo decides tú.
