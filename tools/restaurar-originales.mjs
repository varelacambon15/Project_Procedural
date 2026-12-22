// Devuelve a las armas de pack su geometría original. Entre el 17 y el 19/12 se les recortaron triángulos (de 12-20 mil a
// 3-5 mil) y muchas quedaron con picos, agujeros y piezas retorcidas. La malla buena está en el historial de git: aquí se
// recupera pieza a pieza y se ajusta a la caja que cada pieza tiene HOY, para que los grosores corregidos en aquel trabajo,
// los anclajes, las miras y las medidas del manifest sigan valiendo sin tocarlos.
//   node tools/restaurar-originales.mjs            (tabla de lo que haría)
//   node tools/restaurar-originales.mjs --write    (escribe GLB y manifest)
//   … id1,id2                                      (solo esas armas)
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { boxOf, build, parse, profile, r4, trisOf } from "./glb-piezas.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const git = (...a) => execFileSync("git", ["-C", ROOT, ...a], { maxBuffer: 1 << 28 });
/** Última versión con la geometría entera y última con la recortada (de la que se toman las medidas). */
const GOOD = "7b44fe4a", CUT = "34119cc3", SIGHT = "965d1941";
/**
 * Armas a recuperar. `keep` = medidas de la versión recortada (se adelgazó a propósito). `own` = se rehízo con otra forma
 * mucho más pobre: vuelve la original entera, con su propia entrada del manifest.
 */
const KEEP = ["a-sniper", "a-shotgun", "m-m4a1", "w-barrett", "w-m249", "u-fusil-a", "u-bullpup-b", "x-ak12", "x-mgp7", "x-mp9", "x-smg45", "x-fusil-1", "x-fusil-2", "x-fusil-3", "x-fusil-6",
  "x-pistol-1", "x-subfusil-2", "x-subfusil-3", "x-subfusil-4", "x-subfusil-5", "x-subfusil-8", "x-subfusil-9", "x-p3-m4a4", "x-p4-lvoa-c", "x-p4-g36c", "x-p4-evo3", "x-p5-lpm1", "x-p5-esc1", "x-p6-gseries", "x-p6-fx05",
  "x-k-borgia-12", "x-k-colossus", "x-k-kestrel-9", "x-k-krone-21", "x-k-krone-45", "x-k-krone-5f", "x-k-krone-5k", "x-k-laker-8k", "x-k-pioneer-4", "x-k-pioneer-c", "x-k-ranger-21", "x-k-shryke-b", "x-k-sirocco-t", "x-k-volkov-30", "x-k-volkov-k", "x-k-volkov-u"];
const OWN = ["x-fusil-4", "x-fusil-5"];
/** Rediseños que se quedan, pero con el tambor de costado: se gira 90° (los cartuchos van paralelos al cañón). */
const TURN = ["x-k-mauler-b"];

/** Lleva las piezas de la caja `a` a la `b` (escala por eje; las normales, con la inversa). */
function fit(ps, a, b) {
  const s = [0, 1, 2].map((c) => { const w = a.hi[c] - a.lo[c]; return w > 1e-6 ? (b.hi[c] - b.lo[c]) / w : 1; });
  for (const p of ps) for (let i = 0; i < p.P.length; i += 3) {
    let l = 0; for (let c = 0; c < 3; c++) { p.P[i + c] = b.lo[c] + (p.P[i + c] - a.lo[c]) * s[c]; p.N[i + c] /= s[c]; l += p.N[i + c] ** 2; }
    l = Math.sqrt(l) || 1; for (let c = 0; c < 3; c++) p.N[i + c] /= l;
  }
  return s;
}
const write = process.argv.includes("--write"), only = process.argv.slice(2).find((a) => !a.startsWith("--"))?.split(",");
const manPath = path.join(ROOT, "assets/weapons/manifest.json"), man = JSON.parse(readFileSync(manPath, "utf8")), goodMan = JSON.parse(git("show", `${GOOD}:assets/weapons/manifest.json`)), cutMan = JSON.parse(git("show", `${CUT}:assets/weapons/manifest.json`));
for (const id of [...KEEP, ...OWN, ...TURN]) {
  if (only && !only.includes(id)) continue;
  const at = man.weapons.findIndex((w) => w.id === id), e = cutMan.weapons.find((w) => w.id === id), g = goodMan.weapons.find((w) => w.id === id), file = "assets/weapons/" + e.file;
  const old = parse(git("show", `${GOOD}:assets/weapons/${g.file}`)), cur = parse(git("show", `${CUT}:${file}`)), own = OWN.includes(id), out = [], log = [], redo = new Set();
  const roles = [...new Set(cur.map((p) => p.role))];
  if (own) out.push(...old);
  else if (TURN.includes(id)) {
    out.push(...cur); const m = out.filter((p) => p.role === "magazine"), b = boxOf(m), cx = (b.lo[0] + b.hi[0]) / 2, cz = (b.lo[2] + b.hi[2]) / 2; redo.add("magazine"); log.push("tambor girado");
    for (const p of m) for (let i = 0; i < p.P.length; i += 3) { const x = p.P[i] - cx, z = p.P[i + 2] - cz, n = p.N[i]; p.P[i] = cx + z; p.P[i + 2] = cz - x; p.N[i] = p.N[i + 2]; p.N[i + 2] = -n; }
    // Su gatillo colgaba 3,7 cm por debajo del cajón, en el aire
    for (const p of out) if (p.role === "grip") for (let i = 0; i < p.P.length; i += 3) if (p.P[i] > -0.0906 && p.P[i] < -0.0753 && p.P[i + 1] > -0.0682 && p.P[i + 1] < -0.0178 && Math.abs(p.P[i + 2]) < 0.0112) p.P[i + 1] += 0.0375;
    log.push("gatillo a su sitio");
  }
  else for (const role of [...new Set([...roles, ...old.map((p) => p.role)])]) {
    const a = old.filter((p) => p.role === role), b = cur.filter((p) => p.role === role);
    if (!a.length) { out.push(...b); log.push(`${role}: actual`); continue; }
    // La mira de serie se monta en otras armas como óptica: la completa está en la primera versión
    if (role === "scope") {
      const f = b.length && trisOf(b) > 60 ? parse(git("show", `${SIGHT}:assets/weapons/${g.file}`)).filter((p) => p.role === "scope") : [];
      log.push(`mira ${trisOf(b)}→${f.length ? trisOf(f) : trisOf(b)}`); if (f.length) fit(f, boxOf(f), boxOf(b)); out.push(...(f.length ? f : b));
      // El aro de esta alza no estaba en el eje del cañón (z = -3,2 mm en este modelo), que es por donde se apunta
      if (id === "x-p3-m4a4") { for (const p of f) for (let i = 2; i < p.P.length; i += 3) p.P[i] += 0.0013; redo.add("scope"); }
      continue;
    }
    if (!b.length) { log.push(`${role}: SOLO EN LA ORIGINAL`); continue; }
    // Nunca se agranda a lo alto ni a lo ancho: donde la caja actual es mayor es por esquirlas sueltas del recorte. Y el
    // tambor de volkov-k se había aplastado a la mitad (ovalado): vuelve a ser redondo.
    const A = boxOf(a), B = boxOf(b); for (const c of [1, 2]) if ((B.hi[c] - B.lo[c]) > (A.hi[c] - A.lo[c]) * 1.03 || (id === "x-k-volkov-k" && role === "magazine")) { B.lo[c] = A.lo[c]; B.hi[c] = A.hi[c]; redo.add(role); }
    const s = fit(a, A, B); out.push(...a); log.push(`${role} ${s.map((v) => v.toFixed(2)).join("/")}`);
  }
  console.log(id.padEnd(15), String(trisOf(cur)).padStart(6), "→", String(trisOf(out)).padStart(6), " ", own ? "original entera" : log.join("  "));
  if (!write) continue;
  writeFileSync(path.join(ROOT, file), build(out));
  const n = own ? { ...g, triangles: trisOf(out) } : { ...e, triangles: trisOf(out), profiles: { ...e.profiles } };
  if (!own) for (const role of Object.keys(n.profiles)) { const ps = out.filter((p) => p.role === role); if (ps.length) n.profiles[role] = profile(ps); }
  if (redo.size) {
    n.partBounds = { ...e.partBounds }; for (const role of redo) { const b = boxOf(out.filter((p) => p.role === role)); n.partBounds[role] = { min: b.lo.map(r4), max: b.hi.map(r4) }; }
    const all = boxOf(out.filter((p) => p.role !== "scope")); n.bounds = { min: e.bounds.min.map((v, c) => Math.max(v, r4(all.lo[c]))), max: e.bounds.max.map((v, c) => Math.min(v, r4(all.hi[c]))) };
    for (const c of [0, 1, 2]) { n.bounds.min[c] = Math.min(n.bounds.min[c], r4(all.lo[c])); n.bounds.max[c] = Math.max(n.bounds.max[c], r4(all.hi[c])); }
  }
  man.weapons[at] = n;
}
if (write) writeFileSync(manPath, JSON.stringify(man, null, 1));
