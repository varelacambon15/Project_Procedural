/**
 * salida.test.mjs - Verificacion del lote de materiales (PASO D).
 *
 * Lee tools/materials/SALIDA.json (versionado, con los bytes reales de cada
 * KTX2 generado) y comprueba contra manifest.json y los objetivos del
 * director (PASO A):
 *   - los 12 materiales M01..M12 presentes (ok o pendiente con motivo),
 *   - cada material ok lleva albedo/normal/orm con dimensiones del manifiesto,
 *   - ningun mapa supera su objetivo: <=300.000 B a 1024^2, <=100.000 B a 512^2,
 *   - media de mapas 1024^2 <=300.000 B y de 512^2 <=100.000 B,
 *   - total del lote <=80 MB.
 * Ademas, si public/materials/ existe en disco (worktree de trabajo), contrasta
 * los bytes reales de cada .ktx2 con SALIDA.json; en un clon limpio (sin
 * generar) esa parte se omite y mandan los bytes registrados.
 *
 * Ejecutar desde la raiz del worktree:
 *   npx vitest run tools/materials/salida.test.mjs
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));           // tools/materials
const repoRoot = join(here, '..', '..');
const salida = JSON.parse(readFileSync(join(here, 'SALIDA.json'), 'utf8'));
const manifest = JSON.parse(readFileSync(join(here, 'manifest.json'), 'utf8'));

const MAX_1024 = 300000;
const MAX_512 = 100000;
const MAX_TOTAL = 80 * 1000 * 1000;
const CODES = manifest.materials.map(m => m.id.slice(0, 3));
const byCode = code => manifest.materials.find(m => m.id.slice(0, 3) === code);
const limitFor = dim => (dim >= 1024 ? MAX_1024 : MAX_512);

describe('SALIDA.json: lote completo M01-M12', () => {
  it('los 12 materiales estan registrados, con el id del manifiesto', () => {
    expect(Object.keys(salida.materials).sort()).toEqual([...CODES].sort());
    for (const code of CODES) {
      expect(salida.materials[code].id).toBe(byCode(code).id);
    }
  });

  it('todo material ok tiene sus 3 mapas con dimensiones del manifiesto', () => {
    for (const code of CODES) {
      const e = salida.materials[code];
      if (e.status !== 'ok') {
        expect(typeof e.reason).toBe('string');
        expect(e.reason.length).toBeGreaterThan(0);
        continue;
      }
      const m = byCode(code);
      const expectDim = { albedo: m.out_res, orm: m.out_res, normal: m.normal_res };
      for (const map of ['albedo', 'normal', 'orm']) {
        const f = e.files?.[map];
        expect(f, `${code}/${map} presente`).toBeDefined();
        expect(f.width).toBe(expectDim[map]);
        expect(f.height).toBe(expectDim[map]);
        expect(f.format).toBe('ETC1S');
        expect(f.bytes).toBeGreaterThan(0);
      }
      const sum = ['albedo', 'normal', 'orm'].reduce((s, map) => s + e.files[map].bytes, 0);
      expect(e.total_bytes).toBe(sum);
    }
  });

  it('ningun mapa supera su objetivo de tamano (300 KB @1024^2, 100 KB @512^2)', () => {
    for (const code of CODES) {
      const e = salida.materials[code];
      if (e.status !== 'ok') continue;
      for (const map of ['albedo', 'normal', 'orm']) {
        const f = e.files[map];
        expect(f.bytes, `${code}/${map} <= ${limitFor(f.width)}`).toBeLessThanOrEqual(limitFor(f.width));
      }
    }
  });

  it('la media de mapas 1024^2 y 512^2 cumple los objetivos', () => {
    const b1024 = [], b512 = [];
    for (const code of CODES) {
      const e = salida.materials[code];
      if (e.status !== 'ok') continue;
      for (const map of ['albedo', 'normal', 'orm']) {
        const f = e.files[map];
        (f.width >= 1024 ? b1024 : b512).push(f.bytes);
      }
    }
    const media = xs => xs.reduce((s, x) => s + x, 0) / xs.length;
    expect(media(b1024)).toBeLessThanOrEqual(MAX_1024);
    if (b512.length) expect(media(b512)).toBeLessThanOrEqual(MAX_512);
  });

  it('el total del lote cabe en 80 MB y cuadra con la suma por material', () => {
    let sum = 0;
    for (const code of CODES) {
      const e = salida.materials[code];
      if (e.status === 'ok') sum += e.total_bytes;
    }
    expect(salida.total_bytes).toBe(sum);
    expect(salida.total_bytes).toBeLessThanOrEqual(MAX_TOTAL);
  });

  it('si los .ktx2 existen en disco, sus bytes coinciden con SALIDA.json', () => {
    const pubDir = join(repoRoot, 'public', 'materials');
    let checked = 0;
    for (const code of CODES) {
      const e = salida.materials[code];
      if (e.status !== 'ok') continue;
      for (const map of ['albedo', 'normal', 'orm']) {
        const f = e.files[map];
        const abs = join(repoRoot, f.path.replaceAll('/', '\\'));
        if (!existsSync(abs)) continue;
        expect(statSync(abs).size, `${code}/${map} en disco`).toBe(f.bytes);
        checked++;
      }
    }
    // En clon limpio checked=0 y no se exige nada; queda registrado el chequeo.
    expect(checked % 3).toBe(0);
    if (existsSync(pubDir)) expect(checked).toBeGreaterThan(0);
  });
});
