// Mide la palanca «selección distinta por base»: para cada base de la galería, entre las semillas 1..N de su
// categoría que caen en esa base, elige 3 con parecido de silueta entre sí <= 0,97 (voraz, en orden de semilla).
// No toca el generador: cuenta cuántas bases admiten 3 combos no gemelos.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { WeaponGenerator } from "../src/weapons/generator";
import { similarity } from "../src/weapons/variation";
const N = +(process.argv[2] ?? 1500);
const m = JSON.parse(readFileSync("assets/weapons/manifest.json", "utf8"));
const g = new WeaponGenerator(m);
const DIR = "C:/Github/Misc/galeria/resultados/armas/combinaciones";
const bases = new Map<string, { cat: string; rar: string[] }>();
for (const f of readdirSync(DIR).filter((f) => /^bases-.*\.json$/.test(f))) for (const c of JSON.parse(readFileSync(path.join(DIR, f), "utf8")).combos ?? []) {
  const k = c.categoria + "::" + c.base.id; if (!bases.has(k)) bases.set(k, { cat: c.categoria, rar: [] }); bases.get(k)!.rar.push(c.rareza);
}
const cats = [...new Set([...bases.values()].map((b) => b.cat))];
const sil = (w: any) => g.silhouette(w.layout, w.parts, w.tweaks, w.barrelLength);
let ok = 0, tot = 0, gem = 0; const t0 = Date.now(); const falta: string[] = [];
for (const cat of cats) {
  const pool = new Map<string, any[]>();
  for (let s = 1; s <= N; s++) { let w: any; try { w = g.generate(s, cat as any); } catch { continue; } const b = w.lineage?.base ?? w.parts[0].from; if (!pool.has(b)) pool.set(b, []); pool.get(b)!.push(w); }
  for (const [k, info] of bases) if (info.cat === cat) {
    tot++; const b = k.split("::")[1]; const cand = pool.get(b) ?? []; const pick: any[] = [];
    for (const w of cand) { if (pick.length >= 3) break; const sw = sil(w); if (pick.every((p) => similarity(p.s, sw) <= 0.97)) pick.push({ w, s: sw }); }
    if (pick.length >= 3) ok++; else { falta.push(`${k}(${pick.length}/${cand.length})`); gem += 3 - pick.length; }
  }
}
console.log(JSON.stringify({ N, bases: tot, conTresDistintos: ok, sinTres: falta.length, huecos: gem, ms: Date.now() - t0, falta: falta.slice(0, 40) }, null, 1));
