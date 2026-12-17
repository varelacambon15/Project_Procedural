// Mide un arma del kit (GLB + manifest) sin abrir imágenes: largo, alto, grosor, empuñadura
// (alto, % del alto total, grosor, ángulo de inclinación), segmentos, tris por pieza, materiales y anclas.
// Uso: node tools/measure-rb454.mjs raw     (raw/pack2/RB-454/RB-454_ensamblada.glb + manifest.json)
//      node tools/measure-rb454.mjs asset   (assets/weapons/kit39/x-p2-rb-454.glb + manifest.json)
//      node tools/measure-rb454.mjs <glb> [manifest]   (genérico; imprime JSON)
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

export function readGLB(file) {
  const b = readFileSync(file);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error(`no es GLB: ${file}`);
  let off = 12, json = null, bin = null;
  while (off < b.length) {
    const len = b.readUInt32LE(off), type = b.readUInt32LE(off + 4);
    const chunk = b.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(chunk.toString("utf8"));
    else if (type === 0x004e4942) bin = chunk;
    off += 8 + len;
  }
  const acc = (i) => {
    const a = json.accessors[i], bv = json.bufferViews[a.bufferView];
    const T = CT[a.componentType], n = NC[a.type], start = (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const stride = bv.byteStride ?? 0, out = new T(a.count * n);
    if (!stride || stride === T.BYTES_PER_ELEMENT * n) {
      out.set(new T(bin.buffer, bin.byteOffset + start, a.count * n));
    } else {
      for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = new T(bin.buffer, bin.byteOffset + start + k * stride + c * T.BYTES_PER_ELEMENT, 1)[0];
    }
    return { data: out, count: a.count, n };
  };
  const nodes = [], anchors = {};
  const walk = (ni, parent) => {
    const nd = json.nodes[ni];
    const t = nd.translation ?? [0, 0, 0], r = nd.rotation ?? [0, 0, 0, 1], s = nd.scale ?? [1, 1, 1];
    if ((r[0] || r[1] || r[2]) || s[0] !== 1 || s[1] !== 1 || s[2] !== 1) throw new Error(`nodo con rotación/escala no soportado: ${nd.name}`);
    const w = [parent[0] + t[0], parent[1] + t[1], parent[2] + t[2]];
    if (nd.mesh !== undefined) {
      const m = json.meshes[nd.mesh], tris = [], mats = new Set(), pts = [];
      for (const pr of m.primitives) {
        const pos = acc(pr.attributes.POSITION);
        const idx = pr.indices !== undefined ? acc(pr.indices).data : null;
        const mat = json.materials?.[pr.material]?.name ?? "(sin material)";
        mats.add(mat);
        const nTri = (idx ? idx.length : pos.count) / 3;
        for (let k = 0; k < pos.count; k++) pts.push([pos.data[k * 3] + w[0], pos.data[k * 3 + 1] + w[1], pos.data[k * 3 + 2] + w[2]]);
        for (let k = 0; k < nTri; k++) tris.push([0, 0, 0]);
      }
      nodes.push({ name: nd.name ?? m.name, tris: tris.length, materials: [...mats], translation: w, pts });
    } else {
      anchors[nd.name] = w.map((v) => +v.toFixed(4));
    }
    for (const c of nd.children ?? []) walk(c, w);
  };
  for (const n of json.scenes[json.scene ?? 0].nodes) walk(n, [0, 0, 0]);
  return { nodes, anchors, materials: (json.materials ?? []).map((m) => m.name) };
}

// Nombres de nodo únicos (el asset kit39 puede repetir p. ej. dos "receiver": cuerpo e inserto).
const nodeKeys = (nodes) => {
  const seen = new Map();
  return nodes.map((n) => {
    const c = (seen.get(n.name) ?? 0) + 1; seen.set(n.name, c);
    return c === 1 ? n.name : `${n.name}#${c}`;
  });
};

const bbox = (pts) => {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const p of pts) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], p[a]); mx[a] = Math.max(mx[a], p[a]); }
  return { min: mn, max: mx, size: [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]] };
};
const r4 = (v) => +v.toFixed(4), r3 = (v) => +v.toFixed(3);
// Ángulo de la empuñadura: solo vértices de las cachas (|z| > 0.008, el guardamonte es más estrecho);
// se compara el centro X de la franja superior (25 %) con el de la inferior (25 %).
function gripRake(pts) {
  const grip = pts.filter((p) => Math.abs(p[2]) > 0.008);
  if (grip.length < 8) return null;
  const bb = bbox(grip), y0 = bb.min[1], y1 = bb.max[1], h = y1 - y0;
  const q = (a, b) => grip.filter((p) => p[1] >= y0 + h * a && p[1] <= y0 + h * b);
  const cx = (arr) => arr.reduce((t, p) => t + p[0], 0) / arr.length;
  const yc = (arr) => arr.reduce((t, p) => t + p[1], 0) / arr.length;
  const bt = q(0.55, 0.88), bb2 = q(0.12, 0.45);
  const xt = cx(bt), xb = cx(bb2), yt = yc(bt), yb = yc(bb2);
  return { angle_deg: r3((Math.atan2(xt - xb, yt - yb) * 180) / Math.PI), x_top: r4(xt), x_bottom: r4(xb), n_pts: grip.length };
}

export function measure(glbFile, manifestFile, mode) {
  const g = readGLB(glbFile);
  const allPts = g.nodes.flatMap((n) => n.pts);
  const bb = bbox(allPts);
  const totalTris = g.nodes.reduce((s, n) => s + n.tris, 0);
  const pick = (re) => g.nodes.find((n) => re.test(n.name));
  const piece = (n) => {
    if (!n) return null;
    const b = bbox(n.pts);
    return { name: n.name, tris: n.tris, materials: n.materials, size_mm: b.size.map((v) => r3(v * 1000)), bbox_min: b.min.map(r4), bbox_max: b.max.map(r4) };
  };
  const rawMode = mode === "raw";
  const body = rawMode ? pick(/^cuerpo$/) : g.nodes.find((n) => n.name === "body_cuerpo" || n.name === "receiver");
  const barrel = rawMode ? pick(/^guardamanos_canon$/) : pick(/^front$/);
  const grip = rawMode ? pick(/^empunadura$/) : pick(/^grip$/);
  const cyl = rawMode ? pick(/^tambor$/) : pick(/^magazine$/);
  const sight = rawMode ? pick(/^mira$/) : pick(/^scope$/);
  const gripBB = grip ? bbox(grip.pts) : null;
  const out = {
    file: path.relative(ROOT, glbFile).replace(/\\/g, "/"),
    total: { tris: totalTris, length_mm: r3(bb.size[0] * 1000), height_mm: r3(bb.size[1] * 1000), thickness_mm: r3(bb.size[2] * 1000), bounds_min: bb.min.map(r4), bounds_max: bb.max.map(r4) },
    segments_mm: {
      canon_x: barrel ? r3(bbox(barrel.pts).size[0] * 1000) : null,
      cuerpo_x: body ? r3(bbox(body.pts).size[0] * 1000) : null,
      empunadura_y: gripBB ? r3(gripBB.size[1] * 1000) : null,
      empunadura_pct_alto: gripBB ? r3((gripBB.size[1] / bb.size[1]) * 100) : null,
      empunadura_grosor_z: gripBB ? r3(gripBB.size[2] * 1000) : null,
      tambor_x: cyl ? r3(bbox(cyl.pts).size[0] * 1000) : null,
      tambor_diam_y: cyl ? r3(bbox(cyl.pts).size[1] * 1000) : null,
    },
    grip_rake: grip ? gripRake(grip.pts) : null,
    pieces: Object.fromEntries(nodeKeys(g.nodes).map((k, i) => [k, piece(g.nodes[i])])),
    materials: g.materials,
    material_count_per_piece: Object.fromEntries(nodeKeys(g.nodes).map((k, i) => [k, g.nodes[i].materials.length])),
    anchors: g.anchors,
    anchor_names: Object.keys(g.anchors).sort(),
  };
  if (manifestFile) {
    let m = JSON.parse(readFileSync(manifestFile, "utf8"));
    if (mode === "asset") {
      m = m.weapons.find((w) => w.id === "x-p2-rb-454");
      out.manifest = { triangles: m.triangles, bounds: m.bounds, sockets: Object.keys(m.sockets ?? {}), joints: Object.keys(m.joints ?? {}), anchors: m.anchors, partBounds: m.partBounds, approved: m.approved };
    } else {
      out.manifest = { largo_m: m.largo_m, alto_m: m.alto_m, triangulos_total: m.triangulos_total, piezas: Object.fromEntries(Object.entries(m.piezas).map(([k, v]) => [k, { triangulos: v.triangulos, material: v.material, bbox_local_min: v.bbox_local_min, bbox_local_max: v.bbox_local_max }])), anclas: m.anclas };
      out.manifest_checks = {
        tris_coinciden: m.triangulos_total === totalTris && Object.entries(m.piezas).every(([k, v]) => g.nodes.some((n) => n.name === k && n.tris === v.triangulos)),
        anclas_coinciden: Object.keys(m.anclas).sort().join("|") === out.anchor_names.join("|"),
      };
    }
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = process.argv[2];
  if (!arg) { console.error("uso: node tools/measure-rb454.mjs raw|asset|<glb> [manifest]"); process.exit(1); }
  if (arg === "raw") console.log(JSON.stringify(measure(path.join(ROOT, "raw/pack2/RB-454/RB-454_ensamblada.glb"), path.join(ROOT, "raw/pack2/RB-454/manifest.json"), "raw"), null, 1));
  else if (arg === "asset") console.log(JSON.stringify(measure(path.join(ROOT, "assets/weapons/kit39/x-p2-rb-454.glb"), path.join(ROOT, "assets/weapons/manifest.json"), "asset"), null, 1));
  else console.log(JSON.stringify(measure(path.resolve(arg), process.argv[3] ? path.resolve(process.argv[3]) : null, "generic"), null, 1));
}
