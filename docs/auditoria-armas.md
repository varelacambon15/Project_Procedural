# Auditoría del inventario de armas (A1)

Generado por `tools/auditoria-inventario.mjs` (Node, sin dependencias). No editar a mano: regenerar con `node tools/auditoria-inventario.mjs`.

## Fuentes y método

- **Catálogo**: `assets/weapons/manifest.json` → campo `weapons`: **407 armas** con id único. Además el manifest trae `kit` (124 piezas de plataforma) e `iron` (13 juegos de miras de hierro): son accesorios, no armas, así que no tienen fila propia.
- **Triángulos**: el manifest trae `triangles` para todas las armas; se verifica contra el GLB (cabecera glTF 2.0, chunk JSON) de las **407**: suma de `accessor.count` de los accesores usados como índices por los primitivos, dividido entre 3 (un triángulo = 3 índices). Si difiere o el GLB no se puede leer, la fila marca «sin leer», la cifra del manifest no se usa y el id se lista en «Discrepancias» (ninguna cifra inventada).
- **Mecanismo**: campo `action` del manifest (acción real del modelo; 137 de 407 lo traen). Si el arma no lo marca, aparece «sin marca».
- **Aprobada**: campo `approved` del manifest (piezas con malla aprobada). Vacío = «vacía»; si el campo no existiera, «sin marca».
- **Recarga y familia de animación**: `src/data/anim.json` (parámetros por clase) replicando la mezcla de `src/game/anim.ts`. La clase que usa el juego es **spec.type** (gun.ts:961 → `anim.setClass(item.spec.type)`; anim.ts:185-187 → `animParams(type)`), así que familia = `type` del manifest; su `clase` (generator.ts:627,761) solo marca estadísticas, calibre, sonido y filtros (generator.ts:538-539, clase.ts:8-10). Excepciones puntuales en partida (gun.ts:1258-1280): basculante en escopetas de cañones abatibles, grapa en revólveres de acción simple y cargador en escopetas con caja — no se modelan en esta tabla.
- **Estado**: `excluded` y `quarantine` del manifest, para saber si el arma sigue viva en el catálogo.

## Resumen

- Armas: **407** · filas generadas: **407** · con `action`: 137 · excluidas: 40 · en cuarentena: 3.
- Por tipo: rifle 107 · smg 72 · pistol 63 · shotgun 47 · sniper 47 · revolver 30 · bullpup 16 · lmg 15 · accessory 8 · flamethrower 1 · launcher 1.
- Verificación de triángulos (manifest vs GLB releído, las 407): **407/407 coinciden**.

| id | tipo/clase | triángulos | mecanismo | aprobada | cómo recarga | animación | estado |
| --- | --- | --- | --- | --- | --- | --- | --- |
| a-compact | pistol | 2510 | sin marca | sí (magazine) | cargador + montar corredera | pistol |  |
| a-launcher | launcher | 5244 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | launcher |  |
| a-pistol | pistol | 2127 | sin marca | sí (magazine) | cargador + montar corredera | pistol |  |
| a-rifle | rifle | 5799 | sin marca | sí (magazine) | cargador + montar palanca de carga | rifle |  |
| a-shotgun | shotgun | 7631 | sin marca | vacía (ninguna pieza) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| a-smg | smg | 5214 | sin marca | sí (magazine) | cargador + montar palanca de carga | smg |  |
| a-sniper | sniper | 7852 | sin marca | sí (magazine) | cargador + montar palanca de carga | sniper |  |
| c-flamethrower | flamethrower | 3831 | sin marca | sí (scope, magazine, magazine) | cargador + montar palanca de carga | flamethrower | excluida |
| c-pistol-1 | pistol | 1977 | sin marca | sí (magazine) | cargador + montar corredera | pistol | excluida |
| c-pistol-2 | pistol | 2086 | sin marca | sí (magazine) | cargador + montar corredera | pistol | excluida |
| c-pistol-3 | pistol | 1978 | sin marca | sí (magazine) | cargador + montar corredera | pistol | excluida |
| c-pistol-4 | pistol | 2249 | sin marca | sí (magazine) | cargador + montar corredera | pistol | excluida |
| c-pistol-5 | pistol | 3267 | sin marca | sí (scope, magazine) | cargador + montar corredera | pistol | excluida |
| c-pistol-6 | pistol | 1489 | sin marca | sí (magazine) | cargador + montar corredera | pistol | excluida |
| c-rifle-1 | rifle | 3262 | sin marca | sí (scope, magazine) | cargador + montar palanca de carga | rifle | excluida |
| c-rifle-2 | rifle | 3013 | sin marca | sí (magazine, scope) | cargador + montar palanca de carga | rifle | excluida |
| c-rifle-3 | rifle | 3928 | sin marca | sí (magazine) | cargador + montar palanca de carga | rifle | excluida |
| c-rifle-4 | rifle | 3237 | sin marca | sí (scope, magazine) | cargador + montar palanca de carga | rifle | excluida |
| c-rifle-5 | rifle | 3757 | sin marca | sí (magazine, scope) | cargador + montar palanca de carga | rifle | excluida |
| c-rifle-6 | rifle | 1965 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | rifle | excluida |
| c-rifle-7 | rifle | 3650 | sin marca | sí (magazine, scope) | cargador + montar palanca de carga | rifle | excluida |
| c-shotgun-1 | shotgun | 1449 | sin marca | sí (magazine) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun | excluida |
| c-shotgun-2 | shotgun | 1935 | sin marca | vacía (ninguna pieza) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun | excluida |
| c-smg-1 | smg | 2159 | sin marca | sí (magazine, scope) | cargador + montar palanca de carga | smg | excluida |
| c-smg-10 | smg | 2213 | sin marca | sí (scope, magazine) | cargador + montar palanca de carga | smg | excluida |
| c-smg-2 | smg | 2699 | sin marca | sí (scope, magazine) | cargador + montar palanca de carga | smg | excluida |
| c-smg-3 | smg | 1911 | sin marca | sí (magazine) | cargador + montar palanca de carga | smg | excluida |
| c-smg-4 | smg | 2386 | sin marca | sí (magazine) | cargador + montar palanca de carga | smg | excluida |
| c-smg-5 | smg | 2836 | sin marca | sí (magazine, scope) | cargador + montar palanca de carga | smg | excluida |
| c-smg-6 | smg | 1790 | sin marca | sí (magazine, scope) | cargador + montar palanca de carga | smg | excluida |
| c-smg-7 | smg | 2069 | sin marca | sí (scope, magazine) | cargador + montar palanca de carga | smg | excluida |
| c-smg-8 | smg | 1747 | sin marca | sí (magazine, scope) | cargador + montar palanca de carga | smg | excluida |
| c-smg-9 | smg | 3378 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | smg | excluida |
| c-sniper-0 | sniper | 6039 | sin marca | sí (scope) | cargador + montar palanca de carga | sniper | excluida |
| c-sniper-1 | sniper | 3241 | sin marca | sí (magazine, scope) | cargador + montar palanca de carga | sniper | excluida |
| c-sniper-2 | sniper | 2130 | sin marca | sí (magazine, scope) | cargador + montar palanca de carga | sniper | excluida |
| x-ak12 | rifle | 13725 | sin marca | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | rifle |  |
| x-ar70 | rifle | 14983 | sin marca | sí (stock, front, grip, magazine, scope) | cargador + montar palanca de carga | rifle |  |
| x-arx-160 | rifle | 18665 | sin marca | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | rifle |  |
| x-fusil-1 | rifle | 15554 | sin marca | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | rifle |  |
| x-fusil-2 | rifle | 16004 | sin marca | sí (stock, front, front, grip, magazine, scope) | cargador + montar palanca de carga | rifle |  |
| x-fusil-3 | rifle | 15972 | sin marca | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | rifle |  |
| x-fusil-4 | rifle | 16269 | sin marca | sí (stock, front, grip, magazine, scope) | cargador + montar palanca de carga | rifle |  |
| x-fusil-5 | rifle | 11077 | sin marca | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | rifle |  |
| x-fusil-6 | rifle | 11376 | sin marca | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | rifle |  |
| x-fusil-7 | bullpup | 13075 | sin marca | sí (stock, front, grip, magazine, scope) | cargador + montar palanca de carga | bullpup |  |
| x-k-albion-m | sniper | 8785 | cerrojo | sí (stock, front, magazine) | cargador + montar palanca de carga | sniper |  |
| x-k-anvil-50 | sniper | 8347 | semiautomatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | sniper |  |
| x-k-apex-11 | pistol | 9286 | semiautomatica | sí (front, grip, magazine) | cargador + montar corredera | pistol |  |
| x-k-bastion-l | lmg | 19515 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | lmg |  |
| x-k-borgia-12 | shotgun | 13077 | bombeo | sí (stock, front) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| x-k-borgia-f | shotgun | 9855 | semiautomatica | sí (stock, front) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| x-k-cobb-500 | shotgun | 3023 | bombeo | sí (grip, front) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| x-k-colossus | sniper | 15354 | semiautomatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | sniper |  |
| x-k-desperado | revolver | 9078 | semiautomatica | sí (front, grip) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| x-k-drava-76 | sniper | 14469 | semiautomatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | sniper |  |
| x-k-falke-36 | rifle | 17635 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | rifle |  |
| x-k-halden-35 | pistol | 9005 | semiautomatica | sí (front, grip, magazine) | cargador + montar corredera | pistol |  |
| x-k-halden-45 | pistol | 10143 | semiautomatica | sí (front, grip, magazine) | cargador + montar corredera | pistol |  |
| x-k-halden-59 | pistol | 9253 | semiautomatica | sí (front, grip, magazine) | cargador + montar corredera | pistol |  |
| x-k-harrow-60 | lmg | 15172 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | lmg |  |
| x-k-helvet-5 | rifle | 15070 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | rifle |  |
| x-k-helvet-9 | smg | 11832 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | smg |  |
| x-k-hollow-24 | sniper | 12129 | cerrojo | sí (stock, front, magazine) | cargador + montar palanca de carga | sniper |  |
| x-k-judge-44 | revolver | 7418 | semiautomatica | sí (front, grip) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| x-k-karhu-62 | rifle | 15473 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | rifle |  |
| x-k-kestrel-9 | smg | 13254 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | smg |  |
| x-k-krone-21 | lmg | 20846 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | lmg |  |
| x-k-krone-45 | smg | 12786 | automatica | sí (stock, front, magazine) | cargador + montar palanca de carga | smg |  |
| x-k-krone-5f | smg | 15469 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | smg |  |
| x-k-krone-5k | smg | 15734 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | smg |  |
| x-k-krone-7 | smg | 11085 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | smg |  |
| x-k-krone-sg | sniper | 14670 | semiautomatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | sniper |  |
| x-k-laker-7 | rifle | 13745 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | rifle |  |
| x-k-laker-8k | rifle | 18532 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | rifle |  |
| x-k-lark-22 | pistol | 6540 | semiautomatica | sí (front, grip, magazine) | cargador + montar corredera | pistol |  |
| x-k-mauler-b | bullpup | 13913 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | bullpup |  |
| x-k-meridian | rifle | 11970 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | rifle |  |
| x-k-morava-52 | pistol | 6298 | semiautomatica | sí (front, grip, magazine) | cargador + montar corredera | pistol |  |
| x-k-morava-9 | pistol | 9097 | semiautomatica | sí (front, grip, magazine) | cargador + montar corredera | pistol |  |
| x-k-negev-b | bullpup (clase: smg) | 10019 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | bullpup |  |
| x-k-nordlys | sniper | 13512 | cerrojo | sí (stock, front, magazine) | cargador + montar palanca de carga | sniper |  |
| x-k-onyx-30 | pistol | 4482 | semiautomatica | sí (front, grip, magazine) | cargador + montar corredera | pistol |  |
| x-k-orsini-6 | revolver | 8951 | semiautomatica | sí (front, grip, magazine) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| x-k-pioneer-4 | rifle | 18904 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | rifle |  |
| x-k-pioneer-c | lmg | 18473 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | lmg |  |
| x-k-ranger-21 | sniper | 17707 | semiautomatica | sí (stock, front, magazine) | cargador + montar palanca de carga | sniper |  |
| x-k-sable-64 | smg | 11578 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | smg |  |
| x-k-shryke-b | lmg | 14135 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | lmg |  |
| x-k-sirocco-t | sniper | 15653 | semiautomatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | sniper |  |
| x-k-skarn-61 | smg | 8815 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | smg |  |
| x-k-tidal-12 | shotgun | 5530 | automatica | sí (stock, front, grip, magazine) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| x-k-titan-44 | pistol | 8567 | semiautomatica | sí (front, grip, magazine) | cargador + montar corredera | pistol |  |
| x-k-titan-50 | pistol | 6230 | semiautomatica | sí (front, grip) | cargador + montar corredera | pistol |  |
| x-k-tundra-7 | sniper | 13733 | cerrojo | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | sniper |  |
| x-k-valdern-12 | shotgun | 9768 | bombeo | sí (stock, front) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| x-k-valdern-s | shotgun | 6823 | bombeo | sí (stock, front) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| x-k-vectra-8 | rifle | 13428 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | rifle |  |
| x-k-volkov-30 | rifle | 18955 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | rifle |  |
| x-k-volkov-k | lmg | 18715 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | lmg |  |
| x-k-volkov-u | smg | 14399 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | smg |  |
| x-k-vorona-d | sniper | 12122 | semiautomatica | sí (stock, front, magazine) | cargador + montar palanca de carga | sniper |  |
| x-k-whisper-6 | pistol | 4926 | semiautomatica | sí (front, grip) | cargador + montar corredera | pistol |  |
| x-lev-12 | shotgun | 6917 | sin marca | sí (stock, front, grip, magazine, scope) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| x-lib-cu-maciza-a2 | rifle | 2097 | sin marca | sí (stock) | cargador + montar palanca de carga | rifle |  |
| x-lib-cu-maciza-recta | rifle | 1968 | sin marca | sí (stock) | cargador + montar palanca de carga | rifle |  |
| x-lib-cu-madera-clasica | rifle | 2742 | sin marca | sí (stock) | cargador + montar palanca de carga | rifle |  |
| x-lib-cu-madera-montecarlo | rifle | 2170 | sin marca | sí (stock) | cargador + montar palanca de carga | rifle |  |
| x-lib-cu-plegable-gruesa | rifle | 2032 | sin marca | sí (stock) | cargador + montar palanca de carga | rifle |  |
| x-lib-cu-plegable-hueco | rifle | 511 | sin marca | sí (stock) | cargador + montar palanca de carga | rifle |  |
| x-lib-cu-polimero-ajustable | rifle | 1850 | sin marca | sí (stock) | cargador + montar palanca de carga | rifle |  |
| x-lib-cu-polimero-carrillera | rifle | 2564 | sin marca | sí (stock) | cargador + montar palanca de carga | rifle |  |
| x-lib-em-ergonomica | rifle | 6188 | sin marca | sí (grip) | cargador + montar palanca de carga | rifle |  |
| x-lib-em-madera | rifle | 4152 | sin marca | sí (grip) | cargador + montar palanca de carga | rifle |  |
| x-lib-em-recta | rifle | 7408 | sin marca | sí (grip) | cargador + montar palanca de carga | rifle |  |
| x-lib-gm-madera-corto | rifle | 904 | sin marca | sí (front) | cargador + montar palanca de carga | rifle |  |
| x-lib-gm-madera-largo | rifle | 913 | sin marca | sí (front) | cargador + montar palanca de carga | rifle |  |
| x-lib-gm-madera-medio | rifle | 1036 | sin marca | sí (front) | cargador + montar palanca de carga | rifle |  |
| x-lib-gm-mlok-corto | rifle | 2515 | sin marca | sí (front) | cargador + montar palanca de carga | rifle |  |
| x-lib-gm-mlok-largo | rifle | 4254 | sin marca | sí (front) | cargador + montar palanca de carga | rifle |  |
| x-lib-gm-mlok-medio | rifle | 3433 | sin marca | sí (front) | cargador + montar palanca de carga | rifle |  |
| x-lib-gm-perforado-corto | rifle | 3662 | sin marca | sí (front) | cargador + montar palanca de carga | rifle |  |
| x-lib-gm-perforado-largo | rifle | 7699 | sin marca | sí (front) | cargador + montar palanca de carga | rifle |  |
| x-lib-gm-perforado-medio | rifle | 5714 | sin marca | sí (front) | cargador + montar palanca de carga | rifle |  |
| x-lib-gm-rieles-corto | rifle | 3494 | sin marca | sí (front) | cargador + montar palanca de carga | rifle |  |
| x-lib-gm-rieles-largo | rifle | 6070 | sin marca | sí (front) | cargador + montar palanca de carga | rifle |  |
| x-lib-gm-rieles-medio | rifle | 4766 | sin marca | sí (front) | cargador + montar palanca de carga | rifle |  |
| x-lib5-cu-kit-1 | rifle | 1103 | sin marca | sí (stock) | cargador + montar palanca de carga | rifle |  |
| x-lib5-cu-kit-2 | rifle | 788 | sin marca | sí (stock) | cargador + montar palanca de carga | rifle |  |
| x-lib5-cu-kit-3 | rifle | 1400 | sin marca | sí (stock) | cargador + montar palanca de carga | rifle |  |
| x-lib5-cu-kit-4 | rifle | 2540 | sin marca | sí (stock) | cargador + montar palanca de carga | rifle |  |
| x-lib5-ep-kit-1 | rifle | 1561 | sin marca | sí (grip) | cargador + montar palanca de carga | rifle |  |
| x-lib5-ep-kit-2 | rifle | 1293 | sin marca | sí (grip) | cargador + montar palanca de carga | rifle |  |
| x-lib5-ep-kit-3 | rifle | 1128 | sin marca | sí (grip) | cargador + montar palanca de carga | rifle |  |
| x-lib5-ep-kit-4 | rifle | 1333 | sin marca | sí (grip) | cargador + montar palanca de carga | rifle |  |
| x-lib5-gm-kit-1 | rifle | 9785 | sin marca | sí (front) | cargador + montar palanca de carga | rifle |  |
| x-lib5-gm-kit-2 | rifle | 7211 | sin marca | sí (front) | cargador + montar palanca de carga | rifle |  |
| x-lib5-gm-kit-3 | rifle | 7299 | sin marca | sí (front) | cargador + montar palanca de carga | rifle |  |
| x-lib5-gm-kit-4 | rifle | 2925 | sin marca | sí (front) | cargador + montar palanca de carga | rifle |  |
| x-lib5-gm-kit-5 | rifle | 4907 | sin marca | sí (front) | cargador + montar palanca de carga | rifle |  |
| x-mgp7 | smg | 13751 | sin marca | sí (stock, front, grip, magazine, scope) | cargador + montar palanca de carga | smg |  |
| x-mp9 | smg | 11311 | sin marca | sí (stock, front, front, grip, magazine, scope) | cargador + montar palanca de carga | smg |  |
| x-p2-dv-762 | sniper | 10449 | semiautomatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | sniper |  |
| x-p2-ls-556 | lmg | 14747 | automatica | sí (stock, front, grip, magazine, scope) | cargador + montar palanca de carga | lmg |  |
| x-p2-rb-454 | revolver | 8763 | revolver_doble | sí (front, grip, magazine, scope) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| x-p2-rd-556 | rifle | 13883 | automatica | sí (stock, front, grip, magazine, scope) | cargador + montar palanca de carga | rifle |  |
| x-p2-sg-226 | pistol | 6208 | semiautomatica | sí (front, grip, magazine, scope) | cargador + montar corredera | pistol |  |
| x-p2-sr-1216 | shotgun | 8476 | semiautomatica | sí (stock, front, grip, magazine, scope) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| x-p2-vk-45 | smg | 9709 | automatica | sí (stock, front, grip, magazine, scope) | cargador + montar palanca de carga | smg |  |
| x-p3-gl-18s | pistol | 7808 | semiautomatica | sí (front, grip, magazine, scope) | cargador + montar corredera | pistol |  |
| x-p3-m4a4 | rifle | 15580 | automatica | sí (stock, front, grip, magazine, scope) | cargador + montar palanca de carga | rifle |  |
| x-p3-rev-45lc | revolver | 10935 | revolver_simple | sí (front, grip, magazine) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| x-p3-toz-106 | shotgun | 8722 | cerrojo | sí (stock, front, grip, magazine) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| x-p4-apb | pistol | 5784 | automatica | sí (front, grip, magazine, scope) | cargador + montar corredera | pistol |  |
| x-p4-cp33 | pistol | 8988 | semiautomatica | sí (front, grip, magazine, scope) | cargador + montar corredera | pistol |  |
| x-p4-cz75 | pistol | 8178 | semiautomatica | sí (front, grip, magazine, scope) | cargador + montar corredera | pistol |  |
| x-p4-evo3 | smg | 13519 | automatica | sí (stock, front, grip, magazine, scope) | cargador + montar palanca de carga | smg |  |
| x-p4-g36c | rifle | 16012 | automatica | sí (stock, front, grip, magazine, scope) | cargador + montar palanca de carga | rifle |  |
| x-p4-hk45 | pistol | 5171 | semiautomatica | sí (front, grip, magazine, scope) | cargador + montar corredera | pistol |  |
| x-p4-jng90 | sniper | 12994 | cerrojo | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | sniper |  |
| x-p4-lvoa-c | rifle | 14242 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | rifle |  |
| x-p4-m2 | shotgun | 11088 | semiautomatica | sí (stock, front, grip, magazine) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| x-p4-m200 | sniper | 11870 | cerrojo | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | sniper |  |
| x-p4-m24 | sniper | 15406 | cerrojo | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | sniper |  |
| x-p4-m249 | lmg | 22172 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | lmg |  |
| x-p4-m82 | sniper | 13337 | semiautomatica | sí (stock, front, grip, magazine, scope) | cargador + montar palanca de carga | sniper |  |
| x-p4-m9 | pistol | 10180 | semiautomatica | sí (front, grip, magazine, scope) | cargador + montar corredera | pistol |  |
| x-p4-mk23 | pistol | 7872 | semiautomatica | sí (front, grip, magazine, scope) | cargador + montar corredera | pistol |  |
| x-p4-mosin | sniper | 13160 | cerrojo | sí (stock, front, scope) | cargador + montar palanca de carga | sniper |  |
| x-p4-nagant | revolver | 8293 | revolver_doble | sí (front, grip, magazine) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| x-p4-qb327 | shotgun | 10769 | semiautomatica | sí (front, grip, magazine) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| x-p4-smg-s | smg | 10914 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | smg |  |
| x-p4-sr25 | sniper | 17697 | semiautomatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | sniper |  |
| x-p4-ssg69 | sniper | 14122 | cerrojo | sí (stock, front, grip) | cargador + montar palanca de carga | sniper |  |
| x-p4-vector | smg | 13812 | automatica | sí (stock, front, grip, magazine, scope) | cargador + montar palanca de carga | smg |  |
| x-p4-welrod | pistol | 5879 | cerrojo | sí (front, grip, magazine, scope) | cargador + montar corredera | pistol |  |
| x-p5-duplet | sniper | 6396 | cerrojo | sí (stock, front) | cargador + montar palanca de carga | sniper |  |
| x-p5-esc1 | shotgun | 13467 | bombeo | sí (stock, front, grip) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| x-p5-lpm1 | rifle | 19300 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | rifle |  |
| x-p5-lpm4 | rifle | 16513 | automatica | sí (stock, front, grip, magazine, scope) | cargador + montar palanca de carga | rifle |  |
| x-p5-magnum | revolver | 9822 | revolver_simple | sí (front, grip, magazine) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| x-p5-mg338 | lmg | 16584 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | lmg |  |
| x-p5-mg4hk | lmg | 16603 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | lmg |  |
| x-p5-rpd | lmg | 12866 | automatica | sí (stock, front, magazine) | cargador + montar palanca de carga | lmg |  |
| x-p5-sr410 | shotgun | 10488 | revolver_doble | sí (stock, front, magazine) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| x-p5-vsv | sniper | 6723 | semiautomatica | sí (stock, front, magazine) | cargador + montar palanca de carga | sniper |  |
| x-p6-automag44 | pistol | 5967 | semiautomatica | sí (front, grip, magazine) | cargador + montar corredera | pistol |  |
| x-p6-fx05 | rifle | 12186 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | rifle |  |
| x-p6-gseries | smg | 14864 | semiautomatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | smg |  |
| x-p6-mauser | pistol | 7914 | semiautomatica | sí (front, grip, magazine) | cargador + montar corredera | pistol |  |
| x-p6-mp412rex | revolver | 6899 | revolver_doble | sí (front, grip, magazine) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| x-pistol-1 | pistol | 7269 | sin marca | sí (front, grip, magazine, scope) | cargador + montar corredera | pistol |  |
| x-pistol-2 | pistol | 6606 | sin marca | sí (front, grip, magazine) | cargador + montar corredera | pistol |  |
| x-pistol-3 | pistol | 5010 | sin marca | sí (front, grip, magazine, scope) | cargador + montar corredera | pistol |  |
| x-pistol-4 | pistol | 8544 | sin marca | sí (front, grip, magazine) | cargador + montar corredera | pistol |  |
| x-pistol-5 | pistol | 10851 | sin marca | sí (front, grip, magazine, scope) | cargador + montar corredera | pistol |  |
| x-pistol-6 | pistol | 6899 | sin marca | sí (front, grip, magazine) | cargador + montar corredera | pistol |  |
| x-rev-h | revolver | 5931 | sin marca | sí (front, grip, magazine, scope) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| x-shotgun-1 | shotgun | 6800 | sin marca | sí (stock, front, magazine) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| x-shotgun-2 | shotgun | 13099 | sin marca | sí (stock, front, grip, magazine) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| x-smg-w | smg | 6859 | sin marca | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | smg |  |
| x-smg45 | smg | 14542 | sin marca | sí (stock, front, grip, magazine, scope) | cargador + montar palanca de carga | smg |  |
| x-sniper-0 | sniper | 17101 | sin marca | sí (stock, front, grip, magazine, scope) | cargador + montar palanca de carga | sniper |  |
| x-sniper-1 | sniper | 17848 | sin marca | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | sniper |  |
| x-sniper-2 | sniper | 20665 | sin marca | sí (stock, front, grip, magazine, scope) | cargador + montar palanca de carga | sniper |  |
| x-subfusil-1 | smg | 18236 | sin marca | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | smg |  |
| x-subfusil-10 | smg | 11379 | sin marca | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | smg |  |
| x-subfusil-2 | smg | 13736 | sin marca | sí (stock, front, front, grip, magazine, scope) | cargador + montar palanca de carga | smg |  |
| x-subfusil-3 | smg | 13013 | sin marca | sí (stock, front, front, grip, magazine) | cargador + montar palanca de carga | smg |  |
| x-subfusil-4 | smg | 17858 | sin marca | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | smg |  |
| x-subfusil-5 | smg | 11916 | sin marca | sí (stock, front, grip, magazine, scope) | cargador + montar palanca de carga | smg |  |
| x-subfusil-6 | smg | 20056 | sin marca | sí (stock, front, front, grip, magazine, scope) | cargador + montar palanca de carga | smg |  |
| x-subfusil-7 | smg | 11414 | sin marca | sí (stock, front, grip, magazine, scope) | cargador + montar palanca de carga | smg |  |
| x-subfusil-8 | smg | 14428 | sin marca | sí (stock, front, grip, magazine, scope) | cargador + montar palanca de carga | smg |  |
| x-subfusil-9 | smg | 16704 | sin marca | sí (stock, front, grip, magazine, scope) | cargador + montar palanca de carga | smg |  |
| x-t-alce | revolver | 12000 | revolver_doble | sí (front, grip, magazine) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| x-t-armadillo | bullpup (clase: shotgun) | 20000 | semiautomatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | bullpup |  |
| x-t-avispa | smg | 18000 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | smg |  |
| x-t-azor | sniper | 20000 | semiautomatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | sniper |  |
| x-t-brisa | pistol | 12011 | semiautomatica | sí (front, grip, magazine) | cargador + montar corredera | pistol |  |
| x-t-buey | lmg | 20000 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | lmg |  |
| x-t-cierzo | pistol | 12012 | semiautomatica | sí (front, grip, magazine) | cargador + montar corredera | pistol |  |
| x-t-cigarra | bullpup | 20000 | automatica | sí (stock, front, magazine) | cargador + montar palanca de carga | bullpup |  |
| x-t-coyote | rifle | 19999 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | rifle |  |
| x-t-cuervo | smg | 17999 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | smg |  |
| x-t-erizo | shotgun | 17999 | bombeo | sí (stock, front, grip) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| x-t-garza | rifle | 20000 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | rifle |  |
| x-t-grillo | smg | 17999 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | smg |  |
| x-t-halcon | rifle | 19999 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | rifle |  |
| x-t-jabali | revolver | 11999 | revolver_doble | sí (front, grip, magazine) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| x-t-jabato | shotgun | 18000 | semiautomatica | sí (stock, front, grip, magazine) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| x-t-lince | rifle | 20000 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | rifle |  |
| x-t-linde | shotgun | 17999 | bombeo | sí (stock, front, grip) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| x-t-liron | bullpup (clase: sniper) | 19999 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | bullpup |  |
| x-t-marta | smg | 18000 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | smg |  |
| x-t-mirlo | smg | 17999 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | smg |  |
| x-t-morsa | bullpup | 19999 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | bullpup |  |
| x-t-nutria | smg | 18000 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | smg |  |
| x-t-solano | pistol | 12012 | semiautomatica | sí (front, grip, magazine) | cargador + montar corredera | pistol |  |
| x-t-tejon | revolver | 12000 | revolver_doble | sí (front, grip, magazine) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| x-t-topo | shotgun | 18000 | bombeo | sí (front, grip) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| x-t-toro | lmg | 19999 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | lmg |  |
| x-t-uro | revolver | 11999 | revolver_doble | sí (front, grip, magazine) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| x-t-vencejo | revolver | 11999 | revolver_doble | sí (front, grip, magazine) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| x-t-vison | bullpup (clase: smg) | 20000 | automatica | sí (stock, front, grip, magazine) | cargador + montar palanca de carga | bullpup |  |
| x-t-zorro | shotgun | 17999 | bombeo | sí (stock, front, grip) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| x-tar-21 | bullpup | 12365 | sin marca | sí (stock, front, grip, magazine, scope) | cargador + montar palanca de carga | bullpup |  |
| x-zc57 | pistol | 7302 | sin marca | sí (front, grip, magazine, scope) | cargador + montar corredera | pistol |  |
| m-deagle | pistol | 3382 | sin marca | vacía (ninguna pieza) | cargador + montar corredera | pistol |  |
| m-m1911 | pistol | 6522 | sin marca | vacía (ninguna pieza) | cargador + montar corredera | pistol |  |
| m-m1911t | pistol | 4029 | sin marca | vacía (ninguna pieza) | cargador + montar corredera | pistol |  |
| m-m4a1 | rifle | 11107 | sin marca | sí (magazine) | cargador + montar palanca de carga | rifle |  |
| m-mp5 | smg | 5161 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | smg |  |
| m-mp7 | smg | 7427 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | smg |  |
| m-revolver | revolver | 1842 | sin marca | vacía (ninguna pieza) | tambor (fases: tilt/open/eject/load/close/settle) | revolver | excluida |
| m-revolver-l | revolver | 1777 | sin marca | vacía (ninguna pieza) | tambor (fases: tilt/open/eject/load/close/settle) | revolver | excluida |
| u-fusil-a | rifle | 10466 | sin marca | sí (stock, front, grip, magazine, scope) | cargador + montar palanca de carga | rifle |  |
| w-aa12 | shotgun | 10071 | sin marca | sí (stock, grip, front, magazine) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| w-ak47 | rifle | 10847 | sin marca | sí (stock, grip, front, magazine) | cargador + montar palanca de carga | rifle |  |
| w-barrett | sniper | 10490 | sin marca | sí (stock, grip, front, magazine) | cargador + montar palanca de carga | sniper |  |
| w-deagle | pistol | 2952 | sin marca | sí (magazine) | cargador + montar corredera | pistol |  |
| w-f2000 | bullpup | 3875 | sin marca | sí (magazine) | cargador + montar palanca de carga | bullpup |  |
| w-famas | bullpup | 5411 | sin marca | sí (magazine) | cargador + montar palanca de carga | bullpup |  |
| w-g36 | rifle | 8378 | sin marca | sí (stock, grip, front, magazine) | cargador + montar palanca de carga | rifle |  |
| w-garand | rifle | 2462 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | rifle | cuarentena |
| w-glock17 | pistol | 1591 | sin marca | sí (magazine) | cargador + montar corredera | pistol |  |
| w-l115 | sniper | 6304 | sin marca | sí (stock, grip, front, magazine) | cargador + montar palanca de carga | sniper |  |
| w-luger | pistol | 2615 | sin marca | sí (magazine) | cargador + montar corredera | pistol |  |
| w-m16a4 | rifle | 11111 | sin marca | sí (stock, grip, front, magazine) | cargador + montar palanca de carga | rifle |  |
| w-m1911 | pistol | 2391 | sin marca | sí (magazine) | cargador + montar corredera | pistol |  |
| w-m249 | lmg | 10714 | sin marca | sí (stock, grip, front, magazine) | cargador + montar palanca de carga | lmg |  |
| w-m60 | lmg | 6368 | sin marca | sí (stock, grip, front, magazine) | cargador + montar palanca de carga | lmg |  |
| w-mp5k | smg | 6384 | sin marca | sí (magazine) | cargador + montar palanca de carga | smg |  |
| w-p90 | smg | 2847 | sin marca | sí (magazine) | cargador + montar palanca de carga | smg |  |
| w-ppsh | smg | 3319 | sin marca | sí (magazine) | cargador + montar palanca de carga | smg |  |
| w-revolver | revolver | 2748 | sin marca | vacía (ninguna pieza) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| w-sawedoff | shotgun | 1670 | sin marca | vacía (ninguna pieza) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| w-scarh | rifle | 7678 | sin marca | sí (stock, grip, front, magazine) | cargador + montar palanca de carga | rifle |  |
| w-spas12 | shotgun | 5389 | sin marca | vacía (ninguna pieza) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| w-sten | smg | 5004 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | smg | cuarentena |
| w-usp45 | pistol | 1861 | sin marca | sí (magazine) | cargador + montar corredera | pistol |  |
| w-uzi | smg | 5655 | sin marca | sí (stock, grip, front, magazine) | cargador + montar palanca de carga | smg |  |
| w-vector | smg | 6001 | sin marca | sí (stock, grip, front, magazine) | cargador + montar palanca de carga | smg |  |
| w-vss | sniper | 5864 | sin marca | sí (magazine) | cargador + montar palanca de carga | sniper | cuarentena |
| w-xm8 | rifle | 13059 | sin marca | sí (stock, grip, front, magazine) | cargador + montar palanca de carga | rifle |  |
| p-machine-gun-1 | rifle | 5253 | sin marca | sí (stock, grip, front) | cargador + montar palanca de carga | rifle |  |
| p-machine-gun-2 | rifle | 4733 | sin marca | sí (stock, grip, front) | cargador + montar palanca de carga | rifle |  |
| p-machine-gun-3 | rifle | 6858 | sin marca | sí (stock, grip, front) | cargador + montar palanca de carga | rifle |  |
| p-machine-gun-4 | rifle | 6353 | sin marca | sí (stock, grip, front) | cargador + montar palanca de carga | rifle |  |
| p-machine-gun-5 | rifle | 6073 | sin marca | sí (stock, grip, front) | cargador + montar palanca de carga | rifle |  |
| p-machine-gun-6 | rifle | 6808 | sin marca | sí (stock, grip, front) | cargador + montar palanca de carga | rifle |  |
| p-machine-gun-7 | rifle | 5726 | sin marca | sí (stock, grip, front) | cargador + montar palanca de carga | rifle |  |
| p-pistol-1 | pistol | 3280 | sin marca | vacía (ninguna pieza) | cargador + montar corredera | pistol |  |
| p-pistol-2 | pistol | 4881 | sin marca | vacía (ninguna pieza) | cargador + montar corredera | pistol |  |
| p-pistol-3 | pistol | 1779 | sin marca | vacía (ninguna pieza) | cargador + montar corredera | pistol |  |
| p-rifle-1 | sniper | 3267 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | sniper |  |
| p-rifle-2 | sniper | 4050 | sin marca | sí (stock, grip, front) | cargador + montar palanca de carga | sniper |  |
| p-rifle-3 | sniper | 3723 | sin marca | sí (stock, grip, front) | cargador + montar palanca de carga | sniper |  |
| p-shotgun-1 | shotgun | 2676 | sin marca | sí (stock, grip, front) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| p-shotgun-2 | shotgun | 3230 | sin marca | vacía (ninguna pieza) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| p-shotgun-3 | shotgun | 4319 | sin marca | sí (stock, grip, front) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| p-submachine-gun-1 | smg | 4019 | sin marca | sí (stock, grip, front) | cargador + montar palanca de carga | smg |  |
| p-submachine-gun-2 | smg | 5052 | sin marca | sí (stock, grip, front) | cargador + montar palanca de carga | smg |  |
| p-submachine-gun-3 | smg | 2963 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | smg |  |
| p-submachine-gun-4 | smg | 6393 | sin marca | sí (stock, grip, front) | cargador + montar palanca de carga | smg |  |
| p-submachine-gun-5 | smg | 6140 | sin marca | sí (stock, grip, front) | cargador + montar palanca de carga | smg |  |
| u-bullpup-b | bullpup | 7672 | sin marca | sí (magazine, scope) | cargador + montar palanca de carga | bullpup |  |
| q-acc-scope-1 | accessory | 1084 | sin marca | sí (scope) | cargador + montar palanca de carga | accessory |  |
| q-acc-scope-2 | accessory | 1388 | sin marca | sí (scope) | cargador + montar palanca de carga | accessory |  |
| q-acc-scope-3 | accessory | 1060 | sin marca | sí (scope) | cargador + montar palanca de carga | accessory |  |
| q-acc-silencer-1 | accessory | 496 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | accessory |  |
| q-acc-silencer-2 | accessory | 1203 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | accessory |  |
| q-acc-silencer-3 | accessory | 1836 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | accessory |  |
| q-acc-silencer-long | accessory | 494 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | accessory |  |
| q-acc-silencer-short | accessory | 553 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | accessory |  |
| q-assaultrifle-1 | rifle | 4035 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | rifle | excluida |
| q-assaultrifle-2 | rifle | 4266 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | rifle |  |
| q-assaultrifle-3 | rifle | 3961 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | rifle |  |
| q-assaultrifle-4 | rifle | 4236 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | rifle |  |
| q-assaultrifle-5 | rifle | 4295 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | rifle |  |
| q-assaultrifle2-1 | rifle | 5319 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | rifle |  |
| q-assaultrifle2-2 | rifle | 3931 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | rifle |  |
| q-assaultrifle2-3 | rifle | 3642 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | rifle |  |
| q-assaultrifle2-4 | rifle | 3143 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | rifle |  |
| q-bullpup-1 | bullpup | 5726 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | bullpup | excluida |
| q-bullpup-2 | bullpup | 5685 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | bullpup | excluida |
| q-bullpup-3 | bullpup | 5560 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | bullpup | excluida |
| q-pistol-1 | pistol | 2473 | sin marca | sí (slide, barrel, frame) | cargador + montar corredera | pistol |  |
| q-pistol-2 | pistol | 2599 | sin marca | sí (slide, barrel, frame) | cargador + montar corredera | pistol |  |
| q-pistol-3 | pistol | 3358 | sin marca | sí (slide, barrel, frame) | cargador + montar corredera | pistol |  |
| q-pistol-4 | pistol | 2844 | sin marca | sí (slide, barrel, frame) | cargador + montar corredera | pistol |  |
| q-pistol-5 | pistol | 2440 | sin marca | sí (slide, barrel, frame) | cargador + montar corredera | pistol |  |
| q-pistol-6 | pistol | 3782 | sin marca | sí (slide, barrel, frame) | cargador + montar corredera | pistol | excluida |
| q-revolver-1 | revolver | 3144 | sin marca | vacía (ninguna pieza) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| q-revolver-2 | revolver | 3460 | sin marca | vacía (ninguna pieza) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| q-revolver-3 | revolver | 3708 | sin marca | vacía (ninguna pieza) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| q-revolver-4 | revolver | 3075 | sin marca | vacía (ninguna pieza) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| q-revolver-5 | revolver | 3068 | sin marca | vacía (ninguna pieza) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| q-shotgun-1 | shotgun | 3459 | sin marca | vacía (ninguna pieza) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| q-shotgun-2 | shotgun | 2640 | sin marca | vacía (ninguna pieza) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| q-shotgun-3 | shotgun | 3222 | sin marca | vacía (ninguna pieza) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| q-shotgun-4 | shotgun | 2312 | sin marca | vacía (ninguna pieza) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| q-shotgun-sawedoff | shotgun | 3080 | sin marca | vacía (ninguna pieza) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun | excluida |
| q-shotgun-shortstock | shotgun | 4538 | sin marca | vacía (ninguna pieza) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun | excluida |
| q-sniperrifle-1 | sniper | 2920 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | sniper |  |
| q-sniperrifle-2 | sniper | 3643 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | sniper |  |
| q-sniperrifle-3 | sniper | 3990 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | sniper |  |
| q-sniperrifle-4 | sniper | 3118 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | sniper |  |
| q-sniperrifle-5 | sniper | 4153 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | sniper |  |
| q-sniperrifle-6 | sniper | 2952 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | sniper |  |
| q-submachinegun-1 | smg | 3106 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | smg | excluida |
| q-submachinegun-2 | smg | 3027 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | smg |  |
| q-submachinegun-3 | smg | 3500 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | smg |  |
| q-submachinegun-4 | smg | 2502 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | smg | excluida |
| q-submachinegun-5 | smg | 3909 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | smg |  |
| v-boltaction-rifles-a-long | sniper | 3633 | sin marca | sí (stock, stock, grip, front, front, front) | cargador + montar palanca de carga | sniper |  |
| v-boltaction-rifles-a-medium | sniper | 3460 | sin marca | sí (stock, stock, grip, front, front, front, front) | cargador + montar palanca de carga | sniper |  |
| v-boltaction-rifles-a-short | rifle | 3137 | sin marca | sí (stock, stock, grip, front, front, front, front) | cargador + montar palanca de carga | rifle |  |
| v-boltaction-rifles-b-long | sniper | 3396 | sin marca | sí (stock, grip, grip, grip, front, front) | cargador + montar palanca de carga | sniper |  |
| v-boltaction-rifles-b-medium | sniper | 2728 | sin marca | sí (stock, grip, front, front, front) | cargador + montar palanca de carga | sniper |  |
| v-boltaction-rifles-b-short | rifle | 2439 | sin marca | sí (stock, grip, front, front, front) | cargador + montar palanca de carga | rifle |  |
| v-carabine-shotgun-long | shotgun | 3311 | sin marca | sí (stock, stock, grip, grip, front, front, front) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| v-carabine-shotgun-short | shotgun | 3292 | sin marca | sí (stock, stock, grip, grip, front, front, front) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| v-hunter-shotgun-complete | shotgun | 3287 | sin marca | vacía (ninguna pieza) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| v-hunter-shotgun-mini | shotgun | 3213 | sin marca | vacía (ninguna pieza) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| v-hunter-shotgun-sawoff | shotgun | 2854 | sin marca | vacía (ninguna pieza) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| v-lever-rifles-long | rifle | 2938 | sin marca | sí (stock, stock, grip, grip, front, front, front) | cargador + montar palanca de carga | rifle |  |
| v-lever-rifles-medium | rifle | 2864 | sin marca | sí (stock, stock, grip, grip, front, front, front) | cargador + montar palanca de carga | rifle |  |
| v-lever-rifles-short | rifle | 2987 | sin marca | sí (stock, stock, grip, grip, front, front, front) | cargador + montar palanca de carga | rifle |  |
| v-lever-shotgun | shotgun | 2307 | sin marca | vacía (ninguna pieza) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| v-m3gg | smg | 2494 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | smg |  |
| v-m3gg-drum | smg | 2555 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | smg |  |
| v-msr-c96-long | pistol | 1485 | sin marca | vacía (ninguna pieza) | cargador + montar corredera | pistol |  |
| v-msr-c96-medium | pistol | 1541 | sin marca | vacía (ninguna pieza) | cargador + montar corredera | pistol |  |
| v-msr-c96-short | pistol | 1608 | sin marca | vacía (ninguna pieza) | cargador + montar corredera | pistol |  |
| v-ppsh | smg | 3077 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | smg |  |
| v-ppsh-drum | smg | 3258 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | smg |  |
| v-pump-shotgun-long | shotgun | 3043 | sin marca | vacía (ninguna pieza) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| v-pump-shotgun-short | shotgun | 3063 | sin marca | vacía (ninguna pieza) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| v-revolver-a-long | revolver | 2379 | sin marca | vacía (ninguna pieza) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| v-revolver-a-medium | revolver | 2224 | sin marca | vacía (ninguna pieza) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| v-revolver-a-short | revolver | 2585 | sin marca | vacía (ninguna pieza) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| v-revolver-b-long | revolver | 3037 | sin marca | vacía (ninguna pieza) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| v-revolver-b-medium | revolver | 3315 | sin marca | vacía (ninguna pieza) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| v-revolver-b-short | revolver | 3439 | sin marca | vacía (ninguna pieza) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| v-revolver-rifles-long | rifle | 4493 | sin marca | sí (stock, grip, grip, grip, front, front, front) | cargador + montar palanca de carga | rifle |  |
| v-revolver-rifles-medium | rifle | 4593 | sin marca | sí (stock, stock, grip, grip, grip, front, front, front) | cargador + montar palanca de carga | rifle |  |
| v-revolver-rifles-short | rifle | 5140 | sin marca | sí (stock, stock, grip, grip, grip, front, front, front) | cargador + montar palanca de carga | rifle |  |
| v-semiautomati-schotgun | shotgun | 2432 | sin marca | vacía (ninguna pieza) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| z-assaultrifle-01 | rifle | 3297 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | rifle |  |
| z-assaultrifle-02 | rifle | 4238 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | rifle |  |
| z-assaultrifle-03 | bullpup | 3020 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | bullpup |  |
| z-pistol-01 | pistol | 2200 | sin marca | vacía (ninguna pieza) | cargador + montar corredera | pistol |  |
| z-pistol-02 | pistol | 1117 | sin marca | vacía (ninguna pieza) | cargador + montar corredera | pistol |  |
| z-pistol-03 | pistol | 2820 | sin marca | vacía (ninguna pieza) | cargador + montar corredera | pistol |  |
| z-revolver-01 | revolver | 2723 | sin marca | vacía (ninguna pieza) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| z-revolver-02 | revolver | 2523 | sin marca | vacía (ninguna pieza) | tambor (fases: tilt/open/eject/load/close/settle) | revolver |  |
| z-shotgun-01 | shotgun | 1921 | sin marca | vacía (ninguna pieza) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| z-shotgun-02 | shotgun | 2347 | sin marca | vacía (ninguna pieza) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| z-shotgun-03 | shotgun | 1458 | sin marca | vacía (ninguna pieza) | cartuchos uno a uno + montar bombeo (fases: tilt/shell/shell/shell/shell/rack/settle) | shotgun |  |
| z-sniperrifle-01 | sniper | 2062 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | sniper |  |
| z-sniperrifle-02 | sniper | 4275 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | sniper |  |
| z-submachinegun-01 | smg | 1836 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | smg |  |
| z-submachinegun-02 | smg | 2594 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | smg |  |
| z-submachinegun-03 | smg | 3449 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | smg |  |
| z-submachinegun-04 | smg | 3041 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | smg |  |
| z-submachinegun-05 | smg | 3595 | sin marca | vacía (ninguna pieza) | cargador + montar palanca de carga | smg |  |


