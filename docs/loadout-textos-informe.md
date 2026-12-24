# Loadout textos: slots y presets declarados una vez, con textos ES+EN

Catálogo: slots de `Inventory` (`inventory.ts:1,7,14-17`), presets del taller (`LOADOUT_MAX`/`LOADOUT_NAME_MAX` en `weapons/loadouts.ts:11-14`, zonas `ACC_KINDS` en `accbank.ts:16`) y lista inicial (`loadout.ts:19`, solo consumida por tests, ver abajo). Textos en `i18n-menus.ts` (EN/ES fusionados en `i18n.ts:416-417`); consumidor principal `ui/workshop.ts:504-580` (solo lectura) y `save.ts:265`. Heredado sin recontar: `suite-rapida` (generación de specs en tests, sin cambiar datos).

| Slot/preset | Textos ES/EN | Consumidor (cita) | Antes | Después |
|---|---|---|---|---|
| `equip` (2), `pack` (18), `storage` (40) | Áreas sin clave propia; tamaños en datos | `list()` (`inventory.ts:55`); `equip[0/1]` (`main.ts:842,3350-3352`) | 0 | 0 |
| Presets: tope 12, nombre ≤24, 4 zonas | `zone.optic/muzzle/device/light` sí | `addLoadout`/`validateLoadout` (`loadouts.ts:114-132`); plan `zone.${kind}` (`workshop.ts:532`) | 0 | 0 |
| Textos del taller (21) | `ui.loadout*` sí, huecos `{n}` parejos | `workshop.ts:506-580` | 0 | 0 |
| Motivos del plan (4) | `loadout.base/type/missing/noApply` sí | `t(reason)` (`workshop.ts:527,541`); literales en `loadouts.ts:169-251` | 0 | 0 |

Cuentas coherentes: el comentario «2 ranuras» y «máximo 12» coinciden con los datos, y el tope se consume igual en taller, guardado y alta. Sin clave sin zona ni zona sin clave; barrido completo de `src/**` incluida `ui/` sin usos huérfanos. Declarado aparte: `starterWeapons` (`loadout.ts:18`, 4 tipos únicos dentro de `TYPES`) no lo consume el juego hoy, solo `tests/search.test.ts:14`; no se borra de paso.

**Arreglos: ninguno.** Completo sin tocar. No ejecutado `tests/loadouts.test.ts` (pesado en `suite-rapida`): no se tocan sus datos y basta la muestra ligera de lo medido aquí.

**Peticiones:** ninguna de datos. Si `starterWeapons` debe volver al arranque, es decisión de `main.ts` (prohibido aquí).

**Órdenes.** `node tools/loadout-textos.mjs` → sin violaciones (1 aviso), repetida tras commits. `npx tsc --noEmit -p .` → 0. `npx vitest run tests/loadout-textos.test.ts --minWorkers=1 --maxWorkers=2` → 7/7.

**No verificado.** Loadout visto en juego: lista de presets, plan y aplicación en el taller.
