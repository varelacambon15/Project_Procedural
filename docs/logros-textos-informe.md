# Pantalla de logros: textos

Base `49e9068d`. Inventario: `node tools/logros-inventario.mjs`. Pantalla real: `achievementsHTML`/`card` (`ui/achscreen.ts:9-23`), abierta por `openAchievements` (`main.ts:941-945`). Catálogo `ACHS`: 20 logros (`achievements.ts:15-36`); `CATS` (`:9`), `GRADES` (`:39`). Barrido de `src/**` + `index.html` con dinámicos `ach.${}`/`ach.c.${}`/`ach.g.${}` citados.

| Texto | Claves | Antes | Después |
|---|---|---|---|
| Nombres por logro (`achscreen.ts:12`) | `ach.<id>` ×20, sin args | completa/usada | completa/usada |
| Descripciones (`achscreen.ts:12`) | `ach.<id>.d` ×20, args `{n,m,d}` (`{d}` en `far`, `{m}` en `arsenal`) | completa/usada | completa/usada |
| Categorías y grados (`achscreen.ts:11,22`) | `ach.c.combat/modes/career`; `ach.g.bronze/silver/gold` (6) | completa/usada | completa/usada |
| Cromo (`achscreen.ts:14,19-21`) | `ach.title/full/of{n}/claim{n,c}/none` (5) | completa/usada | completa/usada |
| Avisos (`main.ts:939,949`) | `ach.got{a,g}`/`gotMore{a,g,n}`/`paid{c}` (3) | completa/usada | completa/usada |
| Declarada | `ach.waiting{n}` (1) | declarada | declarada, sin retirar |

Universo: 55 claves, presentes ES+EN 55/55 en `i18n-menus.ts:15,135`. Falta de par 0, vacías 0, huecos descuadrados 0 (los huecos van suministrados en las citas de arriba, menos `waiting`), sin pantalla 0.

Heredado citado sin recontar: umbrales y valores del catálogo (`logros-completos`); el cromo `ui.back` (`achscreen.ts:19`); `ach.title` aquí es cabecera (también opción de la pausa en `pausa-textos`).

## Arreglos

Ninguno en diccionarios. `ach.waiting` no se retira: la fuerza `tests/logros.test.ts:18` en ambos idiomas y por código no se localizó consumidor en `achscreen.ts`, `start.ts`, el tramo de logros de `main.ts` ni `index.html`; su `{n}` queda sin suministro hasta que tenga pantalla. Declarada, no retirada.

## Peticiones

Dar pantalla a `ach.waiting` (por ejemplo, aviso de medallas pendientes) o retirarla junto con su exigencia en el test.

## Pruebas

**Pendiente al volver el shell** (caído en esta sesión; constancia en la respuesta del carril): inventario ejecutable y tests `logros`+`i18n` y `tsc` por correr. Por código: 55/55 presentes ES/EN, huecos emparejados, suministros citados arriba.

## No verificado

La pantalla de logros vista en juego.
