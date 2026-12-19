// Verifica que el generador crea combinaciones laterales distintas de MAULER-B (x-k-mauler-b) sin errores
// y con escala razonable. Uso: node_modules/.bin/vite-node tools/mauler-b/check-generator.ts [semillas=4000]
import { readFileSync } from "node:fs";
import { WeaponGenerator, pieceScale } from "../../src/weapons/generator";
import type { AssetEntry, Manifest, PartRole, Tweaks, WeaponSpec } from "../../src/weapons/types";

const manifest: Manifest = JSON.parse(readFileSync(new URL("../../assets/weapons/manifest.json", import.meta.url), "utf8"));
const gen = new WeaponGenerator(manifest);
const BASE = "x-k-mauler-b";
const N = Number(process.argv[2] ?? 4000);
const base = gen.byId.get(BASE);
if (!base) throw new Error(`no existe ${BASE} en el manifest`);

type Box = { mn: [number, number, number]; mx: [number, number, number] };
function placedBox(pb: { min: number[]; max: number[] }, face: number[], at: number[], sv: number[]): Box {
  const mn: [number, number, number] = [0, 0, 0], mx: [number, number, number] = [0, 0, 0];
  for (let d = 0; d < 3; d++) {
    const q0 = (at[d] ?? 0) + (pb.min[d] - face[d]) * sv[d];
    const q1 = (at[d] ?? 0) + (pb.max[d] - face[d]) * sv[d];
    mn[d] = Math.min(q0, q1); mx[d] = Math.max(q0, q1);
  }
  return { mn, mx };
}
function assembledBounds(w: WeaponSpec) {
  const recv = gen.byId.get(BASE)!;
  const mn: [number, number, number] = [Infinity, Infinity, Infinity], mx: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  const add = (b: { min: number[]; max: number[] }) => { for (let d = 0; d < 3; d++) { mn[d] = Math.min(mn[d], b.min[d]); mx[d] = Math.max(mx[d], b.max[d]); } };
  add(recv.partBounds!.receiver);
  const roles: ("stock" | "front" | "grip")[] = ["stock", "front", "grip"];
  for (const role of roles) {
    const pick = w.parts.find((p) => p.role === role);
    const donor: AssetEntry | undefined = pick ? gen.byId.get(pick.from) : undefined;
    if (!donor?.joints || !donor.partBounds?.[role]) continue;
    const at = role === "stock" ? recv.joints!.rear.pos : role === "front" ? recv.joints!.front.pos : recv.joints!.grip.pos;
    const face = role === "stock" ? donor.joints.stockFace.pos : role === "front" ? donor.joints.frontFace.pos : donor.joints.gripFace.pos;
    const sv = pieceScale(recv, donor, role, (w.tweaks ?? {}) as Tweaks);
    const b = placedBox(donor.partBounds[role], face, at, sv); add({ min: b.mn, max: b.mx });
  }
  const magPick = w.parts.find((p) => p.role === "magazine");
  const mag: AssetEntry | undefined = magPick ? gen.byId.get(magPick.from) : undefined;
  if (mag?.partBounds?.magazine && w.parts[0].from === BASE) add(mag.partBounds.magazine);
  return { L: mx[0] - mn[0], H: mx[1] - mn[1], T: mx[2] - mn[2] };
}

let errors = 0, found = 0;
const errSamples: string[] = [];
const combos = new Map<string, { seed: number; w: WeaponSpec; L: number; H: number; T: number; lateral: string }>();
const badScale: string[] = [];
for (let s = 0; s < N; s++) {
  let w: WeaponSpec;
  try { w = gen.generate(s, "bullpup"); }
  catch (e) { errors++; if (errSamples.length < 5) errSamples.push(`seed ${s}: ${(e as Error).message}`); continue; }
  if (w.parts[0].from !== BASE) continue;
  found++;
  for (const p of w.parts) if (!gen.byId.has(p.from) && !gen.kit.byId.has(p.from)) errSamples.push(`seed ${s}: pieza inexistente ${p.from}`);
  for (const [k, v] of Object.entries(w.stats)) if (!Number.isFinite(v)) badScale.push(`seed ${s}: stat ${k} no finito`);
  const b = assembledBounds(w);
  if (!(b.L > 0.55 && b.L < 0.9 && b.H > 0.1 && b.H < 0.32 && b.T > 0.02 && b.T < 0.1)) badScale.push(`seed ${s}: bounds L ${b.L.toFixed(3)} H ${b.H.toFixed(3)} T ${b.T.toFixed(3)}`);
  const lateral = ["stock", "front", "grip"].map((r) => `${r}:${w.parts.find((p) => p.role === r)?.from ?? "-"}`).join(" | ");
  const sig = w.parts.map((p) => `${p.role}:${p.from}`).join(" | ");
  if (!combos.has(sig)) combos.set(sig, { seed: s, w, L: b.L, H: b.H, T: b.T, lateral });
}

// 3 combinaciones con piezas laterales (culata/guardamanos/empuñadura) distintas entre sí; si no hay 3 con pieza ajena, valen también las propias
const ownLateral = `stock:${BASE} | front:${BASE} | grip:${BASE}`;
const all = [...combos.values()];
const distinctLateral = all.filter((c) => c.lateral !== ownLateral);
const chosen = (distinctLateral.length >= 3 ? distinctLateral : [...distinctLateral, ...all.filter((c) => c.lateral === ownLateral)]).slice(0, 3);

console.log(`MAULER-B (${BASE}): semillas ${N}, generadas con esta base ${found}, combinaciones únicas ${combos.size}, con piezas laterales cambiadas ${distinctLateral.length}, errores ${errors}, avisos de escala ${badScale.length}`);
for (const e of errSamples) console.log("  ERR", e);
for (const e of badScale.slice(0, 5)) console.log("  ESCALA", e);
for (const c of chosen) {
  console.log(`  semilla ${c.seed}: ${c.w.name} [${c.w.rarity.id}] ${c.w.layout} | ${c.lateral} | mag:${c.w.parts.find((p) => p.role === "magazine")?.from ?? "-"} | L ${c.L.toFixed(3)} H ${c.H.toFixed(3)} T ${c.T.toFixed(3)} | tweaks stock ${c.w.tweaks.stock?.toFixed(2)} front ${c.w.tweaks.front?.toFixed(2)} grip ${c.w.tweaks.grip?.toFixed(2)}`);
}
if (errors || badScale.length) throw new Error("el generador devolvió errores o escalas fuera de rango");
if (chosen.length < 3) throw new Error(`solo ${chosen.length} combinaciones laterales distintas de ${BASE}`);
