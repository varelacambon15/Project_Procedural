// Avisos «kill»/«taunt»: emisor puro de baja (squadai.killCallout, relevo en waves.playerDown main.ts:1891)\n// y chulería al perder al jugador (Squad.tick). Guarda MUTE de squad.ts. Banco existente (radio.ts:7, indice.json).\n// Uso: npx vite-node tools/avisos-kill-taunt.ts [semillas=2000] [desde=1]
import "../tests/fakedom";
import { readFileSync } from "node:fs";
import { Squad, type SquadMember } from "../src/game/squad";
import * as squadai from "../src/game/squadai";
import { rng } from "../src/game/raidgen";

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
type Cat = "emisores" | "kill" | "taunt" | "mudos" | "intactos";
const cats: Cat[] = ["emisores", "kill", "taunt", "mudos", "intactos"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 6 && ej[c]!.push(s); } };

const srcSquad = readFileSync("src/game/squad.ts", "utf8");
const srcSquadai = readFileSync("src/game/squadai.ts", "utf8");
const srcWaves = readFileSync("src/game/waves.ts", "utf8");
const srcMain = readFileSync("src/game/main.ts", "utf8");
const srcRadio = readFileSync("src/game/radio.ts", "utf8");
const MUTE = new Set([...(srcSquad.match(/const MUTE = new Set\(\[([^\]]+)\]\)/)?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1]));
const habla = (k: string) => !MUTE.has(k);
const killCallout = (squadai as unknown as { killCallout?: (m: readonly { id: number; pos: { x: number; z: number }; alive: boolean; kind: string }[], at: { x: number; z: number }, h?: (k: string) => boolean) => { situacion: string; num: number } | null }).killCallout;

// --- Emisores citados: kill puro + relevo waves + llamada main; taunt en Squad.tick ---
{
  mark("emisores", "squadai sin killCallout puro", typeof killCallout !== "function");
  mark("emisores", "waves.playerDown no usa el emisor puro killCallout", !/killCallout\(/.test(srcWaves));
  mark("emisores", "main.ts ya no llama waves.playerDown() al caer el jugador (main.ts:1891)", !/waves\.playerDown\(\)/.test(srcMain));
  mark("emisores", "squad.ts sin emisor taunt (situacion: \"taunt\")", !/situacion: "taunt"/.test(srcSquad));
  mark("emisores", "radio.ts sin kill/taunt en SITUATIONS (radio.ts:7)", !/"kill"/.test(srcRadio) || !/"taunt"/.test(srcRadio));
  const raw = JSON.parse(readFileSync("assets/sonidos/voces/indice.json", "utf8")) as { situacion: string }[];
  mark("emisores", "banco sin líneas kill/taunt", !raw.some((e) => e.situacion === "kill") || !raw.some((e) => e.situacion === "taunt"));
  void srcSquadai;
}
// --- Kill puro por semilla: habla el vivo más cercano que tenga voz ---
const killOut = new Map<string, number>();
for (let seed = FROM; seed < FROM + N; seed++) {
  const r = rng(seed);
  const mkinds = ["glitch", "caster", "warden", "gunner", "medic", "sniper", "basic"];
  const at = { x: (r() - 0.5) * 20, z: (r() - 0.5) * 20 };
  const members = mkinds.map((kind, i) => {
    const a = r() * Math.PI * 2, d = 1 + r() * 20;
    return { id: i + 1, kind, pos: { x: at.x + Math.cos(a) * d, z: at.z + Math.sin(a) * d }, alive: r() > 0.2 };
  });
  // (el mudo más cercano a propósito en la mitad de las semillas)
  if (seed % 2 === 0) { members[0].pos = { ...at }; members[0].alive = true; }
  if (typeof killCallout !== "function") { mark("kill", `s${seed}: killCallout ausente`, true); continue; }
  const got = killCallout(members, at, habla);
  const speakers = members.filter((m) => m.alive && habla(m.kind));
  const want = speakers.length ? speakers.reduce((b, m) => (Math.hypot(m.pos.x - at.x, m.pos.z - at.z) < Math.hypot(b.pos.x - at.x, b.pos.z - at.z) ? m : b)) : null;
  mark("kill", `s${seed}: got=${JSON.stringify(got)} want=${want?.id ?? "null"}`, want ? !got || got.situacion !== "kill" || got.num !== want.id : got !== null);
  if (got) {
    killOut.set(got.situacion, (killOut.get(got.situacion) ?? 0) + 1);
    const sp = members.find((m) => m.id === got.num);
    mark("mudos", `s${seed}: kill hablado por ${sp?.kind}`, !sp || MUTE.has(sp.kind));
  }
}
// --- Taunt por semilla: se le ve 1 s, se esconde 20 s; una chulería por episodio, de quien tenga voz ---
const seen = new Map<string, number>();
for (let seed = FROM; seed < FROM + N; seed++) {
  const r = rng(seed);
  const player = { x: 12 + (r() - 0.5) * 4, z: (r() - 0.5) * 4 };
  const kinds: [string, number, number][] = [["glitch", player.x - 2, player.z], ["gunner", player.x + 3, player.z + 1], ["medic", player.x - 12, player.z + 6], ["sniper", player.x + 14, player.z - 5], ["elite", player.x + 6, player.z - 9]];
  const members: SquadMember[] = kinds.map(([key, x, z], i) => ({ num: i + 1, key, pos: { x: x + (r() - 0.5) * 2, z: z + (r() - 0.5) * 2 }, alive: true, sees: true, reach: 20, shots: key === "sniper" ? 5 : undefined }));
  const byNum = new Map(members.map((m) => [m.num, m]));
  const squad = new Squad();
  let taunts = 0;
  for (let tick = 0; tick < 90; tick++) {
    members.forEach((m) => { m.sees = tick < 4; });
    if (tick === 40) members[4].alive = false; // (cae el élite durante el escondite: man_down/repliegue siguen su curso)
    const out = squad.tick(0.25, tick * 0.25, members, player, () => [], {});
    for (const c of out.callouts) {
      seen.set(c.situacion, (seen.get(c.situacion) ?? 0) + 1);
      if (c.situacion === "kill" || c.situacion === "taunt") {
        const sp = byNum.get(c.num);
        mark("mudos", `s${seed} t${tick} ${c.situacion} por ${sp?.key}`, !sp || MUTE.has(sp.key));
        if (c.situacion === "taunt") taunts++;
      }
    }
  }
  mark("taunt", `s${seed}: taunts=${taunts} (esperado 1 por episodio escondido)`, taunts !== 1);
}
// --- Intactos citados: cue de rol, man_down/lost/repliegue siguen emitiéndose en el escenario ---
{
  for (const s of ["charge", "healing", "man_down", "lost", "order_retreat", "spot"]) {
    mark("intactos", `escenario sin ${s} en 2000 semillas`, !(seen.get(s) ?? 0));
  }
  mark("intactos", "squad.ts ya no lee el cue de roleTelegraph (cue de rol)", !/roleTelegraph\(t\.tactic\)\.cue/.test(srcSquad));
  mark("intactos", "squad.ts sin rama de repliegue (retreatT)", !/retreatT = RETREAT_SECONDS/.test(srcSquad));
}
const out: Record<string, unknown> = {
  semillas: [FROM, FROM + N - 1],
  obs: { emitidas: [...seen.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}=${v}`), mudos: [...MUTE].sort(), killPuro: [...killOut.entries()] },
  categorias: {},
};
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
