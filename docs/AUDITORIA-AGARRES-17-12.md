# Auditoría de agarres de primera persona — 17-12

Rama `sonnet/agarres-17-12`, base `ee3469e`. Sin push ni merge.

## Alcance y método

- Revisión de anclajes, coordenadas y encuadre de la mano de apoyo en armas del usuario (9 armas, cadera/ADS).
- Solo código, `vitest` y `tsc`; sin Chrome. El medidor canónico es `tools/capture/gripcheck.mjs`.
- Matriz de referencia: `grip1712__gripcheck_c342.json/.md` (18 filas), generada antes de estos cambios. No se pudo re-medir en navegador porque Playwright/Chrome no están disponibles en la sesión.

## Hallazgos

1. **Anclajes**: las 9 armas tienen `grip`, `support`, `front`, `vgrip`, `pump`, `frame`, `mag` finitos y con malla. La falta de `frame`/`vgrip`/`pump` ya estaba corregida en la base `ee3469e` (commits previos `ae820c3` y `c1f176a`); `tests/handhold.test.ts` lo verifica sobre 300 armas por clase.
2. **Objetivo de la mano de apoyo desincronizado (armas largas)**: `gripcheck.mjs` medía el punto crudo `sampleSupportSegment(seg, t)` con la tabla de 5 muestras y un deslizamiento obsoleto de 2 cm; `gun.ts` coloca la palma con el tramo útil del guardamanos (4 cm atrás, 7,5 delante), tope de alcance (28 cm; 36 en LMG; 45 en agarre libre) y tabla densa `fine`. El ensamblador duplicaba esa cuenta en `supportPointAtT`. Diferencias crudas frente a runtime medidas en la sonda: francotirador 29,3 cm; escopeta 6,9; fusil 8,4; arpón 4,1; LMG 3,9; bullpup 3,1; SMG −3,1 cm. Esto explica los `palmaL` grandes de las filas con segmento.
   - Corregido con una sola función `supportTargetAt` en `src/weapons/grip.ts`, usada por `src/game/gun.ts`, `src/weapons/assembler.ts` y `tools/capture/gripcheck.mjs`.
   - Test nuevo `tests/grip_target.test.ts` (tramo útil, topes por clase y tabla `fine`).
3. **Triángulos degenerados**: `meshDist` de `gripcheck.mjs` podía propagar `NaN` si un triángulo degenerado devolvía un valor no finito. Añadido filtro `Number.isFinite(d)`.
4. **Pendiente en armas cortas y contactos**: no se tocaron posturas ni `src/game/arms.ts` (solo se permite cambio mínimo y requiere comprobación visual en Chrome). Quedan:
   - `vgrip` de pistola: `palmaL` 3,0–3,1 cm contra el centro del anclaje (posible diferencial centro de palma/superficie) y `palmaL_surface` nulo en una pose.
   - `grip` a dos manos: la fórmula del objetivo en `gripcheck.mjs` (`palmRw.x-0.018`, `y-0.032`, `z-0.028`) no coincide con la colocación actual de `gun.ts` (`handgunSupportAnchor` + `(-0.012,-0.004,-0.014)`), unos 4 cm de diferencia; el medidor está desfasado.
   - `palmR_grip_cm` de 1,6–5,1 cm en algunas filas, contactos de dedos <3/4 y codo fuera de 95–150° en varias filas.

## Matriz de referencia (antes de los cambios)

| arma | pose | palmaR↔emp (cm) | dedosR | palmaL↔apoyo (cm) | dedosL | codo L | veredicto base | acción/diagnóstico |
|---|---|---:|---:|---:|---:|---:|---|---|
| pistol Wasp | hip | 1,3 | 4/4 | 3,0 | 0/4 | 101° | FALLA | `vgrip`; revisar objetivo/pose en Chrome |
| pistol Wasp | ads | 0,4 | 2/4 | 3,1 | 3/4 | 153° | FALLA | `vgrip`; codo alto y contactos |
| revolver Bushwhack | hip | 0,0 | 3/4 | 6,5 | 2/4 | 148° | FALLA | `grip`; objetivo del medidor desfasado |
| revolver Bushwhack | ads | 0,4 | 0/4 | 7,1 | 0/4 | 113° | FALLA | `grip`; contactos y objetivo desfasado |
| smg SK-10 | hip | 1,1 | 3/4 | 7,9 | 3/4 | 121° | FALLA | segmento; objetivo corregido (raw −3,1 cm) |
| smg SK-10 | ads | 2,4 | 4/4 | 7,9 | 2/4 | 140° | FALLA | segmento; objetivo corregido; `palmaR` a revisar |
| rifle AL-556B3 | hip | 2,0 | 0/4 | 10,4 | 3/4 | 139° | FALLA | segmento; objetivo corregido (raw 8,4 cm) |
| rifle AL-556B3 | ads | 0,6 | 4/4 | 9,5 | 3/4 | 156° | FALLA | segmento; objetivo corregido; codo alto |
| lmg 5622NV | hip | 2,3 | 3/4 | 7,0 | 2/4 | 155° | FALLA | segmento; objetivo corregido (raw 3,9 cm) |
| lmg 5622NV | ads | 2,5 | 1/4 | 5,8 | 3/4 | 143° | FALLA | segmento; objetivo corregido; contactos |
| bullpup N-5 | hip | 0,5 | 1/4 | 5,5 | 3/4 | 129° | FALLA | segmento; objetivo corregido (raw 3,1 cm) |
| bullpup N-5 | ads | 1,1 | 0/4 | 5,5 | 3/4 | 121° | FALLA | segmento; objetivo corregido; contactos |
| shotgun 321BB | hip | 0,1 | 4/4 | 3,9 | 4/4 | 136° | FALLA | `pump`; ancla concreta, revisar en Chrome |
| shotgun 321BB | ads | 0,2 | 2/4 | 5,0 | 2/4 | 126° | FALLA | `pump`; contactos |
| sniper S1-AADD | hip | 0,8 | 0/4 | 31,5 | 2/4 | 137° | FALLA | segmento; objetivo corregido (raw 29,3 cm) |
| sniper S1-AADD | ads | 0,0 | 4/4 | 35,2 | 3/4 | 148° | FALLA | segmento; objetivo corregido (raw 29,3 cm) |
| harpoon TD-962C | hip | 2,5 | 1/4 | 8,1 | 0/4 | 139° | FALLA | segmento; objetivo corregido (raw 4,1 cm) |
| harpoon TD-962C | ads | 2,6 | 0/4 | 7,1 | 0/4 | 160° | FALLA | segmento; objetivo corregido; codo alto |

## Cambios

- `37ec55e` — `src/weapons/grip.ts`: `supportTargetAt`; `src/game/gun.ts` y `src/weapons/assembler.ts` delegan en ella; `tests/grip_target.test.ts` (3 pruebas).
- `d14cfcf` — `tools/capture/gripcheck.mjs`: objetivo de apoyo sincronizado con `gun.ts` (tramo útil, tope de alcance, `fine`), normalización `vgrip` y guarda de triángulos degenerados.
- `docs/AUDITORIA-AGARRES-17-12.md` — este informe.

## Verificación ejecutada

- `npx tsc --noEmit` → salida 0.
- `npx vitest run tests/grip_target.test.ts tests/grip89.test.ts tests/grip90.test.ts tests/grip_support.test.ts tests/handhold.test.ts tests/vgrip_alcance.test.ts --minWorkers=1 --maxWorkers=2` → 6 archivos, 13 pruebas OK.
- `npx vitest run tests/grip.test.ts tests/poses.test.ts tests/vmpose.test.ts tests/vmfit.test.ts tests/arms.test.ts tests/codos.test.ts tests/gripclear.test.ts --minWorkers=1 --maxWorkers=2` → 7 archivos, 84 pruebas OK.

## Medición pendiente de Chrome/Playwright (no ejecutada)

Con servidor de desarrollo en `http://localhost:5208/` y Playwright/Chrome instalados:

```powershell
node tools/capture/gripcheck.mjs --url http://localhost:5208/ --out docs/capturas/gripcheck --tag _17-12 --merge _c342
```

Usa la ruta de specs por defecto del script. Al re-medir, revisar primero las filas de segmento (deberían bajar de forma clara los `palmaL`) y después las armas cortas, `pump` y los contactos/codos con captura visual antes de tocar `src/game/arms.ts` o `src/game/gun.ts`.
