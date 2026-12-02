// Encargo 86: cuerpos sin mira de serie. Sustituye el GLB de los cuerpos con estado «limpia» en raw/sin_miras
// (fuente: <ruta>/informe_total.json, más reciente que _estados_finales.json) y resincroniza los metadatos del
// manifiesto que dependen de la geometría (triángulos, bounds, partBounds, profiles, sockets, wood, approved).
// Los sockets se recalculan con las mismas fórmulas del conversor (tools/convert/convert.js): el raíl vuelve al
// lomo del cuerpo, no a lo alto de la mira fundida que se ha quitado. En los cuerpos del kit del usuario (kit39)
// la pieza «mira» (rol scope) se elimina del alta: con ella fuera, sin óptica montan nuestras miras de hierro
// (defaultIron sobre sus anclas de raíl) y ownSight/sockets.optic/parts.scope dejan de tener objeto.
// Uso: node tools/sinmiras86.mjs <ruta_sin_miras> [--dry]   (re-ejecutable: restaura después de un npm run assets)
import { readFileSync, writeFileSync, copyFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const SRC = resolve(process.argv[2] ?? "");
const DRY = process.argv.includes("--dry");
if (!existsSync(SRC)) { console.error(`No existe la fuente: ${SRC}`); process.exit(1); }

const MAN = "assets/weapons/manifest.json";
const manifest = JSON.parse(readFileSync(MAN, "utf8"));
const total = JSON.parse(readFileSync(`${SRC}/informe_total.json`, "utf8"));

// ---------- Lectura de GLB (GLTF binario): nodos con transformadas y posiciones en mundo ----------
function parseGLB(path) {
  const b = readFileSync(path);
  const jsonLen = b.readUInt32LE(12);
  const gl = JSON.parse(b.slice(20, 20 + jsonLen).toString());
  const binStart = 20 + jsonLen + 8;
  const bin = new DataView(b.buffer, b.byteOffset + binStart);
  const acc = (i) => {
    const a = gl.accessors[i], bv = gl.bufferViews[a.bufferView];
    const off = b.byteOffset + binStart + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const comp = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
    if (a.componentType === 5126) return new Float32Array(b.buffer, off, a.count * comp);
    if (a.componentType === 5123) return new Uint16Array(b.buffer, off, a.count * comp);
    if (a.componentType === 5125) return new Uint32Array(b.buffer, off, a.count * comp);
    if (a.componentType === 5121) return new Uint8Array(b.buffer, off, a.count * comp);
    throw new Error(`accessor ${i}: componente ${a.componentType} no soportado`);
  };
  // Matriz de nodo (TRS o matrix) y matriz mundo recorriendo el árbol
  const local = gl.nodes.map((n) => {
    if (n.matrix) return n.matrix;
    const t = n.translation ?? [0, 0, 0], q = n.rotation ?? [0, 0, 0, 1], s = n.scale ?? [1, 1, 1];
    const [x, y, z, w] = q, x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
    return [
      (1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0,
      (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0,
      (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0,
      t[0], t[1], t[2], 1,
    ];
  });
  // (los GLB del conversor y de Blender traen los nodos aplanados: la matriz propia es la mundo)
  const meshes = gl.meshes.map((m) => ({
    prims: m.primitives.map((pr) => ({
      pos: acc(pr.attributes.POSITION),
      idx: pr.indices != null ? acc(pr.indices) : null,
      matName: gl.materials?.[pr.material]?.name ?? "",
    })),
  }));
  const nodes = gl.nodes.map((n, i) => ({ name: n.name ?? "", M: local[i], mesh: n.mesh }));
  return { gl, meshes, nodes };
}

/** Mundos (x,y,z) de todos los vértices de un nodo (posiciones ya en coordenadas del arma). */
function nodeVerts(node, mesh) {
  const out = [];
  const M = node.M;
  for (const pr of mesh.prims) {
    const p = pr.pos;
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2];
      out.push([M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14], pr.matName]);
    }
  }
  return out;
}

/** Triángulos de un nodo en world (por triángulo, como profileOf). */
function nodeTris(node, mesh) {
  const out = [], M = node.M;
  const f = (v, i) => {
    const x = v[i], y = v[i + 1], z = v[i + 2];
    return [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]];
  };
  for (const pr of mesh.prims) {
    const p = pr.pos;
    const n = pr.idx ? pr.idx.length : p.length / 3;
    for (let t = 0; t + 2 < n; t += 3) {
      const i0 = pr.idx ? pr.idx[t] : t, i1 = pr.idx ? pr.idx[t + 1] : t + 1, i2 = pr.idx ? pr.idx[t + 2] : t + 2;
      out.push([f(p, i0 * 3), f(p, i1 * 3), f(p, i2 * 3)]);
    }
  }
  return out;
}

const boxOf = (tris) => {
  const bb = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  for (const t of tris) for (const v of t.slice(0, 3)) for (let a = 0; a < 3; a++) { bb.min[a] = Math.min(bb.min[a], v[a]); bb.max[a] = Math.max(bb.max[a], v[a]); }
  return bb;
};

/** Perfil lateral (copia de profileOf de tools/convert/convert.js: 24 franjas, por triángulo). */
function profileOf(tris, N = 24) {
  const bb = boxOf(tris), x0 = bb.min[0], x1 = bb.max[0], L = Math.max(1e-6, x1 - x0);
  const top = new Array(N).fill(-Infinity), bot = new Array(N).fill(Infinity);
  for (const t of tris) {
    const xs = [t[0][0], t[1][0], t[2][0]], ys = [t[0][1], t[1][1], t[2][1]];
    const k0 = Math.max(0, Math.floor(((Math.min(...xs) - x0) / L) * N)), k1 = Math.min(N - 1, Math.floor(((Math.max(...xs) - x0) / L) * N));
    const lo = Math.min(...ys), hi = Math.max(...ys);
    for (let k = k0; k <= k1; k++) { top[k] = Math.max(top[k], hi); bot[k] = Math.min(bot[k], lo); }
  }
  const r = (v) => (Number.isFinite(v) ? +v.toFixed(4) : null);
  return { x0: +x0.toFixed(4), x1: +x1.toFixed(4), top: top.map(r), bot: bot.map(r) };
}

const round4 = (o) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === "number" ? +v.toFixed(4) : v)));
const CONNECTOR_TYPES = { muzzle: "barrel_thread", magazine: "mag_well", optic: "optic_mount", rail: "rail_top", top: "top_surface" };

/** Sockets derivados de la geometría (misma lógica que sockets() en tools/convert/convert.js). */
function socketsOf(byRole) {
  const S = {};
  const frontTris = [...(byRole.body ?? []), ...(byRole.slide ?? []), ...(byRole.barrel ?? []), ...(byRole.front ?? [])];
  if (frontTris.length) {
    const b = boxOf(frontTris), fx = b.max[0], tol = (b.max[0] - b.min[0]) * 0.03;
    let ys = 0, zs = 0, n = 0, ylo = Infinity, yhi = -Infinity;
    for (const t of frontTris) for (const v of t) if (v[0] > fx - tol) { ys += v[1]; zs += v[2]; n++; ylo = Math.min(ylo, v[1]); yhi = Math.max(yhi, v[1]); }
    S.muzzle = { pos: [fx, (ylo + yhi) / 2, n ? zs / n : 0], diameter: Math.max(0.004, yhi - ylo), type: CONNECTOR_TYPES.muzzle };
  }
  const magBB = boxOf(byRole.magazine ?? []);
  if (byRole.magazine) S.magazine = { pos: [(magBB.min[0] + magBB.max[0]) / 2, magBB.max[1], 0], size: [magBB.max[0] - magBB.min[0], magBB.max[1] - magBB.min[1]], type: CONNECTOR_TYPES.magazine };
  const bodyish = [...(byRole.body ?? []), ...(byRole.slide ?? []), ...(byRole.frame ?? []), ...(byRole.receiver ?? [])];
  if (bodyish.length) { const bb = boxOf(bodyish); S.top = { pos: [(bb.min[0] + bb.max[0]) / 2, bb.max[1], 0], type: CONNECTOR_TYPES.top }; }
  // Raíl para miras: lo más alto del cuerpo en su tercio central; la mediana evita asas, alzas y miras fijas
  const recv = byRole.receiver ?? [], bodies = recv.length ? recv : (byRole.body ?? []);
  if (bodies.length) {
    const bb = boxOf(bodies), L = bb.max[0] - bb.min[0];
    const x0 = bb.min[0] + L * (recv.length ? 0.15 : 0.3), x1 = bb.min[0] + L * (recv.length ? 0.85 : 0.62);
    const N = 14, tops = new Array(N).fill(-Infinity);
    for (const t of bodies) for (const v of t.slice(0, 3)) { const x = v[0]; if (x > x0 && x < x1) { const k = Math.min(N - 1, Math.floor(((x - x0) / (x1 - x0)) * N)); tops[k] = Math.max(tops[k], v[1]); } }
    const valid = tops.filter((v) => v > -Infinity).sort((p, q) => p - q);
    if (valid.length) S.rail = { pos: [(x0 + x1) / 2, valid[Math.floor(valid.length * 0.4)], 0], length: x1 - x0, type: CONNECTOR_TYPES.rail };
  }
  return S;
}

// ---------- Adopción ----------
const key = (x, y, z) => `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
const adopted = [], skipped = [];
for (const e of manifest.weapons) {
  if (e.excluded || e.donor || !e.parts.some((p) => p.role === "body" || p.role === "receiver")) continue;
  const st = total[e.id]?.estado;
  if (st !== "limpia") continue; // (sin_mira: no había nada que quitar; fundida y dudosa no resueltas: fuera)
  const src = `${SRC}/${e.id}.glb`;
  if (!existsSync(src)) { skipped.push([e.id, "sin GLB en la fuente"]); continue; }
  const A = parseGLB(resolve("assets/weapons", e.file)), S = parseGLB(src);
  // Comprobación: lo limpiado es un subconjunto del original (nada añadido) y algo se quitó.
  // (el proceso de Blender deja a veces una astilla de <1 mm con vértices nuevos: se tolera hasta 2 mm por eje)
  const isKit39 = e.pack === "kit39" && !!e.anchors?.["raíl_superior"];
  const dropScope = isKit39; // la mira del kit queda vaciada en el GLB (1 triángulo): fuera del alta
  const scopeNodes = dropScope ? S.nodes.filter((nd) => /^scope/.test(nd.name) && nd.mesh != null) : [];
  const setA = new Set();
  for (const nd of A.nodes) if (nd.mesh != null) for (const v of nodeVerts(nd, A.meshes[nd.mesh])) setA.add(key(v[0], v[1], v[2]));
  let added = 0, gone = 0;
  const addBB = [[Infinity, -Infinity], [Infinity, -Infinity], [Infinity, -Infinity]];
  const setS = new Set();
  for (const nd of S.nodes) if (nd.mesh != null && !scopeNodes.includes(nd)) {
    for (const v of nodeVerts(nd, S.meshes[nd.mesh])) {
      const k = key(v[0], v[1], v[2]); setS.add(k);
      if (!setA.has(k)) { added++; for (let a = 0; a < 3; a++) { addBB[a][0] = Math.min(addBB[a][0], v[a]); addBB[a][1] = Math.max(addBB[a][1], v[a]); } }
    }
  }
  for (const nd of A.nodes) if (nd.mesh != null) for (const v of nodeVerts(nd, A.meshes[nd.mesh])) if (!setS.has(key(v[0], v[1], v[2]))) gone++;
  const addDim = addBB.map(([a, b]) => b - a);
  if (added > 0 && Math.max(...addDim) > 0.002) { skipped.push([e.id, `el GLB limpiado añade ${added} vértices (pieza de ${addDim.map((d) => d.toFixed(3)).join("x")} m)`]); continue; }
  if (gone === 0) { skipped.push([e.id, "sin diferencias con el original"]); continue; }
  // Piezas por rol (prefijo del nombre de nodo, como roleOf en assembler.ts)
  const parts = dropScope ? e.parts.filter((p) => p.role !== "scope") : e.parts;
  const byRole = {}, byRoleMats = {};
  for (const nd of S.nodes) if (nd.mesh != null) {
    const role = /^(receiver|stock|front|grip|slide|frame|barrel|magazine|scope|muzzle|body)/.exec(nd.name)?.[1];
    if (!role || !parts.some((p) => p.role === role)) continue; // (p. ej. el nodo scope vaciado del kit)
    (byRole[role] ??= []).push(...nodeTris(nd, S.meshes[nd.mesh]));
    (byRoleMats[role] ??= []).push(...nodeVerts(nd, S.meshes[nd.mesh]).map((v) => v[3]));
  }
  const missing = [...new Set(parts.map((p) => p.role))].filter((r) => !byRole[r]);
  if (missing.length) { skipped.push([e.id, `faltan piezas en el GLB limpiado: ${missing.join(",")}`]); continue; }
  if (DRY) { adopted.push(e.id); continue; }
  // Metadatos del manifiesto, con las mismas fórmulas del conversor
  const allTris = Object.values(byRole).flat();
  const bb = boxOf(allTris);
  e.triangles = Math.round(allTris.length);
  e.bounds = { min: bb.min.map((v) => +v.toFixed(4)), max: bb.max.map((v) => +v.toFixed(4)) };
  e.partBounds = {};
  for (const [role, tris] of Object.entries(byRole)) { const b = boxOf(tris); e.partBounds[role] = { min: b.min.map((v) => +v.toFixed(4)), max: b.max.map((v) => +v.toFixed(4)) }; }
  e.profiles = {};
  for (const [role, tris] of Object.entries(byRole)) e.profiles[role] = profileOf(tris);
  const sk = socketsOf(byRole);
  e.sockets = round4(sk);
  // Madera: roles con materiales de madera (misma regla que finish() en el conversor)
  e.wood = Object.entries(byRoleMats).filter(([, mats]) => mats.some((m) => /wood|brown|handle/i.test(m))).map(([role]) => role);
  const SWAPPABLE = ["stock", "grip", "front", "slide", "frame", "barrel", "magazine", "scope"];
  e.approved = parts.map((p) => p.role).filter((r) => SWAPPABLE.includes(r));
  e.parts = parts.map((p) => ({ role: p.role, node: p.node, source: p.source }));
  if (dropScope) { delete e.sockets.optic; delete e.ownSight; }
  copyFileSync(src, resolve("assets/weapons", e.file));
  adopted.push(e.id);
}
if (!DRY) writeFileSync(MAN, JSON.stringify(manifest, null, 1));
console.log(`adoptados (${adopted.length}): ${adopted.join(", ")}`);
if (skipped.length) console.log(`descartados (${skipped.length}):\n` + skipped.map(([id, r]) => `  ${id}: ${r}`).join("\n"));
