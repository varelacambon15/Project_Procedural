/**
 * materials.test.mjs - Tests de empaquetado ORM y estilizacion determinista.
 * Imagenes sinteticas 4x4: canales exactos, renormalizado de normal y
 * determinismo byte a byte de stylize (misma entrada+receta+semilla).
 *
 * Ejecutar desde la raiz del worktree:
 *   npx vitest run tools/materials/materials.test.mjs
 * (requiere `npm install` previo en tools/materials para pngjs/jpeg-js)
 */
import { describe, it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { classifyMaps, composeORM, packMaterialDir } from './pack-orm.mjs';
import {
  solidImage, resizeBilinear, renormalizeNormal, savePNG, loadImage,
} from './img.mjs';
import {
  applyOscurecer, applyQuitarVerdor, applyMenosOxido, applyEnsuciar, stylizeBuffers,
} from './stylize.mjs';

function px(img, x, y) {
  const i = (y * img.width + x) * 4;
  return [img.data[i], img.data[i + 1], img.data[i + 2], img.data[i + 3]];
}

function tmpDir() {
  return mkdtempSync(join(tmpdir(), 'ppmat-test-'));
}

describe('composeORM (canales correctos, 4x4)', () => {
  it('R=AO G=Roughness B=Metalness, leyendo el canal R de cada mapa gris', () => {
    const ao = solidImage(4, 4, 90, 1, 2);       // basura en G/B a proposito
    const rough = solidImage(4, 4, 200, 3, 4);
    const metal = solidImage(4, 4, 30, 5, 6);
    const orm = composeORM({ ao, rough, metal }, 4);
    expect(orm.width).toBe(4);
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) expect(px(orm, x, y)).toEqual([90, 200, 30, 255]);
    }
  });

  it('defaults: sin AO -> 255, sin metalness -> 0', () => {
    const orm = composeORM({ ao: null, rough: solidImage(4, 4, 128, 128, 128), metal: null }, 4);
    expect(px(orm, 0, 0)).toEqual([255, 128, 0, 255]);
  });

  it('sin roughness -> error', () => {
    expect(() => composeORM({ ao: null, rough: null, metal: null }, 4)).toThrow(/roughness/);
  });
});

describe('classifyMaps (sufijos reales de ambas fuentes)', () => {
  it('Poly Haven: metal_plate no cuenta como metalness', () => {
    const m = classifyMaps([
      'metal_plate_diff_1k.jpg', 'metal_plate_nor_gl_1k.jpg', 'metal_plate_arm_1k.jpg',
    ]);
    expect(m.albedo).toEqual(['metal_plate_diff_1k.jpg']);
    expect(m.normal).toEqual(['metal_plate_nor_gl_1k.jpg']);
    expect(m.arm).toEqual(['metal_plate_arm_1k.jpg']);
    expect(m.metalness).toEqual([]);
  });

  it('ambientCG: tokens en cualquier posicion util', () => {
    const m = classifyMaps([
      'PaintedMetal014_Color.jpg', 'PaintedMetal014_NormalGL.jpg',
      'PaintedMetal014_Roughness.jpg', 'PaintedMetal014_Metalness.jpg',
      'PaintedMetal014_AmbientOcclusion.jpg', 'PaintedMetal014_Displacement.jpg',
    ]);
    expect(m.albedo).toHaveLength(1);
    expect(m.normal).toHaveLength(1);
    expect(m.roughness).toHaveLength(1);
    expect(m.metalness).toHaveLength(1);
    expect(m.ao).toHaveLength(1);
    expect(m.arm).toHaveLength(0);
  });

  it('con --source estricto ignora los sufijos del otro proveedor', () => {
    const m = classifyMaps(['a_diff_1k.png', 'a_Color.png', 'a_nor_gl_1k.png'], 'polyhaven');
    expect(m.albedo).toEqual(['a_diff_1k.png']);
    expect(m.normal).toEqual(['a_nor_gl_1k.png']);
  });
});

describe('packMaterialDir extremo a extremo (sintetico 4x4)', () => {
  it('ambientCG completo -> ORM con los 3 canales y normal plana intacta', () => {
    const dir = tmpDir();
    try {
      savePNG(join(dir, 'PaintedMetal014_Color.png'), solidImage(4, 4, 80, 90, 100));
      savePNG(join(dir, 'PaintedMetal014_NormalGL.png'), solidImage(4, 4, 128, 128, 255));
      savePNG(join(dir, 'PaintedMetal014_Roughness.png'), solidImage(4, 4, 200, 200, 200));
      savePNG(join(dir, 'PaintedMetal014_Metalness.png'), solidImage(4, 4, 30, 30, 30));
      savePNG(join(dir, 'PaintedMetal014_AmbientOcclusion.png'), solidImage(4, 4, 90, 90, 90));
      const packed = packMaterialDir(dir, { size: 4 });
      expect(packed.mode).toBe('compose');
      expect(px(packed.orm, 0, 0)).toEqual([90, 200, 30, 255]);
      expect(px(packed.albedo, 0, 0)).toEqual([80, 90, 100, 255]);
      // Normal plana (0,0,1): tras renormalizar sigue (128,128,255).
      expect(px(packed.normal, 0, 0)).toEqual([128, 128, 255, 255]);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it('ambientCG sin AO ni metalness -> defaults R=255 B=0', () => {
    const dir = tmpDir();
    try {
      savePNG(join(dir, 'Concrete034_Color.png'), solidImage(4, 4, 150, 150, 150));
      savePNG(join(dir, 'Concrete034_NormalGL.png'), solidImage(4, 4, 128, 128, 255));
      savePNG(join(dir, 'Concrete034_Roughness.png'), solidImage(4, 4, 170, 170, 170));
      const packed = packMaterialDir(dir, { size: 4 });
      expect(px(packed.orm, 0, 0)).toEqual([255, 170, 0, 255]);
      expect(packed.defaultsUsed).toEqual(['AO=255', 'metal=0']);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it('Poly Haven con _arm -> directo, sin componer', () => {
    const dir = tmpDir();
    try {
      savePNG(join(dir, 'metal_plate_diff_1k.png'), solidImage(4, 4, 60, 60, 60));
      savePNG(join(dir, 'metal_plate_nor_gl_1k.png'), solidImage(4, 4, 128, 128, 255));
      savePNG(join(dir, 'metal_plate_arm_1k.png'), solidImage(4, 4, 10, 128, 250));
      const packed = packMaterialDir(dir, { size: 4 });
      expect(packed.mode).toBe('arm');
      expect(px(packed.orm, 0, 0)).toEqual([10, 128, 250, 255]);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it('round-trip PNG: savePNG/loadImage conservan pixeles', () => {
    const dir = tmpDir();
    try {
      const p = join(dir, 'x.png');
      savePNG(p, solidImage(4, 4, 12, 34, 56));
      expect(px(loadImage(p), 2, 3)).toEqual([12, 34, 56, 255]);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

describe('resizeBilinear y renormalizeNormal', () => {
  it('mismo tamano: copia exacta', () => {
    const src = solidImage(4, 4, 7, 8, 9);
    const out = resizeBilinear(src, 4, 4);
    expect(Array.from(out.data)).toEqual(Array.from(src.data));
  });

  it('2x1 -> 3x1 interpola el centro (0,100,200)', () => {
    const src = { data: new Uint8Array([0, 0, 0, 255, 200, 200, 200, 255]), width: 2, height: 1 };
    const out = resizeBilinear(src, 3, 1);
    expect([out.data[0], out.data[4], out.data[8]]).toEqual([0, 100, 200]);
  });

  it('renormalize: vector no unitario vuelve a modulo 1', () => {
    // (255,0,0) decodifica a (1,-1,-1) -> normalizado y re-codificado.
    const out = renormalizeNormal({ data: new Uint8Array([255, 0, 0, 255]), width: 1, height: 1 });
    const v = [out.data[0], out.data[1], out.data[2]].map(c => c / 255 * 2 - 1);
    expect(Math.hypot(...v)).toBeCloseTo(1, 1);
    expect(v[0]).toBeGreaterThan(0.5);
  });
});

describe('stylize: operaciones', () => {
  it('oscurecer bajando el factor oscurece cada canal', () => {
    const img = solidImage(4, 4, 200, 150, 100);
    applyOscurecer(img, 0.5);
    const p = px(img, 0, 0);
    expect(p[0]).toBeLessThan(200);
    expect(p[1]).toBeLessThan(150);
    expect(p[2]).toBeLessThan(100);
  });

  it('quitarVerdor reduce la dominancia verde', () => {
    const img = { data: new Uint8Array([90, 190, 80, 255]), width: 1, height: 1 };
    const before = 190 - (90 + 80) / 2;
    applyQuitarVerdor(img, 1);
    const after = img.data[1] - (img.data[0] + img.data[2]) / 2;
    expect(after).toBeLessThan(before);
    expect(img.data[1]).toBeLessThan(190);
  });

  it('menosOxido: en pixeles de oxido baja roughness y sube metalness; fuera, intacto', () => {
    const albedo = solidImage(4, 4, 120, 70, 50);
    const orm = solidImage(4, 4, 255, 240, 10); // oxido: rough alta, metal baja
    applyMenosOxido(albedo, orm, 1, 12345);
    expect(orm.data[1]).toBeLessThan(240);
    expect(orm.data[2]).toBeGreaterThan(10);

    const albedo2 = solidImage(4, 4, 120, 70, 50);
    const orm2 = solidImage(4, 4, 255, 100, 200); // metal pulido: no es oxido
    applyMenosOxido(albedo2, orm2, 1, 12345);
    expect(px(orm2, 0, 0)).toEqual([255, 100, 200, 255]);
  });

  it('ensuciar oscurece de forma no uniforme (ruido espacial)', () => {
    const img = solidImage(64, 64, 200, 200, 200);
    applyEnsuciar(img, 0.15, 999);
    const vals = new Set();
    for (let i = 0; i < img.data.length; i += 4) vals.add(img.data[i]);
    expect(vals.size).toBeGreaterThan(1);
    expect(Math.max(...vals)).toBeLessThanOrEqual(200);
  });
});

describe('stylize: determinismo', () => {
  function synthetic() {
    const w = 16, h = 16;
    const albedo = { data: new Uint8Array(w * h * 4), width: w, height: h };
    const orm = { data: new Uint8Array(w * h * 4), width: w, height: h };
    for (let i = 0; i < w * h; i++) {
      albedo.data.set([100 + (i % 13) * 7, 120, 90, 255], i * 4);
      orm.data.set([255, i % 3 === 0 ? 240 : 120, 15, 255], i * 4);
    }
    return { albedo, orm };
  }

  it('misma receta+semilla -> buffers identicos en dos pasadas', () => {
    const recipe = { menosOxido: 0.6, ensuciar: 0.15 };
    const a = stylizeBuffers(synthetic(), recipe, 'M04_metal_pintado');
    const b = stylizeBuffers(synthetic(), recipe, 'M04_metal_pintado');
    expect(Buffer.from(a.albedo.data).equals(Buffer.from(b.albedo.data))).toBe(true);
    expect(Buffer.from(a.orm.data).equals(Buffer.from(b.orm.data))).toBe(true);
  });

  it('semilla distinta (otro material) -> salida distinta', () => {
    const recipe = { ensuciar: 0.15 };
    const a = stylizeBuffers(synthetic(), recipe, 'M10_madera');
    const b = stylizeBuffers(synthetic(), recipe, 'M04_metal_pintado');
    expect(Buffer.from(a.albedo.data).equals(Buffer.from(b.albedo.data))).toBe(false);
  });
});
