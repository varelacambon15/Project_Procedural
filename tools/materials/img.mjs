/**
 * img.mjs - E/S de imagen compartido para las herramientas de materiales PBR.
 *
 * PNG vía pngjs, JPEG vía jpeg-js (puro JS, sin binarios nativos).
 * Todo buffer en memoria es RGBA 8-bit: { data: Uint8Array, width, height }.
 *
 * shortcut: pngjs+jpeg-js en vez de sharp (libvips nativo, ~30 MB de binarios);
 *   suficiente para el lote 1K->1024/512 sin riesgo de instalacion nativa en
 *   el PC de 8 GB. Cambiar a sharp (Lanczos3, gamma-aware) si el barrido A/B
 *   pide mas nitidez de reescalado.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import jpeg from 'jpeg-js';

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47];

/** Detecta el formato por cabecera: 'png' | 'jpeg' | null. */
export function sniffFormat(buf) {
  if (buf.length >= 4 && PNG_SIG.every((b, i) => buf[i] === b)) return 'png';
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xd8) return 'jpeg';
  return null;
}

/**
 * Carga un PNG o JPEG como RGBA 8-bit.
 * @returns {{ data: Uint8Array, width: number, height: number }}
 */
export function loadImage(path) {
  const buf = readFileSync(path);
  const fmt = sniffFormat(buf);
  if (fmt === 'png') {
    const png = PNG.sync.read(buf);
    return { data: new Uint8Array(png.data), width: png.width, height: png.height };
  }
  if (fmt === 'jpeg') {
    const img = jpeg.decode(buf, { useTArray: true, formatAsRGBA: true });
    return { data: new Uint8Array(img.data), width: img.width, height: img.height };
  }
  throw new Error(`Formato no soportado (se esperaba PNG/JPEG): ${path}`);
}

/** Escribe un RGBA 8-bit como PNG (colorType 6). */
export function savePNG(path, img) {
  const png = new PNG({ width: img.width, height: img.height, colorType: 6 });
  png.data = Buffer.from(img.data.buffer, img.data.byteOffset, img.data.byteLength);
  writeFileSync(path, PNG.sync.write(png));
}

/** Imagen RGBA solida, util para canales ausentes (AO=255, metal=0) y tests. */
export function solidImage(width, height, r, g, b, a = 255) {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = a;
  }
  return { data, width, height };
}

/**
 * Reescalado bilineal con muestreo centrado (pixel centers).
 * Si el tamano destino coincide con el origen devuelve copia exacta.
 * Determinista: misma entrada -> misma salida, siempre.
 */
export function resizeBilinear(img, dw, dh) {
  const { data, width: sw, height: sh } = img;
  if (sw === dw && sh === dh) return { data: new Uint8Array(data), width: dw, height: dh };
  const out = new Uint8Array(dw * dh * 4);
  const xScale = sw / dw;
  const yScale = sh / dh;
  for (let y = 0; y < dh; y++) {
    const sy = Math.min(sh - 1, Math.max(0, (y + 0.5) * yScale - 0.5));
    const y0 = Math.floor(sy);
    const y1 = Math.min(sh - 1, y0 + 1);
    const fy = sy - y0;
    for (let x = 0; x < dw; x++) {
      const sx = Math.min(sw - 1, Math.max(0, (x + 0.5) * xScale - 0.5));
      const x0 = Math.floor(sx);
      const x1 = Math.min(sw - 1, x0 + 1);
      const fx = sx - x0;
      const i00 = (y0 * sw + x0) * 4;
      const i10 = (y0 * sw + x1) * 4;
      const i01 = (y1 * sw + x0) * 4;
      const i11 = (y1 * sw + x1) * 4;
      const o = (y * dw + x) * 4;
      for (let c = 0; c < 4; c++) {
        const top = data[i00 + c] * (1 - fx) + data[i10 + c] * fx;
        const bot = data[i01 + c] * (1 - fx) + data[i11 + c] * fx;
        out[o + c] = Math.round(top * (1 - fy) + bot * fy);
      }
    }
  }
  return { data: out, width: dw, height: dh };
}

/**
 * Renormaliza un mapa de normales tras reescalar (receta R1):
 * v = 2c-1; v /= |v|; c = v*0.5+0.5. Vector degenerado -> (0,0,1).
 * Devuelve una imagen nueva (no muta la entrada).
 */
export function renormalizeNormal(img) {
  const { data, width, height } = img;
  const out = new Uint8Array(data);
  for (let i = 0; i < out.length; i += 4) {
    let x = (data[i] / 255) * 2 - 1;
    let y = (data[i + 1] / 255) * 2 - 1;
    let z = (data[i + 2] / 255) * 2 - 1;
    const len = Math.hypot(x, y, z);
    if (len < 1e-6) { x = 0; y = 0; z = 1; }
    else { x /= len; y /= len; z /= len; }
    out[i] = Math.round((x * 0.5 + 0.5) * 255);
    out[i + 1] = Math.round((y * 0.5 + 0.5) * 255);
    out[i + 2] = Math.round((z * 0.5 + 0.5) * 255);
  }
  return { data: out, width, height };
}
