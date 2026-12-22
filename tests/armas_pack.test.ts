import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-ignore (herramienta en JS, sin tipos)
import { boxOf, parse, trisOf } from "../tools/glb-piezas.mjs";

type Part = { role: string; P: ArrayLike<number>; idx: number[] };
type Entry = { id: string; file: string; triangles: number; partBounds: Record<string, { min: number[]; max: number[] }>; joints?: unknown };
const man: Entry[] = JSON.parse(readFileSync("assets/weapons/manifest.json", "utf8")).weapons, by = new Map(man.map((w) => [w.id, w]));
const load = (id: string) => parse(readFileSync("assets/weapons/" + by.get(id)!.file)) as Part[];
const tool = readFileSync("tools/restaurar-originales.mjs", "utf8"), list = (n: string) => [...tool.split(`const ${n} = [`)[1].split("];")[0].matchAll(/"([a-z]-[a-z0-9-]+)"/g)].map((m) => m[1]);
const RESTORED = [...list("KEEP"), ...list("OWN")];

/** Trozos de una malla unidos por vértice, con su caja. */
function islands(p: Part) {
  const key = new Map<string, number>(), par: number[] = [], find = (a: number): number => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  const id = (i: number) => { const k = [0, 1, 2].map((c) => Math.round(p.P[i * 3 + c] / 2e-4)).join(); let v = key.get(k); if (v === undefined) { v = par.length; key.set(k, v); par.push(v); } return v; };
  const first: number[] = []; for (let t = 0; t < p.idx.length; t += 3) { const a = find(id(p.idx[t])); par[find(id(p.idx[t + 1]))] = a; par[find(id(p.idx[t + 2]))] = a; first.push(a); }
  const g = new Map<number, number[]>(); first.forEach((a, t) => { const k = find(a); if (!g.has(k)) g.set(k, []); g.get(k)!.push(p.idx[t * 3], p.idx[t * 3 + 1], p.idx[t * 3 + 2]); });
  return [...g.values()].map((idx) => boxOf([{ ...p, idx }]) as { lo: number[]; hi: number[] });
}

describe("modelos de pack", () => {
  it("las armas recuperadas tienen su malla entera (el recorte las dejaba en 3-5 mil triángulos, rotas)", () => {
    expect(RESTORED.length).toBeGreaterThanOrEqual(48);
    const tris = RESTORED.map((id) => trisOf(load(id)) as number);
    expect(Math.min(...tris)).toBeGreaterThan(4000);
    expect(tris.reduce((a, b) => a + b, 0) / tris.length).toBeGreaterThan(9500);
    RESTORED.forEach((id, i) => expect(by.get(id)!.triangles, id).toBe(tris[i]));
  }, 60000);

  it("cada malla lleva su rol y ocupa la caja que dice el manifest (±1 mm)", () => {
    for (const w of man) {
      if (!w.id.startsWith("x-") || w.id.startsWith("x-lib")) continue;
      const buf = readFileSync("assets/weapons/" + w.file), nodes = JSON.parse(buf.toString("utf8", 20, 20 + buf.readUInt32LE(12))).nodes as { mesh?: number; extras?: { role?: string } }[];
      for (const n of nodes) if (n.mesh !== undefined) expect(n.extras?.role, w.id).toBeTruthy();
      if (!RESTORED.includes(w.id)) continue;
      const ps = load(w.id);
      for (const role of Object.keys(w.partBounds)) { const b = boxOf(ps.filter((p) => p.role === role)), m = w.partBounds[role]; for (let c = 0; c < 3; c++) { expect(Math.abs(b.lo[c] - m.min[c]), `${w.id} ${role}`).toBeLessThan(0.0011); expect(Math.abs(b.hi[c] - m.max[c]), `${w.id} ${role}`).toBeLessThan(0.0011); } }
    }
  }, 60000);

  it("sin trozos sueltos en el aire", () => {
    const loose: string[] = [], NEAR = 0.003;
    for (const w of man) {
      if (!w.id.startsWith("x-") || w.id.startsWith("x-lib")) continue;
      const L = (load(w.id) as Part[]).filter((p) => p.role !== "scope").flatMap(islands), seen = new Set([0]), todo = [0]; if (!L.length) continue;
      while (todo.length) { const a = L[todo.pop()!]; L.forEach((b, i) => { if (!seen.has(i) && [0, 1, 2].every((c) => a.lo[c] - NEAR <= b.hi[c] && a.hi[c] + NEAR >= b.lo[c])) { seen.add(i); todo.push(i); } }); }
      if (seen.size < L.length) loose.push(`${w.id}: ${L.length - seen.size}`);
    }
    expect(loose).toEqual(["x-k-valdern-s: 1"]); // (el mango delantero, a 9 mm de su soporte: es así en el modelo)
  }, 60000);

  it("los tambores van con el eje paralelo al cañón", () => {
    for (const id of ["x-k-mauler-b", "x-k-volkov-k", "w-aa12"]) { const b = by.get(id)!.partBounds.magazine, d = b.max.map((v, i) => v - b.min[i]); expect(d[0], id).toBeLessThan(d[2] * 0.99 + 0.001); }
  });
});
