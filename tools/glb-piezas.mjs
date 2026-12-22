// Lectura y escritura de los GLB de armas (un nodo por pieza, sin transformaciones ni texturas) y medidas del manifest.
const N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }, T = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, MAX = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };
export function parse(buf) {
  const n = buf.readUInt32LE(12), j = JSON.parse(buf.toString("utf8", 20, 20 + n)), bin = buf.subarray(28 + n);
  const read = (i, raw) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], k = N[a.type], A = T[a.componentType], st = v.byteStride || k * A.BYTES_PER_ELEMENT, o0 = (v.byteOffset || 0) + (a.byteOffset || 0), out = new Float64Array(a.count * k);
    const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength), g = { 5120: "getInt8", 5121: "getUint8", 5122: "getInt16", 5123: "getUint16", 5125: "getUint32", 5126: "getFloat32" }[a.componentType];
    for (let q = 0; q < a.count; q++) for (let c = 0; c < k; c++) { const x = dv[g](o0 + q * st + c * A.BYTES_PER_ELEMENT, true); out[q * k + c] = !raw && a.normalized ? x / MAX[a.componentType] : x; }
    return { d: out, k };
  };
  const parts = [];
  j.nodes.forEach((nd) => {
    if (nd.mesh === undefined) return;
    if (nd.matrix || nd.translation || nd.rotation || nd.scale) throw new Error("nodo con transformación: " + nd.name);
    for (const p of j.meshes[nd.mesh].primitives) {
      const P = read(p.attributes.POSITION).d, nor = read(p.attributes.NORMAL).d, C = p.attributes.COLOR_0 !== undefined ? read(p.attributes.COLOR_0) : null;
      const idx = p.indices !== undefined ? Array.from(read(p.indices, true).d) : Array.from({ length: P.length / 3 }, (_, i) => i);
      parts.push({ role: nd.name.split(".")[0], P, N: nor, C, idx, mat: j.materials?.[p.material] ?? { name: "proc" } });
    }
  });
  return parts;
}
export const boxOf = (ps) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (const p of ps) for (const i of p.idx) for (let c = 0; c < 3; c++) { const x = p.P[i * 3 + c]; if (x < lo[c]) lo[c] = x; if (x > hi[c]) hi[c] = x; } return { lo, hi }; };
export const trisOf = (ps) => ps.reduce((a, p) => a + p.idx.length / 3, 0);
/** Material sin texturas (el acabado del juego las sustituye y aquí no se guardan). */
const plain = (m) => { const q = structuredClone(m); for (const o of [q, q.pbrMetallicRoughness ?? {}]) for (const k of Object.keys(o)) if (/Texture$/.test(k)) delete o[k]; delete q.extensions; return q; };
/** GLB con un nodo por primitiva (nombre y `extras.role` = rol), vértices soldados y sin nada más que posición, normal y color. */
export function build(parts) {
  const j = { asset: { version: "2.0", generator: "restaurar-originales" }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [] }, chunks = []; let off = 0;
  const push = (arr, target) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), pad = (4 - (b.length % 4)) % 4; j.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: b.length, target }); chunks.push(b, Buffer.alloc(pad)); off += b.length + pad; return j.bufferViews.length - 1; };
  for (const p of parts) {
    const map = new Map(), pos = [], nor = [], col = [], idx = [];
    for (const i of p.idx) {
      const c = p.C ? [0, 1, 2].map((q) => Math.min(1, Math.max(0, p.C.d[i * p.C.k + q]))) : [1, 1, 1], n = [0, 1, 2].map((q) => p.N[i * 3 + q]), x = [0, 1, 2].map((q) => p.P[i * 3 + q]);
      const key = [...x.map((v) => Math.round(v * 1e6)), ...n.map((v) => Math.round(v * 500)), ...c.map((v) => Math.round(v * 1000))].join();
      let k = map.get(key); if (k === undefined) { map.set(key, (k = pos.length / 3)); pos.push(...x); nor.push(...n); col.push(...c); }
      idx.push(k);
    }
    const cnt = pos.length / 3, P = new Float32Array(pos), acc = (o) => j.accessors.push(o) - 1, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
    const A = { POSITION: acc({ bufferView: push(P, 34962), componentType: 5126, count: cnt, type: "VEC3", min: lo, max: hi }), NORMAL: acc({ bufferView: push(new Float32Array(nor), 34962), componentType: 5126, count: cnt, type: "VEC3" }), COLOR_0: acc({ bufferView: push(new Float32Array(col), 34962), componentType: 5126, count: cnt, type: "VEC3" }) };
    const I = cnt < 65535 ? new Uint16Array(idx) : new Uint32Array(idx), ii = acc({ bufferView: push(I, 34963), componentType: cnt < 65535 ? 5123 : 5125, count: idx.length, type: "SCALAR" });
    let m = j.materials.findIndex((q) => q.name === p.mat.name); if (m < 0) m = j.materials.push(plain(p.mat)) - 1;
    j.meshes.push({ name: p.role, primitives: [{ attributes: A, indices: ii, material: m }] }); j.nodes.push({ name: p.role, mesh: j.meshes.length - 1, extras: { role: p.role } }); // (el juego reconoce la pieza por `extras.role`)
    j.scenes[0].nodes.push(j.nodes.length - 1);
  }
  j.buffers = [{ byteLength: off }];
  let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]); const bin = Buffer.concat(chunks), h = Buffer.alloc(20), h2 = Buffer.alloc(8);
  h.write("glTF", 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + bin.length, 8); h.writeUInt32LE(js.length, 12); h.writeUInt32LE(0x4e4f534a, 16); h2.writeUInt32LE(bin.length, 0); h2.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([h, js, h2, bin]);
}
export const r4 = (v) => (Number.isFinite(v) ? +v.toFixed(4) : null);
/** Silueta por tramos, como `profileOf` del conversor. */
export function profile(ps, n = 24) {
  const b = boxOf(ps), x0 = b.lo[0], x1 = b.hi[0], w = (x1 - x0) / n || 1, top = Array(n).fill(-Infinity), bot = Array(n).fill(Infinity);
  for (const p of ps) for (let t = 0; t < p.idx.length; t += 3) for (let e = 0; e < 3; e++) {
    const i = p.idx[t + e] * 3, k = p.idx[t + ((e + 1) % 3)] * 3; let ax = p.P[i], ay = p.P[i + 1], bx = p.P[k], by = p.P[k + 1]; if (ax > bx) [ax, ay, bx, by] = [bx, by, ax, ay];
    for (let q = Math.max(0, Math.floor((ax - x0) / w)); q <= Math.min(n - 1, Math.floor((bx - x0) / w)); q++) {
      const f = (x) => (bx - ax < 1e-9 ? ay : ay + ((by - ay) * (Math.min(bx, Math.max(ax, x)) - ax)) / (bx - ax));
      for (const y of [f(x0 + q * w), f(x0 + (q + 1) * w)]) { if (y > top[q]) top[q] = y; if (y < bot[q]) bot[q] = y; }
      if (bx - ax < 1e-9) { if (by > top[q]) top[q] = by; if (by < bot[q]) bot[q] = by; }
    }
  }
  return { x0: r4(x0), x1: r4(x1), top: top.map(r4), bot: bot.map(r4) };
}

