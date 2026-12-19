// Verifica que el generador crea 3 combinaciones laterales distintas tomando RB-454 (x-p2-rb-454) como base:
// sin excepciones, deterministas, con piezas/accesorios existentes, estadísticas finitas y envolvente/escala razonables.
// Uso: npx vite-node tools/verify-rb454-variants.ts [maxSemillas=40000] [nCombinaciones=3]
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WeaponGenerator, pieceScale, partAllowed } from "../src/weapons/generator";
import type { Manifest, WeaponSpec } from "../src/weapons/types";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(path.join(ROOT, "assets/weapons/manifest.json"), "utf8")) as Manifest;
const gen = new WeaponGenerator(manifest);
const MAX_SEEDS = Number(process.argv[2] ?? 40000);
const WANT = Number(process.argv[3] ?? 3);
const BASE = "x-p2-rb-454";
const baseEntry = gen.byId.get(BASE);
if (!baseEntry) throw new Error(`No existe la base ${BASE} en el manifest`);

type Cand = { w: WeaponSpec; lateralKey: string; comboKey: string };
const lateral = (w: WeaponSpec) =>
  w.parts.map((p) => `${p.role}:${p.from}`).join("|") + "::" + (w.optic ?? "-") + "::" + (w.muzzle ?? "-");
const combo = (w: WeaponSpec) => lateral(w) + "::" + w.rarity.id + "::" + w.layout;

const seen = new Set<string>();
const picked: Cand[] = [];
const seenCombos = new Set<string>();
let found = 0;
let threw = 0;
const scanErrors: string[] = [];
for (let seed = 0; seed < MAX_SEEDS && picked.length < WANT; seed++) {
  let w: WeaponSpec;
  try {
    w = gen.generate(seed, "revolver");
  } catch (e) {
    threw++;
    if (scanErrors.length < 5) scanErrors.push(`seed ${seed}: ${(e as Error).message}`);
    continue;
  }
  const baseId = w.lineage?.base ?? w.parts[0]?.from;
  if (w.parts[0]?.from !== BASE || baseId !== BASE) continue;
  found++;
  const ck = combo(w);
  if (seenCombos.has(ck)) continue;
  seenCombos.add(ck);
  const lk = lateral(w);
  if (seen.has(lk)) continue;
  seen.add(lk);
  picked.push({ w, lateralKey: lk, comboKey: ck });
}
if (threw) throw new Error(`El generador lanzó ${threw} errores: ${scanErrors.join("; ")}`);
if (picked.length < WANT) throw new Error(`Solo ${picked.length} combinaciones distintas de ${BASE} en ${MAX_SEEDS} semillas (se esperaban ${WANT})`);

const finite = (o: object) => Object.values(o).every((v) => typeof v === "number" && Number.isFinite(v));
const n3 = (v: number) => +v.toFixed(3);
const out = picked.map(({ w }, i) => {
  const errors: string[] = [];
  const w2 = gen.generate(w.seed, "revolver");
  if (JSON.stringify(w) !== JSON.stringify(w2)) errors.push("no determinista");
  for (const p of w.parts) if (!gen.byId.has(p.from) && !gen.kit.byId.has(p.from)) errors.push(`pieza inexistente ${p.role}:${p.from}`);
  for (const p of w.parts.slice(1)) if (!partAllowed(p.from, p.role)) errors.push(`pieza no permitida ${p.role}:${p.from}`);
  if (!finite(w.stats)) errors.push("stats no finitas");
  if (!w.lineage || !Number.isFinite(w.lineage.similarity)) errors.push("linaje/similitud ausente");
  const simp = w.parts.find((p) => p.role === "receiver")?.from;
  if (simp !== BASE) errors.push(`cuerpo/base cambiado: ${simp}`);

  // Envolvente de la silueta montada: columnas [x, yLow, yHigh] en metros -> mm.
  const spans = gen.silhouette(w.layout, w.parts, w.tweaks, w.barrelLength) as [number, number, number][];
  const cols = spans.filter((s) => s.every(Number.isFinite));
  if (!cols.length) errors.push("silueta vacía");
  const xs = cols.flatMap((s) => [s[0]]);
  const bots = cols.flatMap((s) => [s[1]]);
  const tops = cols.flatMap((s) => [s[2]]);
  const lengthMm = cols.length ? (Math.max(...xs) - Math.min(...xs)) * 1000 : NaN;
  const heightMm = cols.length ? (Math.max(...tops) - Math.min(...bots)) * 1000 : NaN;
  const env = { length_mm: n3(lengthMm), height_mm: n3(heightMm), ratio: n3(lengthMm / heightMm) };
  if (!(lengthMm >= 200 && lengthMm <= 380)) errors.push(`largo fuera de rango: ${env.length_mm}`);
  if (!(heightMm >= 100 && heightMm <= 205)) errors.push(`alto fuera de rango: ${env.height_mm}`);
  if (!(env.ratio >= 1.2 && env.ratio <= 2.8)) errors.push(`proporción fuera de rango: ${env.ratio}`);

  // Escala de las piezas prestadas: pieceScale no debe deformar (mismos límites que la puerta de calidad).
  const scales: Record<string, number[]> = {};
  for (const role of ["front", "grip", "stock"] as const) {
    const p = w.parts.find((x) => x.role === role);
    if (!p) continue;
    const donor = gen.byId.get(p.from);
    if (!donor) { errors.push(`donante inexistente ${role}:${p.from}`); continue; }
    const sv = pieceScale(baseEntry!, donor, role, w.tweaks);
    scales[role] = sv.map(n3);
    if (sv.some((v) => !Number.isFinite(v) || v < 0.68 || v > 1.42)) errors.push(`escala ${role} fuera de rango: ${sv.map(n3).join(",")}`);
    if (p.from !== BASE) {
      // Piezas ajenas: el largo de la pieza no debe dispararse respecto a la base (máx. ~1,6x).
      const lb = baseEntry!.partBounds?.[role], ld = donor.partBounds?.[role];
      if (lb && ld) {
        const rl = (ld.max[0] - ld.min[0]) / Math.max(1e-6, lb.max[0] - lb.min[0]);
        scales[role].push(n3(rl));
        if (!(rl >= 0.55 && rl <= 1.6)) errors.push(`largo de ${p.from}:${role} ${n3(rl)}x respecto a la base`);
      }
    }
  }
  if (errors.length) throw new Error(`Combinación ${i + 1} (semilla ${w.seed}) inválida: ${errors.join("; ")}`);
  const rand = (v: number) => +v.toFixed(3);
  return {
    seed: w.seed,
    name: w.name,
    rarity: w.rarity.id,
    layout: w.layout,
    parts: w.parts,
    optic: w.optic,
    muzzle: w.muzzle,
    archetype: w.archetype,
    fireMode: w.fireMode,
    tweaks: { front: rand(w.tweaks.front), body: rand(w.tweaks.body), grip: rand(w.tweaks.grip), rail: w.tweaks.rail ?? null },
    stats: w.stats,
    similarity: +w.lineage!.similarity.toFixed(3),
    lineage: { base: w.lineage!.base, swaps: w.lineage!.swaps, changes: w.lineage!.changes },
    envelope: env,
    pieceScales: scales,
    lateralDifferent: i === 0 ? true : picked[i].lateralKey !== picked[i - 1].lateralKey,
  };
});

console.log(
  JSON.stringify(
    {
      base: BASE,
      scannedSeeds: MAX_SEEDS,
      foundRb454: found,
      distinctLateralCombos: out.length,
      allDifferent: new Set(out.map((x) => x.parts.map((p: { role: string; from: string }) => `${p.role}:${p.from}`).join("|") + "::" + (x.optic ?? "-") + "::" + (x.muzzle ?? "-"))).size === out.length,
      variants: out,
    },
    null,
    2,
  ),
);
