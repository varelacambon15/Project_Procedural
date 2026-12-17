// Combos laterales de LEV-12 (base x-lev-12): mide la culata MONTADA de cada combinación (secciones
// perpendiculares al eje X en el mundo) para detectar culatas de varilla (área material muy baja) y
// comprueba el montaje con el ensamblador real.
// Uso: npx vite-node tools/lev12-variantes.ts
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { WeaponGenerator, longGunOk, pieceScale } from "../src/weapons/generator";
import { WeaponAssembler } from "../src/weapons/assembler";
import type { Manifest, WeaponSpec } from "../src/weapons/types";

const root = fileURLToPath(new URL("..", import.meta.url));
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (/^https?:/.test(url)) return realFetch(input as string | URL, init);
  const buf = await readFile(resolve(root, "assets", url.replace(/^\.?\//, "")));
  return new Response(buf, { status: 200, headers: { "content-type": "application/octet-stream" } });
}) as typeof fetch;
const ctx = new Proxy({}, { get: () => () => ({ data: new Uint8ClampedArray(4) }), set: () => true });
(globalThis as unknown as { document: unknown }).document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }),
  createElementNS: () => ({ style: {}, setAttribute: () => {}, addEventListener: () => {} }),
};
(globalThis as unknown as { self: unknown }).self = { ...(globalThis as unknown as object) };

const BASE = "x-lev-12";
const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
const asm = new WeaponAssembler(gen, "./weapons/");
const base = gen.byId.get(BASE);
if (!base) throw new Error(`no existe la base ${BASE}`);
const r4 = (v: number) => +v.toFixed(4);
const r1 = (v: number) => +v.toFixed(1);

// ---------- medición de la culata montada (mundo) ----------
/** Triángulos en coordenadas de mundo de un objeto (geometrías indexadas o no). */
function worldTris(obj: THREE.Object3D): Float32Array {
  obj.updateWorldMatrix(true, true);
  const out: number[] = [];
  const v = new THREE.Vector3();
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!(m as THREE.Mesh).isMesh) return;
    const g = m.geometry as THREE.BufferGeometry;
    const pos = g.attributes.position as THREE.BufferAttribute;
    const idx = g.index;
    const n = idx ? idx.count : pos.count;
    const put = (i: number) => {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      out.push(v.x, v.y, v.z);
    };
    for (let i = 0; i < n; i++) put(idx ? idx.getX(i) : i);
  });
  return new Float32Array(out);
}
/** Área material (mm²) de la sección perpendicular a x: bucles cerrados del corte (shoelace). */
function sectionArea(P: Float32Array, x: number): { area: number; open: boolean } {
  const eps = 1e-9, nt = P.length / 9;
  const key = (y: number, z: number) => `${Math.round(y * 1e6)},${Math.round(z * 1e6)}`;
  const pts = new Map<string, { i: number; p: [number, number] }>();
  const idxOf = (y: number, z: number) => {
    const k = key(y, z);
    if (!pts.has(k)) pts.set(k, { i: pts.size, p: [y, z] });
    return pts.get(k)!.i;
  };
  const segs: [number, number][] = [];
  for (let t = 0; t < nt; t++) {
    const d = [0, 1, 2].map((k) => P[t * 9 + k * 3] - x);
    const hit: [number, number][] = [];
    for (let k = 0; k < 3; k++) {
      const k2 = (k + 1) % 3, a = d[k], b = d[k2];
      const y = P[t * 9 + k * 3 + 1], z = P[t * 9 + k * 3 + 2];
      const y2 = P[t * 9 + k2 * 3 + 1], z2 = P[t * 9 + k2 * 3 + 2];
      if (Math.abs(a) < eps) hit.push([y, z]);
      else if ((a > 0) !== (b > 0) && Math.abs(b) >= eps) {
        const s = a / (a - b);
        hit.push([y + (y2 - y) * s, z + (z2 - z) * s]);
      }
    }
    if (hit.length >= 2) {
      const a = idxOf(hit[0][0], hit[0][1]), b = idxOf(hit[1][0], hit[1][1]);
      if (a !== b) segs.push([a, b]);
    }
  }
  if (!segs.length) return { area: 0, open: true };
  const byIdx = [...pts.values()].sort((a, b) => a.i - b.i);
  const deg = new Int32Array(pts.size), adj = new Map<number, number[]>();
  for (const [a, b] of segs) {
    deg[a]++; deg[b]++;
    if (!adj.has(a)) adj.set(a, []); adj.get(a)!.push(b);
    if (!adj.has(b)) adj.set(b, []); adj.get(b)!.push(a);
  }
  const ekey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  const used = new Set<string>();
  let area = 0, loops = 0, openEdges = 0;
  for (let start = 0; start < pts.size; start++) {
    if (deg[start] !== 2) { if (deg[start] > 0) openEdges++; continue; }
    if ((adj.get(start) ?? []).some((n) => used.has(ekey(start, n)))) continue;
    const loop = [start];
    let cur = start, ok = true;
    for (;;) {
      const cands = (adj.get(cur) ?? []).filter((n) => !used.has(ekey(cur, n)));
      if (!cands.length) { ok = false; break; }
      const nxt = cands[0];
      used.add(ekey(cur, nxt));
      if (nxt === start) break;
      loop.push(nxt); cur = nxt;
      if (loop.length > pts.size + 2) { ok = false; break; }
    }
    if (!ok || loop.length < 3) continue;
    let s = 0;
    for (let k = 0; k < loop.length; k++) {
      const p = byIdx[loop[k]].p, q = byIdx[loop[(k + 1) % loop.length]].p;
      s += p[0] * q[1] - q[0] * p[1];
    }
    area += Math.abs(s) / 2;
    loops++;
  }
  return { area: area * 1e6, open: loops === 0 || openEdges > 0 };
}
/** Secciones en 11 estaciones (5%..95%) del recorrido en X; devuelve min/med/max en mm². */
function stockStats(P: Float32Array): { min: number; med: number; max: number; largo: number; abiertas: number } {
  if (P.length < 9) return { min: 0, med: 0, max: 0, largo: 0, abiertas: 11 };
  let x0 = Infinity, x1 = -Infinity;
  for (let i = 0; i < P.length; i += 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); }
  const areas: number[] = [];
  let abiertas = 0;
  for (let i = 1; i <= 11; i++) {
    const { area, open } = sectionArea(P, x0 + (x1 - x0) * (i / 12));
    areas.push(area);
    if (open) abiertas++;
  }
  const sorted = [...areas].sort((a, b) => a - b);
  return { min: r1(sorted[0]), med: r1(sorted[5]), max: r1(sorted[10]), largo: r4(x1 - x0), abiertas };
}
/** Culata de varilla: sección material muy por debajo de una culata maciza (la de LEV-12: 1.800–5.000 mm²). */
const ROD_MED = 300; // mm² (las culatas legítimas más justas quedan en ≥ 570 mm²)

// ---------- barrido: qué culatas salen con base x-lev-12 ----------
type Hit = { seed: number; w: WeaponSpec; combo: string; stockFrom: string; stockId: string | null };
const hits: Hit[] = [];
const stockSeen = new Map<string, number>(); // fuente de culata -> nº de semillas
const comboCount = new Map<string, number>(); // combo -> nº de semillas
let scanned = 0;
for (let s = 0; s < 12000 && stockSeen.size < 8; s++) {
  let w: WeaponSpec;
  try { w = gen.generate(s, "shotgun"); } catch { continue; }
  scanned = s + 1;
  if (w.layout !== "modular-long" || w.parts[0].from !== BASE) continue;
  const stockPick = w.parts.find((p) => p.role === "stock");
  const stockFrom = stockPick ? stockPick.from : w.tweaks.pstock ? `codigo:pstock` : BASE;
  stockSeen.set(stockFrom, (stockSeen.get(stockFrom) ?? 0) + 1);
  const combo = w.parts.slice(1).map((p) => `${p.role}=${p.from}`).join(" ");
  comboCount.set(combo, (comboCount.get(combo) ?? 0) + 1);
  if (!hits.some((h) => h.combo === combo)) hits.push({ seed: s, w, combo, stockFrom, stockId: stockPick?.from ?? null });
}
console.log(`LEV-12: ${hits.length} combinaciones distintas con base ${BASE} en ${scanned} semillas; fuentes de culata: ${[...stockSeen].map(([k, v]) => `${k} (${v})`).join(", ") || "ninguna"}`);
console.log(`  combos por semilla: ${[...comboCount].sort((a, b) => b[1] - a[1]).map(([k, v]) => `[${k || "(solo base)"}] ${v}`).join("; ")}`);

// ---------- monta una representante por fuente de culata y mide la culata ----------
let rods = 0;
for (const [stockFrom] of stockSeen) {
  const hit = hits.find((h) => h.stockFrom === stockFrom);
  if (!hit) continue;
  try {
    const a = await asm.assemble(hit.w);
    a.group.updateMatrixWorld(true);
    const part = a.parts.find((p) => p.role === "stock");
    if (!part) { console.log(`  culata ${stockFrom}: SIN pieza stock montada`); continue; }
    const st = stockStats(worldTris(part.object));
    const rod = st.med < ROD_MED;
    if (rod) rods++;
    const sv = part.from.id === BASE ? [1, 1, 1] : pieceScale(base, part.from, "stock", hit.w.tweaks);
    console.log(`  culata ${stockFrom}: tris_seccion min=${st.min} med=${st.med} max=${st.max} mm², largo=${st.largo} m, abiertas=${st.abiertas}, escala=${sv.map((v) => +v.toFixed(2)).join("x")} -> ${rod ? "VARILLA" : "ok"} (semilla ${hit.seed})`);
  } catch (e) {
    console.log(`  culata ${stockFrom}: ERROR al montar: ${(e as Error).message}`);
  }
}

// ---------- 3 combinaciones laterales montadas con sus controles ----------
const lateral = hits.filter((h) => h.stockFrom !== BASE && h.stockId);
const order = [...lateral, ...hits.filter((h) => h.combo.trim() && !lateral.includes(h)), ...hits.filter((h) => !h.combo.trim())];
const picked: Hit[] = [];
const seen = new Set<string>();
for (const h of order) {
  if (seen.has(h.combo)) continue;
  seen.add(h.combo);
  picked.push(h);
  if (picked.length === 3) break;
}
if (picked.length < 3) throw new Error(`solo ${picked.length} combinaciones de ${BASE} en ${scanned} semillas`);
let failed = 0;
for (let i = 0; i < picked.length; i++) {
  const { seed, w, combo, stockFrom, stockId } = picked[i];
  const byRole = (role: string) => gen.byId.get(w.parts.find((p) => p.role === role)!.from)!;
  const stock = gen.byId.get(stockId ?? BASE)!, front = byRole("front");
  const sStock = pieceScale(base, stock, "stock", w.tweaks);
  const sFront = pieceScale(base, front, "front", w.tweaks);
  const okGate = longGunOk(base, stock, front, base, w.type, w.tweaks);
  const scaleOk = [...sStock, ...sFront].every((v) => Number.isFinite(v) && v >= 0.7 && v <= 1.4);
  console.log(`\n[${i + 1}] semilla=${seed} ${w.name} (${w.rarity.id})`);
  console.log(`    piezas: ${combo}`);
  console.log(`    tweaks: front=${r4(w.tweaks.front)} stock=${r4(w.tweaks.stock)} stockH=${r4(w.tweaks.stockH)} grip=${r4(w.tweaks.grip)}`);
  console.log(`    escala culata=${sStock.map((v) => +v.toFixed(2)).join("x")} guardamanos=${sFront.map((v) => +v.toFixed(2)).join("x")} longGunOk=${okGate}`);
  try {
    const a = await asm.assemble(w);
    a.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(a.group);
    const size = box.getSize(new THREE.Vector3());
    const errs: string[] = [];
    if (!okGate) errs.push("longGunOk=false");
    if (!scaleOk) errs.push("escala fuera de 0,70–1,40");
    if (![size.x, size.y, size.z, a.length].every(Number.isFinite)) errs.push("medida no finita");
    if (a.length < 0.7 || a.length > 1.4) errs.push(`largo ${r4(a.length)} fuera de 0,7–1,4 m`);
    if (size.y < 0.1 || size.y > 0.4) errs.push(`alto ${r4(size.y)} fuera de 0,1–0,4 m`);
    if (!a.parts.some((p) => p.role === "receiver") || !a.parts.some((p) => p.role === "front") || !a.parts.some((p) => p.role === "stock")) errs.push("faltan piezas montadas");
    const sp = a.parts.find((p) => p.role === "stock");
    const st = sp ? stockStats(worldTris(sp.object)) : { min: 0, med: 0, max: 0, largo: 0, abiertas: 11 };
    const rod = st.med < ROD_MED;
    if (rod) errs.push(`culata de varilla (sección med ${st.med} mm²)`);
    console.log(`    montada: piezas=${a.parts.map((p) => `${p.role}:${p.from.id}`).join(",")} largo=${r4(a.length)} alto=${r4(size.y)} ancho=${r4(size.z)}`);
    console.log(`    culata montada (${stockFrom}): min=${st.min} med=${st.med} max=${st.max} mm², largo=${st.largo} m, abiertas=${st.abiertas} -> ${rod ? "VARILLA" : "ok"}`);
    if (errs.length) { failed++; console.log(`    ERROR: ${errs.join("; ")}`); }
    else console.log(`    OK`);
  } catch (e) {
    failed++;
    console.log(`    ERROR al montar: ${(e as Error).message}`);
  }
}
if (rods) console.error(`\nVARILLAS detectadas en ${rods} fuente(s) de culata con base ${BASE}`);
if (failed || rods) { console.error(`\nFALLO: ${failed} combinaciones con errores, ${rods} fuentes con varilla`); process.exit(1); }
console.log("\nOK: 3 combinaciones laterales de LEV-12 montadas sin errores y sin culatas de varilla");
