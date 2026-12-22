// E31 (22/12): compara las juntas del manifiesto (posición y alto de sección) con la malla real de cada pieza.
// Para cada arma despiezable: sección real del cajón en sus juntas (rear/front) y de cada pieza en su cara
// (stockFace/frontFace), en una franja de ±6 mm. Saca alto, centro y ancho reales frente a los del manifiesto.
// Uso: node node_modules/vite-node/vite-node.mjs tools/capture/secciones.ts -- [--ids a,b] [--out f.json]
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { AssetEntry, Manifest } from "../../src/weapons/types";

(globalThis as unknown as { self: unknown }).self = { ...(globalThis as object) };
const RAIZ = process.cwd();
const argv = process.argv.slice(2);
const arg = (k: string, d: string) => { const i = argv.indexOf("--" + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d; };
const man = JSON.parse(readFileSync(resolve(RAIZ, "assets/weapons/manifest.json"), "utf8")) as Manifest;
const IDS = arg("ids", "");
const OUT = arg("out", "");
const loader = new GLTFLoader();

function roleOf(o: THREE.Object3D): string | null {
  for (let n: THREE.Object3D | null = o; n; n = n.parent) {
    if (typeof n.userData.role === "string") return n.userData.role;
    const m = /^(body|slide|frame|barrel|magazine|scope|muzzle)/.exec(n.name); if (m) return m[1];
  }
  return null;
}

export async function loadRoles(e: AssetEntry): Promise<Map<string, Float32Array>> {
  const buf = readFileSync(resolve(RAIZ, "assets/weapons", e.file));
  let ab: ArrayBuffer = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  if (new Uint32Array(ab, 0, 1)[0] !== 0x46546c67) throw new Error("no glb " + e.file);
  const g = await loader.parseAsync(ab, "");
  g.scene.updateMatrixWorld(true);
  const out = new Map<string, number[]>(); const v = new THREE.Vector3();
  g.scene.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    const r = roleOf(m); if (!r) return;
    const pos = m.geometry.attributes.position; const l = out.get(r) ?? []; out.set(r, l);
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); l.push(v.x, v.y, v.z); }
  });
  return new Map([...out].map(([k, l]) => [k, new Float32Array(l)]));
}
export function section(P: Float32Array | undefined, x0: number, x1: number) {
  if (!P) return null;
  let lo = Infinity, hi = -Infinity, zl = Infinity, zh = -Infinity, n = 0;
  for (let q = 0; q < P.length; q += 3) if (P[q] >= x0 && P[q] <= x1) { n++; lo = Math.min(lo, P[q + 1]); hi = Math.max(hi, P[q + 1]); zl = Math.min(zl, P[q + 2]); zh = Math.max(zh, P[q + 2]); }
  return n ? { lo, hi, h: hi - lo, w: zh - zl, n } : null;
}

async function main() {
  const rows: unknown[] = [];
  for (const e of man.weapons) {
    if (!e.joints || (IDS && !IDS.split(",").includes(e.id))) continue;
    let roles: Map<string, Float32Array>;
    try { roles = await loadRoles(e); } catch (err) { console.log(e.id, "error", (err as Error).message); continue; }
    const J = e.joints; const S = 0.006;
    const f = (x: number) => (x * 1000).toFixed(0);
    const line: string[] = [];
    const rec: Record<string, unknown> = { id: e.id };
    for (const [jn, role, side] of [["rear", "receiver", 1], ["front", "receiver", -1], ["stockFace", "stock", -1], ["frontFace", "front", 1]] as const) {
      const j = J[jn]; if (!j) continue;
      // lado de la junta que es la pieza: el cajón queda hacia dentro (+x en rear, -x en front); la pieza hacia fuera
      const x = j.pos[0];
      const s = side > 0 ? section(roles.get(role), x, x + S) : section(roles.get(role), x - S, x);
      rec[jn] = s ? { y: j.pos[1], size: j.size?.[0], lo: s.lo, hi: s.hi, w: s.w } : null;
      line.push(`${jn}: man ${f(j.size?.[0] ?? 0)}@${f(j.pos[1])} real ${s ? `${f(s.h)} [${f(s.lo)},${f(s.hi)}] w${f(s.w)}` : "—"}`);
    }
    rows.push(rec);
    console.log(e.id.padEnd(26), line.join(" | "));
  }
  if (OUT) writeFileSync(OUT, JSON.stringify(rows, null, 1));
}
await main();
process.exit(0);
