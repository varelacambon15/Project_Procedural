#!/usr/bin/env node
/**
 * pack-orm.mjs - Empaqueta los mapas de un material PBR en 3 PNG GPU-ready:
 *   albedo.png (sRGB, bytes tal cual), normal.png (OpenGL Y+, renormalizada),
 *   orm.png (lineal: R=AO, G=Roughness, B=Metalness).
 *
 * Lee sufijos Poly Haven (_diff _nor_gl _rough _metal _ao _arm) y ambientCG
 * (_Color _NormalGL _Roughness _Metalness _AmbientOcclusion), con o sin token
 * de resolucion (_1k/_2k...). PNG o JPEG.
 *
 * Uso un material:
 *   node pack-orm.mjs --material-dir <dir> --out <dir> --size 1024 [--normal-size 512] [--source auto|polyhaven|ambientcg]
 *   (--normal-size: tamano propio para la normal, p. ej. 512 con albedo/ORM a 1024;
 *    por defecto la normal sale a --size. En modo manifiesto manda m.normal_res.)
 * Uso por lote (manifiesto):
 *   node pack-orm.mjs --manifest manifest.json --src-root <raiz> --out-root <raiz> [--only M01,M04]
 *
 * Dependencias: pngjs + jpeg-js instalados en esta carpeta (npm install).
 * Ver pack/trabajo-agentes/PIPELINE-MATERIALES-TECNICO.md §2.
 */
import { readdirSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadImage, savePNG, resizeBilinear, renormalizeNormal, solidImage } from './img.mjs';

// Tokens validos por proveedor. La clasificacion es UNIFICADA por tokens
// sueltos (robusta ante nombres con guiones): 'diff'|'color', etc.
const PROVIDERS = {
  polyhaven: { albedo: ['diff'], normalPairs: [['nor', 'gl']], rough: ['rough'], metal: ['metal'], ao: ['ao'], arm: ['arm'] },
  ambientcg: { albedo: ['color'], normalPairs: [], normalTokens: ['normalgl'], rough: ['roughness'], metal: ['metalness'], ao: ['ambientocclusion'], arm: [] },
};

/**
 * Clasifica nombres de fichero en candidatos por mapa.
 * Solo se miran las ultimas posiciones (ventana de 4 tokens): un asset como
 * 'metal_plate_diff_1k' NO debe contar como metalness por el token inicial.
 * @returns {{ albedo: string[], normal: string[], roughness: string[], metalness: string[], ao: string[], arm: string[] }}
 */
export function classifyMaps(names, source = 'auto') {
  const out = { albedo: [], normal: [], roughness: [], metalness: [], ao: [], arm: [] };
  const providers = source === 'auto' ? Object.values(PROVIDERS) : [PROVIDERS[source]];
  if (!providers[0]) throw new Error(`--source invalido: ${source} (auto|polyhaven|ambientcg)`);
  for (const name of names) {
    if (!/\.(png|jpe?g)$/i.test(name)) continue;
    const tok = basename(name).replace(/\.(png|jpe?g)$/i, '').toLowerCase().split('_');
    const tail = tok.slice(-4);              // ventana: ultimos 4 tokens
    const tail3 = tok.slice(-3);             // mapas de un token: ultimos 3
    const has = (list, t) => list.includes(t);
    const hasPair = (list, a, b) => list.some((v, i) => v === a && list[i + 1] === b);
    for (const p of providers) {
      if (p.albedo.some(t => has(tail3, t))) out.albedo.push(name);
      if ((p.normalPairs || []).some(([a, b]) => hasPair(tail, a, b)) ||
          (p.normalTokens || []).some(t => has(tail3, t))) out.normal.push(name);
      if (p.rough.some(t => has(tail3, t))) out.roughness.push(name);
      if (p.metal.some(t => has(tail3, t))) out.metalness.push(name);
      if (p.ao.some(t => has(tail3, t))) out.ao.push(name);
      if ((p.arm || []).some(t => has(tail3, t))) out.arm.push(name);
    }
  }
  // Dedup por nombre (un fichero puede casar en mas de un proveedor en auto).
  for (const k of Object.keys(out)) out[k] = [...new Set(out[k])];
  return out;
}

function pickOne(mapName, candidates, required, srcDir) {
  if (candidates.length > 1) {
    throw new Error(`Ambiguo en ${srcDir}: mapa ${mapName} con ${candidates.length} candidatos: ${candidates.join(', ')}`);
  }
  if (candidates.length === 0) {
    if (required) throw new Error(`Falta el mapa ${mapName} en ${srcDir} (sin candidatos)`);
    return null;
  }
  return candidates[0];
}

/**
 * Compone el ORM a tamano `size` desde imagenes en escala de grises
 * (se lee el canal R de cada una). ao/metal pueden ser null -> 255/0.
 * rough es obligatorio.
 */
export function composeORM({ ao, rough, metal }, size) {
  if (!rough) throw new Error('composeORM: falta roughness');
  const roughR = resizeBilinear(rough, size, size);
  const aoR = ao ? resizeBilinear(ao, size, size) : solidImage(size, size, 255, 255, 255);
  const metalR = metal ? resizeBilinear(metal, size, size) : solidImage(size, size, 0, 0, 0);
  const data = new Uint8Array(size * size * 4);
  for (let i = 0, o = 0; i < size * size; i++, o += 4) {
    data[o] = aoR.data[i * 4];        // R = AO
    data[o + 1] = roughR.data[i * 4]; // G = Roughness
    data[o + 2] = metalR.data[i * 4]; // B = Metalness
    data[o + 3] = 255;
  }
  return { data, width: size, height: size };
}

/**
 * Empaqueta un material desde su directorio de fuentes.
 * @returns {{ albedo, normal, orm, mode: 'arm'|'compose', defaultsUsed: string[] }}
 *   albedo/orm a `size`; normal a `normalSize` (null -> `size`), siempre
 *   renormalizada tras reescalar (buffers RGBA listos para savePNG).
 */
export function packMaterialDir(srcDir, { size = 1024, normalSize = null, source = 'auto' } = {}) {
  const nSize = normalSize ?? size;
  if (!Number.isInteger(nSize) || nSize <= 0) throw new Error(`normalSize invalido: ${normalSize}`);
  const names = readdirSync(srcDir);
  const maps = classifyMaps(names, source);
  const albedoF = pickOne('albedo', maps.albedo, true, srcDir);
  const normalF = pickOne('normal', maps.normal, true, srcDir);
  const armF = maps.arm.length ? pickOne('arm', maps.arm, false, srcDir) : null;

  const albedo = resizeBilinear(loadImage(join(srcDir, albedoF)), size, size);
  const normal = renormalizeNormal(resizeBilinear(loadImage(join(srcDir, normalF)), nSize, nSize));

  if (armF) {
    // Poly Haven _arm ya viene AO/Rough/Metal: uso directo (tec. §2.1).
    const orm = resizeBilinear(loadImage(join(srcDir, armF)), size, size);
    return { albedo, normal, orm, mode: 'arm', defaultsUsed: [] };
  }

  const roughF = pickOne('roughness', maps.roughness, true, srcDir);
  const aoF = pickOne('ao', maps.ao, false, srcDir);
  const metalF = pickOne('metalness', maps.metalness, false, srcDir);
  const rough = loadImage(join(srcDir, roughF));
  const ao = aoF ? loadImage(join(srcDir, aoF)) : null;
  const metal = metalF ? loadImage(join(srcDir, metalF)) : null;
  const defaultsUsed = [!ao && 'AO=255', !metal && 'metal=0'].filter(Boolean);
  const orm = composeORM({ ao, rough, metal }, size);
  return { albedo, normal, orm, mode: 'compose', defaultsUsed };
}

function writePacked(outDir, packed) {
  mkdirSync(outDir, { recursive: true });
  savePNG(join(outDir, 'albedo.png'), packed.albedo);
  savePNG(join(outDir, 'normal.png'), packed.normal);
  savePNG(join(outDir, 'orm.png'), packed.orm);
}

function parseArgs(argv) {
  const opts = { size: 1024, source: 'auto' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--material-dir') opts.materialDir = argv[++i];
    else if (a === '--out') opts.out = argv[++i];
    else if (a === '--size') opts.size = parseInt(argv[++i], 10);
    else if (a === '--normal-size') opts.normalSize = parseInt(argv[++i], 10);
    else if (a === '--source') opts.source = argv[++i];
    else if (a === '--material') opts.material = argv[++i];
    else if (a === '--manifest') opts.manifest = argv[++i];
    else if (a === '--src-root') opts.srcRoot = argv[++i];
    else if (a === '--out-root') opts.outRoot = argv[++i];
    else if (a === '--only') opts.only = argv[++i].split(',').map(s => s.trim()).filter(Boolean);
    else throw new Error(`Argumento desconocido: ${a}`);
  }
  return opts;
}

function findSrcDir(opts, m) {
  const cands = [
    join(opts.srcRoot, m.id),
    join(opts.srcRoot, m.provider, m.asset),
    join(opts.srcRoot, m.asset),
  ];
  const hit = cands.find(c => existsSync(c));
  if (!hit) throw new Error(`${m.id}: no encuentro fuentes; probado:\n  ${cands.join('\n  ')}`);
  return hit;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));

  if (opts.manifest) {
    if (!opts.srcRoot || !opts.outRoot) throw new Error('Modo manifiesto: faltan --src-root y/o --out-root');
    const manifest = JSON.parse(readFileSync(opts.manifest, 'utf8'));
    const list = manifest.materials.filter(m => !opts.only || opts.only.includes(m.id) || opts.only.includes(m.id.slice(0, 3)));
    for (const m of list) {
      const srcDir = findSrcDir(opts, m);
      const packed = packMaterialDir(srcDir, { size: m.out_res, normalSize: m.normal_res ?? opts.normalSize ?? null, source: opts.source });
      writePacked(join(opts.outRoot, m.id), packed);
      console.log(`[OK] ${m.id} ${m.out_res}px modo=${packed.mode}${packed.defaultsUsed.length ? ' defaults=' + packed.defaultsUsed.join(',') : ''} <- ${srcDir}`);
    }
    console.log(`[DONE] ${list.length} materiales empaquetados`);
    return;
  }

  if (!opts.materialDir || !opts.out) {
    throw new Error('Uso: --material-dir <dir> --out <dir> [--size 512|1024|2048] [--normal-size 512] [--source auto|polyhaven|ambientcg]\n     o --manifest manifest.json --src-root <raiz> --out-root <raiz> [--only M01,M04]');
  }
  if (!Number.isInteger(opts.size) || opts.size <= 0) throw new Error(`--size invalido: ${opts.size}`);
  if (opts.normalSize != null && (!Number.isInteger(opts.normalSize) || opts.normalSize <= 0)) throw new Error(`--normal-size invalido: ${opts.normalSize}`);
  const packed = packMaterialDir(opts.materialDir, { size: opts.size, normalSize: opts.normalSize ?? null, source: opts.source });
  writePacked(opts.out, packed);
  console.log(`[OK] ${opts.material || basename(opts.materialDir)} ${opts.size}px modo=${packed.mode}${packed.defaultsUsed.length ? ' defaults=' + packed.defaultsUsed.join(',') : ''} -> ${opts.out}`);
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  try { main(); }
  catch (err) { console.error(`[ERROR] ${err.message}`); process.exit(1); }
}
