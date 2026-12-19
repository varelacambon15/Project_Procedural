# Auditoría MP412REX — 17/12 (worktree `PP-mp412rex-17-12`, rama `sonnet/mp412rex-17-12`)

Doble encargo (`_docs/ENCARGOS-ARMAS-17-12.md`, línea MP412REX): separar materiales y arreglar las
fotos V017/V018 (dos combinaciones iguales). Medición reproducible antes/después con
`node tools/audit-mp412rex.mjs` (raw) y `node tools/medir-kit39.mjs --juego x-p6-mp412rex` (juego);
el activo se regenera con `node tools/build-assets.mjs x-p6-mp412rex`.

## 1. Materiales (hecho)

Raw: 4 materiales, 1 liso por pieza (contrato kit39, sin texturas). Antes, todos con `metalness=0`,
`roughness` sin fijar y grises planos; después, color y acabado propios por pieza:

| pieza | antes | después | metal | rough |
|---|---|---|---|---|
| cuerpo (armazón) | `#949494` | `#4a4d52` gunmetal | 0,60 | 0,45 |
| guardamanos_canon (cañón) | `#ababab` | `#b8bcc0` acero claro | 0,90 | 0,30 |
| tambor | `#c3c3c3` | `#c6c9cc` acero pulido | 0,90 | 0,32 |
| empunadura (cachas) | `#020202` | `#17181a` polímero mate | 0 | 0,75 |

- Aplicado a `MP412REX_ensamblada.glb` y a `piezas/*.glb` con `tools/fix-mp412rex.mjs`
  (idempotente: re-ejecutado sin producir cambios distintos); `manifest.json` raw sincronizado
  (`color` = byte/255) y catálogo intacto (sin cambios de geometría: `boca_diametro_m` 0,0432,
  `triangulos_total` 2534, 8 anclas).
- Regenerado el activo de juego: `assets/weapons/kit39/x-p6-mp412rex.glb` con los mismos colores
  (receiver `#4a4d52`, front `#b8bcc0`, grip `#17181a`, magazine `#c6c9cc`); geometría idéntica
  (bounds, joints, sockets y tris 2534 raw / 4643 juego sin cambios).
- Tambor y cañón quedan más claros que el armazón por color y por acabado (metal 0,9 / rough 0,3
  frente a 0,6 / 0,45): se cumple «metal más claro en tambor y cañón» a nivel de activo.
- Medido: la boca (0,0432 m) es el 88 % del diámetro del tambor (0,047–0,0506 m): el cañón ya es
  más fino que el tambor; no se toca su geometría (la pieza `front` es el eje de combinaciones).

### Limitación en runtime (no visto en juego)

`applyFinish` (`src/weapons/finish.ts`) repinta por rol y descarta los colores del modelo:
magazine → `metal` (tambor ✓), grip → `secondary` (cachas ✓), pero receiver y front comparten
`primary` → en juego el cañón sigue con el color del armazón. Cambiarlo en runtime exigiría tocar
`ROLE_SLOT` o el renombrado de materiales de `convert.js:681`, con efecto en todas las armas:
fuera del alcance mínimo de este cambio. shortcut: decidir con el usuario si se quiere el cañón en
`metal` en juego (toque compartido, revisión aparte).

## 2. Proporciones (sin cambios: decisión con evidencia)

- Objetivo considerado: empuñadura ≤ 30 % del alto. Medido en el juego, los 9 revólveres kit39
  van de 49,9 % (magnum) a 70,7 % (rb-454); MP412REX está en **57,9 % (2ª más baja)**, con mediana
  del pack en 62,8 % → dentro de su pack no es una proporción claramente deficiente.
- Con H = 0,0393 (30 % del alto), la puerta `shapeOk` de `generator.ts` exige donantes con la
  empuñadura en [0,7H; 1,25H] = [0,0275; 0,0491] m tras el escalado por ancho; las empuñaduras de
  los 8 donantes miden 0,0537–0,1090 m y ninguna baja de 0,0491 → **0 donantes**: el arma dejaría
  de poder cambiar empuñadura (rompe el test «combinaciones por base» y la propia combinación).
- Además el armazón (`cuerpo`) baja hasta y = 0 en la zona de agarre: recortar la empuñadura es
  rediseñar el receptor (partBounds, joints y sockets), no escalar una malla.
- Decisión: no se toca la geometría. Si se pide acortarla, es una tarea de remodelado del receptor
  acompañada de una revisión de `shapeOk`.

## 3. V017/V018 — combinaciones repetidas (hecho, commit `15eeeca`)

- Causa: los revólveres solo cambiaban `front` (sin culata por `noStock`, empuñaduras de arma corta
  vetadas en `jointOk`, donantes de cargador vacíos) → cada combinación cambiaba 1 pieza.
- Cambio mínimo en `src/weapons/generator.ts`: `jointOk` permite prestar empuñadura entre
  revólveres (`recv.type !== "revolver"`) y `mixLong` exige 2 piezas para `type === "revolver"`
  (frente + empuñadura); alcance: las bases de revólver modulares del pack kit39 (incluida
  `x-k-judge-44`, sin socket de cargador); cargador/tambor intactos. Test nuevo en
  `tests/generator.test.ts` (barrido de 600 semillas, ≥7 bases, 3 combos/base, ≥2 piezas ajenas).

## 4. Comprobaciones

- `npx tsc --noEmit` → 0.
- kit 6/6 + pack6 12/12 + pistols 8/8 (26 tests), grip 6/6 y
  `generator.test.ts -t "combinaciones por base"` 1/1 → todos OK (`--minWorkers=1 --maxWorkers=2`).
- Diffs: 4 colores en el manifest raw + 6 GLB (raw y activo de juego); el manifest del juego no
  cambia de contenido. `raw/pack19_kermet/` sigue sin trackearse: para que `weapon-jobs.mjs` pueda
  leer sus catálogos se copiaron localmente sus 57 `manifest.json` desde el repo principal (nada de
  ese directorio se commitea).
- No visto en juego (sin captura; los workers no abren imágenes).
- Sin REFUSAL (ningún modelo se negó a ninguna parte del encargo).
