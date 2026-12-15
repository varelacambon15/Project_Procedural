#!/usr/bin/env node
/**
 * stylize.mjs - Recetas de estilizacion deterministas para materiales PBR.
 *
 * Misma entrada + misma receta + misma semilla (derivada del ID) -> misma
 * salida, byte a byte. Opera en lineal (sRGB->lineal->procesar->sRGB, tec. §5).
 * El mapa normal NO se toca (en CLI se copia tal cual).
 *
 * Operaciones: oscurecer(f), gris(f), quitarVerdor(strength), menosOxido(f, con
 * mascara por roughness/metalness en el ORM), ensuciar(f, ruido de baja frec.).
 *
 * Uso:
 *   node stylize.mjs --input <dirPack> --output <dir> --material M04 [--manifest manifest.json]
 * Entrada: albedo.png (+ orm.png, normal.png) generados por pack-orm.mjs.
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadImage, savePNG } from './img.mjs';

// Recetas por defecto (parametros de partida, tec. §5.1). Si se pasa
// --manifest, manda manifest.json > materials[].stylize.
export const DEFAULT_RECIPES = {
  M05: { oscurecer: 0.85 },
  M06: { oscurecer: 0.85, gris: 0.3 },
  M11: { quitarVerdor: 0.7 },
  M04: { menosOxido: 0.6 },
  M10: { ensuciar: 0.15 },
};

// --- Semillas deterministas (sin Math.sin: enteros exactos, mismo resultado
// en cualquier motor JS). ---
export function hashSeed(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function hash2(x, y, seed) {
  let h = (seed ^ Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Ruido de valor suave: interpola hashes de una rejilla de paso `cell`. */
export function valueNoise(x, y, cell, seed) {
  const gx = x / cell, gy = y / cell;
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  let fx = gx - x0, fy = gy - y0;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const v00 = hash2(x0, y0, seed), v10 = hash2(x0 + 1, y0, seed);
  const v01 = hash2(x0, y0 + 1, seed), v11 = hash2(x0 + 1, y0 + 1, seed);
  const top = v00 * (1 - fx) + v10 * fx;
  const bot = v01 * (1 - fx) + v11 * fx;
  return top * (1 - fy) + bot * fy;
}

const clamp01 = v => Math.min(1, Math.max(0, v));
const srgbToLin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const linToSrgb = c => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
const smoothstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Multiplica el albedo por `factor` (<1 oscurece), en lineal. Muta img. */
export function applyOscurecer(img, factor) {
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = Math.round(linToSrgb(clamp01(srgbToLin(d[i]) * factor)));
    d[i + 1] = Math.round(linToSrgb(clamp01(srgbToLin(d[i + 1]) * factor)));
    d[i + 2] = Math.round(linToSrgb(clamp01(srgbToLin(d[i + 2]) * factor)));
  }
  return img;
}

/** Mezcla cada canal hacia la luminancia en una fraccion `factor` (gris). Muta img. */
export function applyGris(img, factor) {
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = srgbToLin(d[i]), g = srgbToLin(d[i + 1]), b = srgbToLin(d[i + 2]);
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    d[i] = Math.round(linToSrgb(clamp01(r * (1 - factor) + lum * factor)));
    d[i + 1] = Math.round(linToSrgb(clamp01(g * (1 - factor) + lum * factor)));
    d[i + 2] = Math.round(linToSrgb(clamp01(b * (1 - factor) + lum * factor)));
  }
  return img;
}

// Matriz quitar-verdor del tecnico (§5.1): G' = 0.7G + 0.3B (en lineal).
const GREEN_KILL = [[1, 0, 0], [0, 0.7, 0.3], [0, 0, 1]];

/** Aplica la matriz de quitar verdor mezclada con la identidad por `strength`. Muta img. */
export function applyQuitarVerdor(img, strength) {
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = srgbToLin(d[i]), g = srgbToLin(d[i + 1]), b = srgbToLin(d[i + 2]);
    const nr = GREEN_KILL[0][0] * r + GREEN_KILL[0][1] * g + GREEN_KILL[0][2] * b;
    const ng = GREEN_KILL[1][0] * r + GREEN_KILL[1][1] * g + GREEN_KILL[1][2] * b;
    const nb = GREEN_KILL[2][0] * r + GREEN_KILL[2][1] * g + GREEN_KILL[2][2] * b;
    d[i] = Math.round(linToSrgb(clamp01(r * (1 - strength) + nr * strength)));
    d[i + 1] = Math.round(linToSrgb(clamp01(g * (1 - strength) + ng * strength)));
    d[i + 2] = Math.round(linToSrgb(clamp01(b * (1 - strength) + nb * strength)));
  }
  return img;
}

/**
 * Baja la densidad de oxido con mascara: donde roughness es alta y metalness
 * baja (firma del oxido), acerca roughness a 0.45 y sube un poco metalness,
 * con ruido espacial suave para no crear bandas. Oscurece algo el albedo en
 * la mascara. Muta albedo y orm.
 */
export function applyMenosOxido(albedo, orm, factor, seed) {
  if (!orm) throw new Error('menosOxido necesita orm.png');
  const { width: w, height: h } = albedo;
  const cell = Math.max(16, Math.floor(w / 16));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const rough = orm.data[idx + 1] / 255;
      const metal = orm.data[idx + 2] / 255;
      const mask = smoothstep(0.55, 0.85, rough) * (1 - smoothstep(0.2, 0.45, metal));
      if (mask <= 0) continue;
      const noise = 0.4 + 0.6 * valueNoise(x, y, cell, seed);
      const t = clamp01(factor * mask * noise);
      orm.data[idx + 1] = Math.round(255 * (rough * (1 - t) + 0.45 * t));
      orm.data[idx + 2] = Math.round(255 * clamp01(metal + 0.2 * t));
      const darken = 1 - 0.12 * t;
      albedo.data[idx] = Math.round(linToSrgb(clamp01(srgbToLin(albedo.data[idx]) * darken)));
      albedo.data[idx + 1] = Math.round(linToSrgb(clamp01(srgbToLin(albedo.data[idx + 1]) * darken)));
      albedo.data[idx + 2] = Math.round(linToSrgb(clamp01(srgbToLin(albedo.data[idx + 2]) * darken)));
    }
  }
  return { albedo, orm };
}

/** Ensuciado multiplicativo de baja frecuencia (ruido de valor), en lineal. Muta img. */
export function applyEnsuciar(img, factor, seed) {
  const { data, width: w, height: h } = img;
  const cell = Math.max(16, Math.floor(w / 16));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const mult = 1 - factor * 0.55 * valueNoise(x, y, cell, seed);
      data[idx] = Math.round(linToSrgb(clamp01(srgbToLin(data[idx]) * mult)));
      data[idx + 1] = Math.round(linToSrgb(clamp01(srgbToLin(data[idx + 1]) * mult)));
      data[idx + 2] = Math.round(linToSrgb(clamp01(srgbToLin(data[idx + 2]) * mult)));
    }
  }
  return img;
}

/**
 * Aplica una receta completa a buffers (copias; no muta las entradas).
 * Orden fijo: oscurecer -> gris -> quitarVerdor -> menosOxido -> ensuciar.
 * @returns {{ albedo, orm }} nuevas imagenes (orm puede ser null si no vino).
 */
export function stylizeBuffers({ albedo, orm }, recipe, seedStr) {
  const alb = { data: new Uint8Array(albedo.data), width: albedo.width, height: albedo.height };
  const o = orm ? { data: new Uint8Array(orm.data), width: orm.width, height: orm.height } : null;
  const seed = hashSeed(seedStr);
  if (recipe.oscurecer) applyOscurecer(alb, recipe.oscurecer);
  if (recipe.gris) applyGris(alb, recipe.gris);
  if (recipe.quitarVerdor) applyQuitarVerdor(alb, recipe.quitarVerdor);
  if (recipe.menosOxido) applyMenosOxido(alb, o, recipe.menosOxido, seed);
  if (recipe.ensuciar) applyEnsuciar(alb, recipe.ensuciar, seed);
  return { albedo: alb, orm: o };
}

function recipeFor(materialId, manifest) {
  const code = materialId.slice(0, 3).toUpperCase();
  if (manifest) {
    const m = manifest.materials.find(x => x.id === materialId)
      || manifest.materials.find(x => x.id.slice(0, 3).toUpperCase() === code);
    if (m) return { recipe: m.stylize || {}, seedStr: m.id };
  }
  return { recipe: DEFAULT_RECIPES[code] || {}, seedStr: materialId };
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--input') opts.input = argv[++i];
    else if (a === '--output') opts.output = argv[++i];
    else if (a === '--material') opts.material = argv[++i];
    else if (a === '--manifest') opts.manifest = argv[++i];
    else throw new Error(`Argumento desconocido: ${a}`);
  }
  return opts;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.input || !opts.output || !opts.material) {
    throw new Error('Uso: --input <dirPack> --output <dir> --material M04 [--manifest manifest.json]');
  }
  const manifest = opts.manifest ? JSON.parse(readFileSync(opts.manifest, 'utf8')) : null;
  const { recipe, seedStr } = recipeFor(opts.material, manifest);

  const albedoPath = join(opts.input, 'albedo.png');
  if (!existsSync(albedoPath)) throw new Error(`Falta ${albedoPath} (ejecuta pack-orm antes)`);
  const albedo = loadImage(albedoPath);
  const ormPath = join(opts.input, 'orm.png');
  const orm = existsSync(ormPath) ? loadImage(ormPath) : null;

  const out = stylizeBuffers({ albedo, orm }, recipe, seedStr);
  mkdirSync(opts.output, { recursive: true });
  savePNG(join(opts.output, 'albedo.png'), out.albedo);
  if (out.orm) savePNG(join(opts.output, 'orm.png'), out.orm);
  const normalPath = join(opts.input, 'normal.png');
  if (existsSync(normalPath)) writeFileSync(join(opts.output, 'normal.png'), readFileSync(normalPath));

  console.log(`[OK] stylize ${opts.material} receta=${JSON.stringify(recipe)} semilla=${seedStr} -> ${opts.output}`);
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  try { main(); }
  catch (err) { console.error(`[ERROR] ${err.message}`); process.exit(1); }
}
