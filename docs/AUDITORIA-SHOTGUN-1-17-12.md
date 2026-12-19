# Auditoría shotgun_1 — rework del cajón (17-12)

Rama `sonnet/shotgun-1-17-12`, base `ee3469e`. Alcance: solo `raw/kit39/shotgun_1/`
(GLB + manifest) y su entrada de catálogo; el contrato del kit (`raw/kit39/LEEME_integracion.md`)
no se toca: mismas 6 piezas, mismos puntos de unión, escala real, 1 material por pieza,
cañón solo en `guardamanos_canon`, <6.000 tris raw. Reproducible con
`node tools/shotgun1-rework.mjs ee3469e` (idempotente: parte del GLB de la base).

## Qué cambia (solo el cajón, piezas `cuerpo` y `guardamanos_canon`)

| Paso | Qué | Tris |
|---|---|---|
| A | Biseles 1,5 mm (hundido 0,5 mm) en las 6 caras planas del cuerpo (bloques ±z, panel ±z, frente +x, trasero −x), inset por vértice acotado a la silueta original | +170 |
| B | Inset de 4 mm de toda la sección del collar del guardamanos (x 0,0769..0,0965) hacia (y=0,1791, z=0): separa el guardamanos del cajón y quita el z-fight del tapón coplanar a x=0,0769 | 213 tris tocados |
| C | Ventana de expulsión: marco-anillo macizo sobre el panel +z (exterior x±0,0325 / y 0,1515..0,1860; interior x±0,030 / y 0,1540..0,1835) + perno | +44 |
| D | 4 tornillos hexagonales (x=±0,062, y=0,170, r=0,003, cara ±z, cabeza a ±0,0518) | +64 |
| F | Banda ventilada: 6 cajas de raíl sobre el cañón (x 0,140..0,4198, y 0,2210..0,2298, z±0,007), sin cara −y (enterrada en la pared) | +60 |

Descartado: **E) estrías laterales del guardamanos** — el perfil de dos lóbulos con cintura
hace que el inset por normales quede inestable (flotación); no aporta lo suficiente.

## Antes / después

| Métrica | Antes | Después |
|---|---|---|
| tris raw total | 2.217 | 2.555 (<6.000 ✓) |
| `guardamanos_canon` | 544 | 604 |
| `cuerpo` | 369 | 647 |
| culata / empunadura / cargador | 958 / 320 / 26 | igual (intocados) |
| bbox arma | [[−0,4807,0,−0,0522],[0,4807,0,2524,0,0522]] | igual |
| largo_m / alto_m | 0,9615 / 0,2523 | igual |
| anclas (8) | — | idénticas byte a byte |
| asset en juego | 4.477 tris | 2.555 tris (mismo pipeline `build-assets`) |

## Evidencia numérica (sin imágenes; cortes ASCII + intervalos a 0,1 mm)

- Collar (corte x=0,085): sección y 0,1291..0,2291, z ±0,0456 — exactamente el inset de 4 mm.
- Ventana +z (z=0,0495): en x=0,0005 material solo en y [0,1516,0,1539] y [0,1836,0,1860]
  (muros del marco) con el hueco vacío; en x=0,031 muro sólido [0,1516,0,1860]; en x=0,033 vacío.
- Cara −z: en x=0,0005 y x=0,031 vacío → la ventana es solo del lado +z (como el expulsor real).
- Tornillos: en y=0,1705, z=±0,0495 → [−0,0645,−0,0595] y [0,0595,0,0645] (cabezas de ~6 mm).
- Banda ventilada (corte x=0,155): banda y 0,221..0,230, z ±0,007.
- Silueta: 0 vértices fuera del original; minX del cuerpo −0,07692 = base.
- Z-fight: el tapón del collar queda a 4 mm de sección del frente del cajón (antes, coplanar).

## Verificación

- Checks internos del script (collar, |z| tornillos, marco, tris de raíl, GLB reparsea): OK.
- `npx tsc --noEmit` → 0.
- `tests/kit.test.ts` → 6/6; `tests/pack6.test.ts` → 12/12;
  `tests/compat.test.ts` + `tests/polish22b.test.ts` → 13/13 (`--minWorkers=1 --maxWorkers=2`).
- `npx vite-node tools/shotgun1-variantes.ts` → 3/3 combinaciones laterales montadas
  con la puerta real `longGunOk=true` (largo 0,89–1,07 m, alto 0,21–0,31 m).
- `git diff` de manifest/catálogo: solo campos de `shotgun_1`; manifest del juego: solo la
  entrada `x-shotgun-1` (375/376 armas byte-idénticas, orden de ids igual).
- Sin REFUSAL: ningún modelo se negó.

## Atajos y riesgos (para el director)

1. **`tools/weapon-jobs.mjs` exige `raw/pack19_kermet/juego/<arma>/manifest.json` al importar**
   y en este worktree solo está el `catalogo.json` (0 ficheros trackeados en pack19).
   `build-assets` no arrancaba. Parche temporal de un `try/catch` (stub), ejecutado el build
   y **restaurado con `git checkout --` antes del commit** (quedó en cero: sin diff).
   shortcut: datos de pack19 ausentes en este worktree; mejorarlo cuando pack19 esté completo.
2. Se añadió `raw/pack2` al sparse-checkout del worktree (falta para los catálogos que
   `weapon-jobs`/`own-sights` leen al importar). Config local, no cambia el repo.
3. Un vértice del bisel sobresalía 0,37 mm en un contorno cóncavo del trasero: acotado el
   inset a la silueta original de la región (re-ejecución idempotente, verificado).

## Commits

- `d0d738d` rework raw (GLB + manifest + catálogo + `tools/shotgun1-rework.mjs` + `tools/medir-kit39.mjs`)
- `adfe00d` regeneración del asset del juego
- `142d627` `tools/shotgun1-variantes.ts` (3/3)
- este documento
