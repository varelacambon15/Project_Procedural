// Genera 3 combinaciones laterales distintas de x-shotgun-1 (base kit39 con piezas de su misma familia) y las monta
// con el ensamblador real para comprobar que no dan errores y que la escala es razonable.
// Uso: npx vite-node tools/shotgun1-variantes.ts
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
  if (/^https?:/.test(url)) return realFetch(input as RequestInfo, init);
  const buf = await readFile(resolve(root, "assets", url.replace(/^\.?\//, "")));
  return new Response(buf, { status: 200, headers: { "content-type": "application/octet-stream" } });
}) as typeof fetch;
const ctx = new Proxy({}, { get: () => () => ({ data: new Uint8ClampedArray(4) }), set: () => true });
(globalThis as unknown as { document: unknown }).document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }),
  createElementNS: () => ({ style: {}, setAttribute: () => {}, addEventListener: () => {} }),
};
(globalThis as unknown as { self: unknown }).self = { ...(globalThis as unknown as object) };

const BASE = "x-shotgun-1";
const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
const asm = new WeaponAssembler(gen, "./weapons/");
const base = gen.byId.get(BASE);
if (!base) throw new Error(`no existe la base ${BASE}`);
const r4 = (v: number) => +v.toFixed(4);

const picked: { seed: number; w: WeaponSpec; combo: string }[] = [];
const seen = new Set<string>();
let scanned = 0;
for (let s = 0; s < 6000 && picked.length < 3; s++) {
  let w: WeaponSpec;
  try { w = gen.generate(s, "shotgun"); } catch { continue; }
  scanned = s + 1;
  if (w.layout !== "modular-long" || w.parts[0].from !== BASE) continue;
  // combinación "lateral": piezas (culata/guardamanos/cargador) distintas de la base; el rol grip lo añade siempre
  // el generador (generator.ts L536) así que no se pide ausencia, solo que pase la puerta real longGunOk
  const combo = w.parts.slice(1).map((p) => `${p.role}=${p.from}`).join(" ");
  if (seen.has(combo)) continue;
  seen.add(combo);
  picked.push({ seed: s, w, combo });
}
if (picked.length < 3) throw new Error(`solo ${picked.length} combinaciones laterales de ${BASE} en ${scanned} semillas`);
console.log(`x-shotgun-1: ${picked.length} combinaciones laterales distintas (semillas escaneadas: ${scanned})`);

let failed = 0;
for (let i = 0; i < picked.length; i++) {
  const { seed, w, combo } = picked[i];
  const byRole = (role: string) => gen.byId.get(w.parts.find((p) => p.role === role)!.from)!;
  const stock = byRole("stock"), front = byRole("front"), grip = byRole("grip");
  const sStock = pieceScale(base, stock, "stock", w.tweaks);
  const sFront = pieceScale(base, front, "front", w.tweaks);
  const okGate = longGunOk(base, stock, front, grip, w.type, w.tweaks); // (la pieza real de empuñadura, como el generador)
  const scaleOk = [...sStock, ...sFront].every((v) => Number.isFinite(v) && v > 0); // (degeneradas=0; lo demás lo decide longGunOk)
  console.log(`\n[${i + 1}] semilla=${seed} ${w.name} (${w.rarity.id})`);
  console.log(`    piezas: ${combo}`);
  console.log(`    tweaks: front=${r4(w.tweaks.front)} stock=${r4(w.tweaks.stock)} stockH=${r4(w.tweaks.stockH)} grip=${r4(w.tweaks.grip)}`);
  console.log(`    escala culata=${sStock.map((v) => +v.toFixed(2)).join("x")} guardamanos=${sFront.map((v) => +v.toFixed(2)).join("x")} longGunOk=${okGate} empuñadura=${w.parts.find((p) => p.role === "grip")!.from}`);
  try {
    const a = await asm.assemble(w);
    const box = new THREE.Box3().setFromObject(a.group);
    const size = box.getSize(new THREE.Vector3());
    const errs: string[] = [];
    if (!okGate) errs.push("longGunOk=false");
    if (!scaleOk) errs.push("escala no finita o degenerada");
    if (![size.x, size.y, size.z, a.length].every(Number.isFinite)) errs.push("medida no finita");
    if (a.length < 0.7 || a.length > 1.4) errs.push(`largo ${r4(a.length)} fuera de 0,7–1,4 m`);
    if (size.y < 0.1 || size.y > 0.4) errs.push(`alto ${r4(size.y)} fuera de 0,1–0,4 m`);
    if (!a.parts.some((p) => p.role === "receiver") || !a.parts.some((p) => p.role === "front") || !a.parts.some((p) => p.role === "stock")) errs.push("faltan piezas montadas");
    console.log(`    montada: piezas=${a.parts.map((p) => p.role).join(",")} largo=${r4(a.length)} alto=${r4(size.y)} ancho=${r4(size.z)} apoyo=${a.handles.supportPiece} boca=(${a.muzzle.toArray().map(r4).join(",")})`);
    if (errs.length) { failed++; console.log(`    ERROR: ${errs.join("; ")}`); }
    else console.log("    OK");
  } catch (e) {
    failed++;
    console.log(`    ERROR al montar: ${(e as Error).message}`);
  }
}
if (failed) { console.error(`\nFALLO: ${failed} combinaciones con errores`); process.exit(1); }
console.log("\nOK: 3 combinaciones laterales de x-shotgun-1 generadas y montadas sin errores");
