#!/usr/bin/env node
// Accesorios partidos: busca en cada GLB del kit las islas de malla que no tocan al resto (la base de una mira separada de su
// cuerpo, el aro de un freno en el aire) y las une con columnas o varillas a la medida del hueco, en el mismo GLB.
//   node tools/soldar-accesorios.mjs            → solo lista
//   node tools/soldar-accesorios.mjs --escribir → arregla los GLB (idempotente: un accesorio ya unido no cambia)
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
const DIR = "assets/weapons/kit/", C = 0.001, W = process.argv.includes("--escribir"), filtro = process.argv.find((a) => a.startsWith("--solo="))?.slice(7) ?? "k-att";
const carga = (b) => new Promise((ok, no) => new GLTFLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), "", (g) => ok(g.scene), no));
/** Celdas ocupadas y sus islas (26 vecinos), de mayor a menor. */
function islas(sc) {
  sc.updateMatrixWorld(true); const vox = new Set(), v = [0, 1, 2].map(() => new THREE.Vector3()), q = new THREE.Vector3(), B = new THREE.Box3().setFromObject(sc), k3 = (p) => Math.floor((p.x - B.min.x) / C + 2) + Math.floor((p.y - B.min.y) / C + 2) * 1024 + Math.floor((p.z - B.min.z) / C + 2) * 1048576;
  sc.traverse((m) => { if (!m.isMesh) return; const P = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : P.count; for (let i = 0; i < n; i += 3) { for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(P, ix ? ix.getX(i + k) : i + k).applyMatrix4(m.matrixWorld); const h = Math.max(1, Math.ceil(Math.max(v[0].distanceTo(v[1]), v[1].distanceTo(v[2]), v[2].distanceTo(v[0])) / (C * 0.8))); for (let a = 0; a <= h; a++) for (let b = 0; b <= h - a; b++) vox.add(k3(q.copy(v[0]).multiplyScalar(1 - (a + b) / h).addScaledVector(v[1], a / h).addScaledVector(v[2], b / h))); } });
  const vis = new Set(), out = []; for (const s of vox) { if (vis.has(s)) continue; const pila = [s], cel = []; vis.add(s); while (pila.length) { const k = pila.pop(); cel.push(k); for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) { const j = k + x + y * 1024 + z * 1048576; if (vox.has(j) && !vis.has(j)) { vis.add(j); pila.push(j); } } } out.push(cel); }
  return { B, I: out.sort((a, b) => b.length - a.length).map((c) => c.map((k) => [k % 1024, Math.floor(k / 1024) % 1024, Math.floor(k / 1048576)])) };
}
/** Hueco más corto entre dos islas en línea recta por un eje: celdas del otro lado y la zona común. */
function puente(a, b) {
  let mejor = null; for (const [e, f, g] of [[1, 0, 2], [0, 1, 2], [2, 0, 1]]) for (const s of [1, -1]) {
    const cara = (c, max) => { const m = new Map(); for (const p of c) { const k = p[f] * 4096 + p[g], q = m.get(k); if (q === undefined || (max ? p[e] > q : p[e] < q)) m.set(k, p[e]); } return m; }, A = cara(a, s > 0), D = cara(b, s < 0), h = []; for (const [k, y] of A) { const z = D.get(k); if (z !== undefined && (z - y) * s > 0) h.push([Math.abs(z - y), k, y, z]); }
    if (h.length < 6) continue; h.sort((x, y) => x[0] - y[0]); const d = h[Math.floor(h.length * 0.1)][0], buenas = h.filter((x) => x[0] <= d + 1.5); if (!mejor || d < mejor.d) mejor = { d, e, f, g, celdas: buenas.map(([, k, y, z]) => [Math.floor(k / 4096), k % 4096, y, z]) };
  }
  return mejor;
}
const cajaTri = (lo, hi) => { const g = new THREE.BoxGeometry(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]).toNonIndexed(); g.translate(...[0, 1, 2].map((k) => (lo[k] + hi[k]) / 2)); return g; };
function anexar(file, geos) {
  const b = readFileSync(file), n = b.readUInt32LE(12), j = JSON.parse(b.toString("utf8", 20, 20 + n)), bin = b.subarray(28 + n), P = [], N = []; for (const g of geos) { P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); }
  const extra = []; let off = Math.ceil(bin.length / 4) * 4; const base = Buffer.concat([bin, Buffer.alloc(off - bin.length)]), acc = (arr, k) => { const f = Buffer.from(new Float32Array(arr).buffer); j.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: f.length }); extra.push(f); off += f.length; const o = { bufferView: j.bufferViews.length - 1, componentType: 5126, count: arr.length / 3, type: "VEC3" }; if (k) { o.min = [0, 1, 2].map((c) => Math.min(...arr.filter((_, i) => i % 3 === c))); o.max = [0, 1, 2].map((c) => Math.max(...arr.filter((_, i) => i % 3 === c))); } return j.accessors.push(o) - 1; };
  const nd = j.nodes.find((q) => q.mesh !== undefined && !/lens/i.test(q.name ?? "")), prim = j.meshes[nd.mesh].primitives[0], at = { POSITION: acc(P, true), NORMAL: acc(N) }; if (prim.attributes.COLOR_0 !== undefined) at.COLOR_0 = acc(P.map(() => 1));
  j.meshes.push({ name: "union", primitives: [{ attributes: at, material: prim.material }] }); j.nodes.push({ name: "union", mesh: j.meshes.length - 1 }); j.scenes[j.scene ?? 0].nodes.push(j.nodes.length - 1); j.buffers[0].byteLength = off;
  let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]); const h = Buffer.alloc(20), h2 = Buffer.alloc(8); h.write("glTF", 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + off, 8); h.writeUInt32LE(js.length, 12); h.writeUInt32LE(0x4e4f534a, 16); h2.writeUInt32LE(off, 0); h2.writeUInt32LE(0x004e4942, 4); writeFileSync(file, Buffer.concat([h, js, h2, base, ...extra]));
}
for (const f of readdirSync(DIR).filter((q) => q.endsWith(".glb") && q.includes(filtro))) {
  const sc = await carga(readFileSync(DIR + f)), { B, I } = islas(sc), uniones = [], nota = []; let junto = I[0]; let quedan = I.slice(1).filter((c) => c.length > 60);
  while (quedan.length) {
    // la isla más cercana al conjunto, primero
    const op = quedan.map((c) => [c, puente(junto, c)]).filter(([, p]) => p).sort((x, y) => x[1].d - y[1].d)[0]; if (!op) { nota.push(`${quedan.length} sin puente`); break; } const [c, p] = op, mm = p.d - 1;
    const u = p.celdas.map((q) => q[0]), w = p.celdas.map((q) => q[1]), y0 = Math.min(...p.celdas.map((q) => Math.min(q[2], q[3]))), y1 = Math.max(...p.celdas.map((q) => Math.max(q[2], q[3]))), at = (k, v) => [B.min.x, B.min.y, B.min.z][k] + (v - 2) * C;
    const q = (l, t) => [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) * t)], lu = [q(u, 0.06), q(u, 0.94) + 1], lw = [q(w, 0.08), q(w, 0.92) + 1]; nota.push(`${c.length}c hueco ${mm} mm eje ${"xyz"[p.e]} ${lu[1] - lu[0]}x${lw[1] - lw[0]}`);
    if (mm > 14) { nota.push("lejos"); } else {
      const pon = (a0, a1, b0, b1) => { const lo = [0, 0, 0], hi = [0, 0, 0]; lo[p.e] = at(p.e, y0); hi[p.e] = at(p.e, y1 + 1); lo[p.f] = at(p.f, a0); hi[p.f] = at(p.f, a1); lo[p.g] = at(p.g, b0); hi[p.g] = at(p.g, b1); uniones.push(cajaTri(lo, hi)); };
      const Lu = lu[1] - lu[0], cw = (lw[0] + lw[1]) / 2, aw = Math.min((lw[1] - lw[0]) * 0.36, 9);
      // mira sobre su base: dos patas anchas con aire en medio; si es corta, una sola
      if (p.e === 1 && Lu > 26) { pon(lu[0] + Lu * 0.1, lu[0] + Lu * 0.38, cw - aw, cw + aw); pon(lu[0] + Lu * 0.62, lu[0] + Lu * 0.9, cw - aw, cw + aw); } else if (p.e === 1) pon(lu[0] + Lu * 0.15, lu[1] - Lu * 0.15, cw - aw, cw + aw);
      // aro o pieza en línea con el cañón: cuatro varillas donde las dos caras se miran
      else { const cu = (lu[0] + lu[1]) / 2, mid = p.celdas.map(([a, b]) => [a, b, Math.atan2(b - cw, a - cu)]); for (let k = 0; k < 4; k++) { const t = -Math.PI + (k + 0.5) * (Math.PI / 2), m = mid.sort((x, y) => Math.abs(Math.atan2(Math.sin(x[2] - t), Math.cos(x[2] - t))) - Math.abs(Math.atan2(Math.sin(y[2] - t), Math.cos(y[2] - t))))[0]; pon(m[0] - 1.6, m[0] + 1.6, m[1] - 1.6, m[1] + 1.6); } }
    }
    junto = junto.concat(c); quedan = quedan.filter((x) => x !== c);
  }
  if (nota.length) console.log(f, I.length, "islas ·", nota.slice(0, 6).join(" · ")); if (W && uniones.length) anexar(DIR + f, uniones);
}
