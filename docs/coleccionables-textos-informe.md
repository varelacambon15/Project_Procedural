# Coleccionables textos: 12 tipos con nombre e historia ES+EN en la vitrina

**Base (dos caminos).** La indicada, `origin/claude/reloj` (`49e9068d`), no contiene el catálogo (verificado con `git ls-tree` y búsqueda en `src/**`): vive en `kimi/d-coleccionables` integrado en `kimi/union-3`. Esta rama avanzó por fast-forward a `union-3` (c9ca6a21) y mide ahí. Catálogo: `COLLECTIBLES` (`hallcollect.ts:18-31`), textos `hc.*` en `i18n-menus.ts:122` (EN) y su bloque ES, vitrina en `hallprops.ts:318-362`. Heredado sin recontar: `coleccionables` y `coleccionables-spawn` (de `collectspawn.ts`/`raid.ts` solo se cita que resuelven ids de este catálogo). Barrido completo de `src/**` incluida `ui/`.

| Tipo | Textos ES/EN | Consumidor (cita) | Antes | Después |
|---|---|---|---|---|
| `taza-horno` | `hc.taza-horno.name/story` sí | Vitrina `hallprops.ts:326,360-362` | 0 | 0 |
| `bidon-azul` | `hc.bidon-azul.name/story` sí | Vitrina `hallprops.ts:326,360-362` | 0 | 0 |
| `dardo-oro` | `hc.dardo-oro.name/story` sí | Vitrina `hallprops.ts:326,360-362` | 0 | 0 |
| `pez-neon` | `hc.pez-neon.name/story` sí | Vitrina `hallprops.ts:326,360-362` | 0 | 0 |
| `lata-club` | `hc.lata-club.name/story` sí | Vitrina `hallprops.ts:326,360-362` | 0 | 0 |
| `disco-duro` | `hc.disco-duro.name/story` sí | Vitrina `hallprops.ts:326,360-362` | 0 | 0 |
| `pagina-archivo` | `hc.pagina-archivo.name/story` sí | Vitrina `hallprops.ts:326,360-362` | 0 | 0 |
| `cristal-nexo` | `hc.cristal-nexo.name/story` sí | Vitrina `hallprops.ts:326,360-362` | 0 | 0 |
| `nucleo-mini` | `hc.nucleo-mini.name/story` sí | Vitrina `hallprops.ts:326,360-362` | 0 | 0 |
| `casquillo-lab` | `hc.casquillo-lab.name/story` sí | Vitrina `hallprops.ts:326,360-362` | 0 | 0 |
| `tarjeta-puerta` | `hc.tarjeta-puerta.name/story` sí | Vitrina `hallprops.ts:326,360-362` | 0 | 0 |
| `anilla-granada` | `hc.anilla-granada.name/story` sí | Vitrina `hallprops.ts:326,360-362` | 0 | 0 |
| Título y pista | `hc.title`/`hc.hint` sí; la pista dice «12» | `hallprops.ts:318,360,362` | 0 | 0 |

Familia completa: 26 claves por idioma (25 de tipos + título) —sin clave sin tipo—; sin huecos (la vitrina llama sin params). Cada `kind` es de `CollectKind` (`hallcollect.ts:6`), con color válido y pista `theme/room` no vacía.

**Arreglos: ninguno.** Completo sin tocar. Ejecutado también el existente `tests/hallcollect.test.ts` (9 tests, ligero y de este catálogo).

**Peticiones:** integrar `hallcollect.ts` en `origin/claude/reloj` (o aceptar `union-3` como base de esta tarea) para que la rama no arrastre 235 ficheros ajenos al integrar.

**Órdenes.** `node tools/coleccionables-textos.mjs` → sin violaciones, repetida tras commits. `npx tsc --noEmit -p .` → 0. `npx vitest run tests/coleccionables-textos.test.ts tests/hallcollect.test.ts --minWorkers=1 --maxWorkers=2` → 15/15.

**No verificado.** Coleccionables vistos en el hall: vitrina, etiquetas e historias rotando en partida.
