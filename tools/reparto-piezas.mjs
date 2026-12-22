// Repara el reparto en piezas de las armas de pack. El corte original se hizo por zonas y dejó trozos en la pieza que no
// tocaba: la esquina de una empuñadura marcada como culata, las varillas de una culata marcadas como cajón, el tubo de una
// mira que ya no está… Al combinar armas, esos trozos desaparecían o quedaban flotando. Regla: un trozo separado del
// cuerpo principal de su pieza pasa a la pieza que toca de verdad y, si no toca ninguna y es una mota, un disco de corte o el resto de una mira, se quita.
//   node tools/reparto-piezas.mjs [--write] [id1,id2]
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { boxOf, build, parse, profile, r4, trisOf } from "./glb-piezas.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), manPath = path.join(ROOT, "assets/weapons/manifest.json"), man = JSON.parse(readFileSync(manPath, "utf8"));
const write = process.argv.includes("--write"), only = process.argv.slice(2).find((a) => !a.startsWith("--"))?.split(",");
/** Contacto (m): por debajo, dos trozos se tocan; un trozo a más de FAR de todo lo demás está suelto. */
const TOUCH = 0.0006, NEAR = 0.0015, FAR = 0.002;
const LONG = new Set(["receiver", "stock", "front", "grip", "magazine"]);

/** Trozos de una pieza: triángulos unidos por vértices y, después, por cajas que se tocan. */
function chunks(p) {
  const key = new Map(), par = [], find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  const id = (i) => { const k = [0, 1, 2].map((c) => Math.round(p.P[i * 3 + c] / 2e-4)).join(); let v = key.get(k); if (v === undefined) { key.set(k, (v = par.length)); par.push(v); } return v; };
  const t0 = []; for (let t = 0; t < p.idx.length; t += 3) { const a = find(id(p.idx[t])); par[find(id(p.idx[t + 1]))] = a; par[find(id(p.idx[t + 2]))] = a; t0.push(a); }
  const by = new Map(); t0.forEach((a, t) => { const k = find(a); (by.get(k) ?? by.set(k, []).get(k)).push(p.idx[t * 3], p.idx[t * 3 + 1], p.idx[t * 3 + 2]); });
  const L = [...by.values()].map((idx) => ({ idx, b: boxOf([{ ...p, idx }]) })), g = L.map((_, i) => i), top = (a) => { while (g[a] !== a) a = g[a] = g[g[a]]; return a; };
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if ([0, 1, 2].every((c) => L[i].b.lo[c] - NEAR <= L[j].b.hi[c] && L[i].b.hi[c] + NEAR >= L[j].b.lo[c])) g[top(j)] = top(i);
  const out = new Map(); L.forEach((l, i) => { const k = top(i); (out.get(k) ?? out.set(k, []).get(k)).push(...l.idx); });
  return [...out.values()].map((idx) => { let area = 0; for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [0, 1, 2].map((q) => [0, 1, 2].map((x) => p.P[idx[t + q] * 3 + x])), u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]); area += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2; } return { src: p, idx, area, box: boxOf([{ ...p, idx }]) }; });
}
/** Distancia de un vértice a un triángulo (Ericson). */
function dTri(p, a, b, c) {
  const S = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]], D = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], at = (u, v, s) => [u[0] + v[0] * s, u[1] + v[1] * s, u[2] + v[2] * s], d = (q) => Math.hypot(...S(p, q));
  const ab = S(b, a), ac = S(c, a), ap = S(p, a), d1 = D(ab, ap), d2 = D(ac, ap); if (d1 <= 0 && d2 <= 0) return d(a);
  const bp = S(p, b), d3 = D(ab, bp), d4 = D(ac, bp); if (d3 >= 0 && d4 <= d3) return d(b);
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return d(at(a, ab, d1 / (d1 - d3)));
  const cp = S(p, c), d5 = D(ab, cp), d6 = D(ac, cp); if (d6 >= 0 && d5 <= d6) return d(c);
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return d(at(a, ac, d2 / (d2 - d6)));
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return d(at(b, S(c, b), (d4 - d3) / (d4 - d3 + d5 - d6)));
  const q = 1 / (va + vb + vc); return d(at(at(a, ab, vb * q), ac, vc * q));
}
/** Área de contacto aproximada: vértices de `a` a menos de TOUCH de `b` (y al revés) y distancia mínima. */
function contact(a, b) {
  let min = Infinity, n = 0;
  for (const [u, v] of [[a, b], [b, a]]) {
    const R = 0.012, T = []; // (solo los triángulos cercanos a la caja del otro)
    for (let t = 0; t < v.idx.length; t += 3) { const q = [0, 1, 2].map((k) => [0, 1, 2].map((c) => v.src.P[v.idx[t + k] * 3 + c])); if ([0, 1, 2].every((c) => Math.min(q[0][c], q[1][c], q[2][c]) - R <= u.box.hi[c] && Math.max(q[0][c], q[1][c], q[2][c]) + R >= u.box.lo[c])) T.push(q); }
    if (!T.length) continue;
    const seen = new Set();
    for (const i of u.idx) { const p = [0, 1, 2].map((c) => u.src.P[i * 3 + c]), k = p.map((x) => Math.round(x / 2e-4)).join(); if (seen.has(k) || p.some((x, c) => x < v.box.lo[c] - R || x > v.box.hi[c] + R)) continue; seen.add(k); let d = Infinity; for (const q of T) { d = Math.min(d, dTri(p, ...q)); if (d < 1e-5) break; } if (d < min) min = d; if (d < TOUCH) n++; }
  }
  return { min, n };
}

let moved = 0, gone = 0, arms = 0;
for (const w of man.weapons) {
  if (only ? !only.includes(w.id) : /^(x-lib|k-|q-|v-)/.test(w.id) || /pistol|revolver/.test(w.type)) continue;
  if (!w.partBounds?.receiver || !w.joints) continue; // (solo las que se combinan por piezas)
  const file = path.join(ROOT, "assets/weapons", w.file), src = parse(readFileSync(file)), C = [];
  for (const p of src) if (LONG.has(p.role)) for (const c of chunks(p)) C.push({ ...c, role: p.role, from: p.role });
  for (const role of LONG) { const L = C.filter((c) => c.role === role); if (L.length) { const big = L.reduce((a, b) => (b.area > a.area ? b : a)); big.main = true; } }
  // Una pieza puede tener varios trozos legítimos (bípode, cañón y guardamanos): forma parte de ella lo que toca algo suyo
  for (let ch = true; ch; ) { ch = false; for (const c of C) if (!c.main && C.some((m) => m.main && m.role === c.role && contact(c, m).min < FAR)) { c.main = true; ch = true; } }
  const log = [], total = (role) => C.reduce((a, c) => a + (c.from === role ? c.area : 0), 0);
  // Cargador aparte (las cintas y cajas de munición van sueltas a propósito: se mueven al recargar) y solo trozos menores
  const main = C.filter((c) => c.role === "receiver" && c.main).sort((a, b) => b.area - a.area)[0];
  for (let ch = true; ch; ) {
    ch = false;
    for (const c of C) {
      if (c.main || c.out) continue;
      const best = C.filter((m) => m.main && m.role !== c.role).map((m) => ({ m, ...contact(c, m) })).filter((k) => k.min < FAR).sort((a, b) => b.n - a.n || a.min - b.min)[0];
      if (best && c.from !== "magazine" && (best.m.role !== "magazine" || c.area < 5e-4) && c.area < total(c.from) * 0.4 && c.area < total(best.m.role) * 0.6) { c.role = best.m.role; c.main = true; ch = true; }
    }
  }
  for (const c of C) {
    const loose = !c.main && c.from !== "magazine" && (c.area < 5e-4 || c.box.hi[0] - c.box.lo[0] < 1e-3 || (c.box.lo[1] > main.box.lo[1] + (main.box.hi[1] - main.box.lo[1]) * 0.6 && c.box.lo[0] > main.box.lo[0] - 0.05 && c.from !== "stock")) && C.every((m) => m === c || !m.main || contact(c, m).min >= FAR);
    if (loose) { c.out = true; gone++; log.push(`quitado ${c.from} ${c.idx.length / 3}t ${(c.area * 1e4).toFixed(1)}cm²`); }
    else if (c.role !== c.from) { moved++; log.push(`${c.from}→${c.role} ${c.idx.length / 3}t ${(c.area * 1e4).toFixed(1)}cm²`); }
  }
  if (!log.length) continue;
  arms++; console.log(w.id.padEnd(16), log.length > 6 ? log.slice(0, 6).join("; ") + ` … (${log.length})` : log.join("; "));
  if (!write) continue;
  const out = [], hurt = new Set(C.filter((c) => c.out || c.role !== c.from).flatMap((c) => [c.role, c.from]));
  for (const p of src) {
    if (!LONG.has(p.role)) { out.push(p); continue; }
    const own = C.filter((c) => c.src === p && !c.out && c.role === c.from).flatMap((c) => c.idx); if (own.length) out.push({ ...p, idx: own });
  }
  for (const c of C) if (!c.out && c.role !== c.from) out.push({ ...c.src, idx: c.idx, role: c.role, mat: src.find((p) => p.role === c.role).mat });
  // Un solo nodo por pieza y material
  const one = []; for (const p of out) { const q = one.find((o) => o.role === p.role && o.mat.name === p.mat.name); if (!q) { one.push({ ...p, P: Array.from(p.P), N: Array.from(p.N), C: p.C ? { k: p.C.k, d: Array.from(p.C.d) } : { k: 3, d: Array(p.P.length).fill(1) }, idx: [...p.idx] }); continue; } for (const i of p.idx) { const j = q.P.length / 3; for (let c = 0; c < 3; c++) { q.P.push(p.P[i * 3 + c]); q.N.push(p.N[i * 3 + c]); } for (let c = 0; c < q.C.k; c++) q.C.d.push(p.C ? p.C.d[i * p.C.k + c] ?? 1 : 1); q.idx.push(j); } }
  writeFileSync(file, build(one));
  w.triangles = trisOf(one); w.parts = one.map((p) => ({ role: p.role, node: p.role, source: w.parts.find((q) => q.role === p.role)?.source ?? w.id }));
  for (const role of hurt) { const ps = one.filter((p) => p.role === role), b = boxOf(ps); w.partBounds[role] = { min: b.lo.map(r4), max: b.hi.map(r4) }; w.profiles[role] = profile(ps); }
}
console.log(`${arms} armas: ${moved} trozos recolocados, ${gone} quitados`);
if (write) writeFileSync(manPath, JSON.stringify(man, null, 1));
