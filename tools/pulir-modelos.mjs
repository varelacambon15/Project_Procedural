// Pule los modelos de pack: chaflán en los cantos vivos, tubos con más lados y normales suaves (ver tools/lib/biselar.mjs).
// Parte siempre de la copia sin pulir que haya en `--from` (por defecto, la versión de git indicada en BASE), así que
// repetirlo da lo mismo.   node tools/pulir-modelos.mjs [--write] [--from carpeta] [id1,id2]
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { cpus } from "node:os";
import { fileURLToPath } from "node:url";
import { boxOf, build, parse, profile, r4 } from "./glb-piezas.mjs";
import { adaptar } from "./lib/adaptar.mjs";
import { lado, rehacer } from "./lib/rehacer.mjs";
import { airSide, biselar, sombra } from "./lib/biselar.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), man = JSON.parse(execFileSync("git", ["show", "86eb2b3e:assets/weapons/manifest.json"], { cwd: ROOT, maxBuffer: 1 << 28 }).toString("utf8"));
// (las importadas no están en esa copia: se traen del catálogo actual para no perderlas al escribirlo)
for (const w of JSON.parse(readFileSync(path.join(ROOT, "assets/weapons/manifest.json"), "utf8")).weapons) if (w.origen === "importada") man.weapons.push(w);
const args = process.argv.slice(2), write = args.includes("--write"), fi = args.indexOf("--from"), from = fi >= 0 ? args.splice(fi, 2)[1] : null;
/** Carpeta de salida (`--out`): para probar sin tocar los modelos del juego. */
const oi = args.indexOf("--out"), DEST = oi >= 0 ? path.resolve(args.splice(oi, 2)[1]) : path.join(ROOT, "assets/weapons"), only = args.find((a) => !a.startsWith("--"))?.split(",");
/** Última versión sin pulir. */
const BASE = "86eb2b3e";
/** Tope de triángulos por arma ya pulida; las que pasan de ahí solo reciben normales y los chaflanes que más se ven. */
export const TOPE = 15000;
const src = (f) => (from ? readFileSync(path.join(from, f)) : execFileSync("git", ["show", `${BASE}:assets/weapons/${f}`], { cwd: ROOT, maxBuffer: 1 << 28 }));

/** Las piezas rediseñadas ya no ocupan la misma caja: se apuntan en el manifest su caja y su silueta nuevas (más de 1 mm). */
function apuntar(w, ps) {
  // (la XM8 conserva su ficha: solo varía 4 mm y de sus medidas sale la «L-1B», que está en unas 2 semillas por millón)
  if (w.id === "w-xm8") return [];
  const N = []; for (const role of Object.keys(w.partBounds ?? {})) {
    const q = ps.filter((p) => p.role === role); if (!q.length) continue; const b = boxOf(q), m = w.partBounds[role]; let d = 0; for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(b.lo[c] - m.min[c]), Math.abs(b.hi[c] - m.max[c]));
    if (d > 0.001 && d < 0.2) { w.partBounds[role] = { min: b.lo.map(r4), max: b.hi.map(r4) }; if (w.profiles?.[role]) w.profiles[role] = profile(q); N.push(`${role} ${(d * 1e3).toFixed(1)}`); } else if (d >= 0.2) console.log("  ojo", w.id, role, d.toFixed(3));
  }
  if (N.length && w.bounds) for (let c = 0; c < 3; c++) { const v = Object.values(w.partBounds); w.bounds.min[c] = Math.min(w.bounds.min[c], ...v.map((b) => b.min[c])); w.bounds.max[c] = Math.max(w.bounds.max[c], ...v.map((b) => b.max[c])); }
  return N;
}

// Todos: se reparten entre procesos (unos 3 minutos de cálculo)
const parte = args.find((a) => a.startsWith("--parte="))?.slice(8).split("/").map(Number);
if (!only && !parte) {
  const n = args.includes("--manifest") ? 0 : Math.max(1, cpus().length); await Promise.all(Array.from({ length: n }, (_, i) => new Promise((ok, no) => spawn(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2), `--parte=${i}/${n}`], { stdio: "inherit" }).on("exit", (c) => (c ? no(new Error("parte " + i)) : ok())))));
  if (write) { for (const w of man.weapons) { if (w.origen === "importada") continue; adaptar(w, parse(src(w.file))); const ps = parse(readFileSync(path.join(DEST, w.file))); w.triangles = ps.reduce((a, p) => a + p.idx.length / 3, 0); const N = apuntar(w, ps); if (N.length) console.log("  caja nueva (mm):", w.id, N.join(", ")); } writeFileSync(path.join(DEST, "manifest.json"), JSON.stringify(man, null, 1) + "\n"); }
  process.exit(0);
}
let n = 0, A = 0, B = 0; const t0 = Date.now();
// (y los accesorios del kit: miras, bocas, empuñaduras delanteras, culatas de tubo…)
const kit = readdirSync(path.join(ROOT, "assets/weapons/kit")).filter((f) => f.endsWith(".glb") && !man.weapons.some((w) => w.file === `kit/${f}`)).map((f) => ({ id: f.slice(0, -4), file: `kit/${f}` }));
for (const [wi, w] of [...man.weapons, ...kit].entries()) {
  if (only ? !only.includes(w.id) : wi % parte[1] !== parte[0]) continue;
  if (w.origen === "importada") continue; // (las de `importar-modelo.mjs` ya salen pulidas y no están en la copia de git)
  if (w.id === "x-k-tidal-12") { if (write) writeFileSync(path.join(DEST, w.file), src(w.file)); continue; } // (retirada, y con las normales al revés: se queda como venía)
  let ps; try { ps = parse(src(w.file)); if (w.partBounds) ps = adaptar(w, ps); } catch (e) { console.log(w.id, "se salta:", e.message.slice(0, 80)); continue; }
  const area = ps.map((p) => { let a = 0; for (let t = 0; t < p.idx.length; t += 3) { const [i, j, k] = [p.idx[t] * 3, p.idx[t + 1] * 3, p.idx[t + 2] * 3], q = (c, o) => p.P[c + o] - p.P[i + o]; a += Math.hypot(q(j, 1) * q(k, 2) - q(j, 2) * q(k, 1), q(j, 2) * q(k, 0) - q(j, 0) * q(k, 2), q(j, 0) * q(k, 1) - q(j, 1) * q(k, 0)); } return Math.sqrt(a); }), S = area.reduce((a, b) => a + b, 0);
  const tb = ps.reduce((a, p) => a + p.idx.length / 3, 0), room = Math.max(Math.min(2500, tb * 0.3), TOPE - tb), log = [];
  const soup = ps.flatMap((p) => p.idx.flatMap((i) => [p.P[i * 3], p.P[i * 3 + 1], p.P[i * 3 + 2]])), facing = airSide(soup), cargador = ps.filter((p) => p.role === "magazine").flatMap((p) => p.idx.flatMap((i) => [p.P[i * 3], p.P[i * 3 + 1], p.P[i * 3 + 2]]));
  const out = ps.map((p, q) => {
    if (/lens|cristal|glass/i.test(p.role + p.mat.name)) return p; // (los cristales, tal cual)
    const P = []; for (const i of p.idx) P.push(p.P[i * 3], p.P[i * 3 + 1], p.P[i * 3 + 2]);
    const x = rehacer(w, p.role, P, cargador), b = x.base.length ? biselar(x.base, { budget: (room * area[q]) / S, facing, ...(w.pulido ?? {}) }) : { P: [], N: [], tris: 0, bevels: 0, before: 0, open: 0, edges: 1 };
    if (p.role === "magazine" && x.hecho.P.length) { // lo que va dentro del pozo no puede asomar por sus paredes
      const caj = ps.filter((q) => q.role === "receiver" || q.role === "body"), SR = lado(caj.flatMap((q) => q.idx.flatMap((i) => [q.P[i * 3], q.P[i * 3 + 1], q.P[i * 3 + 2]]))), SM = lado(P), H = x.hecho.P;
      // (se estrecha el cargador entero, sin abollarlo; lo poco que aún asome, casi siempre en las esquinas del pozo, se mete a mano)
      const asoma = () => { const L = []; for (let i = 0; i < H.length; i += 3) { const s = Math.sign(H[i + 2]) || 1, h = SR(H[i], H[i + 1], s); if (!h || h.z * s < 0.005 || H[i + 2] * s < h.z * s - 0.0006) continue; const m = SM(H[i], H[i + 1], s); if (!m || m.z * s < h.z * s + 0.0003) L.push([i, h.z - s * 0.001]); } return L; };
      const V = asoma(), f = V.map(([i, z]) => z / H[i + 2]).sort((a, b) => a - b); if (V.length > 6) { const e = Math.max(0.74, f[Math.floor(f.length * 0.08)]); for (let i = 2; i < H.length; i += 3) H[i] *= e; x.nota += ` z×${e.toFixed(2)}`; }
      const Q = asoma(); if (Q.length) x.nota += ` ${Q.length} metidos`; for (const [i, z] of Q) H[i + 2] = z;
    }
    const r = { ...b, before: p.idx.length / 3, tris: b.tris + x.hecho.P.length / 9, P: b.P.concat(x.hecho.P), N: b.N.concat(x.hecho.N) };
    log.push(`${p.role} ${r.before}→${r.tris}/${r.bevels}${x.nota ? ` [${x.nota}]` : ""}${r.open > r.edges * 0.03 ? ` (${Math.round((100 * r.open) / r.edges)}% abierto)` : ""}`);
    return { role: p.role, P: r.P, N: r.N, C: null, idx: Array.from({ length: r.tris * 3 }, (_, i) => i), mat: p.mat };
  });
  { const L = out.filter((p) => !ps.includes(p)); sombra(L).forEach((d, i) => { L[i].C = { d, k: 3 }; }); }
  const ta = out.reduce((a, p) => a + p.idx.length / 3, 0); n++; A += tb; B += ta; console.log(w.id.padEnd(22), String(tb).padStart(6), "→", String(ta).padStart(6), " ", log.join(", "));
  if (write) { writeFileSync(path.join(DEST, w.file), build(out)); w.triangles = ta; apuntar(w, out); }
}
if (write && only) { const f = path.join(DEST, "manifest.json"), v = JSON.parse(readFileSync(f, "utf8")); v.weapons = v.weapons.map((w) => (only.includes(w.id) ? man.weapons.find((x) => x.id === w.id) : w)); writeFileSync(f, JSON.stringify(v, null, 1) + "\n"); }
console.log(n, "modelos; media", Math.round(A / n), "→", Math.round(B / n), `(${((Date.now() - t0) / 1000).toFixed(0)} s)`);
