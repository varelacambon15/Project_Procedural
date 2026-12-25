# E02 — Arreglos pequeños de enemigos y HUD (rama `sonnet/e02-hud-enemigos`)

Notas del usuario en juego (19-12) — arregla cada una en su commit:
1. Al aparecer, se ven barras de vida de enemigos muy lejanos. Ver `Dummy.showAllBars` (<30 m, `src/game/dummies.ts` ~1869) y `engagedT`:
   que la barra solo salga si el enemigo está a ≤ 25 m Y con línea de visión, o si ya ha sido dañado/te ha detectado.
2. «Un enemigo de ProcNet se llama dummy… no deben compartir nombre con el campo de tiro». Da nombres propios a los enemigos de ProcNet/campaña
   (i18n `dummy.*` se queda solo para el campo de tiro). Nombres cortos de cibersoldado/dron, coherentes con su tipo, en es y en.
3. «No me sale la cantidad de escudo en números»: añade el número de escudo actual junto a la barra (como el de vida, si existe), sin rediseñar el HUD.
4. «Las explosiones te deberían poder dañar a ti mismo»: las explosiones de granadas y efectos explosivos del JUGADOR le dañan
   (reducido: 35 % del daño, sin poder matarlo de un golpe si tiene >50 % de vida; usa el `selfDamage` existente de gun.ts ~3525 como guía).
   Esto sí puede tocar gun.ts solo en esa función.
Al final: lista qué archivos tocaste por punto.
