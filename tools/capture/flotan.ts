// Piezas que flotan: voxeliza la superficie de cada arma montada (celdas de 1,5 mm) y busca islas que no tocan el resto.
// Uso: node node_modules/vite-node/vite-node.mjs tools/capture/flotan.ts -- [--n 30] [--desde 1] [--tipos rifle,smg] [--armas rifle:2,…]
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import * as THREE from "three";
import { WeaponGenerator } from "../../src/weapons/generator";
import { WeaponAssembler, type AssembledWeapon } from "../../src/weapons/assembler";
import type { Manifest, WeaponSpec } from "../../src/weapons/types";

const grad = { addColorStop: () => {} };
const ctx = new Proxy({}, { get: (_t, k) => (k === "createRadialGradient" || k === "createLinearGradient" ? () => grad : () => ({ data: new Uint8ClampedArray(4) })), set: () => true });
(globalThis as unknown as { document: unknown }).document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }),
  createElementNS: () => ({ style: {}, setAttribute: () => {}, addEventListener: () => {} }),
};
(globalThis as unknown as { self: unknown }).self = { ...(globalThis as object) };
const RAIZ = process.cwd();
globalThis.fetch = (async (input: RequestInfo | URL) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const buf = await readFile(resolve(RAIZ, "assets", url.replace(/^\.?\//, "")));
  return new Response(buf, { status: 200 });
}) as typeof fetch;

const gen = new WeaponGenerator(JSON.parse(readFileSync(resolve(RAIZ, "assets/weapons/manifest.json"), "utf8")) as Manifest);
const asm = new WeaponAssembler(gen, "./weapons/");
const arg = (k: string, d: string) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const N = +arg("n", "30"), D = +arg("desde", "1"), C = 0.0015, tipos = arg("tipos", "rifle,smg,shotgun,sniper,lmg,bullpup,pistol,revolver").split(",");
const lista = arg("armas", "") ? arg("armas", "").split(",").map((a) => a.split(":")) : tipos.flatMap((t) => Array.from({ length: N }, (_, i) => [t, String(D + i)]));
const cuenta = new Map<string, number>(); let malas = 0;
for (const [t, s] of lista) {
  let spec: WeaponSpec, w: AssembledWeapon; try { spec = gen.generate(+s, t as never); w = await asm.assemble(spec); } catch (e) { console.log(t, s, "error", (e as Error).message); continue; }
  w.group.updateMatrixWorld(true); const vox = new Map<number, number>(), B = new THREE.Box3().setFromObject(w.group), key = (x: number, y: number, z: number) => Math.floor((x - B.min.x) / C + 2) + Math.floor((y - B.min.y) / C + 2) * 2048 + Math.floor((z - B.min.z) / C + 2) * 2048 * 1024;
  const nombres: string[] = [], v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], q = new THREE.Vector3();
  for (const p of w.parts) p.object.traverseVisible((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const mat = ([] as THREE.Material[]).concat(m.material)[0]; if (mat && (mat.visible === false || (mat as THREE.MeshBasicMaterial).isMeshBasicMaterial)) return; const id = nombres.push(`${p.role}/${p.from.id}/${m.name || m.parent?.name || "?"}`) - 1, P = m.geometry.attributes.position as THREE.BufferAttribute, ix = m.geometry.index, n = ix ? ix.count : P.count;
    for (let i = 0; i < n; i += 3) { for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(P, ix ? ix.getX(i + k) : i + k).applyMatrix4(m.matrixWorld); const L = Math.max(v[0].distanceTo(v[1]), v[1].distanceTo(v[2]), v[2].distanceTo(v[0])), h = Math.max(1, Math.ceil(L / (C * 0.8))); for (let a = 0; a <= h; a++) for (let b = 0; b <= h - a; b++) { q.copy(v[0]).multiplyScalar(1 - (a + b) / h).addScaledVector(v[1], a / h).addScaledVector(v[2], b / h); const k = key(q.x, q.y, q.z); if (!vox.has(k)) vox.set(k, id); } } });
  const vist = new Set<number>(), islas: { n: number; ids: Set<number>; lo: number[]; hi: number[] }[] = [];
  for (const k0 of vox.keys()) { if (vist.has(k0)) continue; const pila = [k0]; vist.add(k0); const I = { n: 0, ids: new Set<number>(), lo: [1e9, 1e9, 1e9], hi: [-1, -1, -1] }; while (pila.length) { const k = pila.pop()!; I.n++; I.ids.add(vox.get(k)!); const c = [k % 2048, Math.floor(k / 2048) % 1024, Math.floor(k / 2048 / 1024)]; for (let a = 0; a < 3; a++) { I.lo[a] = Math.min(I.lo[a], c[a]); I.hi[a] = Math.max(I.hi[a], c[a]); } for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) { const j = k + x + y * 2048 + z * 2048 * 1024; if (vox.has(j) && !vist.has(j)) { vist.add(j); pila.push(j); } } } islas.push(I); }
  islas.sort((a, b) => b.n - a.n); const sueltas = islas.slice(1).filter((i) => Math.max(...i.hi.map((h, a) => h - i.lo[a])) * C > 0.006 && i.n > 12); if (!sueltas.length) continue; malas++;
  // (las que quedan encerradas dentro de la caja de una pieza no se ven: se listan igual, con su tamaño)
  console.log(`${t}:${s} ${spec.name}: ` + sueltas.slice(0, 5).map((i) => { const n = [...i.ids].map((x) => nombres[x]); for (const x of new Set(n.map((y) => y.split("/").slice(0, 2).join("/")))) cuenta.set(x, (cuenta.get(x) ?? 0) + 1); return `${n.slice(0, 2).join("+")} ${i.hi.map((h, a) => Math.round((h - i.lo[a] + 1) * C * 1000)).join("x")}mm@${i.lo.map((l, a) => Math.round((((l + i.hi[a]) / 2 - 2) * C + [B.min.x, B.min.y, B.min.z][a]) * 1000)).join(",")}`; }).join(" | "));
}
console.log(`\n${malas} de ${lista.length} con piezas sueltas`); console.log([...cuenta].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, n]) => `${n} ${k}`).join("\n"));
