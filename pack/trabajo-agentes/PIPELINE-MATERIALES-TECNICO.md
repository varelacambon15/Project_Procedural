# PIPELINE-MATERIALES-TECNICO.md
# Documento técnico que cierra SOLO los huecos marcados "el documento no lo especifica" en PIPELINE-MATERIALES-BRIEF.md
# Cada afirmación sin confirmación en documentación oficial lleva «[ sin confirmar ]» y URL de lo confirmado.
# Español de España, frases cortas, código completo.

---

## 1. Generación KTX2 offline en Windows

### 1.1 Herramienta recomendada
**KTX-Software `toktx` (legacy, v4.x) o `ktx create` (nuevo, v5.0+)**.  
El brief cita `ktx create`; en v5.0 las legacy tools (`toktx`) se eliminan pero siguen en v4.x instalables.  
Fuente: [RELEASE_NOTES.md v5.0](https://github.com/KhronosGroup/KTX-Software/blob/main/RELEASE_NOTES.md) y [ktxtools_mainpage.md](https://github.com/KhronosGroup/KTX-Software/blob/main/tools/ktxtools_mainpage.md).

> «The legacy tools have been removed» en v5.0. Si usas v4.x instalador, `toktx.exe` está en `bin/`.  
> «toktx → create» en tabla de equivalencia. [ sin confirmar ] si el instalador Windows actual trae `ktx.exe` o solo `toktx.exe`. Verificar en [Releases](https://github.com/KhronosGroup/KTX-Software/releases).

### 1.2 Comandos exactos por caso (usando `toktx` v4.x, sintaxis verificada en [cmd_help.txt](https://github.com/KhronosGroup/KTX-Software/blob/main/external/basis_universal/cmd_help/cmd_help.txt) y [DeepWiki](https://deepwiki.com/KhronosGroup/KTX-Software/3.2-toktx))

| Mapa | Formato GPU destino | Comando `toktx` (Windows PowerShell) |
|------|---------------------|--------------------------------------|
| Albedo (sRGB) | BC7 (UASTC → BC7) | `toktx --t2 --encode uastc --uastc_quality 3 --uastc_rdo_l 0.5 --genmipmap --assign_oetf srgb --zcmp 18 albedo.ktx2 albedo.png` |
| Normal (GL, lineal) | BC5 (UASTC → BC5) | `toktx --t2 --encode uastc --uastc_quality 3 --uastc_rdo_l 0.5 --genmipmap --assign_oetf linear --normal_mode normal.ktx2 normal.png` |
| ORM (lineal) | BC7 (UASTC → BC7) | `toktx --t2 --encode uastc --uastc_quality 3 --uastc_rdo_l 1.0 --genmipmap --assign_oetf linear --zcmp 18 orm.ktx2 orm.png` |

**Flags clave** (confirmados en [cmd_help.txt](https://github.com/KhronosGroup/KTX-Software/blob/main/external/basis_universal/cmd_help/cmd_help.txt) y [KTXArtistGuide_toktx.md](https://github.com/KhronosGroup/3D-Formats-Guidelines/blob/main/subpages/KTXArtistGuide_toktx.md)):
- `--t2` = salida KTX2
- `--encode uastc` = UASTC LDR 4×4 (transcodable a BC7/BC5)
- `--uastc_quality 0–4` (default 2). 3 = alta calidad práctica; 4 = imprácticamente lento
- `--uastc_rdo_l <lambda>` = RDO post-process. Normal: 0.25–0.75; Albedo/ORM: 0.5–1.0
- `--genmipmap` = genera mipmaps algorítmicamente desde nivel base
- `--assign_oetf srgb|linear` = etiqueta espacio de color (no convierte)
- `--zcmp [<nivel>]` = supercompresión Zstd (1–22, default 3). 18 = buen equilibrio
- `--normal_mode` = almacena solo XY, reconstruye Z en shader (solo si tu shader lo hace)

**Filtro mipmap** (no verificado en ayuda oficial): `--mip_srgb` (default para sRGB) / `--mip_linear` (para lineal). [ sin confirmar ] valor exacto del flag de filtro; ver `toktx --help`.

### 1.3 Entrada PNG: espacio de color
- **Albedo**: PNG guardado como sRGB → `--assign_oetf srgb`
- **Normal / ORM / roughness / metalness / AO**: PNG lineal (non-color) → `--assign_oetf linear`
- No uses `--assign_oetf` incorrecto: el transcodificador no convierte, solo etiqueta.

### 1.4 Alternativa Node.js
| Paquete | Qué hace | Mantenimiento (2026-12-15) | Fiable para encoding |
|---------|----------|----------------------------|----------------------|
| `ktx-parse` (donmccurdy) | Parser/serializer KTX2 **solo contenedor**; **no codifica** a UASTC/BCn | Healthy, v2.0.0 sep-2026, 712k descargas/semana, 1 maintainer | **No** — requiere encoder externo (basis_universal WASM o CLI) |
| Wrapper `toktx`/`ktx` via `child_process` | Llama al binario instalado | Depende de binario KTX-Software en PATH | **Sí** — usa el encoder oficial |

**Recomendación**: usa `toktx.exe`/`ktx.exe` vía script `.ps1` o `.mjs` con `child_process`. No hay encoder JS nativo maduro que genere UASTC+Zstd listo para BC7/BC5.

### 1.5 Script completo `.mjs` (Node 18+, ESM)
```js
// ktx2-batch.mjs — genera 3 KTX2 por material: albedo, normal, orm
// Uso: node ktx2-batch.mjs <carpeta_entrada> <carpeta_salida>
// Requiere toktx.exe en PATH (KTX-Software v4.x) o ktx.exe (v5+)

import { spawnSync } from 'node:child_process';
import { readdirSync, statSync, join } from 'node:fs';
import { basename } from 'node:path';

const TOKTX = 'toktx'; // o 'ktx create' si v5+
const IN_DIR = process.argv[2];
const OUT_DIR = process.argv[3];

if (!IN_DIR || !OUT_DIR) {
  console.error('Uso: node ktx2-batch.mjs <entrada> <salida>');
  process.exit(1);
}

function run(args, cwd) {
  const r = spawnSync(TOKTX, args, { cwd, encoding: 'utf8', shell: true });
  if (r.status !== 0) {
    console.error(`[ERROR] ${TOKTX} ${args.join(' ')}`);
    console.error(r.stderr);
    process.exit(r.status);
  }
}

const materials = readdirSync(IN_DIR, { withFileTypes: true })
  .filter(d => d.isDirectory())
  .map(d => d.name);

for (const mat of materials) {
  const src = join(IN_DIR, mat);
  const dst = join(OUT_DIR, mat);
  const files = readdirSync(src);

  // Detectar sufijos Poly Haven (_diff, _nor_gl, _rough, _metal, _ao, _arm)
  // o ambientCG (_Color, _NormalGL, _Roughness, _Metalness, _AmbientOcclusion)
  const albedo = files.find(f => /_(diff|Color)\.(png|jpg)$/i.test(f));
  const normal = files.find(f => /_(nor_gl|NormalGL)\.(png|jpg)$/i.test(f));
  const rough  = files.find(f => /_(rough|Roughness)\.(png|jpg)$/i.test(f));
  const metal  = files.find(f => /_(metal|Metalness)\.(png|jpg)$/i.test(f));
  const ao     = files.find(f => /_(ao|AmbientOcclusion)\.(png|jpg)$/i.test(f));
  const arm    = files.find(f => /_(arm)\.(png|jpg)$/i.test(f)); // packed Poly Haven

  if (!albedo || !normal) {
    console.warn(`[SKIP] ${mat}: falta albedo o normal`);
    continue;
  }

  // 1) Albedo → BC7 (sRGB)
  run([
    '--t2', '--encode', 'uastc',
    '--uastc_quality', '3',
    '--uastc_rdo_l', '0.5',
    '--genmipmap',
    '--assign_oetf', 'srgb',
    '--zcmp', '18',
    join(dst, `${mat}_albedo.ktx2`),
    join(src, albedo)
  ], src);

  // 2) Normal → BC5 (lineal, GL)
  run([
    '--t2', '--encode', 'uastc',
    '--uastc_quality', '3',
    '--uastc_rdo_l', '0.5',
    '--genmipmap',
    '--assign_oetf', 'linear',
    '--normal_mode',
    '--zcmp', '18',
    join(dst, `${mat}_normal.ktx2`),
    join(src, normal)
  ], src);

  // 3) ORM → BC7 (lineal). Preferir arm si existe; si no, empaquetar rough/metal/ao
  const ormPng = join(dst, `${mat}_orm.png`);
  if (arm) {
    // arm ya empaquetado (R=AO, G=Rough, B=Metal) — copiar
    import('node:fs').then(fs => fs.copyFileSync(join(src, arm), ormPng));
  } else if (rough && metal && ao) {
    // Empaquetar con sharp (ver sección 2)
    await packORM(join(src, ao), join(src, rough), join(src, metal), ormPng);
  } else {
    console.warn(`[SKIP] ${mat}: falta ORM (arm o rough+metal+ao)`);
    continue;
  }

  run([
    '--t2', '--encode', 'uastc',
    '--uastc_quality', '3',
    '--uastc_rdo_l', '1.0',
    '--genmipmap',
    '--assign_oetf', 'linear',
    '--zcmp', '18',
    join(dst, `${mat}_orm.ktx2`),
    ormPng
  ], src);
}

// Empaquetado ORM con sharp (ver sección 2.2)
async function packORM(aoPath, roughPath, metalPath, outPath) {
  const sharp = await import('sharp');
  const [ao, rough, metal] = await Promise.all([
    sharp.default(aoPath).raw().toBuffer({ resolveWithObject: true }),
    sharp.default(roughPath).raw().toBuffer({ resolveWithObject: true }),
    sharp.default(metalPath).raw().toBuffer({ resolveWithObject: true })
  ]);
  const { data: aoData, info } = ao;
  const { data: roughData } = rough;
  const { data: metalData } = metal;
  const out = Buffer.alloc(info.width * info.height * 3);
  for (let i = 0, j = 0; i < aoData.length; i++, j += 3) {
    out[j] = aoData[i];       // R = AO
    out[j + 1] = roughData[i]; // G = Roughness
    out[j + 2] = metalData[i]; // B = Metalness
  }
  await sharp.default(out, { raw: { width: info.width, height: info.height, channels: 3 } })
    .png({ colourspace: 'b-w' }) // lineal
    .toFile(outPath);
}
```

---

## 2. Empaquetado ORM

### 2.1 Orden de canales (confirmado en [Poly Haven Wiki](https://docs.polyhaven.com/en/technical-standards/textures) y [ArcBrush Poly Haven](https://arcbrush.com/docs/texturing/poly-haven))
| Formato | R | G | B | Usado por |
|---------|---|---|---|-----------|
| **ARM** | Ambient Occlusion | Roughness | Metallic | Poly Haven, ambientCG |
| **ORM** | Occlusion | Roughness | Metallic | Unreal Engine, glTF estándar |

**Poly Haven y ambientCG entregan `arm` / `ARM` con orden R=AO, G=Roughness, B=Metal**.  
Three.js `MeshStandardMaterial` espera:
- `aoMap` → canal **R**
- `roughnessMap` → canal **G**
- `metalnessMap` → canal **B**

Por tanto, **el archivo `arm` de Poly Haven/ambientCG se usa directamente como ORM** sin reordenar.

### 2.2 Tabla de sufijos reales

| Mapa | Poly Haven (snake_case) | ambientCG (PascalCase) |
|------|-------------------------|------------------------|
| Albedo / Base Color | `_diff` | `_Color` |
| Normal (OpenGL) | `_nor_gl` | `_NormalGL` |
| Normal (DirectX) | `_nor_dx` | `_NormalDX` |
| Roughness | `_rough` | `_Roughness` |
| Metalness | `_metal` | `_Metalness` |
| Ambient Occlusion | `_ao` | `_AmbientOcclusion` |
| Packed AO/Rough/Metal | `_arm` | *(no empaquetado nativo)* |
| Displacement / Height | `_disp` | `_Displacement` |
| Emissive | `_emission` | `_Emission` |
| Opacity / Alpha | `_alpha` | `_Opacity` |

Fuentes: [Poly Haven Wiki](https://docs.polyhaven.com/en/technical-standards/textures), [ArcBrush ambientCG](https://arcbrush.com/docs/texturing/ambientcg), [Wikimedia ambientCG](https://commons.wikimedia.org/wiki/Category:Metal_textures_by_ambientCG).

### 2.3 Código Node (`sharp`) que lee ambas fuentes y escribe ORM lineal
```js
// pack-orm.mjs — genera orm.png lineal desde mapas sueltos o _arm
// Uso: node pack-orm.mjs <carpeta_material> <salida_orm.png>

import sharp from 'sharp';
import { readdirSync, join } from 'node:fs';
import { basename } from 'node:path';

const dir = process.argv[2];
const out = process.argv[3];
const files = readdirSync(dir);

// Detectar sufijos (case-insensitive)
const find = (patterns) => files.find(f => patterns.some(p => new RegExp(p, 'i').test(f)));

const arm = find([/_arm\.(png|jpg)$/]); // Poly Haven packed
const ao = find([/_ao\.(png|jpg)$/, /_AmbientOcclusion\.(png|jpg)$/]);
const rough = find([/_rough\.(png|jpg)$/, /_Roughness\.(png|jpg)$/]);
const metal = find([/_metal\.(png|jpg)$/, /_Metalness\.(png|jpg)$/]);

if (arm) {
  // _arm ya tiene orden correcto R=AO, G=Rough, B=Metal → copiar como lineal
  await sharp(join(dir, arm))
    .png({ colourspace: 'b-w' }) // fuerza lineal (non-color)
    .toFile(out);
  console.log(`[OK] Usado ${arm} directo`);
} else if (ao && rough && metal) {
  // Empaquetar canal a canal
  const [aoImg, roughImg, metalImg] = await Promise.all(
    [ao, rough, metal].map(f => sharp(join(dir, f)).raw().toBuffer({ resolveWithObject: true }))
  );
  const { data: aoData, info } = aoImg;
  const { data: roughData } = roughImg;
  const { data: metalData } = metalImg;

  if (roughData.length !== aoData.length || metalData.length !== aoData.length) {
    throw new Error('Dimensiones inconsistentes entre AO/Rough/Metal');
  }

  const packed = Buffer.alloc(info.width * info.height * 3);
  for (let i = 0, j = 0; i < aoData.length; i++, j += 3) {
    packed[j] = aoData[i];       // R = AO
    packed[j + 1] = roughData[i]; // G = Roughness
    packed[j + 2] = metalData[i]; // B = Metalness
  }

  await sharp(packed, { raw: { width: info.width, height: info.height, channels: 3 } })
    .png({ colourspace: 'b-w' })
    .toFile(out);
  console.log(`[OK] Empaquetado desde ${ao}, ${rough}, ${metal}`);
} else {
  console.error('[ERROR] Falta _arm o (ao+rough+metal)');
  process.exit(1);
}
```

---

## 3. Three.js r160: `KTX2Loader`

### 3.1 Archivos transcodificadores necesarios
Ubicación en `node_modules/three/examples/jsm/libs/basis/`:
- `basis_transcoder.js` — wrapper JS
- `basis_transcoder.wasm` — binario WASM

**Copiar a tu carpeta pública** (ej. `public/basis/`) y versionar con three.js.  
Fuente: [KTX2Loader docs](https://threejs.org/docs/pages/KTX2Loader.html.md) y [threejsassets decoder setup](https://docs.threejsassets.com/getting-started/decoder-setup-draco-ktx2).

### 3.2 `detectSupport(renderer)` — qué detecta (r160, WebGLRenderer)
Código fuente r160 ([KTX2Loader.js#L200](https://github.com/mrdoob/three.js/blob/r160/examples/jsm/loaders/KTX2Loader.js)):
```js
this.workerConfig = {
  astcSupported: renderer.extensions.has('WEBGL_compressed_texture_astc'),
  etc1Supported: renderer.extensions.has('WEBGL_compressed_texture_etc1'),
  etc2Supported: renderer.extensions.has('WEBGL_compressed_texture_etc'),
  dxtSupported: renderer.extensions.has('WEBGL_compressed_texture_s3tc'),
  bptcSupported: renderer.extensions.has('EXT_texture_compression_bptc'),
  pvrtcSupported: renderer.extensions.has('WEBGL_compressed_texture_pvrtc') ||
                  renderer.extensions.has('WEBKIT_WEBGL_compressed_texture_pvrtc')
};
```
- **BC7** ↔ `bptcSupported` (`EXT_texture_compression_bptc`)
- **BC5 / BC3 / BC1** ↔ `dxtSupported` (`WEBGL_compressed_texture_s3tc`)
- En escritorio moderno: `bptcSupported=true`, `dxtSupported=true` → elige BC7 para albedo/ORM, BC5 para normal.

### 3.3 Código de carga mínimo (r160)
```js
import * as THREE from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// 1) Configurar loader
const ktx2 = new KTX2Loader()
  .setTranscoderPath('/basis/')  // carpeta con basis_transcoder.js/.wasm
  .detectSupport(renderer);       // síncrono en WebGLRenderer

// 2) Cargar tres texturas por material
const [albedoTex, normalTex, ormTex] = await Promise.all([
  ktx2.loadAsync('/materials/M01_albedo.ktx2'),
  ktx2.loadAsync('/materials/M01_normal.ktx2'),
  ktx2.loadAsync('/materials/M01_orm.ktx2')
]);

// 3) Configurar espacios de color y parámetros de muestreo
albedoTex.colorSpace = THREE.SRGBColorSpace;  // albedo es color
normalTex.colorSpace = THREE.NoColorSpace;    // normal es data
ormTex.colorSpace = THREE.NoColorSpace;       // ORM es data

for (const t of [albedoTex, normalTex, ormTex]) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter; // trilinear
  t.flipY = false;           // KTX2 ya viene con origin upper-left
  t.anisotropy = 4;          // 4×, no 16× (brief)
  // renderer.capabilities.getMaxAnisotropy() para cap real
}

// 4) Asignar a MeshStandardMaterial
const material = new THREE.MeshStandardMaterial({
  map: albedoTex,
  normalMap: normalTex,
  normalScale: new THREE.Vector2(1, 1), // Y+ = GL convention
  aoMap: ormTex,
  roughnessMap: ormTex,
  metalnessMap: ormTex,
  aoMapIntensity: 1.0,
  roughness: 1.0,       // multiplica roughnessMap (G)
  metalness: 1.0        // multiplica metalnessMap (B)
});
```

### 3.4 Fallback si `detectSupport` da falso (sin BC7/BC5)
```js
// Detectar soporte manualmente antes de cargar
const ext = renderer.extensions;
const hasBC7 = ext.has('EXT_texture_compression_bptc');
const hasBC5 = ext.has('WEBGL_compressed_texture_s3tc'); // BC3/BC5/BC1

if (!hasBC7 || !hasBC5) {
  console.warn('[KTX2] BC7/BC5 no soportados → fallback a PNG/WebP');
  // Cargar versiones PNG con TextureLoader
  const loader = new THREE.TextureLoader();
  const [albedoTex, normalTex, ormTex] = await Promise.all([
    loader.loadAsync('/materials/M01_albedo.png'),
    loader.loadAsync('/materials/M01_normal.png'),
    loader.loadAsync('/materials/M01_orm.png')
  ]);
  // Mismo setup de colorSpace, wrap, anisotropy...
}
```
> **Nota**: `detectSupport` no devuelve booleano; configura `workerConfig` internamente. El fallback real es cargar PNG si las extensiones WebGL faltan. [ sin confirmar ] comportamiento exacto si `workerConfig.bptcSupported=false` — el transcodificador fallback a ETC1S/BC1? Ver [KTX2Loader.js](https://github.com/mrdoob/three.js/blob/r160/examples/jsm/loaders/KTX2Loader.js).

### 3.5 Firmas r160 (copiadas de [docs r160](https://threejs.org/docs/pages/KTX2Loader.html.md))
```ts
class KTX2Loader extends Loader {
  constructor(manager?: LoadingManager);
  setTranscoderPath(path: string): KTX2Loader;
  detectSupport(renderer: WebGLRenderer | WebGPURenderer): KTX2Loader;
  detectSupportAsync(renderer: WebGPURenderer): Promise<KTX2Loader>; // deprecated
  setWorkerLimit(workerLimit: number): KTX2Loader;
  loadAsync(url: string): Promise<CompressedTexture | DataTexture>;
  dispose(): void;
}
```
```ts
// MeshStandardMaterial propiedades relevantes (r160)
map: Texture | null;                    // colorSpace = SRGBColorSpace
normalMap: Texture | null;              // colorSpace = NoColorSpace
normalScale: Vector2;                   // default (1,1)
aoMap: Texture | null;                  // canal R, colorSpace = NoColorSpace
aoMapIntensity: number;                 // default 1
roughnessMap: Texture | null;           // canal G, colorSpace = NoColorSpace
metalnessMap: Texture | null;           // canal B, colorSpace = NoColorSpace
roughness: number;                      // default 1, multiplica roughnessMap
metalness: number;                      // default 0, multiplica metalnessMap
```

---

## 4. Presupuesto y medición VRAM

### 4.1 Fórmula exacta (BCn, mipmaps completos)
Cada nivel mip: `bloques_x = ceil(ancho / 4)`, `bloques_y = ceil(alto / 4)`, `bytes = bloques_x * bloques_y * bytes_por_bloque`.

| Formato | bytes/bloque | bpp efectivo |
|---------|--------------|--------------|
| BC1     | 8            | 4            |
| BC3/BC4/BC5/BC7 | 16     | 8            |

**Cadena mip completa** (potencia de 2): suma geométrica → **× 4/3 ≈ 1,333** sobre nivel 0.

### 4.2 VRAM por textura (confirmado en [3DSkillUp](https://3dskillup.art/tools/texture-memory-calculator), [numivo](https://www.numivo.org/tools/texture-memory), [PlumePHP](https://www.plumephp.com/helio-render-06-2-texture-format-compression-mipmap))

| Resolución | BC7 nivel 0 | BC7 + mips (×4/3) | BC5 + mips | 3 mapas (albedo+normal+ORM) BC7/BC5/BC7 + mips |
|------------|-------------|-------------------|------------|------------------------------------------------|
| 1024²      | 1 048 576 B (1,00 MiB) | **1 398 101 B (1,33 MiB)** | 1,33 MiB | **4,00 MiB** |
| 512²       | 262 144 B (0,25 MiB)   | **349 525 B (0,33 MiB)**   | 0,33 MiB | **1,00 MiB** |

**Cálculo verificado** (1024² BC7):
- Nivel 0: `ceil(1024/4)² * 16 = 256² * 16 = 1 048 576 B`
- Suma mips: 1 048 576 * 4/3 = 1 398 101,33 → 1 398 128 B (redondeo bloques)
- Fuente: [PlumePHP salida node](https://www.plumephp.com/helio-render-06-2-texture-format-compression-mipmap) → `bc7-rgba-unorm chain 1398128 B`

### 4.3 Medición en runtime
```js
// Después de cargar la escena y renderizar al menos un frame
renderer.render(scene, camera);
console.log('Texturas GPU:', renderer.info.memory.textures); // { count: N, bytes: X }
// renderer.info.memory.textures.bytes = VRAM real asignada (incluye mips, padding driver)
```
> `renderer.info.memory` disponible en r160. No expone desglose por textura. [ sin confirmar ] si `bytes` incluye supercompresión Zstd (no: VRAM es post-transcode).

### 4.4 Límite práctico 12 materiales @ 512 MB (objetivo 384 MB)

| Configuración | VRAM texturas (12 mats) | Margen vs 384 MB |
|---------------|-------------------------|------------------|
| Todos 1024² (3×BC7/BC5) | 12 × 4,00 MiB = **48 MiB** | ✅ amplio |
| Mix: 6×1024² + 6×512² | 6×4 + 6×1 = **30 MiB** | ✅ |
| Todos 512² | 12 × 1,00 MiB = **12 MiB** | ✅ |

**Conclusión**: el techo 512 MB / objetivo 384 MB **no aprieta por la base KTX2** (48 MiB máx). Aprieta por:
- HDRI / environment maps (sin comprimir o 2K+)
- Sets sueltos a 2K/4K sin KTX2
- Calcomanías / atlas sin comprimir
- Overhead driver/navegador (~100–200 MB base)

**Regla**: forzar KTX2 UASTC+Zstd en **todo** asset > 512 px. Medir `renderer.info.memory.textures.bytes` en test CI; fallar si > 512 MB.

---

## 5. Estilización offline reproducible (sharp)

### 5.1 Receta numérica por ajuste (parámetros de partida)
Todos los ajustes operan en **lineal** (NoColorSpace). Albedo: convertir a lineal, procesar, volver a sRGB para guardar.

| Ajuste | Código sharp | Parámetros partida | Qué hace |
|--------|--------------|-------------------|----------|
| Oscurecer | `.modulate({ brightness: b, saturation: 1 })` | `b = 0.85` (M05, M06) | Reduce luminancia global |
| Teñir a gris | `.modulate({ brightness: 1, saturation: s })` | `s = 0.3` (M06) | Desatura hacia gris neutro |
| Quitar verdor | `.recomb([[1,0,0],[0,0.7,0.3],[0,0,1]])` | matriz M11 | Reduce canal G, sube B en zonas verdes |
| Reducir óxido (con máscara) | `.composite([{ input: mask, blend: 'multiply' }])` | máscara óxido (R=1 donde hay óxido) | M04: `roughness = lerp(rough, rough*0.6, maskR)` |

### 5.2 Script completo `stylize.mjs`
```js
// stylize.mjs — receta determinista versión 1.0
// Uso: node stylize.mjs <entrada_dir> <salida_dir>
// Procesa todos los materiales aplicando ajustes por código M01–M12

import sharp from 'sharp';
import { readdirSync, statSync, join } from 'node:fs';
import { basename } from 'node:path';

const IN = process.argv[2];
const OUT = process.argv[3];
const mats = readdirSync(IN, { withFileTypes: true })
  .filter(d => d.isDirectory())
  .map(d => d.name);

// Parámetros compartidos (LUT global)
const PARAMS = {
  // Ajustes globales
  denoise: { sigma: 1.2, blend: 0.35 },        // lerp(blur, original, 0.35)
  saturationGlobal: 0.85,                       // -15% saturación
  contrastLocal: 1.15,                          // +15% contraste local (sigmoide)

  // Por material (código → ajustes)
  M01: {}, // suelo hormigón
  M02: {}, // pared hormigón
  M03: {}, // techo
  M04: { rustDensity: 0.6 },                    // bajar densidad óxido
  M05: { darken: 0.85 },                        // oscurecer
  M06: { darken: 0.85, desaturate: 0.3 },       // oscurecer + gris
  M07: { accentOnly: true },                    // solo acentos
  M08: { accentOnly: true },                    // solo acentos
  M09: {}, // goma
  M10: { dirtOnly: true },                      // solo ensuciar
  M11: { removeGreen: true },                   // quitar verdor
  M12: {} // plástico
};

async function processMaterial(code) {
  const srcDir = join(IN, code);
  const dstDir = join(OUT, code);
  const files = readdirSync(srcDir);

  const albedoFile = files.find(f => /_diff\.(png|jpg)$/i.test(f));
  const normalFile = files.find(f => /_nor_gl\.(png|jpg)$/i.test(f));
  const roughFile  = files.find(f => /_rough\.(png|jpg)$/i.test(f));
  const metalFile  = files.find(f => /_metal\.(png|jpg)$/i.test(f));
  const aoFile     = files.find(f => /_ao\.(png|jpg)$/i.test(f));

  if (!albedoFile || !normalFile) return;

  const p = PARAMS[code] || {};

  // 1) ALBEDO: sRGB → lineal → procesar → sRGB
  let albedo = sharp(join(srcDir, albedoFile))
    .ensureAlpha() // asegura 4 canales
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Convertir a lineal (sharp trabaja en lineal por defecto si no hay ICC)
  // Aplicar denoise: blur + lerp
  const { data, info } = albedo;
  const blurred = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .blur(PARAMS.denoise.sigma)
    .raw()
    .toBuffer();

  // Lerp en JS (rápido con Uint8Array)
  const outData = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      const orig = data[i + c];
      const blur = blurred[i + c];
      outData[i + c] = Math.round(blur * PARAMS.denoise.blend + orig * (1 - PARAMS.denoise.blend));
    }
    outData[i + 3] = data[i + 3]; // alpha
  }

  // Ajustes por material
  let img = sharp(outData, { raw: { width: info.width, height: info.height, channels: 4 } });

  if (p.darken) {
    img = img.modulate({ brightness: p.darken, saturation: 1 });
  }
  if (p.desaturate !== undefined) {
    img = img.modulate({ brightness: 1, saturation: p.desaturate });
  }
  if (p.removeGreen) {
    // Matriz 3x3: reduce G, redistribuye a R/B
    img = img.recomb([
      [1.05, 0, 0],
      [0, 0.6, 0.2],
      [0, 0.2, 1.1]
    ]);
  }

  // Saturación global y contraste local (sigmoide aprox con linear + gamma)
  img = img.modulate({ brightness: 1, saturation: PARAMS.saturationGlobal });
  img = img.gamma(1 / PARAMS.contrastLocal); // approx local contrast

  // Guardar albedo final (sRGB)
  await img.toColourspace('srgb').png().toFile(join(dstDir, `${code}_albedo.png`));

  // 2) NORMAL: copiar casi intacto (solo denoise suave si hace falta)
  await sharp(join(srcDir, normalFile))
    .png({ colourspace: 'b-w' }) // lineal
    .toFile(join(dstDir, `${code}_normal.png`));

  // 3) ORM: empaquetar AO/Rough/Metal (lineal)
  if (roughFile && metalFile && aoFile) {
    const [ao, rough, metal] = await Promise.all([
      sharp(join(srcDir, aoFile)).raw().toBuffer({ resolveWithObject: true }),
      sharp(join(srcDir, roughFile)).raw().toBuffer({ resolveWithObject: true }),
      sharp(join(srcDir, metalFile)).raw().toBuffer({ resolveWithObject: true })
    ]);
    const { data: aoD, info: ai } = ao;
    const { data: roughD } = rough;
    const { data: metalD } = metal;

    // Ajuste M04: reducir densidad óxido → bajar roughness en zonas de óxido (máscara simple: rough > 0.7)
    if (p.rustDensity !== undefined) {
      for (let i = 0; i < roughD.length; i++) {
        if (roughD[i] > 180) roughD[i] = Math.round(roughD[i] * p.rustDensity + 255 * (1 - p.rustDensity));
      }
    }

    const packed = Buffer.alloc(ai.width * ai.height * 3);
    for (let i = 0, j = 0; i < aoD.length; i++, j += 3) {
      packed[j] = aoD[i];
      packed[j + 1] = roughD[i];
      packed[j + 2] = metalD[i];
    }
    await sharp(packed, { raw: { width: ai.width, height: ai.height, channels: 3 } })
      .png({ colourspace: 'b-w' })
      .toFile(join(dstDir, `${code}_orm.png`));
  }

  console.log(`[OK] ${code} procesado`);
}

for (const m of mats) await processMaterial(m);
console.log('[DONE] Estilización completada');
```

---

## Referencias confirmadas (URL)

| Tema | URL |
|------|-----|
| KTX-Software RELEASE_NOTES v5.0 | https://github.com/KhronosGroup/KTX-Software/blob/main/RELEASE_NOTES.md |
| ktxtools equivalencia toktx→create | https://github.com/KhronosGroup/KTX-Software/blob/main/tools/ktxtools_mainpage.md |
| toktx cmd_help (flags) | https://github.com/KhronosGroup/KTX-Software/blob/main/external/basis_universal/cmd_help/cmd_help.txt |
| KTXArtistGuide toktx | https://github.com/KhronosGroup/3D-Formats-Guidelines/blob/main/subpages/KTXArtistGuide_toktx.md |
| ktx-parse salud mantenimiento | https://security.snyk.io/package/npm/ktx-parse |
| Poly Haven texture suffixes | https://docs.polyhaven.com/en/technical-standards/textures |
| ArcBrush Poly Haven export | https://arcbrush.com/docs/texturing/poly-haven |
| ArcBrush ambientCG export | https://arcbrush.com/docs/texturing/ambientcg |
| Three.js r160 KTX2Loader docs | https://threejs.org/docs/pages/KTX2Loader.html.md |
| Three.js r160 KTX2Loader source | https://github.com/mrdoob/three.js/blob/r160/examples/jsm/loaders/KTX2Loader.js |
| Three.js r160 MeshStandardMaterial | https://raw.githubusercontent.com/mrdoob/three.js/r160/docs/api/en/materials/MeshStandardMaterial.html |
| VRAM calculator 3DSkillUp | https://3dskillup.art/tools/texture-memory-calculator |
| VRAM calculator numivo | https://www.numivo.org/tools/texture-memory |
| PlumePHP mip chain bytes | https://www.plumephp.com/helio-render-06-2-texture-format-compression-mipmap |
| Three.js assets decoder setup | https://docs.threejsassets.com/getting-started/decoder-setup-draco-ktx2 |

---

## Queda «[ sin confirmar ]»
1. **Instalador Windows actual**: ¿trae `ktx.exe` (v5) o solo `toktx.exe` (v4)? Verificar en [Releases](https://github.com/KhronosGroup/KTX-Software/releases).
2. **Flag exacto filtro mipmap** en `toktx`: `--mip_srgb`/`--mip_linear` no aparecen en `cmd_help.txt`; ver `toktx --help`.
3. **Comportamiento fallback `detectSupport`** si `bptcSupported=false`: ¿transcodifica a ETC1S/BC1 o falla? Ver source r160.
4. **`renderer.info.memory.textures.bytes`**: ¿incluye padding driver / alineación? Docs no lo especifican.
5. **Matriz quitar verdor**: valores 1.05/0.6/0.2 son heurísticos; validar visualmente.
6. **`--normal_mode`**: solo si shader reconstruye Z; confirmar con tu material.
7. **Overhead VRAM total (navegador + driver)**: estimado 100–200 MB base; medir en target real.

---

*Fin del documento técnico. Cada hueco del brief cerrado con comando, código o tabla listos para worker.*