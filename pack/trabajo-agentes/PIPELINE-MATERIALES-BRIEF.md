# Brief: pipeline de materiales PBR para Three.js 0.160
Brief de implementación. Sustituye la lectura del original. Lo añadido va como «[ añadido ]».
## 1. Decisión ya tomada
- Estilo: **realismo estilizado**. PBR creíble, siluetas claras, paleta controlada.
- Desgaste y suciedad legibles, algo exagerados en bordes. Detalle fino simplificado.
- Sin cel shading, sin contornos de cómic, sin pixelado deliberado.
- 12 materiales: M01 suelo hormigón; M02 pared hormigón; M03 techo;
  M04 chapa pintada gris con óxido; M05 chapa corrugada; M06 hormigón liso;
  M07 óxido; M08 rejilla; M09 goma; M10 madera vieja; M11 acero cepillado; M12 plástico.
- Resolución de salida: **512–1024 px**. Objetivo: 512 px/m base; 1024 px/m solo de cerca.
- Contenedor **KTX2**; compresión GPU **BC3/BC5/BC7**.
- En el pipeline documentado: BC7 para albedo y ORM; BC5 para normal.
- Mapas de superficie empaquetados en **ORM**.
- Fuentes CC0: **solo Poly Haven y ambientCG**.
- Base escaneada CC0 más estilización propia **offline**.
- No hacer procedural completo desde cero como vía principal.
- Código para estilizar y detalle secundario: máscaras y calcomanías.
- Geometría fusionada, `MeshStandardMaterial`, sin luces dinámicas nuevas.
## 2. Pipeline paso a paso
### 2.1 Descarga
1. Descargar solo **1K o 2K**. No bajar 4K/8K/16K para acabar en 512–1024 px.
2. Poly Haven: mapas sueltos EXR/JPG/PNG o ZIP. ambientCG: ZIP JPG/PNG.
3. Comprobar en ficha tamaño real y px/cm por resolución; fijar densidad con eso.
4. API citada: Poly Haven `GET /assets?t=textures`; ambientCG `/api/v2/full_json`.
5. Ruta de ficheros de Poly Haven y URL exacta de ambientCG: no verificadas.
### 2.2 Mapas de entrada
1. Reducir a 1024 o 512 px en el pipeline.
2. Mapas: albedo/diffuse, normal, rugosidad, metalness y AO.
3. Usar **Normal (GL)**, no Normal (DX). Y verde hacia arriba.
4. Conservar el normal casi intacto al estilizar; no borrar el relieve.
### 2.3 Estilización offline
1. Script determinista y versionado: mismas entradas, mismas salidas.
2. Aplicar la receta genérica de la sección 3.
3. Una LUT y parámetros compartidos para toda la biblioteca, no por material suelto.
### 2.4 Auxiliares por código, si hacen falta
1. Altura: FBM valor/simplex; corrugada: seno más ruido de baja amplitud.
2. Normal: diferencias centrales/Sobel; codificar `n*0.5+0.5`, Y verde hacia arriba.
3. Rugosidad: base por material más modulación por desgaste.
4. AO: solo donde aporte; desde altura, altura menos altura suavizada.
5. Suciedad: `smoothstep` sobre curvatura + ruido baja frecuencia + `dot(normal, up)`.
### 2.5 ORM
1. Partir de AO, rugosidad y metalness coherentes del escaneo.
2. Poly Haven ya ofrece paquete **AO/Rough/Metal**.
3. Cadena del Paso 3: descarga → estilización → normal + ORM empaquetado → KTX2.
4. El documento no detalla el código canal a canal del empaquetado.
5. El documento no lo especifica: orden de canales del ORM.
### 2.6 KTX2
1. Herramienta KTX-Software, frontal `ktx`.
2. Comando citado: `ktx create --format <VkFormat> [opciones] entrada.png salida.ktx2`.
3. Codificación: `--encode basis-lz | uastc | uastc-ldr-4x4`.
4. Albedo y ORM: UASTC → **BC7**. Normal: UASTC → **BC5**.
5. No usar ETC1S/BasisLZ si manda calidad a 1080p; solo si manda descarga.
6. Salida por material: tres KTX2 (albedo, normal, ORM).
7. `--zcmp` y `--genmipmap`: flags exactos no verificados; ver `ktx create --help`.
8. El documento no lo especifica: valores exactos de `<VkFormat>`.
## 3. Estilización por material
- El documento **no da receta distinta por código M01–M12**. Da una receta genérica única.
1. Bajar ruido de 1–2 px: `albedo = lerp(blur(alb), alb, 0.35)`.
2. Conservar formas grandes; matar grano fino.
3. Curvatura desde normal o altura: `wear = smoothstep(u0,u1,curvatura) * ruido_baja_frecuencia`.
4. Aplicar desgaste a albedo, rugosidad y AO: metal desnudo claro, rugosidad baja, AO oscuro en concavidades.
5. Paleta por zona con LUT; saturación −10 a −20 %; contraste local algo mayor.
6. Simplificar detalle <2 px con blur + umbral; conservar remaches, juntas y arañazos grandes.
7. Exagerar con parámetros: bordes claros/sucios, juntas oscuras, rugosidad contrastada.
### Ajustes por material recibidos para este brief
- M05 oscurecer [ añadido ]; M06 oscurecer [ añadido ]; M06 gris [ añadido ].
- M11 quitar verdor [ añadido ]; M04 bajar densidad de óxido [ añadido ].
- M10 solo ensuciar [ añadido ]; M07 solo acentos [ añadido ]; M08 solo acentos [ añadido ].
## 4. Integración en Three.js 0.160
- Cargar con `KTX2Loader`: analiza KTX2 y transcodifica a formato GPU soportado.
- Transcoder WASM en `examples/jsm/libs/basis/`; ruta con `setTranscoderPath()`.
- Soporte con `detectSupport(renderer)`.
- GPU destino: BC7 y BC4/BC5 por extensiones WebGL2 consultadas en `WebGLUtils`.
- Formato por GPU: albedo BC7, ORM BC7, normal BC5.
- Mips completos supuestos en memoria (×4/3); flag exacto no verificado.
- Anisotropía: **4×**, no 16×.
- El documento no lo especifica: código de carga, `colorSpace`, wrap, filtros, anisotropía por textura ni fallback.
## 5. Trampas, errores y presupuesto
### Presupuesto y medida
- Techo duro: **512 MB** de texturas. Objetivo: **384 MB**. Contexto total ≤1,5 GB.
- 12 materiales @1024 KTX2: **48 MiB**; @512: **12 MiB**; @1024 sin comprimir: 192 MiB.
- El techo aprieta por sets sueltos a 2K/HDRI/calcomanías sin comprimir, no por la base.
- Medir: contador de frame time + `renderer.info` (calls, triángulos, programas).
- Sumar MB por dimensiones y formato GPU; cruzar con `renderer.info.memory.textures`.
- Test que falle si texturas >512 MB. Capturas de referencia antes/después.
### Trampas
- JPG y PNG ocupan lo mismo en VRAM si se suben como RGBA8; el fichero solo cambia descarga.
- BC1 mete cross-talk entre canales y ensucia el ORM: no usarlo en ORM.
- BC1/BC7 en normales: artefactos de bloque en superficies lisas.
- ETC1S: bandas en degradados de baja frecuencia.
- Normal (DX) rompe la convención GL esperada por Three.js.
- Si se supera VRAM, el driver pagina a RAM del sistema: tirones, no error limpio.
- Estilizar por separado: deriva de estilo entre materiales. Usar LUT/receta común.
- Estilización agresiva: materiales parecidos y relieve perdido. Mantener normal y variedad.
- Sin control se ve el patrón repetido y queda ruido fotográfico.
- Quads de calcomanía: offset 0,5–2 mm y `polygonOffset`.
- Proyectar calcomanía sobre geometría fusionada recorta contra malla enorme: caro.
- A contraluz manda la silueta: no fiar aristas solo al normal map.
## 6. Preguntas abiertas del documento
1. ¿Paleta fija por zona o libertad de color?
2. ¿Confirmado mantener 12 materiales?
3. ¿Exteriores o solo interiores?
4. ¿Web abierta o empaquetado?
5. ¿KTX2/WASM obligatorio o fallback a PNG?
6. ¿Cristal sucio transparente real o falso con reflejo horneado?
7. ¿Otras GPU además de la destino? Condiciona BC7 frente a ETC2.
8. ¿Licencia exacta y redistribución literal de ambientCG?
9. ¿Flags exactos `--zcmp`/`--genmipmap` y valores de `<VkFormat>`?
10. ¿Orden de canales ORM y código de empaquetado?
11. ¿Receta numérica por código M01–M12?
12. ¿Overhead exacto de sistema/navegador y endpoints de descarga por API?
