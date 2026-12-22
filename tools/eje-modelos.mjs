// Lleva el eje de cada arma de pack a z = 0. Los conversores centraban el modelo por su caja, que incluye palancas, asas y
// cerrojos de un solo lado: el cañón, el cargador y la empuñadura quedaban entre 5 y 50 mm fuera del eje, y como el juego
// monta miras y piezas ajenas en z = 0, salían desplazadas de lado. Se edita el GLB en su sitio (solo la z de los vértices).
//   node tools/eje-modelos.mjs [--write] [id1,id2]
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { boxOf, parse } from "./glb-piezas.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), manPath = path.join(ROOT, "assets/weapons/manifest.json"), man = JSON.parse(readFileSync(manPath, "utf8"));
const write = process.argv.includes("--write"), only = process.argv.slice(2).find((a) => !a.startsWith("--"))?.split(",");
const r4 = (v) => +v.toFixed(4);

/** Torcidos vistos desde arriba (mirados uno a uno): se enderezan de la culata a la boca; en `BENT` solo va torcido el delantero. */
const SKEWED = ["x-p5-rpd", "x-p5-mg4hk", "x-k-nordlys", "x-k-tidal-12", "x-k-tundra-7", "x-p4-evo3", "x-p4-jng90"], BENT = ["x-p4-m249"];
function skew(w) {
  const bent = BENT.includes(w.id), b = w.anchors?.boca, s = w.partBounds?.stock; if (!b || !s || (!bent && !SKEWED.includes(w.id))) return null;
  const x = bent ? w.partBounds.front.min[0] : (s.min[0] + s.max[0]) / 2, z = bent ? axis(w) : (s.min[2] + s.max[2]) / 2, k = (b[2] - z) / (b[0] - x);
  return Math.abs(b[2] - z) > 0.004 ? { k, at: (v) => (bent && v < x ? z : z + k * (v - x)) } : null;
}
/** Eje del arma: la boca, si la confirma otra pieza central (empuñadura, cargador o culata); si no, el acuerdo entre ellas. */
function axis(w) {
  const mid = (r) => { const b = w.partBounds?.[r]; return b ? (b.min[2] + b.max[2]) / 2 : null; }, boca = w.anchors?.boca?.[2] ?? w.sockets?.muzzle?.pos?.[2] ?? null;
  const o = [mid("grip"), mid("magazine"), mid("stock")].filter((v) => v !== null);
  if (boca !== null && (!o.length || o.some((v) => Math.abs(v - boca) < 0.004))) return boca;
  for (const a of o) for (const b of o) if (a !== b && Math.abs(a - b) < 0.006) return (a + b) / 2;
  return boca ?? 0;
}

let n = 0;
for (const w of man.weapons) {
  if (only ? !only.includes(w.id) : /^(x-lib|k-|q-|c-)/.test(w.id) || /pistol|revolver/.test(w.type)) continue;
  const q = skew(w), z = axis(w); if (!q && Math.abs(z) < 0.002) continue;
  const at = q ? q.at : () => z; // (z del eje en cada x)
  n++; console.log(w.id.padEnd(30), w.type.padEnd(8), (at(0) * 1000).toFixed(1).padStart(6), "mm", q ? `girado ${((Math.atan(q.k) * 180) / Math.PI).toFixed(1)}°` : "");
  if (!write) continue;
  const file = path.join(ROOT, "assets/weapons", w.file), buf = readFileSync(file), len = buf.readUInt32LE(12), j = JSON.parse(buf.toString("utf8", 20, 20 + len)), bin = Buffer.from(buf.subarray(20 + len)), seen = new Set();
  if (j.nodes.some((q) => q.mesh !== undefined && (q.matrix || q.rotation || q.scale || q.translation))) throw new Error(w.id + ": nodo con transformación");
  for (const m of j.meshes) for (const p of m.primitives) {
    const i = p.attributes.POSITION; if (seen.has(i)) continue; seen.add(i);
    const a = j.accessors[i], v = j.bufferViews[a.bufferView]; if (a.componentType !== 5126) throw new Error(w.id + ": posición comprimida");
    const st = v.byteStride || 12, o = 8 + (v.byteOffset || 0) + (a.byteOffset || 0);
    let lo = Infinity, hi = -Infinity;
    for (let k = 0; k < a.count; k++) { const v2 = Math.fround(bin.readFloatLE(o + k * st + 8) - at(bin.readFloatLE(o + k * st))); bin.writeFloatLE(v2, o + k * st + 8); lo = Math.min(lo, v2); hi = Math.max(hi, v2); }
    if (a.min) { a.min[2] = lo; a.max[2] = hi; }
  }
  let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]);
  const h = Buffer.alloc(20); h.write("glTF", 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(20 + js.length + bin.length, 8); h.writeUInt32LE(js.length, 12); h.writeUInt32LE(0x4e4f534a, 16);
  writeFileSync(file, Buffer.concat([h, js, bin]));
  const mv = (p) => { // (juntas y anclas con z = 0 ya querían decir «en el eje»)
    if (Array.isArray(p) && p.length === 3 && typeof p[2] === "number" && p[2] !== 0) p[2] = r4(p[2] - at(p[0])); };
  // Cajas: se vuelven a medir en la malla
  const ps = parse(readFileSync(file)), put = (b, L) => { if (!b || !L.length) return; const q2 = boxOf(L); b.min[2] = r4(q2.lo[2]); b.max[2] = r4(q2.hi[2]); };
  put(w.bounds, ps); for (const [role, b] of Object.entries(w.partBounds ?? {})) put(b, ps.filter((p) => p.role === role));
  for (const g of [w.joints, w.sockets]) for (const s of Object.values(g ?? {})) mv(s?.pos);
  for (const a of Object.values(w.anchors ?? {})) mv(a);
}
console.log(n, "modelos fuera del eje");
// Ancla de la boca a menos de 8 mm del eje: el modelo ya está centrado y el ancla no (x-p4-lvoa-c)
for (const w of man.weapons) { if (/^(x-lib|k-|q-|c-)/.test(w.id) || /pistol|revolver/.test(w.type)) continue; for (const b of [w.anchors?.boca, w.sockets?.muzzle?.pos]) if (b && Math.abs(b[2]) > 0.002 && Math.abs(b[2]) < 0.008) { console.log(w.id, "ancla de la boca", (b[2] * 1000).toFixed(1), "→ 0"); b[2] = 0; } }
if (write) writeFileSync(manPath, JSON.stringify(man, null, 1));
