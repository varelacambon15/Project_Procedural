# Estándar de props de Blender (hall) — 17-12

Piloto con 3 props que hoy se construyen con `BoxGeometry` en `src/game/hallprops.ts`:

| Prop | Sustituye en `hallprops.ts` | Tris (límite 2.000) | GLB | Foto |
|---|---|---:|---:|---|
| `maquina_bebidas` | `box(1.3, 2.1, 0.9)` de «vending» y sus cajas del frente | 964 | 76 KB | `docs/img/hall_maquina_bebidas.png` |
| `banco` | las 4 cajas de cada banco de «benches» | 952 | 57 KB | `docs/img/hall_banco.png` |
| `caja_suministros` | `box(s, s, s)` + cincha de «crates» | 1.240 | 77 KB | `docs/img/hall_caja_suministros.png` |

Archivos:
- Guiones: `tools/blender/hall/<id>.py` y la base común `tools/blender/hall/_props.py`.
- Salida: `raw/hall_v2/<id>.glb` y `<id>.png`. No se sirve: **el juego no los carga** y la escena no se ha tocado.

Se generan con `blender.exe -b --python tools/blender/hall/<id>.py`. El test es
`tests/hall_props_blender.test.ts` (14 casos) y comprueba:
- el presupuesto;
- los materiales compartidos y su color;
- el origen;
- el frente;
- las medidas de la caja que sustituye.

## Reglas del estándar

1. **Mismas medidas que la caja que sustituyen.** Así siguen valiendo, sin tocar el juego:
   - la colisión (`Box3`);
   - los planos de canvas (escaparate, rótulos);
   - los puntos de uso.

   El test lo mide con estas tolerancias:
   - máquina: ±3 cm;
   - banco: ±4 cm;
   - caja: ±9 cm, por las asas laterales.
2. **Presupuesto duro en el guion.** Cada guion para con `PRESUPUESTO EXCEDIDO` si la malla construida pasa de 2.000 triángulos.
   - No se decima a ciegas: `_props.cerrar` comprueba el total **antes** de exportar.
   - `exportar_glb` recibe el mismo límite, así que nunca llega a decimar.
3. **Materiales Principled compartidos.** `_props.materiales()` define 10 materiales `hall_*`:
   - tienen los colores de los `MeshStandardMaterial` de `hallprops.ts`;
   - se llaman igual en todos los GLB;
   - permiten fusionar mallas por material al integrarlos, lo que ahorra draw calls.

   No hay texturas. Lo emisivo (`hall_emisivo_ambar`) es material emisivo y no añade **ninguna luz nueva**.
4. **Origen y pivote.** El origen va en el centro de la base, apoyado en el suelo (y = 0 en el GLB).
   - El frente es **+X**: es la convención de `_comun.py` y del kit del hall.
   - Al integrar en un grupo del hall, cuyo frente es +Z, se aplica `rotation.y = -Math.PI / 2`.
   - Equivalencia de ejes: `x_juego = +Y_blender`, `y_juego = Z_blender`, `z_juego = X_blender`.
   - Excepción: las cajas del juego se colocan por su **centro** (`y = s/2`). El GLB va por la base, así que se pone en `y = centro − s/2`.
   - La caja pequeña (0,7 m) es el mismo GLB a escala uniforme 0,7 / 0,9.
5. **Una malla por pieza con nombre en español.** `_comun._renombrar` numera las repetidas (`pata_1`, `pata_2`…), lo que permite buscar piezas por nombre (el test busca `escaparate_fondo`).
6. **Foto de revisión** en Cycles, 640 × 320, con fondo transparente. Es solo para que la mire el director: no es un asset.

## Qué copiar de `_comun.py` (r1) y qué no

| Copiar / usar | Por qué |
|---|---|
| `limpiar`, `mat`, `caja`, `cil`, `poli`, `acabar(bisel, segs, borde)` | Son primitivas y acabado probados en más de 30 objetos. `segs=1` da 44 tris por caja biselada, y así se ve el coste de cada pieza. |
| `exportar_glb(limite, salida)` | Es el único punto de exportación. Hace todo esto: aplica transformaciones, centra en la base, renombra, valida mallas y corta el ruido de los materiales. |
| `foto(**kw)` con su estudio y su sombra | Es la foto de revisión homogénea con el resto de assets. |
| La comprobación `VERSION == "r1"` | Si alguien cambia `_comun.py`, los guiones fallan en vez de exportar algo distinto. |

| **No** copiar | Por qué |
|---|---|
| Confiar en `_decimar` / `_recortar_resto` | Reparten el exceso por tamaño y estropean piezas pequeñas sin avisar. Un prop del hall debe caber en su presupuesto por construcción, y por eso `_props.cerrar` falla antes. |
| La salida por defecto `GLB_DIR = raw/pack9_equipo` | Esa es la carpeta del equipamiento. Cada familia fija su salida: `_props` usa `raw/hall_v2` y deja `EQUIPO_DIR` para las fotos. |
| `mat(..., variacion=…)` para notarlo en el juego | El ruido de rugosidad solo sale en la foto, porque el GLB lleva un valor constante. Se puede usar, pero no hay que contar con él. |
| `mat(..., transmision=…)` | Al exportar se convierte en alfa 0,35. El «cristal» del hall es un material oscuro opaco (`hall_cristal`). |
| Las luces de `contenedor_carga.py` (9.000 / 3.500 W) | Con colores vivos dejaban la foto lavada. `_props.cerrar` usa la mitad. |
| Copiar `renombrar()` y `luz_frente()` en cada guion | Ya están en `_comun` / `_props`. Duplicarlos es lo que hacen los guiones antiguos del hall. |
| Expresiones como `rot=(…) if False else …` (en `contenedor_carga.py`) | Es código muerto que confunde. Pon el valor directo. |

## No visto en juego

- Los GLB no están integrados: no se han medido draw calls ni el aspecto en la escena real.
- Al integrarlos, conviene fusionar por material:
  - si cada pieza queda como malla propia, se dibujan 30–43 mallas por prop;
  - si se fusiona, quedan 3–5 por prop.
- Esa integración queda fuera de este encargo: es runtime, con el límite de 350 draw calls.
