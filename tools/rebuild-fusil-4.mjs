// Reconstruye fusil_4 (x-fusil-4) con geometria low-poly de perfiles extruidos:
// mismas piezas, anclas y siluetas XY que el kit39 original, pero espesores sanos
// (48-62 mm frente a 119-145 mm) y caras pensadas para que la subdivision AO del
// conversor (tope 3x/malla) no dispare el total de juego por encima de 6000 tris.
// Uso: node tools/rebuild-fusil-4.mjs   (reescribe el GLB, manifest.json y catalogo.json)
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = "raw/kit39/fusil_4";
const manifest = JSON.parse(readFileSync(path.join(ROOT, DIR, "manifest.json"), "utf8"));
const EST = { // espesores (Z, m) nuevos por pieza y diametro de boca nuevo
  cuerpo: 0.062, guardamanos_canon: 0.055, culata: 0.060, empunadura: 0.058, cargador: 0.048, mira: 0.064,
};
const BOCA_D = 0.022;

// ---------- utilidades geometricas ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function earcut(pts) { // triangula un poligono simple (devuelve indices); normaliza a CCW
  const n = pts.length;
  let area = 0; for (let i = 0; i < n; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % n]; area += x1 * y2 - x2 * y1; }
  const idx = [...Array(n).keys()];
  if (area < 0) idx.reverse();
  const P = idx.map((i) => pts[i]);
  const inTri = (p, a, b, c) => {
    const d = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]);
    const d1 = d(a, b, p), d2 = d(b, c, p), d3 = d(c, a, p);
    return d1 >= -1e-12 && d2 >= -1e-12 && d3 >= -1e-12;
  };
  const tris = [], ring = [...Array(n).keys()]; let guard = 0;
  while (ring.length > 3 && guard++ < n * n * 4) {
    let clipped = false;
    for (let i = 0; i < ring.length; i++) {
      const i0 = ring[(i - 1 + ring.length) % ring.length], i1 = ring[i], i2 = ring[(i + 1) % ring.length];
      const [a, b, c] = [P[i0], P[i1], P[i2]];
      const cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
      if (cr <= 1e-12) continue;
      if (ring.some((j) => j !== i0 && j !== i1 && j !== i2 && inTri(P[j], a, b, c))) continue;
      tris.push([idx[i0], idx[i1], idx[i2]]); ring.splice(i, 1); clipped = true; break;
    }
    if (!clipped) { const [a, b, c] = [P[ring[ring.length - 2]], P[ring[ring.length - 1]], P[ring[0]]]; tris.push([idx[ring[ring.length - 2]], idx[ring[ring.length - 1]], idx[ring[0]]]); ring.splice(ring.length - 1, 1); }
  }
  tris.push([idx[ring[0]], idx[ring[1]], idx[ring[2]]]);
  return { tris, ccw: area >= 0 ? pts : pts.slice().reverse() };
}

class Piece {
  constructor(name, origin) { this.name = name; this.origin = origin; this.tris = []; this.volumes = []; }
  L([x, y, z]) { return [x - this.origin[0], y - this.origin[1], z - (this.origin[2] || 0)]; }
  tri(a, b, c) { const cr = cross(sub(b, a), sub(c, a)); if (dot(cr, cr) < 1e-18) return; this.tris.push([a, b, c]); }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  volume(from = 0) { let v = 0; for (let i = from; i < this.tris.length; i++) v += dot(this.tris[i][0], cross(this.tris[i][1], this.tris[i][2])) / 6; this.volumes.push(v); return v; }
  // prisma extruido en Z con bisel de ~2 mm (capas encogidas hacia el centroide)
  prism(profileArma, halfZ, bevel = 0.0022) {
    const from = this.tris.length;
    const pts = profileArma.map(([x, y]) => this.L([x, y, 0]).slice(0, 2));
    const { ccw } = earcut(pts);
    const cen = [ccw.reduce((s, p) => s + p[0], 0) / ccw.length, ccw.reduce((s, p) => s + p[1], 0) / ccw.length];
    const inset = ccw.map(([x, y]) => { const dx = cen[0] - x, dy = cen[1] - y, l = Math.hypot(dx, dy) || 1; return [x + dx / l * bevel, y + dy / l * bevel]; });
    const layers = [[-halfZ, inset], [-(halfZ - bevel), ccw], [halfZ - bevel, ccw], [halfZ, inset]];
    const at = (layer, i) => [layers[layer][1][i][0], layers[layer][1][i][1], layers[layer][0]];
    for (let li = 0; li < layers.length - 1; li++)
      for (let i = 0; i < ccw.length; i++) { const j = (i + 1) % ccw.length; this.quad(at(li, i), at(li, j), at(li + 1, j), at(li + 1, i)); }
    const cap = (li, flip) => { const { tris } = earcut(layers[li][1]); for (const [a, b, c] of tris) flip ? this.tri(at(li, a), at(li, c), at(li, b)) : this.tri(at(li, a), at(li, b), at(li, c)); };
    cap(0, true); cap(3, false);
    return this.volume(from);
  }
  box(cx, cy, cz, sx, sy, sz) { // centro y tamano en coords del arma
    const from = this.tris.length, [x0, x1] = [cx - sx / 2, cx + sx / 2], [y0, y1] = [cy - sy / 2, cy + sy / 2], [z0, z1] = [cz - sz / 2, cz + sz / 2];
    const c = (x, y, z) => this.L([x, y, z]);
    this.quad(c(x0, y0, z1), c(x1, y0, z1), c(x1, y1, z1), c(x0, y1, z1)); // +Z
    this.quad(c(x0, y0, z0), c(x0, y1, z0), c(x1, y1, z0), c(x1, y0, z0)); // -Z
    this.quad(c(x0, y1, z0), c(x0, y1, z1), c(x1, y1, z1), c(x1, y1, z0)); // +Y
    this.quad(c(x0, y0, z0), c(x1, y0, z0), c(x1, y0, z1), c(x0, y0, z1)); // -Y
    this.quad(c(x1, y0, z0), c(x1, y1, z0), c(x1, y1, z1), c(x1, y0, z1)); // +X
    this.quad(c(x0, y0, z0), c(x0, y0, z1), c(x0, y1, z1), c(x0, y1, z0)); // -X
    return this.volume(from);
  }
  cyl(axis, cA, cB, r, t0, t1, sides = 14) { // eje 'x'|'y'|'z'; cA/cB = centro del eje en las otras dos coords (arma)
    const from = this.tris.length;
    const pt = (t, th) => {
      const co = r * Math.cos(th), si = r * Math.sin(th); let v;
      if (axis === "x") v = [t, cA + co, cB + si]; else if (axis === "z") v = [cA + co, cB + si, t]; else v = [cA + si, t, cB + co];
      return this.L(v);
    };
    const cen = (t) => axis === "x" ? this.L([t, cA, cB]) : axis === "z" ? this.L([cA, cB, t]) : this.L([cA, t, cB]);
    for (let i = 0; i < sides; i++) {
      const a0 = 2 * Math.PI * i / sides, a1 = 2 * Math.PI * (i + 1) / sides;
      this.quad(pt(t0, a0), pt(t0, a1), pt(t1, a1), pt(t1, a0));
      this.tri(cen(t1), pt(t1, a0), pt(t1, a1)); this.tri(cen(t0), pt(t0, a1), pt(t0, a0));
    }
    return this.volume(from);
  }
  bbox() {
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (const t of this.tris) for (const p of t) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[k]); mx[k] = Math.max(mx[k], p[k]); }
    return { mn, mx };
  }
}
const P = (name) => new Piece(name, manifest.piezas[name].posicion_en_arma);
const pieces = {};

// ---- cuerpo: cajon + pozo del cargador; railes, paneles, ventana, pasadores ----
{
  const p = pieces.cuerpo = P("cuerpo"), h = EST.cuerpo / 2;
  p.prism([[-0.3653, 0.354], [0.2566, 0.354], [0.2566, 0.200], [0.075, 0.200], [0.075, 0.145], [-0.030, 0.110], [-0.045, 0.098], [-0.085, 0.098], [-0.105, 0.150], [-0.105, 0.200], [-0.3653, 0.200]], h);
  p.box(-0.02, 0.3635, 0, 0.55, 0.019, 0.042); // rail superior
  for (let i = 0; i < 7; i++) p.box(-0.24 + i * 0.07, 0.3725, 0, 0.012, 0.005, 0.048); // muescas del rail
  for (const s of [1, -1]) p.box(-0.05, 0.275, s * (h + 0.0015), 0.48, 0.11, 0.003); // paneles laterales
  p.box(0.09, 0.305, h + 0.002, 0.15, 0.045, 0.002); // ventana de expulsion (panel)
  p.box(0.09, 0.305, h + 0.0035, 0.11, 0.026, 0.001); // marco interior escalonado
  p.box(0.01, 0.135, 0, 0.16, 0.05, EST.cuerpo + 0.01); // boca del pozo ensanchada
  for (const [x, y] of [[-0.28, 0.26], [0.19, 0.24]]) p.cyl("z", x, y, 0.006, -0.036, 0.036, 6); // pasadores hexagonales
}
// ---- guardamanos_canon: bloque corto + canon Ø22 mm con collar ----
{
  const p = pieces.guardamanos_canon = P("guardamanos_canon"), h = EST.guardamanos_canon / 2, axY = 0.3179;
  p.prism([[0.2566, 0.178], [0.352, 0.178], [0.352, 0.300], [0.340, 0.340], [0.322, 0.362], [0.300, 0.365], [0.2566, 0.365]], h);
  p.cyl("x", axY, 0, BOCA_D / 2, 0.28, 0.4277, 14); // canon
  p.cyl("x", axY, 0, 0.0145, 0.385, 0.4277, 14); // collar de boca
  p.box(0.360, 0.335, 0, 0.035, 0.028, 0.026); // bloque de gases
  p.box(0.300, 0.362, 0, 0.085, 0.008, 0.036); // rail superior (ancla rail_frontal)
  for (const x of [0.278, 0.322]) p.box(x, 0.265, 0, 0.008, 0.175, EST.guardamanos_canon + 0.004); // nervios
  for (const s of [1, -1]) for (const y of [0.22, 0.25, 0.28]) p.box(0.305, y, s * (h + 0.001), 0.055, 0.012, 0.002); // ventilaciones
}
// ---- culata: tapa trasera (sin_culata) ----
{
  const p = pieces.culata = P("culata"), h = EST.culata / 2;
  p.prism([[-0.4277, 0.220], [-0.4277, 0.355], [-0.418, 0.374], [-0.380, 0.378], [-0.3653, 0.366], [-0.3653, 0.212], [-0.380, 0.201], [-0.418, 0.201]], h);
  for (const y of [0.26, 0.29, 0.32]) p.box(-0.4287, y, 0, 0.002, 0.018, 0.048); // estriss del cantonera
  for (const s of [1, -1]) p.box(-0.396, 0.29, s * (h + 0.001), 0.045, 0.02, 0.002); // nervio lateral
}
// ---- empunadura: grip inclinada + guardamonte abierto ----
{
  const p = pieces.empunadura = P("empunadura"), h = EST.empunadura / 2;
  p.prism([[-0.359, 0.2016], [-0.200, 0.2016], [-0.188, 0.095], [-0.205, 0.018], [-0.218, 0.000], [-0.262, 0.000], [-0.332, 0.052], [-0.352, 0.140]], h);
  p.prism([[-0.168, 0.2016], [-0.135, 0.2016], [-0.128, 0.098], [-0.148, 0.082]], 0.015); // frontal del guardamonte
  p.prism([[-0.148, 0.082], [-0.188, 0.095], [-0.192, 0.072], [-0.150, 0.062]], 0.015); // base del guardamonte
  for (const s of [1, -1]) p.box(-0.275, 0.10, s * (h + 0.001), 0.09, 0.12, 0.002); // paneles del grip
}
// ---- cargador: caja larga bajo el cajon, con nervios ----
{
  const p = pieces.cargador = P("cargador"), h = EST.cargador / 2;
  p.prism([[-0.088, 0.2575], [-0.008, 0.2575], [-0.008, 0.246], [0.308, 0.246], [0.321, 0.210], [0.305, 0.182], [0.275, 0.171], [0.040, 0.171], [0.032, 0.186], [-0.088, 0.200]], h);
  for (const s of [1, -1]) for (const x of [-0.02, 0.05, 0.12, 0.19, 0.26]) p.box(x, 0.208, s * (h + 0.0015), 0.010, 0.055, 0.003);
  p.box(0.16, 0.173, 0, 0.24, 0.006, EST.cargador + 0.004); // base
}
// ---- mira: holo abierta, marco con ventana, torreta lateral ----
{
  const p = pieces.mira = P("mira"), h = EST.mira / 2;
  p.box(0.003, 0.348, 0, 0.20, 0.024, 0.048); // base en el rail
  p.box(-0.02, 0.370, 0, 0.05, 0.03, 0.040); p.box(0.07, 0.370, 0, 0.05, 0.03, 0.040); // montantes
  p.box(0.030, 0.367, 0, 0.150, 0.010, EST.mira); // marco inferior
  p.box(0.030, 0.4255, 0, 0.150, 0.007, EST.mira); // marco superior
  p.box(-0.020, 0.3967, 0, 0.050, 0.060, EST.mira); // marco trasero
  p.box(0.078, 0.3967, 0, 0.054, 0.060, EST.mira); // marco delantero
  p.cyl("z", 0.078, 0.3967, 0.012, 0.028, 0.042, 12); // torreta de deriva (+Z)
  p.cyl("z", 0.078, 0.3967, 0.012, -0.038, -0.028, 12); // tapa (-Z)
  p.cyl("y", -0.020, 0, 0.009, 0.424, 0.4295, 12); // torreta de alza (sin pasar el alto original)
  for (const s of [1, -1]) for (const x of [-0.06, 0.07]) p.cyl("z", x, 0.348, 0.007, s > 0 ? 0.022 : -0.028, s > 0 ? 0.028 : -0.022, 6); // tornillos hex
}

// ---------- GLB ----------
const ORDER = ["guardamanos_canon", "cuerpo", "empunadura", "cargador", "mira", "culata"];
const binParts = [], views = [], accessors = [];
let offset = 0;
const pushData = (arr) => { const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); binParts.push(buf); const v = { buffer: 0, byteOffset: offset, byteLength: buf.byteLength }; offset += buf.byteLength; views.push(v); return views.length - 1; };
const meshes = [], nodes = [], materials = ORDER.map((name) => ({
  name: "mat_" + name, alphaMode: "OPAQUE", doubleSided: false, emissiveFactor: [0, 0, 0],
  pbrMetallicRoughness: { baseColorFactor: [...manifest.piezas[name].color, 1], metallicFactor: 0, roughnessFactor: 1 },
}));
for (const name of ORDER) {
  const p = pieces[name];
  if (p.volumes.some((v) => v <= 0)) console.log(`OJO volumen <=0 en ${name}:`, p.volumes.map((v) => v.toFixed(6)).join(","));
  const pos = new Float32Array(p.tris.length * 9), nor = new Float32Array(p.tris.length * 9);
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  p.tris.forEach((t, i) => {
    let n = cross(sub(t[1], t[0]), sub(t[2], t[0])); const l = Math.hypot(...n) || 1; n = n.map((v) => v / l);
    t.forEach((v, k) => { pos.set(v, (i * 3 + k) * 3); nor.set(n, (i * 3 + k) * 3); for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], v[a]); mx[a] = Math.max(mx[a], v[a]); } });
  });
  const pv = pushData(pos), nv = pushData(nor);
  accessors.push({ bufferView: pv, componentType: 5126, count: pos.length / 3, type: "VEC3", min: mn, max: mx }, { bufferView: nv, componentType: 5126, count: nor.length / 3, type: "VEC3" });
  meshes.push({ name, primitives: [{ attributes: { POSITION: accessors.length - 2, NORMAL: accessors.length - 1 }, material: ORDER.indexOf(name) }] });
  const pos3 = manifest.piezas[name].posicion_en_arma;
  nodes.push(pos3.some((v) => v !== 0) ? { name, mesh: meshes.length - 1, translation: pos3 } : { name, mesh: meshes.length - 1 });
  console.log(`${name}: ${p.tris.length} tris, tamano ${(mx[0]-mn[0]).toFixed(3)}x${(mx[1]-mn[1]).toFixed(3)}x${(mx[2]-mn[2]).toFixed(3)} m`);
}
for (const [name, pos] of Object.entries(manifest.anclas)) nodes.push({ name, translation: pos });
const bin = Buffer.concat(binParts);
const glbJson = { asset: { generator: "tools/rebuild-fusil-4.mjs", version: "2.0" }, scenes: [{ nodes: nodes.map((_, i) => i) }], scene: 0, nodes, meshes, materials, accessors, bufferViews: views, buffers: [{ byteLength: bin.length }] };
const pad4 = (n) => (4 - (n % 4)) % 4;
const jsonBuf = Buffer.from(JSON.stringify(glbJson), "utf8");
const jsonPadded = Buffer.concat([jsonBuf, Buffer.alloc(pad4(jsonBuf.length), 0x20)]);
const binPadded = Buffer.concat([bin, Buffer.alloc(pad4(bin.length))]);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + jsonPadded.length + 8 + binPadded.length, 8);
const jc = Buffer.alloc(8); jc.writeUInt32LE(jsonPadded.length, 0); jc.writeUInt32LE(0x4e4f534a, 4);
const bc = Buffer.alloc(8); bc.writeUInt32LE(binPadded.length, 0); bc.writeUInt32LE(0x004e4942, 4);
writeFileSync(path.join(ROOT, DIR, "fusil_4_ensamblada.glb"), Buffer.concat([header, jc, jsonPadded, bc, binPadded]));

// ---------- manifest.json y catalogo.json: reemplazo de texto solo en la entrada fusil_4 ----------
// (reescribir el JSON con stringify cambiaria los -0.0 de todo el catalogo: ruido fuera de la entrada)
const r4 = (v) => +v.toFixed(4);
const ANCHO = { guardamanos_canon: EST.guardamanos_canon, culata: EST.culata, empunadura: EST.empunadura, cargador: EST.cargador };
const total = ORDER.reduce((s, n) => s + pieces[n].tris.length, 0);
function setArray(seg, field, values) { // sustituye los numeros de "field": [a, b, c] conservando el formato
  const re = new RegExp(`"${field}": \\[([^\\]]+)\\]`);
  const m = seg.match(re); if (!m) return seg;
  const nums = values.map((v) => String(r4(v)));
  let i = 0;
  const inner = m[1].replace(/-?\d+\.?\d*(?:e[+-]?\d+)?/gi, () => nums[i++] ?? "0");
  return seg.replace(re, `"${field}": [${inner}]`);
}
function updatePieces(text, withBbox) {
  const names = ORDER.slice();
  const at = (n) => text.indexOf(`"${n}": {`);
  const bounds = names.map((n) => [n, at(n)]).filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1]);
  for (let k = bounds.length - 1; k >= 0; k--) { // de atras adelante: los indices anteriores no se mueven
    const [name, start] = bounds[k];
    const end = k + 1 < bounds.length ? bounds[k + 1][1] : text.length;
    let seg = text.slice(start, end);
    seg = seg.replace(/"triangulos": \d+/, `"triangulos": ${pieces[name].tris.length}`);
    if (withBbox) { const { mn, mx } = pieces[name].bbox(); seg = setArray(seg, "bbox_local_min", mn); seg = setArray(seg, "bbox_local_max", mx); }
    if (ANCHO[name]) seg = seg.replace(/"ancho": [\d.]+/, `"ancho": ${ANCHO[name]}`);
    text = text.slice(0, start) + seg + text.slice(end);
  }
  return text;
}
{
  const fp = path.join(ROOT, DIR, "manifest.json");
  let t = readFileSync(fp, "utf8");
  t = t.replace(/"triangulos_total": \d+/, `"triangulos_total": ${total}`);
  t = t.replace(/"boca_diametro_m": [\d.]+/, `"boca_diametro_m": ${BOCA_D}`);
  t = updatePieces(t, true);
  writeFileSync(fp, t);
}
{
  const fp = path.join(ROOT, "raw/kit39/catalogo.json");
  let t = readFileSync(fp, "utf8");
  const nameAt = t.indexOf('"nombre": "fusil_4"');
  const segEnd = t.indexOf('"nombre":', nameAt + 10);
  let seg = t.slice(nameAt, segEnd < 0 ? t.length : segEnd);
  seg = seg.replace(/"triangulos_total": \d+/, `"triangulos_total": ${total}`);
  seg = seg.replace(/"boca_diametro_m": [\d.]+/, `"boca_diametro_m": ${BOCA_D}`);
  seg = updatePieces(seg, false);
  t = t.slice(0, nameAt) + seg + t.slice(segEnd < 0 ? t.length : segEnd);
  writeFileSync(fp, t);
}
console.log(`TOTAL raw: ${total} tris (antes 5191)`);
