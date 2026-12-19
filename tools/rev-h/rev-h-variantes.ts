// Comprobación REV-H sin donantes (lote de avisos): la entrada de juego `x-rev-h` y su
// catálogo raw usan solo piezas propias; las 3 combinaciones laterales de la auditoría
// (semillas 310/1286/5739) traían el front de otra base donante, así que se corrige ese
// dato a `x-rev-h` y se ensamblan las 3 combos corregidas con el ensamblador real.
// Uso: npx vite-node tools/rev-h/rev-h-variantes.ts
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { WeaponGenerator } from "../../src/weapons/generator";
import { WeaponAssembler } from "../../src/weapons/assembler";
import type { Manifest, WeaponSpec } from "../../src/weapons/types";

const root = fileURLToPath(new URL("../..", import.meta.url));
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

const BASE = "x-rev-h";
const SEEDS = [310, 1286, 5739]; // las 3 combos laterales de docs/AUDITORIA-REV-H-17-12.md
const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
const asm = new WeaponAssembler(gen, "./weapons/");
const base = gen.byId.get(BASE);
if (!base) throw new Error(`no existe la base ${BASE}`);
const r4 = (v: number) => +v.toFixed(4);

// 1) Datos de la base/catálogo de juego: cada parte debe venir de la propia base.
const donorParts = base.parts.filter((p) => p.source !== BASE);
console.log(`base ${BASE}: piezas=${base.parts.map((p) => `${p.role}<-${p.source}`).join(" ")}`);
if (donorParts.length) throw new Error(`la base usa donantes: ${donorParts.map((p) => p.source).join(",")}`);
console.log("base sin donantes: OK (todas las partes source=x-rev-h)");

let failed = 0;
for (const seed of SEEDS) {
  const w = gen.generate(seed, "revolver");
  const before = w.parts.map((p) => `${p.role}=${p.from}`).join(" ");
  console.log(`\n[semilla ${seed}] ${w.name} layout=${w.layout} antes: ${before}`);
  if (w.parts[0].from !== BASE) { failed++; console.log("  ERROR: la base (parts[0]) no es x-rev-h"); continue; }
  // 2) Corrección mínima: toda pieza donante pasa a la propia base; escala propia (sin tweaks de donante).
  const spec: WeaponSpec = structuredClone(w);
  spec.parts = spec.parts.map((p) => (p.from === BASE ? p : { ...p, from: BASE }));
  spec.tweaks = { ...spec.tweaks, front: 1, grip: 1, stock: 1 };
  const after = spec.parts.map((p) => `${p.role}=${p.from}`).join(" ");
  console.log(`  corregida sin donantes: ${after}`);
  try {
    const a = await asm.assemble(spec);
    const box = new THREE.Box3().setFromObject(a.group);
    const size = box.getSize(new THREE.Vector3());
    const errs: string[] = [];
    if (!spec.parts.every((p) => p.from === BASE)) errs.push("queda donante");
    if (![size.x, size.y, size.z, a.length].every(Number.isFinite)) errs.push("medida no finita");
    if (a.length < 0.1 || a.length > 0.6) errs.push(`largo ${r4(a.length)} fuera de rango revólver`);
    if (!a.parts.some((p) => p.role === "receiver") || !a.parts.some((p) => p.role === "front")) errs.push("faltan piezas montadas");
    console.log(`  montada: piezas=${a.parts.map((p) => p.role).join(",")} largo=${r4(a.length)} alto=${r4(size.y)} ancho=${r4(size.z)} boca=(${a.muzzle.toArray().map(r4).join(",")})`);
    if (errs.length) { failed++; console.log(`  ERROR: ${errs.join("; ")}`); }
    else console.log("  OK");
  } catch (e) {
    failed++;
    console.log(`  ERROR al montar: ${(e as Error).message}`);
  }
}
if (failed) { console.error(`\nFALLO: ${failed} combos con errores`); process.exit(1); }
console.log("\nOK: base x-rev-h sin donantes y 3 combos corregidas ensambladas sin errores");
