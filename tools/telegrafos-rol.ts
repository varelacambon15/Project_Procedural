// Telégrafo de rol: roleTelegraph (squadai.ts:223) → Squad (squad.ts:141) → Waves (waves.ts:476) → Dummy (dummies.ts).\n// Emisión y repliegue en puro ejecutados (Squad.tick, eliteDownAlert); consumo en Dummy ejecutado con cortesdom;\n// el relay de Waves se cita por parseo. Uso: npx vite-node tools/telegrafos-rol.ts [semillas=2000] [desde=1]
import "../tests/cortesdom";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { Squad, type SquadMember } from "../src/game/squad";
import { TELEGRAPH_SECONDS, eliteDownAlert, roleTelegraph, type Tactic } from "../src/game/squadai";
import { Dummy, KINDS } from "../src/game/dummies";
import { rng } from "../src/game/raidgen";

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
type Cat = "emision" | "consumo" | "ejecucion" | "cue" | "repliegue";
const cats: Cat[] = ["emision", "consumo", "ejecucion", "cue", "repliegue"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 6 && ej[c]!.push(s); } };

const srcSquad = readFileSync("src/game/squad.ts", "utf8");
const srcWaves = readFileSync("src/game/waves.ts", "utf8");
const srcDummies = readFileSync("src/game/dummies.ts", "utf8");
const TACTICS: Tactic[] = ["press", "flank", "cover", "snipe", "shield", "heal", "support"];
const poseToCue = new Map<string, string>();
for (const t of TACTICS) { const tg = roleTelegraph(t); if (t !== "cover") poseToCue.set(tg.pose, tg.cue); }

// --- Consumo citado: emisor (pose+wind), relay (waves) y aplicación (dummies) presentes ---
{
  mark("consumo", "squad.ts:141 no emite pose/wind (solo .cue)", !/pose:\s*tg\.pose/.test(srcSquad) || !/wind:\s*tg\.wind/.test(srcSquad));
  mark("consumo", "Callout (squad.ts:20) sin campos wind/pose", !/interface Callout \{[^}]*wind\?/.test(srcSquad) || !/interface Callout \{[^}]*pose\?/.test(srcSquad));
  mark("consumo", "waves.ts:476 no releva pose/wind al Dummy", !/\.telegraph\(c\.pose,\s*c\.wind\)/.test(srcWaves));
  mark("consumo", "dummies.ts sin método telegraph(pose, wind)", !/telegraph\(pose: string, wind: number\)/.test(srcDummies));
  mark("consumo", "dummies.ts no descuenta el wind (telegraphT -= dt o Math.max)", !/telegraphT/.test(srcDummies));
  mark("consumo", "dummies.ts no aplica offsets de pose (ROLE_TELEGRAPH_POSE)", !/ROLE_TELEGRAPH_POSE/.test(srcDummies));
}
// --- Ejecución en Dummy: pose aplicada durante el wind y retirada al expirar ---
{
  const cam = new THREE.PerspectiveCamera();
  const overlay = () => (document as unknown as { createElement: (t: string) => HTMLElement }).createElement("div");
  for (const t of TACTICS) {
    const tg = roleTelegraph(t);
    const d = new Dummy({ ...KINDS.gunner }, `tg-${t}`, new THREE.Vector3(), overlay(), () => {});
    for (let i = 0; i < 3; i++) d.update(0.1, cam, 800, 600);
    const base = { ...(d as unknown as { pose: { lean: number; dip: number; roll: number } }).pose };
    const has = typeof (d as unknown as { telegraph?: unknown }).telegraph === "function";
    mark("ejecucion", `${t}: Dummy sin telegraph()`, !has);
    if (!has) continue;
    (d as unknown as { telegraph: (p: string, w: number) => void }).telegraph(tg.pose, tg.wind);
    d.update(0.1, cam, 800, 600);
    const mid = (d as unknown as { pose: { lean: number; dip: number; roll: number } }).pose;
    const left = (d as unknown as { telegraphT: number }).telegraphT;
    mark("ejecucion", `${t}: wind no respetado (left=${left})`, !(left > 0 && left < tg.wind));
    mark("ejecucion", `${t}: pose ${tg.pose} no aplicada (base=${JSON.stringify(base)} mid=${JSON.stringify(mid)})`,
      mid.lean === base.lean && mid.dip === base.dip && mid.roll === base.roll);
    for (let i = 0; i < 12; i++) d.update(0.1, cam, 800, 600);
    const end = (d as unknown as { pose: { lean: number; dip: number; roll: number } }).pose;
    const poseNow = (d as unknown as { telegraphPose: string | null }).telegraphPose;
    mark("ejecucion", `${t}: telégrafo no expira (pose=${poseNow} end=${JSON.stringify(end)})`,
      poseNow != null || (end.lean !== base.lean && Math.abs(end.lean - base.lean) > 1e-9 && tg.pose === "lean_blade"));
    d.dispose();
  }
}
// --- Simulación pura por semilla: emisión con pose/wind, cue intacto y repliegue ---
const observed = new Map<string, number>();
let poseCarrying = 0;
for (let seed = FROM; seed < FROM + N; seed++) {
  const r = rng(seed);
  const eliteKind = ["elite", "cyberelite", "cybercaptain", "commander"][Math.floor(r() * 4)];
  const muteKind = r() < 0.5 ? "glitch" : "caster";
  const extra = ["guardian", "large", "basic", "cyberpistol", "sturdy", "gunner", "cyberrifle"].sort(() => r() - 0.5).slice(0, 2 + Math.floor(r() * 3));
  const kinds = [eliteKind, muteKind, "medic", "sniper", ...extra];
  const a0 = r() * Math.PI * 2;
  const elitePos = { x: Math.cos(a0) * 12, z: Math.sin(a0) * 12 };
  const members: SquadMember[] = kinds.map((key, i) => {
    let pos: { x: number; z: number };
    if (i === 0) pos = elitePos;
    else if (i === 1) pos = { x: elitePos.x + 2, z: elitePos.z };
    else { const a = a0 + Math.PI + (r() - 0.5) * 1.2, d = 14 + r() * 12; pos = { x: Math.cos(a) * d, z: Math.sin(a) * d }; }
    return { num: i + 1, key, pos, alive: true, sees: false, reach: ["gunner", "cyberrifle", "cyberelite", "cybercaptain", "sniper", "commander", "elite"].includes(key) ? 20 : 0, hurt: i === 4 ? 0.8 : 0, shots: key === "sniper" ? 5 : undefined };
  });
  const byNum = new Map(members.map((m) => [m.num, m]));
  const squad = new Squad();
  let seedPose = 0, seedRetreat = 0;
  for (let tick = 0; tick < 120; tick++) {
    if (tick === 60) members[0].alive = false;
    members.forEach((m, i) => { m.sees = (((tick >> 2) + i) % 2 === 0) && m.alive; });
    const out = squad.tick(0.25, tick * 0.25, members, { x: 0, z: 0 }, () => [], {});
    for (const c of out.callouts) {
      observed.set(c.situacion, (observed.get(c.situacion) ?? 0) + 1);
      if (c.situacion === "order_retreat") seedRetreat++;
      const withPose = (c as unknown as { pose?: string }).pose;
      const withWind = (c as unknown as { wind?: number }).wind;
      if (withPose) {
        seedPose++; poseCarrying++;
        mark("emision", `s${seed} t${tick} ${c.situacion} pose=${withPose} wind=${withWind}`, withWind !== TELEGRAPH_SECONDS || poseToCue.get(withPose) !== c.situacion);
      }
    }
  }
  mark("emision", `s${seed}: ningún aviso llevó pose (roleTelegraph sin consumir)`, seedPose === 0);
  mark("repliegue", `s${seed}: el repliegue por élite caído dejó de emitirse`, seedRetreat === 0);
  mark("cue", `s${seed}: charge/healing ausentes`, !(observed.has("charge") && observed.has("healing")));
}
// --- Repliegue puro intacto: eliteDownAlert sigue resolviendo y la rama de squad.ts sigue oponiéndolo ---
{
  const alert = eliteDownAlert(
    [{ id: 1, pos: { x: 12, z: 0 }, alive: false, kind: "elite" }, { id: 2, pos: { x: 14, z: 0 }, alive: true, kind: "glitch" }, { id: 3, pos: { x: -20, z: 0 }, alive: true, kind: "gunner" }],
    "elite", { x: 12, z: 0 });
  mark("repliegue", `eliteDownAlert=${JSON.stringify(alert)}`, !alert || alert.situacion !== "order_retreat");
  mark("repliegue", "squad.ts ya no opone el repliegue al aviso de élite (retreatT)", !/retreatT = RETREAT_SECONDS/.test(srcSquad));
  mark("cue", "squad.ts:141 ya no lee .cue del telégrafo", !/roleTelegraph\(t\.tactic\)\.cue|tg\.cue/.test(srcSquad));
}
const out: Record<string, unknown> = {
  semillas: [FROM, FROM + N - 1],
  obs: { emitidas: [...observed.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}=${v}`), conPose: poseCarrying },
  categorias: {},
};
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
