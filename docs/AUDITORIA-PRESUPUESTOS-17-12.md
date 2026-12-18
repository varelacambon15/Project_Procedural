# Auditoría de presupuestos de assets (17-12)

Herramienta: `node tools/auditoria-presupuestos.mjs [--json f.json] [--md f.md]`. Solo lee el repositorio: no usa
Chrome, no carga el juego y no borra nada. Base: `ee3469e`. Tarda unos 2 s.

> **Fuera de alcance:** el límite de **350 draw calls** es de *ejecución* (runtime): depende de qué se dibuja a la vez
> en cada escena, no de lo que hay en disco. Esta auditoría no lo mide ni lo puede medir.

## Qué mide y cómo

- **Servido** = todo `assets/`: `vite.config.ts` tiene `publicDir: "assets"`, que se copia tal cual a `dist/`.
- **Tris (GLB)**: se leen de la cabecera glTF de cada GLB (índices / 3; sin índices, vértices / 3), una vez por cada nodo con malla.
- **Tris (manifest)**: se toma el campo `triangles` de `assets/weapons/manifest.json`, agrupado por tipo de arma.
- **Texturas**: se cuentan las imágenes embebidas en los GLB (por `mimeType`) y los ficheros sueltos png/jpg/ktx2/webp.
- **Posibles huérfanos**: GLB o texturas cuyo nombre no aparece en ningún sitio que los cargue. Se buscan:
  - en `src/` y en los `*.html`;
  - en los JSON servidos (`manifest`);
  - en las rutas de plantilla del código (p. ej. `arm_mediana_${f}.glb`).

  Es una heurística: **solo se listan, no se borran**.

## Resultado: servido 336,8 MB = 421 % del tope de 80 MB

| Bloque | MB | % de 80 MB |
|---|---:|---:|
| Armas (`weapons/*`) | 247,6 | 310 |
| Audio (`music` + `sonidos`) | 70,2 | 88 |
| Resto (enemigos, equipo, hall, sala, granadas…) | 19,0 | 24 |

### Por carpeta

| Carpeta | Archivos | MB | % de 80 MB | GLB | Tris (GLB) | Audio MB | Texturas MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| weapons/kit39 | 181 | 152,9 | 191,1 | 181 | 1.461.946 | 0 | 0 |
| music | 23 | 40,7 | 50,9 | 0 | 0 | 40,7 | 0 |
| sonidos | 615 | 29,4 | 36,8 | 0 | 0 | 29,4 | 0 |
| weapons/quaternius | 48 | 15,4 | 19,3 | 48 | 140.526 | 0 | 0 |
| weapons/kit | 124 | 14,9 | 18,6 | 124 | 138.072 | 0 | 0,43 |
| weapons/modern | 30 | 12,7 | 15,9 | 30 | 118.699 | 0 | 0,01 |
| weapons/pmw | 21 | 12,6 | 15,7 | 21 | 89.547 | 0 | 3,15 |
| weapons/misc | 39 | 11,0 | 13,7 | 24 | 63.019 | 0 | 5,76 |
| weapons/wp2 | 34 | 9,7 | 12,1 | 34 | 87.817 | 0 | 0 |
| weapons/cosmo | 29 | 5,7 | 7,2 | 29 | 54.503 | 0 | 0,03 |
| weapons/asimov | 7 | 4,8 | 6,0 | 7 | 39.160 | 0 | 0 |
| equipo3d | 25 | 4,6 | 5,7 | 25 | 72.252 | 0 | 0 |
| weapons/zsky | 18 | 4,3 | 5,4 | 18 | 39.076 | 0 | 0 |
| enemigos | 18 | 3,9 | 4,9 | 18 | 66.320 | 0 | 0 |
| equipo | 22 | 3,9 | 4,9 | 0 | 0 | 0 | 3,91 |
| hall | 16 | 2,2 | 2,8 | 8 | 17.811 | 0 | 1,17 |
| weapons (manifest, json) | 2 | 1,9 | 2,4 | 0 | 0 | 0 | 0 |
| grenade | 2 | 1,9 | 2,3 | 2 | 2.188 | 0 | 1,77 |
| sala | 9 | 1,5 | 1,8 | 4 | 9.764 | 0 | 0,94 |
| weapons/iron | 26 | 1,0 | 1,2 | 26 | 11.480 | 0 | 0 |
| weapons/pulidas | 1 | 0,7 | 0,8 | 1 | 6.005 | 0 | 0,01 |
| armaduras | 6 | 0,5 | 0,7 | 3 | 3.350 | 0 | 0,40 |
| shaft | 4 | 0,5 | 0,6 | 2 | 2.224 | 0 | 0,30 |

Tris de todos los GLB servidos: **2.423.759**.

### Tris del manifest de armas por categoría

376 armas, 124 piezas de kit y 13 miras de hierro. Total de tris del manifest: **1.236.342**.

| Categoría | Armas | Excluidas | Tris | Tris activas | Máx. (id) |
|---|---:|---:|---:|---:|---|
| rifle | 103 | 8 | 345.189 | 336.729 | 13.894 (x-fusil-3) |
| smg | 66 | 12 | 256.209 | 246.937 | 13.348 (x-mgp7) |
| sniper | 46 | 3 | 192.850 | 189.125 | 13.136 (w-barrett) |
| pistol | 60 | 7 | 139.136 | 132.976 | 5.913 (x-k-morava-9) |
| shotgun | 42 | 4 | 116.591 | 113.073 | 13.124 (x-p5-esc1) |
| lmg | 13 | 0 | 77.029 | 77.029 | 7.840 (x-k-volkov-k) |
| revolver | 25 | 2 | 60.298 | 58.508 | 5.680 (x-p4-nagant) |
| bullpup | 11 | 3 | 42.146 | 34.438 | 7.431 (x-k-mauler-b) |
| accessory | 8 | 0 | 3.492 | 3.492 | 832 (q-acc-silencer-3) |
| launcher | 1 | 0 | 2.144 | 2.144 | 2.144 (a-launcher) |
| flamethrower | 1 | 1 | 1.258 | 0 | 1.258 (c-flamethrower) |

### Texturas por formato

| Origen | PNG MB | JPG MB | KTX2 MB | Otros MB |
|---|---:|---:|---:|---:|
| Embebidas en GLB | 8,44 | 0 | 0 | 0 |
| Sueltas | 9,44 | 0 | 0 | 0 |

No hay ni KTX2 ni JPG: todas las texturas son PNG (17,9 MB en total, el 5 % de lo servido).

### Posibles huérfanos (solo lista; no se borra nada)

| Fichero | KB | Nota |
|---|---:|---|
| `equipo/_hoja_lote1.png` | 568 | Hoja de contacto de revisión (encargo 27); no la carga el juego. |
| `shaft/shaft_marco.glb` | 47 | Lo exporta `shaft_cabina.py`, pero `src/` no lo carga. |
| `shaft/shaft_marco.png` | 146 | Foto del anterior. |

Además se sirven **40 GLB de armas excluidas** (13,2 MB): 29 de cosmo, 9 de quaternius y 2 de misc. No son huérfanos, porque el manifest las lista, pero nunca salen en el juego.

## Lectura (números, no opiniones)

1. **El tope de 80 MB se supera 4,2 veces.** Solo `weapons/kit39` (191 %) o solo el audio (88 %) ya lo pasan por sí solos.
2. **kit39 es geometría pura sin comprimir**:
   - son 181 GLB sin texturas, con 1,46 M de tris;
   - salen a ~110 bytes por triángulo, igual que quaternius (115): sin Draco ni meshopt;
   - el GLB más pesado es `x-k-krone-21` (20.669 tris, 2,1 MB).
3. **El audio pesa 70 MB**: la música son 23 ficheros y 40,7 MB.
4. **Las texturas no son el problema**: suman 17,9 MB.
5. **Excluidas y huérfanos** son 13,9 MB recuperables sin tocar nada visible.

## Palancas (sin aplicar, no se ha tocado el juego)

| Palanca | Ahorro estimado | Coste / riesgo |
|---|---|---|
| Compresión meshopt (o Draco) de `weapons/**` | ~60–70 % de 247 MB (estimación típica para geometría pura; **no medido**) | Decodificador en el cargador. Hay que re-verificar el contrato kit39: nodos, anclas, perfiles. |
| No servir las 40 excluidas, ni `_hoja_lote1.png` ni `shaft_marco.*` | 13,9 MB medidos | Bajo: hay que filtrar la copia de `publicDir` o moverlos. |
| Música en streaming, o carga diferida por escena | hasta 40,7 MB del arranque | Hay que medir la carga real por escena (**no medido**). |
| Separar «servido» de «descargado al inicio» | — | Esta auditoría mide lo servido. Lo que se descarga al arrancar depende de qué cargue cada escena; no se ha medido. |

## Verificado y no visto

- **Verificado**:
  - la herramienta corre en ~2 s y es reproducible: solo lee ficheros;
  - los 605 GLB se leyeron sin error;
  - la lista de huérfanos se depuró contra rutas de plantilla: `arm_mediana_*` sí se carga en `armormodel.ts`.
- **No medido**:
  - qué se descarga de verdad al arrancar cada escena;
  - cuánto ahorraría meshopt o Draco.
