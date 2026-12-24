# Hall: inventario contra HALL_PROPUESTA_80A y un hueco cerrado

**Antes (verificado en código; capturas `docs/capturas/hall_80a/` citadas por la propuesta no existen en esta base; revisadas `texturas/final/hall_general.jpg` e `interfaz/despues_hud_hall_1280.png`).** Ya está: kit 80b/80c completo (176 piezas: 37 paredes, 16 pilares, 36 vigas, 84 losas, 3 contenedores), carriles de suelo por zona con rótulos (`world.ts:534-565`), carteles de puesto a 2,75 m (`world.ts:516-525,827`), bandeja de cables en el GLB de pared, desgaste PBR, pantallas de datos y entreplanta comprable.

**Huecos (4).** 1) La franja amarillo/negro solo marcaba 2 de los 4 bordes del centro decorable (x±16, z8–20): 16 bandas en z=6/22; los lados x=±18 iban pelados (`hallkit.ts:64-70`). 2) Contenedores del kit solo en la esquina del almacén (3 piezas); el resto de esquinas, sin carga del kit (las cajas de `hallprops.ts:222` son comprables). 3) Tiras emisivas de pilar, todas cian: sin color por zona (`world.ts:246-247`). 4) Los carriles usan cian/ámbar/naranja (armería cian), no el amarillo de armería de la propuesta.

**Hecho (solo el 1, reversible y sin colisiones).** Seis losas `suelo_modulo`→`suelo_banda` en (±18, z=10/14/18) con la raya mirando al centro (rotY ±π/2, derivada de la convención ya probada en z=6/22). Conteo `hallKitLayout()`: bandas 16→22, módulo 68→62, total 176→176, colisiones 55→55. Presupuesto: mismas llamadas de dibujo (instanciado por material existe ya; solo cambian 6 instancias de lote).

**No hecho.** El hueco 2 exige colliders nuevos junto a pilares/tienda: anotado, no hecho. Los huecos 3–4 viven en `world.ts` (fuera de mi carril): **petición** a su dueño — tinte por zona en las tiras de pilar y revisar el color=carril de armería.

**Órdenes.** `npx tsc --noEmit -p .` → 0. `vitest run tests/hallkit.test.ts` → 4/4. `vitest run tests/hallatrezo.test.ts` → 5/5 (ambos `--minWorkers=1 --maxWorkers=2`). Conteo con `vite-node` sobre `hallKitLayout()`.

**No verificado.** **No he visto el después**: había decenas de navegadores ajenos en la máquina y no lancé otro; sin captura posterior, fps ni móvil. Pendiente de revisión visual (mismos puntos 1280×720 y 960×470) antes de darlo por bueno.
