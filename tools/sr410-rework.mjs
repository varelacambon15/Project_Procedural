// Rework puntual de SR410 (raw/pack5/SR410), reproducible desde el commit base.
// Uso: node tools/sr410-rework.mjs [refGit=ee3469e]
// - Saca del cuerpo el tubo/cañón que sobresalía de cara_guardamanos (x>0.07) y lo pasa a guardamanos_canon.
// - Engrosa la culata de 2,65 cm a 4,0 cm (eje Z, mismo centro) y le añade detalle low-poly (cantonera +2 mm por lado → 4,4 cm, estrías).
// - Añade detalle low-poly al cuerpo (ventana de expulsión, guardamonte, tornillos hexagonales) y al guardamanos
//   (raíl inferior con ranuras).
// - Reescribe los GLB (ensamblada y piezas afectadas) y el manifest/catálogo raw. No toca tambor.
import { execFileSync } from "node:child_process";
import { writeFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REF = process.argv[2] || "ee3469e";
const SR = "raw/pack5/SR410";
const gitShow = (rel) => execFileSync("git", ["show", `${REF}:${rel}`], { cwd: ROOT, maxBuffer: 64 << 20 });
const gitShowText = (rel) => gitShow(rel).toString("utf8");

// ---------- GLB lectura/escritura mínima (sin dependencias) ----------
function parseGLB(buf) {
  const magic = buf.readUInt32LE(0), ver = buf.readUInt32LE(4), len = buf.readUInt32LE(8);
  if (magic !== 0x46546c67 || ver !== 2) throw new Error("GLB no válido");
  let off = 12, json = null, bin = null;
  while (off < len) {
    const clen = buf.readUInt32LE(off), ctype = buf.readUInt32LE(off + 4);
    const data = buf.subarray(off + 8, off + 8 + clen);
    if (ctype === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(data));
    else if (ctype === 0x004e4942) bin = data;
    off += 8 + clen;
  }
  return { json, bin };
}
const COMP = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array };
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function readAccessor(json, bin, idx) {
  const a = json.accessors[idx], bv = json.bufferViews[a.bufferView];
  const Arr = COMP[a.componentType], n = NCOMP[a.type];
  const start = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const out = new Arr(a.count * n);
  const src = new Arr(bin.buffer, bin.byteOffset + start, a.count * n);
  out.set(src);
  return out;
}
function writeGLB({ json, bin }) {
  let jbuf = Buffer.from(JSON.stringify(json), "utf8");
  while (jbuf.length % 4) jbuf = Buffer.concat([jbuf, Buffer.from(" ")]);
  let bbuf = Buffer.from(bin);
  while (bbuf.length % 4) bbuf = Buffer.concat([bbuf, Buffer.from([0])]);
  const total = 12 + 8 + jbuf.length + 8 + bbuf.length;
  const out = Buffer.alloc(total);
  out.writeUInt32LE(0x46546c67, 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(total, 8);
  out.writeUInt32LE(jbuf.length, 12); out.writeUInt32LE(0x4e4f534a, 16); jbuf.copy(out, 20);
  const o2 = 20 + jbuf.length;
  out.writeUInt32LE(bbuf.length, o2); out.writeUInt32LE(0x004e4942, o2 + 4); bbuf.copy(out, o2 + 8);
  return out;
}

// ---------- Geometría (mundos en coordenadas de arma, metros) ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const addTri = (piece, a, b, c) => { const n = norm(cross(sub(b, a), sub(c, a))); piece.push({ p: [a, b, c], n: [n, n, n] }); };
function addQuad(piece, a, b, c, d, dir) {
  const n = cross(sub(b, a), sub(c, a));
  if (dot(n, dir) < 0) { addTri(piece, a, d, c); addTri(piece, a, c, b); } else { addTri(piece, a, b, c); addTri(piece, a, c, d); }
}
function addPoly(piece, pts, dir) {
  const n0 = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]));
  const q = dot(n0, dir) < 0 ? [...pts].reverse() : pts;
  for (let i = 1; i < q.length - 1; i++) addTri(piece, q[0], q[i], q[i + 1]);
}
function addBox(piece, min, max, skip = []) {
  const [x0, y0, z0] = min, [x1, y1, z1] = max;
  const F = (k) => !skip.includes(k);
  if (F("+x")) addQuad(piece, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]);
  if (F("-x")) addQuad(piece, [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [-1, 0, 0]);
  if (F("+y")) addQuad(piece, [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0]);
  if (F("-y")) addQuad(piece, [x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [0, -1, 0]);
  if (F("+z")) addQuad(piece, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
  if (F("-z")) addQuad(piece, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
}
// Tornillo hexagonal (prisma de 6 lados) sobre una cara ±Z.
function addHexScrew(piece, cx, cy, zSurf, s, r = 0.0035, h = 0.0013, embed = 0.0015) {
  const zBase = zSurf - s * embed, zTop = zSurf + s * h;
  const ring = (z) => Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 3) * i; return [cx + r * Math.cos(a), cy + r * Math.sin(a), z]; });
  const R0 = ring(zBase), R1 = ring(zTop);
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6, a = ((i + 0.5) * Math.PI) / 3;
    addQuad(piece, R0[i], R0[j], R1[j], R1[i], [Math.cos(a), Math.sin(a), 0]);
  }
  addPoly(piece, R1, [0, 0, s]);
}
// Ventana de expulsión hundida con marco biselado en la cara +Z del cuerpo.
function addEjectionPort(piece, x0, x1, y0, y1, w = 0.003, zBase = 0.009, zTop = 0.0126, depth = 0.0055) {
  const O = [x0 - w, x1 + w, y0 - w, y1 + w];
  const zBot = zTop - depth;
  // anillo superior del marco
  addQuad(piece, [O[0], O[2], zTop], [O[1], O[2], zTop], [x1, y0, zTop], [x0, y0, zTop], [0, 0, 1]);
  addQuad(piece, [O[0], O[3], zTop], [O[1], O[3], zTop], [x1, y1, zTop], [x0, y1, zTop], [0, 0, 1]);
  addQuad(piece, [O[0], O[2], zTop], [x0, y0, zTop], [x0, y1, zTop], [O[0], O[3], zTop], [0, 0, 1]);
  addQuad(piece, [O[1], O[2], zTop], [x1, y0, zTop], [x1, y1, zTop], [O[1], O[3], zTop], [0, 0, 1]);
  // pared exterior del marco
  addQuad(piece, [O[0], O[2], zBase], [O[1], O[2], zBase], [O[1], O[2], zTop], [O[0], O[2], zTop], [0, -1, 0]);
  addQuad(piece, [O[0], O[3], zBase], [O[1], O[3], zBase], [O[1], O[3], zTop], [O[0], O[3], zTop], [0, 1, 0]);
  addQuad(piece, [O[0], O[2], zBase], [O[0], O[3], zBase], [O[0], O[3], zTop], [O[0], O[2], zTop], [-1, 0, 0]);
  addQuad(piece, [O[1], O[2], zBase], [O[1], O[3], zBase], [O[1], O[3], zTop], [O[1], O[2], zTop], [1, 0, 0]);
  // paredes interiores del hueco
  addQuad(piece, [x0, y0, zTop], [x1, y0, zTop], [x1, y0, zBot], [x0, y0, zBot], [0, 1, 0]);
  addQuad(piece, [x0, y1, zTop], [x1, y1, zTop], [x1, y1, zBot], [x0, y1, zBot], [0, -1, 0]);
  addQuad(piece, [x0, y0, zTop], [x0, y1, zTop], [x0, y1, zBot], [x0, y0, zBot], [1, 0, 0]);
  addQuad(piece, [x1, y0, zTop], [x1, y1, zTop], [x1, y1, zBot], [x1, y0, zBot], [-1, 0, 0]);
  // fondo del hueco
  addQuad(piece, [x0, y0, zBot], [x1, y0, zBot], [x1, y1, zBot], [x0, y1, zBot], [0, 0, 1]);
}
// Guardamonte en U (arco bajo el cajón), con perfil de 5 tramos.
function addTriggerGuard(piece, outer, inner, tz = 0.0055, ctr = [-0.044, 0.055]) {
  const n = outer.length;
  const dir2 = (mx, my, toward) => { const d = [mx - ctr[0], my - ctr[1]]; const s = toward ? -1 : 1; return [d[0] * s, d[1] * s, 0]; };
  for (let i = 0; i < n - 1; i++) {
    const oa = outer[i], ob = outer[i + 1], ia = inner[i], ib = inner[i + 1];
    const om = [(oa[0] + ob[0]) / 2, (oa[1] + ob[1]) / 2], im = [(ia[0] + ib[0]) / 2, (ia[1] + ib[1]) / 2];
    const no = dir2(om[0], om[1], false), ni = dir2(im[0], im[1], true);
    // pared exterior e interior
    addQuad(piece, [oa[0], oa[1], -tz], [ob[0], ob[1], -tz], [ob[0], ob[1], tz], [oa[0], oa[1], tz], no);
    addQuad(piece, [ia[0], ia[1], -tz], [ib[0], ib[1], -tz], [ib[0], ib[1], tz], [ia[0], ia[1], tz], ni);
    // caras laterales ±Z (anillo)
    addQuad(piece, [oa[0], oa[1], tz], [ob[0], ob[1], tz], [ib[0], ib[1], tz], [ia[0], ia[1], tz], [0, 0, 1]);
    addQuad(piece, [oa[0], oa[1], -tz], [ob[0], ob[1], -tz], [ib[0], ib[1], -tz], [ia[0], ia[1], -tz], [0, 0, -1]);
  }
  // tapas superiores (extremos embebidos en el cajón)
  for (const i of [0, n - 1]) {
    const o = outer[i], q = inner[i];
    addQuad(piece, [o[0], o[1], -tz], [q[0], q[1], -tz], [q[0], q[1], tz], [o[0], o[1], tz], [0, 1, 0]);
  }
}
// Cantonera de goma: funda-prisma octogonal en YZ alrededor del extremo de la culata, con bisel trasero de 2 mm.
function addButtpad(piece, profile, x0 = -0.431, x1 = -0.4465, x2 = -0.4485, inset = 0.002) {
  const n = profile.length;
  const cy = profile.reduce((s, p) => s + p[0], 0) / n, cz = profile.reduce((s, p) => s + p[1], 0) / n;
  const Q = profile.map(([y, z]) => { const dy = cy - y, dz = cz - z, l = Math.hypot(dy, dz); return [y + (dy / l) * inset, z + (dz / l) * inset]; });
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, p = profile[i], q = profile[j], pq = Q[i], qq = Q[j];
    const my = (p[0] + q[0]) / 2 - cy, mz = (p[1] + q[1]) / 2 - cz;
    addQuad(piece, [x0, p[0], p[1]], [x0, q[0], q[1]], [x1, q[0], q[1]], [x1, p[0], p[1]], [0, my, mz]);
    addQuad(piece, [x1, p[0], p[1]], [x1, q[0], q[1]], [x2, qq[0], qq[1]], [x2, pq[0], pq[1]], [-Math.hypot(my, mz) * 0.8, my, mz]);
  }
  addPoly(piece, Q.map(([y, z]) => [x2, y, z]), [-1, 0, 0]);
  addPoly(piece, profile.map(([y, z]) => [x0, y, z]), [1, 0, 0]);
}

// ---------- Leer GLB original y separar piezas ----------
const orig = parseGLB(gitShow(`${SR}/SR410_ensamblada.glb`));
const oj = orig.json, ob = orig.bin;
const origManifest = JSON.parse(gitShowText(`${SR}/manifest.json`));
const pieces = {}; // name -> { tris: [{p:[3], n:[3]}], node, meshIndex, matIndex }
const meshNode = new Map();
for (const nd of oj.nodes) if (nd.mesh !== undefined) meshNode.set(oj.meshes[nd.mesh].name, nd);
for (const [mi, m] of oj.meshes.entries()) {
  const nd = oj.nodes.find((x) => x.mesh === mi);
  const t = nd.translation ?? [0, 0, 0];
  const prim = m.primitives[0];
  const pos = readAccessor(oj, ob, prim.attributes.POSITION);
  const nor = readAccessor(oj, ob, prim.attributes.NORMAL);
  const idx = readAccessor(oj, ob, prim.indices);
  const tris = [];
  for (let i = 0; i < idx.length; i += 3) {
    const ids = [idx[i], idx[i + 1], idx[i + 2]];
    const p = ids.map((k) => [pos[k * 3] + t[0], pos[k * 3 + 1] + t[1], pos[k * 3 + 2] + t[2]]);
    const n = ids.map((k) => norm([nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]]));
    tris.push({ p, n });
  }
  pieces[m.name] = { tris, node: nd, material: oj.materials[prim.material] };
}
const body = pieces.cuerpo.tris, front = pieces.guardamanos_canon.tris, stock = pieces.culata.tris;

// 1) Cortar el cuerpo en cara_guardamanos (x=0.07) y mover el cañón/tubo a guardamanos_canon
const CUT = 0.07;
// Solo lo que está ENTERO por delante del corte (el tubo/cañón, comp bbox x 0.1148..0.4065);
// la cara frontal del receptor (x≈0.062..0.070) se queda en cuerpo.
const moved = body.filter((tr) => tr.p.every((p) => p[0] > CUT + 1e-4));
const kept = body.filter((tr) => !tr.p.every((p) => p[0] > CUT + 1e-4));
pieces.cuerpo.tris = kept; front.push(...moved);
const movedMaxX = Math.max(...moved.flatMap((t) => t.p.map((p) => p[0])));
const keptMaxX = Math.max(...kept.flatMap((t) => t.p.map((p) => p[0])));
console.log(`cortado cuerpo en x=${CUT}: movidos ${moved.length} tris (xmax ${movedMaxX.toFixed(4)}); cuerpo queda xmax ${keptMaxX.toFixed(4)}`);

// 2) Engrosar culata (Z) de 2,65 cm a 4,20 cm manteniendo el centro
const stZmin = Math.min(...stock.flatMap((t) => t.p.map((p) => p[2])));
const stZmax = Math.max(...stock.flatMap((t) => t.p.map((p) => p[2])));
const zc = (stZmin + stZmax) / 2, zs = 0.040 / (stZmax - stZmin);
for (const tr of stock) {
  tr.p = tr.p.map(([x, y, z]) => [x, y, zc + (z - zc) * zs]);
  tr.n = tr.n.map(([nx, ny, nz]) => norm([nx, ny, nz / zs]));
}
console.log(`culata Z: ${(stZmax - stZmin).toFixed(4)} -> 0.0400 m (factor ${zs.toFixed(3)}, centro ${zc.toFixed(5)})`);
const stockZmin = Math.min(...stock.flatMap((t) => t.p.map((p) => p[2]))), stockZmax = Math.max(...stock.flatMap((t) => t.p.map((p) => p[2])));

// 3) Detalle low-poly
const detCuerpo = [], detFront = [], detCulata = [];
// 3a. Ventana de expulsión (lado +Z del cajón trasero, zona plana x[-0.138,-0.089] y[0.130,0.146])
addEjectionPort(detCuerpo, -0.136, -0.110, 0.131, 0.146, 0.0022, 0.0085, 0.0130, 0.004);
// 3b. Tornillos hexagonales (2 por lado en el cajón trasero, caras planas z≈±0.011/0.0122)
for (const [s, zsrf] of [[1, 0.0110], [-1, -0.0122]]) for (const cy of [0.116, 0.148]) addHexScrew(detCuerpo, -0.152, cy, zsrf, s);
// 3c. Guardamonte en U bajo el cajón: extremos embebidos en el relieve inferior del receptor y rodea el gatillo
addTriggerGuard(detCuerpo,
  [[-0.084, 0.082], [-0.084, 0.034], [-0.080, 0.028], [-0.008, 0.028], [-0.004, 0.034], [-0.004, 0.082]],
  [[-0.079, 0.082], [-0.079, 0.036], [-0.077, 0.033], [-0.011, 0.033], [-0.009, 0.036], [-0.009, 0.082]]);
// 3d. Raíl inferior con ranuras bajo el guardamanos (5 dientes, 4 ranuras)
addBox(detFront, [0.335, 0.0705, -0.0105], [0.405, 0.0765, 0.0105], ["+y"]);
for (let k = 0; k < 5; k++) {
  const x0 = 0.345 + k * 0.011;
  addBox(detFront, [x0, 0.0635, -0.0105], [x0 + 0.006, 0.0705, 0.0105], ["+y"]);
}
// 3e. Cantonera de goma (funda octogonal en YZ, 2 mm por fuera, sin alargar el arma) y estrías en las cachas de la culata
const padProf = (() => {
  const y0 = 0, y1 = 0.1784, zA = stockZmin - 0.002, zB = stockZmax + 0.002, c = 0.008;
  return [[y0 + c, zA], [y1 - c, zA], [y1, zA + c], [y1, zB - c], [y1 - c, zB], [y0 + c, zB], [y0, zB - c], [y0, zA + c]];
})();
addButtpad(detCulata, padProf);
{
  const zsPlus = 0.0170, zsMinus = -0.0183; // superficies planas ±Z de la culata ya escalada en x[-0.416,-0.221]
  for (const [s, zsrf] of [[1, zsPlus], [-1, zsMinus]]) for (const cx of [-0.365, -0.345, -0.325]) {
    const zA = zsrf + s * 0.0022, zB = zsrf - s * 0.0018;
    const zMin = Math.min(zA, zB), zMax = Math.max(zA, zB);
    addBox(detCulata, [cx - 0.003, 0.095, zMin], [cx + 0.003, 0.155, zMax], [s > 0 ? "-z" : "+z"]);
  }
}
pieces.cuerpo.tris = [...pieces.cuerpo.tris, ...detCuerpo];
pieces.guardamanos_canon.tris = [...pieces.guardamanos_canon.tris, ...detFront];
pieces.culata.tris = [...pieces.culata.tris, ...detCulata];
console.log(`detalle: cuerpo +${detCuerpo.length} tris, guardamanos +${detFront.length}, culata +${detCulata.length}`);

// 4) Empaquetar y escribir GLB
const order = ["guardamanos_canon", "cuerpo", "tambor", "culata"];
const localTris = (name) => {
  const nd = meshNode.get(name), t = nd.translation ?? [0, 0, 0];
  return pieces[name].tris.map((tr) => ({ p: tr.p.map(([x, y, z]) => [x - t[0], y - t[1], z - t[2]]), n: tr.n }));
};
function buildGLB(names, { assembled }) {
  const json = {
    asset: { generator: "Project_Procedural kit", version: "2.0" }, scene: 0, scenes: [{ nodes: [] }],
    nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }],
  };
  const chunks = []; let offset = 0;
  const pushView = (buf, target) => {
    while (offset % 4) { chunks.push(Buffer.alloc(1)); offset++; }
    const bv = { buffer: 0, byteOffset: offset, byteLength: buf.length };
    if (target) bv.target = target;
    chunks.push(buf); offset += buf.length;
    json.bufferViews.push(bv);
    return json.bufferViews.length - 1;
  };
  const matIndex = new Map();
  names.forEach((name, mi) => {
    const tris = localTris(name);
    const nV = tris.length * 3;
    const pos = new Float32Array(nV * 3), nor = new Float32Array(nV * 3), idx = new Uint32Array(nV);
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    tris.forEach((tr, ti) => {
      for (let k = 0; k < 3; k++) {
        const v = ti * 3 + k, p = tr.p[k], n = tr.n[k];
        pos[v * 3] = p[0]; pos[v * 3 + 1] = p[1]; pos[v * 3 + 2] = p[2];
        nor[v * 3] = n[0]; nor[v * 3 + 1] = n[1]; nor[v * 3 + 2] = n[2];
        idx[v] = v;
        for (let c = 0; c < 3; c++) { if (p[c] < mn[c]) mn[c] = p[c]; if (p[c] > mx[c]) mx[c] = p[c]; }
      }
    });
    const aPos = json.accessors.length;
    json.accessors.push({ bufferView: pushView(Buffer.from(pos.buffer), 34962), componentType: 5126, count: nV, type: "VEC3", min: mn, max: mx });
    const aNor = json.accessors.length;
    json.accessors.push({ bufferView: pushView(Buffer.from(nor.buffer), 34962), componentType: 5126, count: nV, type: "VEC3" });
    const aIdx = json.accessors.length;
    json.accessors.push({ bufferView: pushView(Buffer.from(idx.buffer), 34963), componentType: 5125, count: nV, type: "SCALAR", min: [0], max: [nV - 1] });
    const mat = pieces[name].material;
    if (!matIndex.has(mat.name)) { matIndex.set(mat.name, json.materials.length); json.materials.push(structuredClone(mat)); }
    json.meshes.push({ name, primitives: [{ attributes: { POSITION: aPos, NORMAL: aNor }, indices: aIdx, mode: 4, material: matIndex.get(mat.name) }] });
    if (assembled) {
      const nd = { name, mesh: mi };
      const ot = meshNode.get(name).translation;
      if (ot) nd.translation = [...ot];
      json.nodes.push(nd);
      json.scenes[0].nodes.push(json.nodes.length - 1);
    } else {
      json.nodes.push({ name, mesh: mi });
      json.scenes[0].nodes.push(0);
    }
  });
  if (assembled) {
    // anclas vacías en el mismo orden que el original; raíl_inferior baja al nuevo raíl
    const anchors = oj.nodes.filter((n) => n.mesh === undefined).map((n) => {
      const c = { name: n.name };
      c.translation = n.name === "raíl_inferior" ? [0.379, 0.0635, 0.0001] : [...n.translation];
      return c;
    });
    for (const a of anchors) { json.nodes.push(a); json.scenes[0].nodes.push(json.nodes.length - 1); }
  }
  const bin = Buffer.concat(chunks);
  json.buffers[0].byteLength = bin.length;
  return writeGLB({ json, bin });
}

const newAssembled = buildGLB(order, { assembled: true });
writeFileSync(path.join(ROOT, SR, "SR410_ensamblada.glb"), newAssembled);
for (const name of ["cuerpo", "guardamanos_canon", "culata"]) writeFileSync(path.join(ROOT, SR, "piezas", `${name}.glb`), buildGLB([name], { assembled: false }));

// 5) Manifest y catálogo raw
const localBBox = (name) => {
  const t = localTris(name);
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const tr of t) for (const p of tr.p) for (let c = 0; c < 3; c++) { if (p[c] < mn[c]) mn[c] = p[c]; if (p[c] > mx[c]) mx[c] = p[c]; }
  return { min: mn.map((v) => +v.toFixed(4)), max: mx.map((v) => +v.toFixed(4)) };
};
// Parche de texto sobre el manifest original (conserva formato y el resto de piezas byte a byte).
let manText = gitShowText(`${SR}/manifest.json`);
let total = 0;
const num = (v) => (Number.isInteger(v) ? String(v) : String(+v.toFixed(4)));
const arrBlock = (field, vals) => `   "${field}": [\n${vals.map((v) => `    ${num(v)}`).join(",\n")}\n   ]`;
for (const name of order) {
  const tris = pieces[name].tris.length;
  total += tris;
  if (!["cuerpo", "guardamanos_canon", "culata"].includes(name)) continue; // tambor no se toca
  const i = manText.indexOf(`  "${name}": {`);
  if (i < 0) throw new Error("pieza no hallada en manifest: " + name);
  const end = manText.indexOf("\n  },", i);
  let blk = manText.slice(i, end);
  const b = localBBox(name);
  blk = blk.replace(/"triangulos": \d+/, `"triangulos": ${tris}`);
  blk = blk.replace(/   "bbox_local_min": \[[\s\S]*?\n   \]/, arrBlock("bbox_local_min", b.min));
  blk = blk.replace(/   "bbox_local_max": \[[\s\S]*?\n   \]/, arrBlock("bbox_local_max", b.max));
  manText = manText.slice(0, i) + blk + manText.slice(end);
}
manText = manText.replace(/"piezas_ausentes_nota": "[^"]*"/, `"piezas_ausentes_nota": "empuñadura integrada en la culata (sin pieza propia; sin cambio de empuñadura)"`);
manText = manText.replace(/"triangulos_total": \d+/, `"triangulos_total": ${total}`);
const anchI = manText.indexOf(`"raíl_inferior": [`);
if (anchI < 0) throw new Error("ancla raíl_inferior no hallada");
const anchEnd = manText.indexOf("]", anchI);
manText = manText.slice(0, anchI) + `"raíl_inferior": [\n   0.379,\n   0.0635,\n   0.0001\n  ` + manText.slice(anchEnd);
JSON.parse(manText); // valida
writeFileSync(path.join(ROOT, SR, "manifest.json"), manText);
const catPath = path.join(ROOT, "raw/pack5/catalogo.json");
const catText = readFileSync(catPath, "utf8");
const i0 = catText.indexOf('"nombre": "SR410"');
if (i0 >= 0) {
  // solo el triangulos_total de SR410 (no reformatear el resto del catálogo)
  const m = /"triangulos_total":\s*\d+/.exec(catText.slice(i0));
  if (m) {
    const at = i0 + m.index;
    writeFileSync(catPath, catText.slice(0, at) + `"triangulos_total": ${total}` + catText.slice(at + m[0].length));
  }
}
console.log("tris por pieza:", order.map((n) => `${n}=${pieces[n].tris.length}`).join(" "), "total=" + total);
for (const n of order) console.log(n, "bbox local", JSON.stringify(localBBox(n)));
