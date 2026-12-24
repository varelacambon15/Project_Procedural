// Avisos de escuadra: productor puro (squad.ts/squadai.ts) → roleTelegraph → radio (radio.ts, waves.ts:476).
// La reproducción y la pose en escena son del llamador Three: se miden por parseo citado, no se ejecutan.
// Uso: npx vite-node tools/squad-avisos.ts [semillas=2000] [desde=1]
import "../tests/fakedom";
import { readFileSync, readdirSync } from "node:fs";
import { Squad, type SquadMember } from "../src/game/squad";
import {
  TELEGRAPH_SECONDS, assignTactics, baseTactic, roleTelegraph, type Tactic,
} from "../src/game/squadai";
import { KINDS } from "../src/game/dummies";
import { rng } from "../src/game/raidgen";

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
type Cat = "telegraph" | "tacticas" | "emision" | "mudos" | "banco" | "sinProductor" | "cableado";
const cats: Cat[] = ["telegraph", "tacticas", "emision", "mudos", "banco", "sinProductor", "cableado"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 6 && ej[c]!.push(s); } };

const srcSquad = readFileSync("src/game/squad.ts", "utf8");
const srcSquadai = readFileSync("src/game/squadai.ts", "utf8");
const srcRadio = readFileSync("src/game/radio.ts", "utf8");
const quoted = (s: string) => [...s.matchAll(/"(\w+)"/g)].map((m) => m[1]);
const SITUATIONS = new Set(quoted(srcRadio.match(/const SITUATIONS = new Set\(\[([\s\S]*?)\]\);/)?.[1] ?? ""));
const VOICES = quoted(srcRadio.match(/const VOICES = \[([^\]]+)\]/)?.[1] ?? "");
const MUTE = new Set(quoted(srcSquad.match(/const MUTE = new Set\(\[([^\]]+)\]\)/)?.[1] ?? ""));
const TACTICS: Tactic[] = ["press", "flank", "cover", "snipe", "shield", "heal", "support"];

// --- roleTelegraph: retardo declarado (0,5 s, squadai.ts:24-25), pose y cue por papel ---
{
  mark("telegraph", `TELEGRAPH_SECONDS=${TELEGRAPH_SECONDS}`, TELEGRAPH_SECONDS !== 0.5);
  const poses: string[] = [], cues = new Map<string, string>();
  for (const t of TACTICS) {
    const tg = roleTelegraph(t);
    poses.push(tg.pose);
    if (cues.has(tg.cue)) cues.set(tg.cue, `${cues.get(tg.cue)},${t}`); else cues.set(tg.cue, t);
    mark("telegraph", `${t}: wind=${tg.wind} pose=${tg.pose} cue=${tg.cue}`, tg.wind !== TELEGRAPH_SECONDS || !tg.pose.trim() || !SITUATIONS.has(tg.cue));
  }
  mark("telegraph", `poses únicas (${poses.join(",")})`, new Set(poses).size !== poses.length);
  const emittedCues = TACTICS.filter((t) => t !== "cover").map((t) => roleTelegraph(t).cue); // (squad.ts:140 excluye cover)
  mark("telegraph", `cues emitidos únicos (${emittedCues.join(",")})`, new Set(emittedCues).size !== emittedCues.length);
}

// --- Tácticas: todo tipo de KINDS tiene papel base válido; assignTactics solo reparte de la unión ---
{
  for (const k of Object.keys(KINDS)) mark("tacticas", `${k} base=${baseTactic(k)}`, !TACTICS.includes(baseTactic(k)));
}

// --- Simulación pura por semilla: Squad.tick con élite que muere junto a un mudo ---
const observed = new Map<string, number>();
const RANGED = new Set(["gunner", "cyberrifle", "cyberelite", "cybercaptain", "sniper", "commander", "elite"]);
const REST = ["guardian", "large", "basic", "cyberpistol", "sturdy", "gunner", "cyberrifle"];
for (let seed = FROM; seed < FROM + N; seed++) {
  const r = rng(seed);
  const eliteKind = ["elite", "cyberelite", "cybercaptain", "commander"][Math.floor(r() * 4)];
  const muteKind = r() < 0.5 ? "glitch" : "caster";
  const extra = [...REST].sort(() => r() - 0.5).slice(0, 2 + Math.floor(r() * 3));
  const kinds = [eliteKind, muteKind, "medic", "sniper", ...extra];
  const a0 = r() * Math.PI * 2;
  const elitePos = { x: Math.cos(a0) * 12, z: Math.sin(a0) * 12 };
  const members: SquadMember[] = kinds.map((key, i) => {
    let pos: { x: number; z: number };
    if (i === 0) pos = elitePos;
    else if (i === 1) pos = { x: elitePos.x + 2, z: elitePos.z };
    else { const a = a0 + Math.PI + (r() - 0.5) * 1.2, d = 14 + r() * 12; pos = { x: Math.cos(a) * d, z: Math.sin(a) * d }; }
    return {
      num: i + 1, key, pos, alive: true, sees: false,
      reach: RANGED.has(key) ? 20 : 0,
      hurt: i === 4 ? 0.8 : 0,
      shots: key === "sniper" ? 5 : undefined,
    };
  });
  const byNum = new Map(members.map((m) => [m.num, m]));
  const orders = assignTactics(members.map((m) => ({ id: m.num, pos: m.pos, alive: m.alive, kind: m.key, hurt: m.hurt })), { x: 0, z: 0 });
  mark("tacticas", `s${seed} assignTactics ⊆ unión`, [...orders.values()].some((o) => !TACTICS.includes(o.tactic)));
  const squad = new Squad();
  for (let tick = 0; tick < 120; tick++) {
    if (tick === 60) members[0].alive = false; // muere el élite, con el mudo a 2 m (dentro del radio de aviso)
    members.forEach((m, i) => { m.sees = (((tick >> 2) + i) % 2 === 0) && m.alive; });
    const out = squad.tick(0.25, tick * 0.25, members, { x: 0, z: 0 }, () => [], {});
    for (const c of out.callouts) {
      observed.set(c.situacion, (observed.get(c.situacion) ?? 0) + 1);
      const sp = byNum.get(c.num);
      mark("emision", `s${seed} t${tick} situacion=${c.situacion} num=${c.num}`, !SITUATIONS.has(c.situacion) || !sp);
      if (sp) mark("mudos", `s${seed} t${tick} ${c.situacion} hablada por ${sp.key}`, MUTE.has(sp.key));
      else mark("mudos", `s${seed} t${tick} ${c.situacion} sin miembro`, true);
    }
  }
}
// --- Banco de radio (índice en solo lectura): situaciones y voces declaradas, cobertura por voz ---
{
  const raw = JSON.parse(readFileSync("assets/sonidos/voces/indice.json", "utf8")) as { voz: string; situacion: string }[];
  const bankSits = new Set(raw.map((e) => e.situacion));
  mark("banco", `situaciones banco=${[...bankSits].sort().join(",")} radio=${[...SITUATIONS].sort().join(",")}`,
    [...bankSits].some((s) => !SITUATIONS.has(s)) || [...SITUATIONS].some((s) => !bankSits.has(s)));
  for (const s of SITUATIONS) for (const v of VOICES) {
    mark("banco", `${v}:${s}`, !raw.some((e) => e.voz === v && e.situacion === s));
  }
  for (const e of raw) mark("banco", `entrada ${e.voz}:${e.situacion}`, !VOICES.includes(e.voz) || !SITUATIONS.has(e.situacion));
}
// --- Productores declarados: literales de escuadra + cues de roleTelegraph (cover excluido en squad.ts:140) ---
{
  const produced = new Set<string>([
    ...[...srcSquad.matchAll(/situacion: "(\w+)"/g)].map((m) => m[1]),
    ...[...srcSquadai.matchAll(/situacion: "(\w+)"/g)].map((m) => m[1]),
    ...TACTICS.filter((t) => t !== "cover").map((t) => roleTelegraph(t).cue),
  ]);
  for (const s of SITUATIONS) mark("sinProductor", `${s} sin emisor en la escuadra`, !produced.has(s));
}
// --- Cableado pose/wind: ¿algún consumidor lee .wind/.pose de roleTelegraph en src/game? ---
{
  let reads = 0;
  for (const f of readdirSync("src/game")) {
    if (!f.endsWith(".ts")) continue;
    reads += [...readFileSync(`src/game/${f}`, "utf8").matchAll(/roleTelegraph\([^)]*\)\.(wind|pose)/g)].length;
  }
  mark("cableado", `lecturas de wind/pose en src/game=${reads} (squad.ts:141 solo lee .cue)`, reads === 0);
  mark("cableado", "TELEGRAPH_SECONDS solo en squadai.ts", (readdirSync("src/game").filter((f) => f.endsWith(".ts") && readFileSync(`src/game/${f}`, "utf8").includes("TELEGRAPH_SECONDS")).join(",")) !== "squadai.ts");
}
const out: Record<string, unknown> = {
  semillas: [FROM, FROM + N - 1],
  obs: { emitidas: [...observed.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}=${v}`), mudos: [...MUTE].sort() },
  categorias: {},
};
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
