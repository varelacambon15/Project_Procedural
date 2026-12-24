# Forja materiales: cada clase y destino declara su coste una vez y el cálculo lo lee

Catálogo: tabla `FORGE` (`forge.ts:21-32`, tipos `Cost{cr,dt} :19`), cálculo puro suyo (`craftCost :117`, `reforgeCost :56-59`, `upgradeCost :87`, `levelUpCost :44-47`) y botones en `main.ts:1051,1058-1068` (solo lectura). Textos `fg.*` en `i18n.ts:80` (EN) y `:284` (ES); barrido en todo `src/**` incluida `ui/`. Heredado sin recontar: `forja-sin-bucle`.

| Material | Coste declarado (cita) | ES/EN | Antes | Después |
|---|---|---|---|---|
| Fabricar `muzzle/light/device/optic/module` | 90/6, 90/6, 130/10, 160/12, 220/18 (`forge.ts:29`); nombre `fg.cls.*` | Sí (5=5) | 0 | 0 |
| Subir a `poco/rara/epica` | 250/15, 700/45, 1800/110 crecientes (`:25`); nombre `rarity.*` (`main.ts:1059`) | Sí (3=3) | 0 | 0 |
| Reforjar (base × crecimiento) | 120 CR / 8 DT ×1,5^n (`:23,56-59`) | Botón `fg.reforge` | 0 | 0 |
| Subir nivel (base + por destino) | 50+12t CR, 3+0,8t DT (`:27,44-47`) | Botón `fg.levelUp` | 0 | 0 |

Declarada aparte: la clase `light` tiene coste y `fg.cls.light` ES+EN por el tipo `Record<AccKind|"module">` (`:29`), pero ningún fabricable hoy (50 en total: muzzle 25, device 1, optic 9, module 15): sus accesorios son legendarios UBGL (`accessories.ts:52-55`) excluidos por diseño (`forge.ts:8,114`). Sin clave sin clase ni clase sin coste; `fg.*` 32=32 con huecos emparejados verificados por la herramienta.

**Arreglos: ninguno.** Completo sin tocar. Ejecutado junto al nuevo: `tests/forge.test.ts` 6/6 (existente; no se repite `forja-sin-bucle` entero).

**Peticiones:** ninguna de datos. Si algún día se fabrican piezas `light` no legendarias, su coste y texto ya están declarados.

**Órdenes.** `node tools/forja-materiales.mjs` → sin violaciones, repetida tras commits. `npx tsc --noEmit -p .` → 0. `npx vitest run tests/forja-materiales.test.ts tests/forge.test.ts --minWorkers=1 --maxWorkers=2` → 12/12.

**No verificado.** Forja vista en juego: botones, costes cobrados y fabricación en la pantalla.
