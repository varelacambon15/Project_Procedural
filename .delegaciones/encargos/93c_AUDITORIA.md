# 93c - Auditoría de lanzadores bajo el cañón (punto 17, 17/12/2026)

## Estado real (antes de esta tanda)

- **Tres lanzadores existen y son legendarios**: `src/weapons/accessories.ts:45-48` (`acc:ubgl_granada` 1/6, `acc:ubgl_escopeta` 2/8, `acc:ubgl_plasma` 3/9), con `legendary: true`, `kind: "light"` y GLB propio (`assets/weapons/misc/acc/ubgl_*.glb`, 93a en `8e55fbd`). Se montan en la ranura Módulo y bloquean la de bajo el cañón (`src/weapons/accbank.ts:111-118,150,228-243`).
- **Munición independiente**: `spec.ubglAmmo` (`src/game/ubgl.ts:33-79`) separada de `item.ammo`; cajas de munición reponen un 25 % (`src/game/main.ts:706`, `src/game/ubgl.ts:67-73`); guardado y saneado en `src/game/save.ts:213-221`. Regeneración lenta de reserva en `src/game/ubgl.ts:81-97`.
- **Recarga propia**: ya existía en `src/game/gun.ts` (pose de mano en `2818-2826`, animación `updateUbgl` `1439-1450`), pero el ciclo/cancelación estaba embebido en campos privados del arma, sin función pura que lo cubriera. Dos fallos concretos: al cambiar de arma la recarga del lanzador seguía corriendo durante el gesto de guardar y podía completarse (en el arma vieja, o en la nueva si el modelo cargaba antes); y podía arrancar mientras el arma base estaba recargando.
- **Legendarios: salida actual**: 15 % del botín legendario de enemigo (`src/game/main.ts:2585-2590`) y reparto del modo desarrollador (`src/game/main.ts:795`). **Pendiente del diseño 93** (ya anotado en `.delegaciones/encargos/93b_INFORME.md:24`): tienda nivel 15+ (hoy `src/game/ui/shop.ts:360` excluye `legendary` y `ubgl` del catálogo de piezas) y cofre de jefe. Forja excluida a propósito (`src/game/forge.ts:114`).
- **Decisiones de balance vigentes**: el masterkey tiene 2+8 (no 4+16 como en el borrador 93, comentario en `src/weapons/accessories.ts:46` y test `tests/ubgl.test.ts:91-97`); el lanzabolas se admite en armas no scifi con hueco (`tests/ubgl.test.ts:43-52`, `src/weapons/accbank.ts:150`).

## Propuesta (sin tocar arte ni balance en esta tanda)

1. Tienda nivel 15+: sección legendaria explícita con precio alto para los tres lanzadores (o excepción de cápsula legendaria según `PLAN_FORJA_Y_ECONOMIA.md:120`), sin meterlos en el pool aleatorio actual.
2. Cofre de jefe / recompensa legendaria garantizada: sorteo entre los tres `ACCESSORIES.filter(a => a.ubgl)`, igual que `main.ts:2586-2588`.
3. Confirmar con el director las dos diferencias de balance (2+8 del masterkey y lanzabolas no-scifi) para actualizar el documento 93 o el código; no se fuerzan aquí. No hace falta arte nuevo: los tres GLB existen.
4. Verificación visual pendiente de la pose de recarga del lanzador (93b), fuera de esta tanda.
