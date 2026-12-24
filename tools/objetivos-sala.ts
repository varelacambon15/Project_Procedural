// Reparto de objetivos de incursión: mide SOLO lo declarado en raidgen.ts:491-530 y roomtask.ts:261,
// no cubierto ya en campana-reparto (límites y «nunca en la primera sala», allí a 0).
// Uso: npx vite-node tools/objetivos-sala.ts [semillas=2000] [desde=1]
import "../tests/fakedom";
import { generateRaid } from "../src/game/raidgen";
import { TASK_KINDS, isTask } from "../src/game/roomtask";
import { ROOM_EVENTS } from "../src/game/roomevent";

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
const NEED = { escort: 90, defend: 60, reactor: 90, hack: 60, hunt: 40 } as const; // roomtask.ts:261
const GOALS = new Set(["purge", "waves", "timed", ...TASK_KINDS]); // raidgen.ts:22

type Cat = "compatArea" | "escortRecorrido" | "duplicados" | "conteoRegla" | "goalConjunto" | "mapaIdentico" | "forzadoUnico" | "eventosRegla";
const cats: Cat[] = ["compatArea", "escortRecorrido", "duplicados", "conteoRegla", "goalConjunto", "mapaIdentico", "forzadoUnico", "eventosRegla"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 6 && ej[c]!.push(s); } };
const strip = (rooms: unknown) => JSON.stringify((rooms as Record<string, unknown>[]).map(({ goal: _g, limit: _l, event: _e, ...r }) => r));

for (let seed = FROM; seed < FROM + N; seed++) {
  const size = ([6, 8, 10] as const)[seed % 3], difficulty = (seed % 3) as 0 | 1 | 2;
  const opt = { rooms: size, difficulty, objectives: true };
  const m = generateRaid(seed, opt), plain = generateRaid(seed, { rooms: size, difficulty });
  const fights = m.rooms.filter((x) => x.kind === "fight");
  const tasks = fights.filter((f) => isTask(f.goal));
  const tag = `s${seed} rooms=${size} d${difficulty}`;
  for (const f of tasks) {
    const need = NEED[f.goal as keyof typeof NEED];
    mark("compatArea", `${tag} sala${f.i} ${f.goal} ${f.w}x${f.d} (huella ${(f.w * f.d) * 0.25} ≤ ${need})`, !((f.w * f.d) * 0.25 > need));
    if (f.goal === "escort") mark("escortRecorrido", `${tag} sala${f.i} ${f.w}x${f.d}`, !(Math.max(f.w, f.d) >= 24));
  }
  const kinds = tasks.map((f) => f.goal);
  mark("duplicados", `${tag}: ${kinds.join(",")}`, new Set(kinds).size !== kinds.length && new Set(kinds).size < TASK_KINDS.length);
  mark("conteoRegla", `${tag}: ${tasks.length}/${fights.length}`, tasks.length > Math.floor(fights.length / 2) || (fights.length >= 3 && tasks.length < 1));
  for (const r of m.rooms) mark("goalConjunto", `${tag} sala${r.i} ${r.kind}/${r.goal}`, !GOALS.has(r.goal) || (isTask(r.goal) && r.kind !== "fight"));
  mark("mapaIdentico", tag, strip(m.rooms) !== strip(plain.rooms) || JSON.stringify(m.corridors) !== JSON.stringify(plain.corridors) || m.palette !== plain.palette || m.theme !== plain.theme);
  const forced = m.rooms.filter((r, i) => plain.rooms[i].goal === "timed" && isTask(r.goal)).length;
  mark("forzadoUnico", `${tag}: forzados=${forced}`, forced > 1);
  const evRooms = fights.map((f, k) => ({ f, k })).filter(({ f }) => f.event);
  const evBad = evRooms.some(({ f, k }) => k === 0 || f.goal !== "purge" || !ROOM_EVENTS.includes(f.event!))
    || new Set(evRooms.map(({ f }) => f.event)).size !== evRooms.length
    || evRooms.length > Math.max(1, Math.round(fights.length / 3))
    || m.rooms.some((r) => r.kind !== "fight" && r.event);
  mark("eventosRegla", `${tag}: eventos=${evRooms.map(({ f }) => f.event).join(",")}`, evBad);
}
const out: Record<string, unknown> = { semillas: [FROM, FROM + N - 1], categorias: {} };
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
