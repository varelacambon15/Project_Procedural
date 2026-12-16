# Auditoría de gadgets — arpón y concepto de dron (17/12/2026)

Base: `ee3469e` (`sonnet/pruebas`), copia aislada `sonnet/gadgets-audit-17-12`. Sin cambios de código de juego.

## 1. Estado del arpón

### Arma `lanzaarpones`

En `ee3469e` el arma sigue completa: tipo `harpoon` (`src/weapons/types.ts:3`), datos `cargador: 1`, arquetipo `bolt` (`src/weapons/generator.ts:155-157`), familia `spear` (`src/weapons/longgen.ts:81-82`), disparo con clavado y cable (`src/game/gun.ts:3228-3252`, `pinHarpoon` en `3414-3435`), balanceo (`src/game/gunfeel.ts:27,52`), texto «Lanza arpones» (`src/i18n.ts:196`) y pruebas propias (`tests/harpoon.test.ts:11-28`). El getter `types` aún la incluye en el botín (`src/weapons/generator.ts:397`).

La rama `sonnet/arpon-fuera-16-12` (`d366ddf`, worktree `C:/Github/PP-arpon-fuera`) solo cambia esa línea del getter para excluir `harpoon` del sorteo; el código, los textos, los assets y los tests siguen ahí. No se ha tocado ni fusionado esa rama.

### Gadget «arpón eléctrico»

Ya **no está en Equipamiento**: se reclasificó a Granadas. Sigue en `GadgetKind` y en `GADGET_KINDS` (`src/game/gadgets.ts:5,29`) solo para consultar color/duración, pero queda fuera de `GADGET_KIND_LIST` por `GADGET_GRENADE_KINDS` (`src/game/gadgets.ts:45-47`; `src/game/grenades.ts:7`). Como granada está en `GRENADE_KINDS.harpoon` (`src/game/grenades.ts:40`: 180 de daño, radio 6, 2 cargas, recarga 11 s, mecha 1,5 s, eléctrico), en los textos «Arpón eléctrico» / «Shock harpoon» (`src/i18n.ts:102,256` y descripciones `103-104,257-258`) y entra en el sorteo normal de granadas (`GRENADE_KIND_LIST`, `src/game/main.ts:803`; `makeGrenade` en `src/game/grenades.ts:75`). La migración v2→v3 mueve piezas antiguas de `gadgets` a `grenades` (`src/game/save.ts:74-95`; `tests/save-migration.test.ts:34-40`).

Al pulsar G no se lanza un proyectil físico: `src/game/main.ts:2758-2764` llama directamente a `gadgets.use(spec)`; el efecto es un rayo instantáneo al enemigo en la mirilla con daño eléctrico y ralentización a los cercanos (`src/game/gadgetfx.ts:159-170`). Existen GLB/miniatura (`assets/equipo3d/harpoon.glb`, `assets/equipo/harpoon.png`) y modelo procedural de proyectil (`src/game/grenademodel.ts:266-275`), aunque esa ruta instantánea no usa el proyectil. `docs/ESTADO.md:179` está desactualizado: sigue listando el arpón entre 20 equipamientos.

**Decisión pendiente:** si la prohibición cubre solo el arma, lo más barato es conservar la mecánica eléctrica pero retematizarla (nombre tipo «Dardo eléctrico» o «Ancla de descarga», nuevo GLB/miniatura/glifo y textos, sin tocar la rama del arma); si cubre cualquier «arpón», eliminar el tipo con migración de guardado (convertir a `shock`/`shockchain` o devolver créditos) y limpiar textos, tests y docs.

## 2. Propuesta de dron

Existe ya un gadget `drone` («Dron de asalto» / «Assault drone»): `src/game/gadgets.ts:38` (22 de potencia, 12 s, radio 18 m, 1 carga, recarga 24 s), efecto como torreta (`gadgets.ts:96`), y `src/game/gadgetfx.ts:238-246,281-295`. Pero su texto dice que «sigue al jugador y dispara al enemigo más cercano» (`src/i18n-menus.ts:90,181`) mientras el código lo deja **fijo** a 4 m delante y 1,25 m de altura. Además no hay `drone.glb` en `assets/equipo3d` (solo primitiva caja+ojo, `gadgetfx.ts:242-245`); sí hay miniatura procedural (`src/game/gadgetthumb.ts:276-287`).

**Concepto propuesto: dron de escolta.** Reutilizar el tipo `drone` (evita migración y claves nuevas) y hacer que siga al jugador con un muelle amortiguado a 1,6-1,8 m de altura, detrás y a un lado. Durante 12 s marca cada ~1,2 s al enemigo más cercano a 18 m usando el mapa `marked` existente (+25 % de daño, `gadgetfx.ts:60,101`) y hostiga con disparos débiles (~0,6 s) con `hooks.onHit(..., null)`. Solo vida: no añade escudos ni capas; los enemigos actuales (incluido el dron enemigo, `dummies.ts:51`) ya exponen `center`/`alive`/`slow`.

**Silueta y coste:** dron compacto de ~0,55 m de ancho y 0,28 m de alto, silueta de «manta» con fuselaje central, dos conductos laterales con rotores (`mov_rotor_l`, `mov_rotor_r`), lente emisiva frontal, emisor bajo el morro y antena. 4-6 mallas, ≤1.200 triángulos, 2-3 materiales Principled sin texturas (0 MB de textura), ~5-7 draw calls activos más el rayo aditivo (1 línea). Supone <2 % de los 350 draw calls y <0,1 % de los 1,2 M de triángulos; sin luces dinámicas nuevas (emisivo/aditivo, como `gadgetfx.ts:4,108-112`), sin cel shading (`docs/HANDOFF-CLAUDE.md:124,190`) y con audio procedural (zumbido de rotores y pitidos por WebAudio; sonidos de disparo con `hooks.sound`, sin muestras, `HANDOFF:187`). **No reutilizar** `enemigo_dron.glb`: son 3.928 triángulos y 104 mallas (`raw/pack8_pilotos/LEEME.md`), demasiados draw calls por clon. Encaja con el generador de equipamiento (`GADGET_KIND_LIST`, `makeGadget`, tienda y pruebas `tests/equipment.test.ts:7-19`) sin tocar el generador de armas.

## 3. Riesgos y piezas que faltan

- Falta la decisión del usuario sobre el arpón (bloquea cualquier limpieza o retematización) y confirmar si el dron propuesto sustituye la conducta fija del gadget `drone` o queda como tipo nuevo.
- El dron debe resolver colisiones con paredes/techo y oclusión; presupuesto de seguimiento sencillo (lerp + raycast o límite de distancia) para no atravesar geometría.
- Balance: 22 de potencia en torreta fija frente a seguimiento + marcado; vigilar la recarga legendaria (el usuario ya rechazó granadas como equipamiento por abuso de legendarias, `docs/ESTADO.md:186`).
- Faltan GLB, animación de rotores, integración de audio procedural, textos/descripciones y pruebas de seguimiento/marcado; si se reutiliza `drone` no hace falta migración de guardado.
- `docs/ESTADO.md:177-186` está desfasado (habla de 20 tipos y lista el arpón como equipamiento).
