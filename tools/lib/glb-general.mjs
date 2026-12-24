// Lector y escritor de GLB «de fuera» (Tripo, Meshy, Blender, Mixamo…). `tools/glb-piezas.mjs` solo entiende los modelos ya
// convertidos del juego; este acepta jerarquía con transformaciones, varias primitivas, texturas, esqueleto, enteros
// normalizados (KHR_mesh_quantization), y compresión Draco o meshopt. Todo sale en coordenadas del mundo.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import * as THREE from "three";

const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, GET = { 5120: ["getInt8", 1, 127], 5121: ["getUint8", 1, 255], 5122: ["getInt16", 2, 32767], 5123: ["getUint16", 2, 65535], 5125: ["getUint32", 4, 1], 5126: ["getFloat32", 4, 1] };

async function draco() {
  const f = createRequire(import.meta.url).resolve("three").replace(/build\/.*$/, "examples/jsm/libs/draco/draco_decoder.js"), m = { exports: {} };
  new Function("module", "exports", "require", "__dirname", "__filename", readFileSync(f, "utf8"))(m, m.exports, createRequire(import.meta.url), f.replace(/[^/]*$/, ""), f);
  return m.exports();
}

/** Abre un GLB. Devuelve `{ mallas, huesos, imagenes, avisos }`; cada malla es una primitiva con su nodo, ya en el mundo. */
export async function leerGLB(buf) {
  if (buf.length < 20 || buf.toString("latin1", 0, 4) !== "glTF") throw new Error("no es un GLB (en Tripo hay que exportar en formato GLB, no FBX ni OBJ)");
  if (buf.readUInt32LE(4) !== 2) throw new Error("GLB de versión " + buf.readUInt32LE(4) + ": solo se admite la 2");
  let j = null, bin = Buffer.alloc(0); for (let o = 12; o + 8 <= buf.length;) { const n = buf.readUInt32LE(o), t = buf.readUInt32LE(o + 4), c = buf.subarray(o + 8, o + 8 + n); if (t === 0x4e4f534a) j = JSON.parse(c.toString("utf8")); else if (t === 0x004e4942) bin = c; o += 8 + n; }
  const avisos = [], sabe = new Set(["KHR_draco_mesh_compression", "EXT_meshopt_compression", "KHR_mesh_quantization", "KHR_texture_transform", "EXT_texture_webp"]);
  for (const e of j.extensionsRequired ?? []) if (!sabe.has(e) && !/^KHR_materials/.test(e)) throw new Error("el GLB exige la extensión " + e + ", que no se sabe leer: expórtalo sin compresión");
  if ((j.buffers ?? []).some((b, i) => b.uri && !(i === 0 && !b.uri))) throw new Error("el GLB apunta a archivos externos: expórtalo como un único .glb");
  let MO = null, DR = null; const vistas = new Map();
  const vista = (i) => { // [bytes, paso]
    if (vistas.has(i)) return vistas.get(i); const v = j.bufferViews[i], x = v.extensions?.EXT_meshopt_compression; let r;
    if (x) { const out = new Uint8Array(x.count * x.byteStride); MO.decodeGltfBuffer(out, x.count, x.byteStride, new Uint8Array(bin.subarray(x.byteOffset ?? 0, (x.byteOffset ?? 0) + x.byteLength)), x.mode, x.filter); r = [Buffer.from(out.buffer), x.byteStride]; }
    else r = [bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), v.byteStride]; vistas.set(i, r); return r;
  };
  if ((j.bufferViews ?? []).some((v) => v.extensions?.EXT_meshopt_compression)) { MO = (await import("three/examples/jsm/libs/meshopt_decoder.module.js")).MeshoptDecoder; await MO.ready; }
  if ((j.meshes ?? []).some((m) => m.primitives.some((p) => p.extensions?.KHR_draco_mesh_compression))) DR = await draco();
  const crudo = (view, off, ct, k, n, norm) => { const [b, st] = vista(view), [g, s, mx] = GET[ct], paso = st || k * s, dv = new DataView(b.buffer, b.byteOffset, b.byteLength), out = new Float64Array(n * k); for (let q = 0; q < n; q++) for (let c = 0; c < k; c++) { const x = dv[g](off + q * paso + c * s, true); out[q * k + c] = norm ? Math.max(-1, x / mx) : x; } return out; };
  const leer = (i) => {
    const a = j.accessors[i], k = NC[a.type], out = a.bufferView === undefined ? new Float64Array(a.count * k) : crudo(a.bufferView, a.byteOffset ?? 0, a.componentType, k, a.count, a.normalized);
    if (a.sparse) { const s = a.sparse, I = crudo(s.indices.bufferView, s.indices.byteOffset ?? 0, s.indices.componentType, 1, s.count), V = crudo(s.values.bufferView, s.values.byteOffset ?? 0, a.componentType, k, s.count, a.normalized); I.forEach((q, n) => { for (let c = 0; c < k; c++) out[q * k + c] = V[n * k + c]; }); }
    return { d: out, k, n: a.count };
  };
  const conDraco = (x, atributos) => {
    const [b] = vista(x.bufferView), D = new DR.Decoder(), B = new DR.DecoderBuffer(); B.Init(new Int8Array(b), b.length); const M = new DR.Mesh(), st = D.DecodeBufferToMesh(B, M); if (!st.ok()) throw new Error("Draco: " + st.error_msg());
    const n = M.num_points(), f = M.num_faces(), at = {}, idx = new Float64Array(f * 3), A3 = new DR.DracoInt32Array();
    for (let i = 0; i < f; i++) { D.GetFaceFromMesh(M, i, A3); for (let c = 0; c < 3; c++) idx[i * 3 + c] = A3.GetValue(c); }
    for (const [name, uid] of Object.entries(x.attributes)) { const a = D.GetAttributeByUniqueId(M, uid), k = a.num_components(), F = new DR.DracoFloat32Array(); D.GetAttributeFloatForAllPoints(M, a, F); const d = new Float64Array(n * k), acc = j.accessors[atributos[name]], mx = acc.normalized && acc.componentType !== 5126 ? GET[acc.componentType][2] : 1; for (let i = 0; i < d.length; i++) d[i] = F.GetValue(i) / mx; at[name] = { d, k, n }; }
    return { at, idx };
  };
  // Nodos: matriz del mundo y padre
  const nodos = (j.nodes ?? []).map((n, i) => ({ i, name: n.name ?? "", n, m: new THREE.Matrix4(), padre: -1 })); nodos.forEach((q) => (q.n.children ?? []).forEach((c) => { nodos[c].padre = q.i; }));
  const local = (n) => { const m = new THREE.Matrix4(); if (n.matrix) return m.fromArray(n.matrix); return m.compose(new THREE.Vector3(...(n.translation ?? [0, 0, 0])), new THREE.Quaternion(...(n.rotation ?? [0, 0, 0, 1])), new THREE.Vector3(...(n.scale ?? [1, 1, 1]))); };
  const baja = (i, m) => { nodos[i].m.multiplyMatrices(m, local(nodos[i].n)); nodos[i].vivo = true; for (const c of nodos[i].n.children ?? []) baja(c, nodos[i].m); };
  const raices = j.scenes?.[j.scene ?? 0]?.nodes ?? nodos.filter((q) => q.padre < 0).map((q) => q.i); for (const r of raices) baja(r, new THREE.Matrix4());
  const huesos = new Map(), mallas = [], v = new THREE.Vector3(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4();
  for (const q of nodos) {
    if (!q.vivo || q.n.mesh === undefined) continue; const sk = q.n.skin !== undefined ? j.skins[q.n.skin] : null;
    let JM = null; if (sk) { const ib = sk.inverseBindMatrices !== undefined ? leer(sk.inverseBindMatrices).d : null; JM = sk.joints.map((n, k) => { const m = nodos[n].m.clone(); if (ib) m.multiply(M.fromArray(Array.from(ib.subarray(k * 16, k * 16 + 16)))); return m; }); for (const n of sk.joints) huesos.set(n, { nodo: n, name: nodos[n].name, pos: new THREE.Vector3().setFromMatrixPosition(nodos[n].m).toArray(), padre: nodos[n].padre }); }
    j.meshes[q.n.mesh].primitives.forEach((p, pi) => {
      if ((p.mode ?? 4) !== 4) { avisos.push(`«${q.name}»: primitiva que no es de triángulos, se salta`); return; }
      const dx = p.extensions?.KHR_draco_mesh_compression, D = dx ? conDraco(dx, p.attributes) : null, at = (n) => D?.at[n] ?? (p.attributes[n] !== undefined && j.accessors[p.attributes[n]].bufferView !== undefined ? leer(p.attributes[n]) : null);
      const pos = at("POSITION"); if (!pos) return; const n = pos.n, P = new Float64Array(n * 3), idx = D ? D.idx : p.indices !== undefined ? leer(p.indices).d : Float64Array.from({ length: n }, (_, i) => i);
      const J = JM ? at("JOINTS_0") : null, W = JM ? at("WEIGHTS_0") : null; // (`JOINTS_0` nunca va normalizado)
      let det = q.m.determinant();
      if (J && W) { det = JM[J.d[0]]?.determinant() ?? 1; for (let i = 0; i < n; i++) { M2.elements.fill(0); let s = 0; for (let c = 0; c < 4; c++) { const w = W.d[i * 4 + c]; if (w > 0) { const e = JM[J.d[i * 4 + c]].elements; for (let z = 0; z < 16; z++) M2.elements[z] += e[z] * w; s += w; } } if (s > 0) for (let z = 0; z < 16; z++) M2.elements[z] /= s; else M2.copy(q.m); v.fromArray(pos.d, i * 3).applyMatrix4(M2).toArray(P, i * 3); } }
      else for (let i = 0; i < n; i++) v.fromArray(pos.d, i * 3).applyMatrix4(q.m).toArray(P, i * 3);
      const T = Int32Array.from(idx); if (det < 0) for (let t = 0; t < T.length; t += 3) { const x = T[t + 1]; T[t + 1] = T[t + 2]; T[t + 2] = x; } // (espejos: la cara se daría la vuelta)
      const mat = j.materials?.[p.material] ?? {}, pbr = mat.pbrMetallicRoughness ?? {}, bt = pbr.baseColorTexture, uv = at("TEXCOORD_" + (bt?.extensions?.KHR_texture_transform?.texCoord ?? bt?.texCoord ?? 0)), tt = bt?.extensions?.KHR_texture_transform;
      if (uv && tt) { const [sx, sy] = tt.scale ?? [1, 1], [ox, oy] = tt.offset ?? [0, 0], c = Math.cos(tt.rotation ?? 0), s = Math.sin(tt.rotation ?? 0); for (let i = 0; i < uv.n; i++) { const a = uv.d[i * 2] * sx, b = uv.d[i * 2 + 1] * sy; uv.d[i * 2] = c * a + s * b + ox; uv.d[i * 2 + 1] = -s * a + c * b + oy; } }
      const tx = (t) => (t ? j.textures[t.index].extensions?.EXT_texture_webp?.source ?? j.textures[t.index].source : null);
      // (nombre útil: el del nodo; si está vacío, el de la malla o el del padre)
      const nombre = q.name || j.meshes[q.n.mesh].name || nodos[q.padre]?.name || "";
      mallas.push({ name: nombre, malla: j.meshes[q.n.mesh].name ?? "", prim: pi, P, T, UV: uv?.d ?? null, C: at("COLOR_0"), mat: { name: mat.name ?? "", color: (pbr.baseColorFactor ?? [1, 1, 1, 1]).slice(0, 3), rough: pbr.roughnessFactor ?? 1, metal: pbr.metallicFactor ?? 1, emis: mat.emissiveFactor ?? [0, 0, 0], tex: tx(bt), texEmis: tx(mat.emissiveTexture) }, J: J?.d ? Int32Array.from(J.d, (k) => sk.joints[k]) : null, W: W?.d ?? null });
    });
  }
  if (j.animations?.length) avisos.push(`${j.animations.length} animaciones: no se usan (el juego anima por código)`);
  const imagenes = (j.images ?? []).map((im) => (im.bufferView !== undefined ? { mime: im.mimeType, bytes: vista(im.bufferView)[0] } : im.uri?.startsWith("data:") ? { mime: im.uri.slice(5, im.uri.indexOf(";")), bytes: Buffer.from(im.uri.slice(im.uri.indexOf(",") + 1), "base64") } : null));
  if (!mallas.length) throw new Error("el GLB no trae ninguna malla");
  return { mallas, huesos, nodos, imagenes, avisos, generador: j.asset?.generator ?? "" };
}

/** Pasa las imágenes a RGBA con el Chromium de Playwright (PNG, JPEG o WebP), a 512 px como mucho: solo se saca el color. */
export async function abrirImagenes(imagenes, indices) {
  const out = new Map(); if (!indices.size) return out; let b;
  try { const { chromium } = createRequire(import.meta.url)("playwright"); b = await chromium.launch(); const p = await b.newPage();
    for (const i of indices) { const im = imagenes[i]; if (!im) continue; const r = await p.evaluate(async ([m, s]) => { const q = await createImageBitmap(await (await fetch(`data:${m};base64,${s}`)).blob()), k = Math.min(1, 512 / Math.max(q.width, q.height)), c = new OffscreenCanvas(Math.max(1, Math.round(q.width * k)), Math.max(1, Math.round(q.height * k))), x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(q, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height).data; let t = ""; for (let n = 0; n < d.length; n += 8192) t += String.fromCharCode(...d.subarray(n, n + 8192)); return { w: c.width, h: c.height, d: btoa(t) }; }, [im.mime, Buffer.from(im.bytes).toString("base64")]); out.set(i, { w: r.w, h: r.h, d: Buffer.from(r.d, "base64") }); }
  } finally { await b?.close(); }
  return out;
}

const alinear = (b, v = 0) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, v)]);
/** Escribe un GLB con la convención de los modelos propios: `nodos` = [{ name, pos?, prims: [{ P, N, C?, T?, mat }] }], sin texturas. */
export function escribirGLB(nodos, generador = "importar-tripo", { compacto = false } = {}) {
  // `compacto`: normales y sombra en bytes y posición en 16 bits (KHR_mesh_quantization, que Three.js lee sin decodificador): ~40 % del peso
  const j = { asset: { version: "2.0", generator: generador }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [] }, ch = []; let off = 0;
  const push = (a, target) => { const b = alinear(Buffer.from(a.buffer, a.byteOffset, a.byteLength)); j.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: a.byteLength, target }); ch.push(b); off += b.length; return j.bufferViews.length - 1; }, acc = (o) => j.accessors.push(o) - 1;
  for (const n of nodos) {
    const prims = n.prims.filter((p) => p.P.length).map((p) => {
      const map = new Map(), pos = [], nor = [], col = [], idx = [], o = n.pos ?? [0, 0, 0];
      for (let i = 0; i < p.P.length; i += 3) { const k = [0, 1, 2].map((c) => Math.round(p.P[i + c] * 1e5)).join() + "," + [0, 1, 2].map((c) => Math.round(p.N[i + c] * 200)).join() + (p.C ? "," + Math.round(p.C[i] * 200) : ""); let q = map.get(k); if (q === undefined) { map.set(k, (q = pos.length / 3)); for (let c = 0; c < 3; c++) { pos.push(p.P[i + c] - o[c]); nor.push(p.N[i + c]); if (p.C) col.push(p.C[i + c]); } } idx.push(q); }
      const cnt = pos.length / 3, F = new Float32Array(pos), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; F.forEach((x, i) => { lo[i % 3] = Math.min(lo[i % 3], x); hi[i % 3] = Math.max(hi[i % 3], x); });
      if (compacto) { const q = (n.q ??= (() => { let a = 0; for (const z of n.prims) for (let i = 0; i < z.P.length; i++) a = Math.max(a, Math.abs(z.P[i] - (n.pos ?? [0, 0, 0])[i % 3])); return a; })()), I = new Int16Array(cnt * 4), B = new Int8Array(cnt * 4), l2 = [32767, 32767, 32767], h2 = [-32767, -32767, -32767]; for (let i = 0; i < cnt; i++) for (let c = 0; c < 3; c++) { const v = Math.round((pos[i * 3 + c] / q) * 32767); I[i * 4 + c] = v; l2[c] = Math.min(l2[c], v); h2[c] = Math.max(h2[c], v); B[i * 4 + c] = Math.round(nor[i * 3 + c] * 127); }
        const vista = (a, st) => { const v = push(a, 34962); j.bufferViews[v].byteStride = st; return v; }, at = { POSITION: acc({ bufferView: vista(I, 8), componentType: 5122, normalized: true, count: cnt, type: "VEC3", min: l2, max: h2 }), NORMAL: acc({ bufferView: vista(B, 4), componentType: 5120, normalized: true, count: cnt, type: "VEC3" }) };
        if (p.C) { const U = new Uint8Array(cnt * 4).fill(255); for (let i = 0; i < cnt; i++) for (let c = 0; c < 3; c++) U[i * 4 + c] = Math.round(Math.min(1, col[i * 3 + c]) * 255); at.COLOR_0 = acc({ bufferView: vista(U, 4), componentType: 5121, normalized: true, count: cnt, type: "VEC4" }); }
        const g = cnt >= 65535; let m = j.materials.findIndex((z) => z.name === p.mat.name); if (m < 0) m = j.materials.push(p.mat) - 1; return { attributes: at, indices: acc({ bufferView: push(g ? new Uint32Array(idx) : new Uint16Array(idx), 34963), componentType: g ? 5125 : 5123, count: idx.length, type: "SCALAR" }), material: m }; }
      const attributes = { POSITION: acc({ bufferView: push(F, 34962), componentType: 5126, count: cnt, type: "VEC3", min: lo, max: hi }), NORMAL: acc({ bufferView: push(new Float32Array(nor), 34962), componentType: 5126, count: cnt, type: "VEC3" }) }; if (p.C) attributes.COLOR_0 = acc({ bufferView: push(new Float32Array(col), 34962), componentType: 5126, count: cnt, type: "VEC3" });
      const big = cnt >= 65535, indices = acc({ bufferView: push(big ? new Uint32Array(idx) : new Uint16Array(idx), 34963), componentType: big ? 5125 : 5123, count: idx.length, type: "SCALAR" }); let m = j.materials.findIndex((q) => q.name === p.mat.name); if (m < 0) m = j.materials.push(p.mat) - 1; return { attributes, indices, material: m };
    });
    if (!prims.length) continue; j.meshes.push({ name: n.name, primitives: prims }); j.nodes.push({ name: n.name, mesh: j.meshes.length - 1, ...(n.pos ? { translation: n.pos } : {}), ...(compacto ? { scale: [n.q, n.q, n.q] } : {}), ...(n.extras ? { extras: n.extras } : {}) }); j.scenes[0].nodes.push(j.nodes.length - 1);
  }
  if (j.materials.some((m) => m.extensions?.KHR_materials_emissive_strength)) j.extensionsUsed = ["KHR_materials_emissive_strength"]; if (compacto) { j.extensionsUsed = [...(j.extensionsUsed ?? []), "KHR_mesh_quantization"]; j.extensionsRequired = ["KHR_mesh_quantization"]; }
  j.buffers = [{ byteLength: off }]; const js = alinear(Buffer.from(JSON.stringify(j)), 32), b = Buffer.concat(ch), h = Buffer.alloc(20), h2 = Buffer.alloc(8);
  h.write("glTF", 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + b.length, 8); h.writeUInt32LE(js.length, 12); h.writeUInt32LE(0x4e4f534a, 16); h2.writeUInt32LE(b.length, 0); h2.writeUInt32LE(0x004e4942, 4); return Buffer.concat([h, js, h2, b]);
}
