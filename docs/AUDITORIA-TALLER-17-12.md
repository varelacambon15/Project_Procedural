# Auditoría del taller (workbench) frente a Modern Warfare Gunsmith (17/12/2026)

Rama `sonnet/taller-audit-17-12` (worktree aislado, base `ee3469e`). Auditoría de solo lectura: **no se ha modificado `src/` ni `tests/`**. Todas las referencias son `archivo:línea` del árbol auditado.

## 1. Resumen ejecutivo

El taller actual (`src/game/ui/workshop.ts`, 626 líneas) cubre más de lo que sugiere su tamaño: visor 3D rotable con zoom, ranuras alrededor del visor, catálogo del banco con filtro y orden, motivo de no encaje, estadísticas con previsualización al pasar el ratón, ajuste fino por copia, agarre, retícula/color, acabados, configuraciones con nombre con plan previo y deshacer. Frente a Gunsmith faltan sobre todo:

1. comparación A/B real y confirmación: el código existe, pero `stage()` → `commit()` lo deja en código muerto;
2. vista previa 3D del accesorio y selección de ranuras en el visor (picking);
3. presets por arma y por ranuras (la lista es global, máximo 12);
4. accesibilidad de teclado y lector (Tab anulado, `.zone` no operable, swatches sin nombre, foco perdido, avisos sin `aria-live`);
5. coste de renderizado en cada interacción (hasta ~42 ms medidos en `side()` con banco de 120 piezas) y render WebGL continuo mientras el taller está abierto.

**Bug real confirmado** en `src/weapons/accbank.ts:254-261` (`scrapDuplicates`): agrupa solo por `id` e ignora `tune`, aunque el banco y el taller apilan por `id|tune` (`workshop.ts:164-174`, `accbank.ts:21-24`, `save.ts:148-158`). Se documenta parche y test; **no se aplica** en esta auditoría.

## 2. Matriz Gunsmith vs taller

| Pieza Gunsmith | Estado | Dónde | Notas |
|---|---|---|---|
| Vista 3D rotable (arrastrar, rueda/zoom) | Existe | `common.ts:176-281` (wheel 216, `zoomBy` 221), `index.html:66-67` | `ModelView` con `WebGLRenderer` propio (antialias, ACES, PMREM, dpr≤2); `zoom` 0.45-1.6. |
| Auto-giro | Existe | `common.ts:247-248`, `workshop.ts:101,111,271` | No respeta `prefers-reduced-motion`; activo siempre en taller. |
| Ranuras alrededor del visor (optic/muzzle/device/light) + líneas que siguen al modelo | Existe | `index.html:67-73`, `workshop.ts:201-228`, `common.ts:268-279` | Botones reales `<button data-slot>`; posición calculada por JS cada frame. |
| Selección directa de ranura/accesorio en el 3D (picking) | Falta | — | Solo botones superpuestos. |
| Lista de accesorios con filtro por zona y orden | Existe | `workshop.ts:150-186` (`bankKind`, `bankSort`) | Filtros «all» + 4 zonas; orden zona/nombre. |
| Encaje / no encaje con motivo | Existe | `accbank.ts:105-161`, `workshop.ts:170` (`canMount`, `data-why`), `181-185` (`#ws-why`) | Se recalcula para todo el banco en cada render. |
| Duplicados apilados por copia (id + ajuste) | Existe | `workshop.ts:164-174` | Muestra `×N`; agrupación por id y ajuste (`id|tune`). |
| Efecto en estadísticas en la ficha | Existe | `workshop.ts:131-134`, `common.ts` (`statsHTML`, `weaponCard`), `workshop.ts:599-626` (`mods`) | Tarjeta con diferencia de estadísticas. |
| Previsualización en vivo al pasar el ratón | Parcial | `workshop.ts:92-93,231-244` | Solo barras de estadísticas y motivo; sin cambio visual del accesorio en el 3D; `structuredClone`+`computeStats` en cada `mouseover`. |
| Comparación A/B antes/después | Código muerto | `workshop.ts:52,116,130,134,257-262,267-272,561` | `stage()` autoconfirma y limpia `pending`; `showBefore` y `action("ab")` nunca actúan. Textos `ui.preview`/`ui.before`/`ui.after` y comentario de cabecera (1-2) obsoletos. |
| Confirmar / cancelar (pending) | Código muerto | `workshop.ts:255-272,572` | `stageCandidate` (`38-43`) sí está testeado en `tests/workshopflow.test.ts`; la UI no lo usa. |
| Ajuste fino (tune) con efecto en vivo y reset | Existe | `acctune.ts` (`TUNE_MODS`, `tuneMods:38`), `workshop.ts:320-335` (`tuneHTML`), `337-357` (`tuneInput`), `366-374` (`resetTune`), `accbank.ts:62-84` | Un control para la pieza montada de la zona filtrada; por copia (`spec.accTune`, `save.ts:148-158`). `computeStats` + reemplazo de `#ws-card` en cada `input`. |
| Ajuste de varias piezas a la vez | Falta | — | Solo la accesoria de la zona activa (`bankKind !== "all"`). |
| Agarre libre (hold) con posición | Existe | `workshop.ts:192-195,543-550,378-385` (`holdAtDone`), `grip.ts` (`gripChoices`) | Chips de variante + range `at` para `custom`. |
| Retícula y color con desbloqueo | Existe | `workshop.ts:471-489` (`reticleHTML`), `532-540`, `reticlecustom.ts` | Bloqueadas con candado; retícula y color con `title` + `aria-label` (480, 482). |
| Acabados (paints) | Existe | `workshop.ts:197-198,530` | Swatches solo con `title` y color: sin texto ni `aria-label`. |
| Configuraciones con nombre: guardar / aplicar con plan / sobrescribir / borrar | Parcial | `loadouts.ts` (`makeLoadout` 88, `validateLoadout` 106, `addLoadout` 128, `LOADOUT_MAX` 12, `planApply` 236, `applyPlan` 248), `workshop.ts:391-469` | Lista global compartida (no por arma ni por ranuras), sin renombrar/duplicar/reordenar; aplicar no crea piezas y marca lo que falta; una entrada de deshacer. |
| Deshacer | Existe | `workshop.ts:27-36` (`UndoStack`, 20 global), `264-265`, `283-295` | Cada `pushUndo` clona el banco entero (`structuredClone`). |
| Desguace de duplicados por créditos | Existe con bug | `workshop.ts:274-281`, `accbank.ts:251-261` | `ACC_SCRAP = 8`; `scrapDuplicates` ignora `tune`. |
| Modo inspección | Código muerto / inaccesible | `workshop.ts:49,116-142`, `main.ts:2819` | `inspect` solo se asigna a `false` en `main.ts`; nadie lo activa. |
| Más zonas de accesorio (cañón, culata, cargador, munición…) | Limitado | `accbank.ts:14-15` (`ACC_KINDS`: optic, muzzle, device, light), `accessories.ts:13+` | Gunsmith tiene 5 ranuras y ~8-10 categorías; aquí lo demás es módulo, paint o kit. |
| Presets por arma / ranuras y códigos para compartir | Falta | — | Ver loadouts. |

## 3. Bug confirmado: `scrapDuplicates` ignora `tune`

`src/weapons/accbank.ts:254-261`:

```ts
const seen = new Set<string>(); const keep: AccItem[] = []; let credits = 0, removed = 0;
for (const a of bank) {
  if (seen.has(a.id)) { credits += ACC_SCRAP; removed++; } else { seen.add(a.id); keep.push(a); }
}
```

Demo ejecutada con `vite-node` sobre el árbol auditado: 4 copias de `acc:reddot` (tres con `tune = 0.5`, una con `tune = -0.5`) → `removed=3`, `credits=24`, `kept=1`, `tunes=[0.5]`. La UI las apila como dos pilas (`workshop.ts:164-174`), así que la copia con `-0.5` se destruye como si fuera duplicado exacto. Lo esperable: `removed=2`, `credits=16`, `kept=2` (un `0.5` y un `-0.5`).

Parche propuesto (sin aplicar):

```ts
const key = (a: AccItem) => `${a.id}|${a.tune ?? 0}`;
// ...
if (seen.has(key(a))) { credits += ACC_SCRAP; removed++; } else { seen.add(key(a)); keep.push(a); }
```

Tests propuestos en `tests/accdupes.test.ts`:
1. dos copias con la misma id y distinto `tune` → `removed: 0`, `bank.length: 2`;
2. tres copias, dos con `tune 0.5` y una con `-0.5` → `removed: 1`, `credits: 8`, se conservan ambos ajustes;
3. copias exactamente iguales (misma id y mismo `tune`) → `removed: 1`.

## 4. Código residual y decisiones abiertas

- `stage()` (`workshop.ts:255-262`) llama a `commit()` en el acto y limpia `pending` (comentario explícito de estilo Gunsmith: sin confirmar constantemente). Por eso `pending`, `showBefore`, las tarjetas antes/después (`134`), los botones `data-act="confirm|cancel|ab"`, `Enter` en `key()` (`572`), `Tab` (`575`) y gamepad 5 (`582`), y las pistas de `#ws-foot` (`146-147`) son inalcanzables. No es un fallo funcional: es deuda que confunde la lectura y atrapa `Tab`.
- `inspect` es inalcanzable desde `main.ts` (solo `main.ts:2819` lo fuerza a `false`).
- Claves i18n del taller: existen en `src/i18n.ts` y `src/i18n-menus.ts`; `tests/i18n.test.ts` pasa. Quedan textos huérfanos de la UI de confirmación/A-B.

Decisión propuesta antes de tocar código: (a) mantener el autocommit y borrar el código muerto y textos, o (b) recuperar el flujo de confirmación/previsualización A-B. Recomendación: (b) si se busca paridad Gunsmith (comparar antes de aplicar), (a) si se respeta la decisión ya tomada; en ambos casos, resolver `Tab`.

## 5. Usabilidad y accesibilidad

**Teclado y foco**
- `workshop.ts:575`: `key("Tab")` devuelve siempre `true` y `main.ts:2643` hace `preventDefault()` → **Tab queda anulado** en todo el taller. No se puede saltar entre regiones con Tab; solo flechas vía `MenuNav` (`common.ts:336-376`, `main.ts:2635-2636`). Con el código muerto de `pending`, Tab no cumple ninguna función.
- `.zone[data-zone]` (`workshop.ts:156`) es `<div tabindex="0" data-nav>` sin `role="button"` ni manejo de Enter/Espacio en `key()`: recibe foco pero no se activa con teclado (el clic está en `click()` 523-525, solo ratón). Debería ser `<button>` o `role="button"` + Enter/Espacio.
- Swatches de acabado (`workshop.ts:197`): `<button title="…">` con solo color; sin texto ni `aria-label` → botón sin nombre accesible.
- Tras `render()` se reemplaza `innerHTML` de `#ws-list`, `#ws-card` y `#ws-side` (`118-148`): el foco se pierde salvo restauraciones puntuales (`503, 524, 527-528, 535, 541, 550, 375, 384`). No se restaura tras `stage`/`commit`, `undo`, `dupes`, `bsort`, abrir/cerrar loadouts, `tuneInput` ni aplicar un loadout. Al pulsar Enter sobre un accesorio el foco cae a `<body>`; `nav.current` queda nulo y hay que pulsar Enter/Espacio o una flecha (`main.ts:2642`).
- `#ws-why` (`workshop.ts:185`) y `#toast` (`index.html:34`) no tienen `aria-live`/`role="status"`: un lector no anuncia el motivo de no encaje, la ayuda ni los toasts (aplicada, deshecho, duplicados). Los botones de desmontar deshabilitados explican el motivo solo en `title` (no enfocable).
- `#workbench` (`index.html:61`) no tiene `role="dialog"`/`aria-modal` ni etiqueta; al abrir solo se hace `nav.first()` a los 0 ms (`main.ts:818`). Escape/Backspace vuelve (`main.ts:2637`), `KeyE` cierra (`2639`), `KeyZ` deshace, `KeyX` desmonta, `KeyR` renombra.
- El giro/zoom 3D no tiene alternativa de teclado.

**Textos, contraste y movimiento**
- `menus.css` define `--fs: clamp(13px, .95vw, 15px)` (17-18), pero el taller usa `10px`/`11px`/`12px` (`.why` 12px en 318, `.bankitem .tn`/`.bankitem .ak` 10px en 270/295, `.tune .tunefx`/`.tune .why` 11px en 266/269, `.showcap .rar` 10px) y opacidades reducidas en piezas no aptas o deshabilitadas (`.zone.off` 0.5 en 254, `.slotbtn.off` 0.4 en 281, `.bankitem.nofit` 0.6 en 299, `.bankitem:disabled` 0.35 en 301, `.swatch:disabled` 0.35 en 323), por debajo de AA en texto pequeño. Revisar contraste de `.zone.off`, `.slotbtn.off`, `.bankitem.nofit` y `.chip:disabled`.
- No hay `@media (prefers-reduced-motion: reduce)`: `autoSpin` (`common.ts:247-248`) y las transiciones ≤120 ms no se atenúan; el giro automático continuo es el mayor riesgo vestibular.
- Líneas SVG (`index.html:67`) y `.reticle-prev` (`workshop.ts:484`) con `aria-hidden="true"` (correcto).

## 6. Rendimiento (objetivo RX 580, 1080p)

Mediciones reales con `vite-node` sobre el árbol auditado (arma `gen.generate(42, "rifle")`: modular-long, spec de 2368 bytes; banco sintético de 20/60/120 piezas; 1000 iteraciones):

| Operación | Medida |
|---|---|
| `canMount` por pieza (ajuste variado) | ~0.31 ms/pieza (1000×`canMount(optic, reddot)` = 306 ms) |
| `side()` completo con banco de 20 / 60 / 120 piezas | mediana 5.1 / 16.2 / 17.6 ms; máximo 8.6 / 26.6 / **42.0 ms** |
| `structuredClone`+`attach`+`computeStats` (preview) | ~0.11 ms; `structuredClone(spec)` 0.06 ms |
| `structuredClone(spec + banco 120)` | ~0.40 ms |
| `maxTune(optic)` | despreciable (<0.01 ms) |

Hallazgos:
1. **`render()` (`118-148`) reconstruye todo**: `#ws-list` (con `thumbs.fill`, 126), `#ws-card` (`131-134`), `#ws-side` (`137-142`), `#ws-tags`, `#ws-foot`, y llama a `side()`. Cada clic, filtro, sort o ajuste pasa por ahí. `this.inv.find(x.uid)` se llama dos veces por arma (125).
2. **`side()` (`150-199`) recalcula el encaje de todo el banco en cada render** (`170`), sin caché por (firma de spec, revisión del banco). Con 120 piezas son 17-42 ms de bloqueo del hilo más el DOM; el banco no tiene tope.
3. **`previewStats` (`231-244`) y `explain` (`246-253`) en cada `mouseover`** (`92`, que burbujea desde cualquier hijo): `structuredClone`+`attach`+`computeStats`+`innerHTML` de `.stats` y reescritura de `#ws-why` sin comprobar si ya se previsualiza la misma pieza (`data-acc`). Mover el ratón sobre la lista dispara decenas de recálculos por segundo.
4. **`tuneInput` (`337-357`)** recalcula `computeStats` y reemplaza `#ws-card`.innerHTML completa en cada `input` del range (≈60/s al arrastrar); aplica directo, sin vista previa.
5. **Render 3D continuo**: `main.ts:2974` llama `view.update(dt)` cada frame en `workbench` con `autoSpin` permanente → `renderer.render` + `onSlots` → `drawSlots` (`217-228`) lee `offsetLeft/offsetWidth/offsetTop/offsetHeight` de 4 botones **cada frame** (layout síncrono forzado tras cambios de DOM) y escribe atributos SVG. En RX 580 el visor a dpr≤2 con antialias+ACES es asumible, pero se paga aunque el jugador solo lea estadísticas. Convive con el renderer del juego (1 de cada 4 frames, `main.ts:2983`) y el de `Thumbnails` (`preserveDrawingBuffer: true`, `common.ts:96`).
6. **`Thumbnails.fill` (`common.ts:157-162`)** recorre `img[data-thumb]` y busca con `find` por uid en cada render; `thumbs.forget` (`workshop.ts:271`) invalida la miniatura del arma en cada cambio, así que se regenera al aplicar cada pieza.
7. **Clones**: `applyDirect`/`stage`/`commit`/`undo` clonan spec y banco (0.4 ms con 120 piezas) — aceptable hoy; vigilar si el banco crece sin tope.
8. **`ModelView.show`** se invoca con `void` (`workshop.ts:135`), sin estado de carga ni error visible: si el ensamblado falla o tarda, la vista queda con el modelo anterior o vacía sin aviso. `specSignature = JSON.stringify(spec)` (~2.4 KB) por render.

Objetivo razonable en RX 580: interacción del taller ≤ 8-16 ms de JS (60 fps de UI) y no renderizar el visor 3D si nada cambia.

## 7. Propuesta de piezas por tamaño

**S (una sesión corta, riesgo bajo)**
- **S1.** `scrapDuplicates` por `id|tune` (`accbank.ts:254-261`) + tests en `accdupes.test.ts`.
- **S2.** Resolver `Tab` (quitar el `return true` de `workshop.ts:575` o darle uso real) y decidir el código muerto `pending`/A-B (borrar o reactivar).
- **S3.** `.zone[data-zone]` operable por teclado (`<button>` o `role="button"` + Enter/Espacio); swatches de acabado con `aria-label`/texto; `aria-live="polite"` en `#ws-why` y `role="status" aria-live="polite"` en `#toast`; motivo de deshabilitado de desmontar en texto o `aria-describedby`.
- **S4.** Restaurar foco tras `render()` de forma sistemática (recordar selector/`data-nav` enfocado antes del innerHTML y reenfocarlo después) y tras `stage/commit/undo/dupes/bsort/loadouts/tuneInput`.
- **S5.** `@media (prefers-reduced-motion: reduce)` → `autoSpin = false` por defecto; no girar si el visor no está visible.
- **S6.** Revisar tamaños y opacidades de texto pequeño del taller en `menus.css` para contraste AA.

**M (1-2 días, rendimiento y claridad)**
- **M1.** Memoizar `canMount` por (firma de spec, revisión del banco, id/tune), invalidando en `changed`/`commit`/`undo`. Reduce `side()` de 17-42 ms a ~0 con banco estable.
- **M2.** Guardar en `previewStats`/`explain` la última pieza previsualizada (salir pronto si no cambia `data-acc`), escuchar `mouseover` solo en `.bankitem` y agrupar con `requestAnimationFrame`.
- **M3.** `tuneInput`: actualizar solo el bloque de estadísticas durante el arrastre (o aplicar `weaponCard` al `change`/`blur`) en vez de reemplazar `#ws-card` en cada `input`.
- **M4.** `drawSlots`: cachear la geometría de los botones (`offset*`) y recalcular solo en `resize`/cambio de layout; no llamar a `onSlots` si el punto no cambia. Pausar `view.update`/auto-spin con `document.hidden` o sin interacción reciente.
- **M5.** Render por regiones (lista / ficha / banco / pie): `tileHTML` con `cmp` equipado, `inv.find` una vez por arma, `thumbs.fill` con índice `Map<uid, Item>`.
- **M6.** Estado de carga/error en `ModelView.show` y `specSignature` sin `JSON.stringify` completo (solo campos que afectan al modelo).
- **M7.** Limpiar restos muertos (`inspect` si no se usa, textos i18n huérfanos) una vez decidido S2.

**L (Gunsmith completo, varias tandas)**
- **L1.** Vista previa 3D del accesorio en hover/selección (pieza o copia temporal en `ModelView`, sin tocar banco) y resaltado de la ranura.
- **L2.** Picking de ranuras en el visor (raycast contra `mounts`/mallas) para elegir zona desde el 3D, además de los botones.
- **L3.** A/B funcional con confirmación (o comparador fijo antes/después) si se elige la opción (b) de S2, con coste de render acotado.
- **L4.** Presets por arma y por ranuras, renombrar/duplicar/reordenar, validación y migración de partida; subir `LOADOUT_MAX` solo si la UI lo aguanta.
- **L5.** Ampliar zonas/ajuste múltiple si el diseño lo pide y, si el banco puede crecer sin tope, evaluación de encaje perezosa/por lotes (eventual worker); los 17-42 ms actuales con 120 piezas son la línea base a batir.

## 8. Plan en 3 tandas priorizadas

1. **Tanda 1 — corrección y accesibilidad (piezas S):** S1-S6. Hecho cuando: `accdupes.test.ts` ampliado en verde; recorrido completo del taller con teclado (Tab, flechas, Enter, Esc, X, Z, R) sin perder el foco; motivo de encaje y toasts anunciados por lector; sin giro automático con reduced-motion; contraste revisado.
2. **Tanda 2 — rendimiento en RX 580 (piezas M):** M1-M6 (+M7). Hecho cuando: medición antes/después con `vite-node`/perfilado: `side()` con 120 piezas ≤ 5 ms (objetivo ~0 con caché), hover sin `innerHTML` si la pieza no cambia, frame del taller sin layout forzado en `drawSlots`, sin render 3D con pestaña oculta; interacción percibida ≤ 16 ms.
3. **Tanda 3 — paridad Gunsmith (piezas L):** L1-L5, empezando por L1/L2 (valor visible) y L4; L3 según la decisión de S2 y L5 solo si el diseño lo pide.

## 9. Evidencia ejecutada

- Tests base (vitest 2.1.4 en el worktree aislado, base `ee3469e`): ✓ `tests/i18n.test.ts` (1), ✓ `tests/accdupes.test.ts` (4), ✓ `tests/acctune.test.ts` (6), ✓ `tests/workshopflow.test.ts` (5), ✓ `tests/workshop.test.ts` (5), ✓ `tests/accbank.test.ts` (8). `tests/loadouts.test.ts`: no completado dentro del tiempo de la auditoría (máquina remota muy cargada); no se observó fallo en la primera pasada conjunta, pero queda pendiente de verificación.
- Demo `scrapDuplicates`: 4 copias (0.5, -0.5, 0.5, 0.5) → `removed=3 credits=24 kept=1 tunes=[0.5]`.
- Benchmark `canMount`/`side`/clones: script temporal fuera del repo ejecutado con `vite-node`; resultados en la tabla de §6.
- No se abrió el juego ni Chrome; no se modificaron `src/`, `tests/` ni configuración.
