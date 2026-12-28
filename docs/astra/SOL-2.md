# SOL-2 · Astra (28/12/2026)

## 1 · Unión con Claude

**Unión resuelta; revisada la muestra de 16 armas a las dos resoluciones.** Las comprobaciones que no se han podido completar están señaladas abajo.

- Base: `6abeae71` (`origin/astra/sol-1`). Punta de Claude al traerla: `2970daa1` (`origin/claude/version-0.30`). La diferencia real de las ramas era 34 commits de Astra y 78 de Claude, no los 64 de la prueba previa del encargo.
- `git merge --no-ff --no-commit`: un fichero con conflicto (`src/weapons/assembler.ts`) → cero entradas sin resolver. Se conserva el cambio de Claude que elimina la boca de serie si hay otra montada y el acabado de la punta de corredera; se conserva el gatillo como pieza móvil de Astra y la cesión por tramos del acabado. No se modifican los ficheros reservados por dirección respecto a la punta de Claude.
- `npx tsc --noEmit -p .`: 0 errores. No he cambiado las expectativas de los tests durante la resolución.
- Primera selección de 15 ficheros: 62/62 pruebas. `agrupaFijas`, `ajuste_dedos`, `cantonera`, `cargadores3`, `fases_mecanicas`, `gatillo`, `herrajes`, `inerciaCarga`, `libera-arma`, `lomos`, `tambores`, `portilla`, `martillo`, `inspectlong`, `visor`.

### Notas del 28/12, comprobación una por una

| Nota | Comprobación tras unir | Límite |
|---|---|---|
| 0 · Agarre GR768L y largas | `gripSectionFrom` conserva el eje que sale de `tweaks.long.grip.angle` en las armas largas por código. | Comparadas las 12 largas de la muestra; no se ha identificado la GR768L exacta. |
| 1 · Inspección suave | `INSPECT_DUR=4.4`; `vmpose.ts` y `vmtracks.ts` idénticos a Claude. `inspectlong` verde. | Captura al 35 % del recorrido en la muestra; comprobación complementaria al 72 % en dos armas. |
| 2 · Sensor de latidos | `buildInfoModule` conserva la rama `mod-heartbeat`, brazo y pantalla hacia quien dispara. | Capturada en Vanguard 556 O con la pantalla visible desde cadera y ADS, en ambas resoluciones. |
| 3 · Raya en la mira | GLB de la mira abierta grande idéntico al de Claude, sin revertir el cambio. | Capturada en Vanguard 556 O: sin raya, retícula visible; lente más cian que Claude. |
| 4 · Martillo simple | `anim.ts` y `vmhammer.ts` idénticos; `martillo` verde. | Dos revólveres comparados en recarga; no se ha capturado el instante del martillo al disparar. |
| 5 · Accesorios bajo el cañón | `underBarrel`, montaje del accesorio y punto `mounts.device` conservados; `accbank.ts` idéntico a Claude. Barrido de 150 por tipo, semillas 7,14…1050, `deviceHost`: fusil 141→141, subfusil 123→120, bullpup 126→127, precisión 125→125, ametralladora 74→74, escopeta 27→29. Total 616→616. `bajocanon` 2/2. | Tres subfusiles menos en esta muestra, compensados por un bullpup y dos escopetas; empuñadura k-device-foregrip-01 montada y revisada en Vanguard 556 O. |
| 6 · Ocular de precisión | `visor.ts` idéntico a Claude; `visor` verde. | Osprey O con k-att-scope-east: aumento interno visible y conservado en ambas resoluciones. |
| 7 · Icono y agrupamiento del orbe | Ficheros del cambio del icono y equipamiento idénticos a Claude; las diferencias de `gun.ts` no afectan al orbe. | No comprobado en el juego. |
| 12 · Carga y rotura con orbe | Código de energía, equipamiento y `main.ts` idéntico a Claude. | No comprobado en el juego. |
| 13 · Rompibles con francotirador | `breakables.ts` y `raid.ts` idénticos a Claude. | No comprobado en el juego. |
| 14 · Recarga individual del revólver | Conserva `gateRounds`, eje de tambor, expulsión de vainas y bala en mano; `portilla` verde. | Dos recargas comparadas al 50 %; no la Gunsmoke exacta ni el ciclo entero. |

Las demás notas son sobre SHAFT// o destrucción (fuera de la comparación de armas). No se editan los ficheros reservados por dirección.

### Capturas

Las hojas de [sol2/](sol2/) contienen Claude a la izquierda y Astra a la derecha, sin reducción de los paneles de captura (960×470 y 1280×720). Son capturas reales de Chromium 158 temporal, calidad baja y misma escena/semilla, sin interfaz; se cargó la oclusión ambiental antes de capturar, se avanzaron pasos de 1/60 s. Se fijó la misma especificación de arma en ambos lados (`muestras.json`); no es un barrido de todas las combinaciones del generador. El navegador se instaló únicamente en el entorno de pruebas, con autorización, sin dependencias nuevas en el juego. El CDN de Playwright devolvió HTTP 403, por lo que se usó Chromium de la distribución temporal de @sparticuz/chromium.

Revisión visual propia de los 32 pares de hojas, incluidas las recargas de ambos revólveres. Se rechazó el tambor de Sidewinder porque queda cuadrado y rompe la silueta al apuntar: se retiraron su tambor y ventana remasterizados de Astra, conservando el modelo de Claude. Se repitieron a ambas resoluciones las cuatro poses y se verificó la recuperación de la silueta y la recarga. Las hojas `-rechazado.webp` documentan el fallo anterior.

| Familia | Semilla · arma | 960×470 | 1280×720 | Observación |
|---|---|---|---|---|
| Pistola | 3 · Kestrel 919 | igual | igual | oscura en inspección |
| Pistola | 10 · Weasel Mk II | igual | igual | nudillos voluminosos |
| Revólver | 150 · Sidewinder | peor → igual | peor → igual | retirado el tambor angular y ventana; recarga conservada |
| Revólver | 157 · Sundown 357-C | igual | igual | leve diferencia en dedos |
| Subfusil | 3 · Ripsaw 18 Mk II | igual | igual | mano de apoyo angulosa |
| Subfusil | 10 · SL-10 | igual | igual | dedos de apoyo poco naturales |
| Fusil | 3 · Vanguard 556 | igual | igual | muñeca de apoyo gruesa |
| Fusil | 10 · Patriot | igual | igual | palma abierta en inspección |
| Escopeta | 24 · Bulldog 51 O | igual | igual | muñeca voluminosa |
| Escopeta | 31 · 491B | igual | igual | caja muy oscura |
| Precisión | 3 · Osprey | igual | igual | cerrojo grande, mano poco natural |
| Precisión | 24 · W-673 O | igual | igual | empuñadura casi negra |
| Bullpup | 3 · Viper O | igual | igual | caja lisa, cadera conservada |
| Bullpup | 10 · 370HM O | igual | igual | reflejo de lente algo distinto, alineación conservada |
| Ametralladora | 3 · ML-308 | igual | igual | muñeca de apoyo rígida |
| Ametralladora | 10 · Juggernaut 7 | igual | igual | antebrazo extendido |

Las cuatro hojas complementarias extra-rifle-3 y extra-sniper-3 (ambas resoluciones), con especificaciones en muestras-extra.json, muestran dos posiciones de inspección (35 % y 72 %). Se montaron realmente sensor de latidos, mira abierta grande y empuñadura vertical en el Vanguard futurista; también una óptica de aumento en el Osprey. El cristal de la abierta con Astra luce más cian y menos neutro que en Claude, pero sigue dejando ver la retícula y el objetivo; no se ha modificado la altura ni añadido luz. El ocular de aumento conserva el efecto interno. Los 36 pares finales y los dos rechazados quedan en 38 hojas.

Resultado de la muestra: 15 iguales y 1 peor antes de retirar el remaster → 16 iguales y 0 peores tras retirar el cambio (criterio visual cualitativo, no identidad de píxeles). Persisten defectos de dedos, manos y acabados oscuros; no se maquillan con luz nueva. No se verificó la continuidad de todos los fotogramas de las animaciones. Las capturas son de calidad baja con GPU por software, no representan rendimiento de juego real.

### Suite

`npx vitest run --exclude tests/effects.test.ts --maxWorkers=6 --minWorkers=6`: 616,53 s. 481 ficheros verdes, 2 rojos y 1 omitido (484 en total); 3.865 pruebas verdes, 1 roja, 10 omitidas. Los dos rojos fueron por ficheros ausentes en la copia parcial: `desktop/main.cjs` y `raw/kit39/catalogo.json`. Materializados del mismo Git, sin cambiar su contenido, `guardado-escritorio` 8/8 y `revhsindonantes` 3/3 al repetirlos. Total acumulado tras estas dos repeticiones: 483 ficheros verdes, 1 omitido (`pack7`, donantes opcionales), 3.874 pruebas verdes y 2 omitidas. Se inició una segunda pasada íntegra sobre la revisión corregida, sin esperar a su resultado antes de publicar para no dejar la unión sin respaldo. El rojo conocido `balance-e05` ha pasado 3/3 en la revisión probada. No hay rojos de código observados. Esta suite completa se ejecutó sobre la unión antes de la retirada visual del tambor; después de retirarlo, TypeScript 0 errores y 25/25 en seis ficheros (tambores, portilla, martillo, gatillo, ajuste_dedos, agrupaFijas).

Selección adicional de 6 ficheros (`generator`, `bajocanon`, `kit`, `accbank`, `workshop`, `workshopflow`): 54/54. En conjunto con la selección de 15 ficheros de arriba, 116/116 en 21 ficheros. `handhold`, `grip`, `miras_ads` y `doblemira` verdes en la suite completa.

Durante las comprobaciones Claude avanzó a `0ca81469`: dos commits nuevos que solo modifican `RELEVO.md` y `package.json` (0.51.1). Se mantiene identificada y probada la unión con la punta inicial `2970daa1`; no se toca ninguna de las otras ramas. La publicación se realiza por objetos Git y actualización no forzada de la rama exclusiva, porque el push HTTPS del entorno no tiene credenciales.

## 2 · Tirón al equipar

Pendiente; bloqueada por la validación de la unión. Referencia anterior: 298 ms en frío; objetivo <100 ms.

## 3 · Llamadas de dibujo del arma

Pendiente. Referencia 16,54; objetivo ≤14,5.

## 4 · Dibujo fuera de cámara o tapado

Pendiente. No se han editado los niveles a mano.

## 5 · Pruebas lentas

Pendiente. No se ha reducido el número de semillas ni comprobaciones de los diez ficheros del encargo.

## 6 · Dedos

Pendiente. No se ha intentado corregir las 23 manos sin resolver de ARMAS-3 en este encargo.

## 7 · Mecanismos

Pendiente. La rotación fija de 60° por recámara sigue presente; no se ha cambiado durante la unión.

## 8 · Segunda tanda de piezas

Pendiente. No se han rehecho 20 piezas nuevas.

## 9 · Dificultad de SHAFT//

Pendiente. No se han cambiado valores de los jefes o retos ni se ha medido dificultad con el robot.
