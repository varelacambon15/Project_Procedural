// Remapeo de tipo de objetivo al empezar la sala (raid.ts:393): si el tipo pedido no cabe
// (taskFits, roomtask.ts:261), se cambia al primero de TASK_KINDS que sí cabe. Contrato medido:
// identidad si cabe; si no, el primer tipo que cabe Y puede asignarse (la escolta exige recorrido
// >=24, raidgen.ts:515; su ruta mide 26-35 m, roomtask.ts:272); null (false) si ninguno cabe.
// Sin helper exportado en roomtask, lo ejecutado es la réplica fiel de la línea vieja (declarado en obs).
// Uso: npx vite-node tools/raid-remap.ts [semillas=2000] [desde=1]
import "../tests/fakedom";
import { readFileSync } from "node:fs";
import * as roomtask from "../src/game/roomtask";
import { rng } from "../src/game/raidgen";

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
type Cat = "remap" | "identidad" | "consumo" | "intactos";
const cats: Cat[] = ["remap", "identidad", "consumo", "intactos"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 6 && ej[c]!.push(s); } };

const srcRaid = readFileSync("src/game/raid.ts", "utf8");
const srcRoom = readFileSync("src/game/roomtask.ts", "utf8");
const srcGen = readFileSync("src/game/raidgen.ts", "utf8");
const TH: Record<string, number> = { escort: 90, defend: 60, reactor: 90, hack: 60, hunt: 40 };
const fitsSpec = (kind: string, area: number) => area * 0.25 > TH[kind];
const specOf = (kind: string, area: number, w: number, d: number): string | null =>
  fitsSpec(kind, area) ? kind : (roomtask.TASK_KINDS.find((x) => fitsSpec(x, area) && (x !== "escort" || Math.max(w, d) >= 24)) ?? null);
/** Réplica fiel de raid.ts:393 viejo: primer TASK_KINDS que cabe, sin mirar el recorrido. */
const replicaOld = (kind: string, area: number): string | null =>
  fitsSpec(kind, area) ? kind : (roomtask.TASK_KINDS.find((x) => fitsSpec(x, area)) ?? null);
const remapTaskKind = (roomtask as unknown as { remapTaskKind?: (kind: string, g: { area: number }, w: number, d: number) => string | null }).remapTaskKind;
const ejecutado = (kind: string, area: number, w: number, d: number): string | null =>
  typeof remapTaskKind === "function" ? remapTaskKind(kind, { area }, w, d) : replicaOld(kind, area);

// --- Remapeo por semilla sobre salas sintéticas del dominio del reparto (escolta solo con recorrido) ---
let escortSinRecorrido = 0, remapeados = 0;
for (let seed = FROM; seed < FROM + N; seed++) {
  const r = rng(seed);
  const w = 6 + r() * 30, d = 6 + r() * 30;
  const area = w * d * (0.55 + r() * 0.4);
  const allowed = roomtask.TASK_KINDS.filter((k) => k !== "escort" || Math.max(w, d) >= 24);
  const kind = allowed[Math.floor(r() * allowed.length)];
  const got = ejecutado(kind, area, w, d);
  const want = specOf(kind, area, w, d);
  if (got === "escort" && Math.max(w, d) < 24 && kind !== "escort") escortSinRecorrido++;
  if (got !== null && got !== kind) remapeados++;
  mark("remap", `s${seed}: pide=${kind} sala=${w.toFixed(1)}x${d.toFixed(1)} area=${area.toFixed(0)} sale=${got} declarado=${want}`, got !== want);
  mark("identidad", `s${seed}: ${kind} cabía y salió ${got}`, fitsSpec(kind, area) && got !== kind);
}
// --- Consumo citado: helper puro en roomtask, usado en raid.ts, con su false si no cabe nada ---
{
  mark("consumo", "roomtask sin remapTaskKind exportado", typeof remapTaskKind !== "function" || !/export function remapTaskKind/.test(srcRoom));
  mark("consumo", "raid.ts no usa remapTaskKind en beginTask (raid.ts:393)", !/remapTaskKind\(/.test(srcRaid));
  mark("consumo", "sigue la línea vieja sin filtro de recorrido: TASK_KINDS.find((x) => taskFits(x, g))", /TASK_KINDS\.find\(\(x\) => taskFits\(x, g\)\)/.test(srcRaid));
  mark("consumo", "beginTask sin retorno false si no cabe ningún tipo", !/if \(!k\) return false/.test(srcRaid) && !/return false/.test(srcRaid.slice(srcRaid.indexOf("beginTask"), srcRaid.indexOf("beginTask") + 800)));
}
// --- Intactos citados: umbrales de taskFits, filtro del reparto y presa de hunt sin tocar ---
{
  mark("intactos", "umbrales de taskFits cambiados (roomtask.ts:261)", !srcRoom.includes("escort: 90, defend: 60, reactor: 90, hack: 60, hunt: 40"));
  mark("intactos", "filtro de recorrido del reparto tocado (raidgen.ts:515)", !srcGen.includes('k !== "escort" || Math.max(f.w, f.d) >= 24'));
  mark("intactos", "presa de hunt tocada en beginTask (raid.ts:395)", !srcRaid.includes('"cybercaptain", "cyberelite", "commander"'));
}
const out: Record<string, unknown> = {
  semillas: [FROM, FROM + N - 1],
  obs: { ejecutor: typeof remapTaskKind === "function" ? "remapTaskKind (roomtask)" : "replica vieja raid.ts:393", escortSinRecorrido, remapeados },
  categorias: {},
};
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
