// Mide REV-H antes/después, desde el GLB fuente (raw) o desde el manifest del juego (asset).
// Uso: node tools/rev-h/measure-rev-h.mjs [--raw <glb> <manifest>] [--asset <manifest.json> <id>]
// Salida: JSON con largo, alto, grosor, ratio, % cañón, % empuñadura, tambor, tris y anclas.
import { readFileSync } from "node:fs";

const r4 = (v) => +v.toFixed(4);
const pct = (a, b) => +((a / b) * 100).toFixed(1);

function measureRaw(glbPath, manPath) {
  const buf = readFileSync(glbPath);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.slice(20, 20 + jsonLen).toString("utf8"));
  const binStart = 20 + jsonLen + 8;
  const acc = json.accessors, bv = json.bufferViews;
  const arr = (i) => {
    const a = acc[i], v = bv[a.bufferView];
    const off = binStart + (v.byteOffset || 0) + (a.byteOffset || 0);
    const n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type], out = [];
    for (let k = 0; k < a.count * n; k++) out.push(a.componentType === 5126 ? buf.readFloatLE(off + k * 4) : a.componentType === 5125 ? buf.readUInt32LE(off + k * 4) : buf.readUInt16LE(off + k * 2));
    return out;
  };
  const pieces = {}, anchors = {}, materials = new Set();
  let total = 0;
  const posOf = (n) => n.translation || (n.matrix ? [n.matrix[12], n.matrix[13], n.matrix[14]] : [0, 0, 0]);
  for (const node of json.nodes) {
    if (node.mesh === undefined) {
      if (node.name) anchors[node.name] = posOf(node).map(r4);
      continue;
    }
    const t = posOf(node), mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    let tris = 0;
    for (const p of json.meshes[node.mesh].primitives) {
      const pos = arr(p.attributes.POSITION);
      for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { const v = pos[i + k] + t[k]; mn[k] = Math.min(mn[k], v); mx[k] = Math.max(mx[k], v); }
      const ia = p.indices !== undefined ? acc[p.indices] : acc[p.attributes.POSITION];
      tris += ia.count / 3;
      if (json.materials?.[p.material]?.name) materials.add(json.materials[p.material].name);
    }
    pieces[node.name] = { tris, min: mn.map(r4), max: mx.map(r4) };
    total += tris;
  }
  const raw = manPath && JSON.parse(readFileSync(manPath, "utf8"));
  if (raw?.anclas) for (const [k, v] of Object.entries(raw.anclas)) anchors[k] ??= v.map(r4);
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const p of Object.values(pieces)) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p.min[k]); mx[k] = Math.max(mx[k], p.max[k]); }
  return summarize({ pieces, anchors, materials: [...materials], total, mn, mx, declared: raw ? { largo_m: raw.largo_m, alto_m: raw.alto_m, triangulos_total: raw.triangulos_total, anclas: Object.keys(raw.anclas || {}).length } : null });
}
function summarize({ pieces, anchors, materials, total, mn, mx, declared }) {
  const get = (...names) => pieces[names.find((n) => pieces[n])] ?? null;
  const cuerpo = get("cuerpo", "receiver"), canon = get("guardamanos_canon", "front"), grip = get("empunadura", "grip"), tambor = get("tambor", "magazine"), mira = get("mira", "scope");
  const ext = (b, k) => b.max[k] - b.min[k];
  const largo = ext({ min: mn, max: mx }, 0), alto = ext({ min: mn, max: mx }, 1), grosor = ext({ min: mn, max: mx }, 2);
  const gripX = ext(grip, 0), gripY = ext(grip, 1), canonX = ext(canon, 0);
  return {
    largo_m: r4(largo), alto_m: r4(alto), alto_sobre_largo: r4(alto / largo), grosor_total_m: r4(grosor),
    grosor_cuerpo_m: r4(ext(cuerpo, 2)),
    canon: { largo_m: r4(canonX), pct_largo: pct(canonX, largo) },
    empunadura: { ancho_x_m: r4(gripX), pct_largo_x: pct(gripX, largo), alto_y_m: r4(gripY), pct_alto_y: pct(gripY, alto) },
    tambor: { diametro_m: r4(Math.max(ext(tambor, 1), ext(tambor, 2))), largo_m: r4(ext(tambor, 0)) },
    tris: { total, ...Object.fromEntries(Object.entries(pieces).map(([k, v]) => [k, v.tris])) },
    materiales: materials.sort(),
    anclas: Object.keys(anchors).sort(),
    anclas_pos: anchors,
    declared,
  };
}
function measureAsset(manPath, id = "x-rev-h") {
  const man = JSON.parse(readFileSync(manPath, "utf8"));
  const w = man.weapons.find((x) => x.id === id);
  if (!w) throw new Error("no está " + id);
  const pb = w.partBounds;
  const pieces = {
    cuerpo: { tris: 0, min: pb.receiver.min, max: pb.receiver.max },
    guardamanos_canon: { tris: 0, min: pb.front.min, max: pb.front.max },
    empunadura: { tris: 0, min: pb.grip.min, max: pb.grip.max },
    tambor: { tris: 0, min: pb.magazine.min, max: pb.magazine.max },
    mira: pb.scope ? { tris: 0, min: pb.scope.min, max: pb.scope.max } : null,
  };
  return summarize({ pieces, anchors: w.anchors || {}, materials: [], total: w.triangles, mn: w.bounds.min, mx: w.bounds.max,
    declared: { file: w.file, lengthMul: w.lengthMul, joints: Object.keys(w.joints || {}), sockets: Object.keys(w.sockets || {}) } });
}

const a = process.argv.slice(2);
if (a[0] === "--raw") console.log(JSON.stringify(measureRaw(a[1] ?? "raw/kit39/REV-H/REV-H_ensamblada.glb", a[2] ?? "raw/kit39/REV-H/manifest.json"), null, 1));
else if (a[0] === "--asset") console.log(JSON.stringify(measureAsset(a[1] ?? "assets/weapons/manifest.json", a[2] ?? "x-rev-h"), null, 1));
else { console.log("RAW"); console.log(JSON.stringify(measureRaw("raw/kit39/REV-H/REV-H_ensamblada.glb", "raw/kit39/REV-H/manifest.json"), null, 1)); console.log("ASSET"); console.log(JSON.stringify(measureAsset("assets/weapons/manifest.json"), null, 1)); }
