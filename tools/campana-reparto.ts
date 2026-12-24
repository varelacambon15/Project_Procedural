// Reparto de la campaña «Into the ProcNet»: mide SOLO lo declarado en campaign.ts/campaign.json/
// procnetlevels.ts sobre datos puros (generateLevel + planLevel sembrados, HAND_LEVELS convertidos).
// La firma de cada etapa se replica tal cual (campaign.ts:199-202: rng+shuffle sobre OBJ_POOL:189)
// porque SIGNATURE no se exporta. Uso: npx vite-node tools/campana-reparto.ts [semillas=2000] [desde=1]
import "../tests/fakedom";
import { KINDS } from "../src/game/dummies";
import {
  LEVELS_PER_STAGE, STAGES, STAGE_KINDS, generateLevel, planLevel, validateLevels, type CampaignLevel,
} from "../src/game/campaign";
import { rng } from "../src/game/raidgen";
import { HAND_LEVELS, handLevel, solveHandLevel, toCampaignLevel } from "../src/game/procnetlevels";

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
const POOL = ["clear", "eliminate", "hack", "destroy", "retrieve", "survive", "escort", "zone", "sabotage", "collect", "chase", "power", "precision", "rescue"];
const SHORT = ["clear", "eliminate", "hack", "destroy", "survive", "sabotage", "power", "precision", "rescue"];
const shuffle = <T,>(r: () => number, items: readonly T[]) => { const o = [...items]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
const SIGNATURE = STAGES.map((_, i) => shuffle(rng((0x51ed2701 ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0), POOL).slice(0, 2));
const inRoom = (l: CampaignLevel) => l.objectives.filter((o) => o.type !== "extract");

type Cat = "salas" | "boss" | "cadena" | "e1l1" | "variedad" | "firma" | "dificultad" | "eventos" | "recompensaGen" | "plan" | "tiposEtapa" | "mano";
const cats: Cat[] = ["salas", "boss", "cadena", "e1l1", "variedad", "firma", "dificultad", "eventos", "recompensaGen", "plan", "tiposEtapa", "mano"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 5 && ej[c]!.push(s); } };

for (let e = 1; e <= STAGES.length; e++) {
  const kinds = STAGE_KINDS[e - 1], specials = kinds.filter((k) => k !== "normal").length;
  const consecutive = kinds.some((k, i) => i > 0 && k !== "normal" && kinds[i - 1] !== "normal");
  mark("tiposEtapa", `e${e} ${kinds.join(",")}`, specials !== 4 || consecutive || kinds[0] !== "normal" || kinds[9] !== "normal");
}
for (const h of HAND_LEVELS) {
  const l = toCampaignLevel(h), s = solveHandLevel(h);
  const fields = !h.id.trim() || !h.name.es.trim() || !h.name.en.trim() || !h.idea.trim() || !h.objectives.length
    || h.rooms.some((r) => !r.id.trim() || !r.style || !r.shape || r.enemies.some((k) => !(k in KINDS)));
  const p = planLevel(l, 7);
  mark("mano", h.id, fields || validateLevels([l]).length > 0 || !s.completable || s.errors.length > 0 || s.unreachable.length > 0 || p.rooms.length !== l.rooms);
  const st = STAGES[h.e - 1];
  mark("recompensaGen", `${h.id} mano`, h.n < LEVELS_PER_STAGE && l.reward.credits !== st.reward.credits + st.reward.creditsStep * (h.n - 1));
}

for (let seed = FROM; seed < FROM + N; seed++) {
  let prevDiff = -1;
  for (let e = 1; e <= STAGES.length; e++) {
    const levels = Array.from({ length: LEVELS_PER_STAGE }, (_, k) => generateLevel(e, k + 1, seed));
    const typesOf = levels.map((l) => inRoom(l).map((o) => o.type));
    const distinct = new Set(typesOf.flat().filter((t) => t !== "boss")).size;
    const comboKey = (ts: string[]) => [...ts].sort().join(",");
    const consec = typesOf.some((ts, i) => i > 0 && comboKey(ts.filter((t) => t !== "boss")) === comboKey(typesOf[i - 1].filter((t) => t !== "boss")));
    mark("variedad", `s${seed} e${e} distintos=${distinct}${consec ? " combo" : ""}`, distinct < 8 || consec);
    const counts = new Map<string, number>();
    for (const t of typesOf.flat()) if (t !== "boss") counts.set(t, (counts.get(t) ?? 0) + 1);
    mark("firma", `s${seed} e${e} ${SIGNATURE[e - 1].join("+")} -> ${SIGNATURE[e - 1].map((t) => counts.get(t) ?? 0).join("/")}`, SIGNATURE[e - 1].some((t) => (counts.get(t) ?? 0) < 3));
    levels.forEach((l, k) => {
      const n = k + 1, st = STAGES[e - 1], ir = inRoom(l), types = l.objectives.map((o) => o.type);
      mark("salas", `s${seed} ${l.id} rooms=${l.rooms}`, !(l.rooms >= 3 && l.rooms <= 6));
      mark("boss", `s${seed} ${l.id} ${types.join(",")}`, n === LEVELS_PER_STAGE
        ? !(types.at(-1) === "boss" && l.objectives.at(-1)!.boss === st.boss && types.filter((t) => t === "boss").length === 1 && !types.includes("extract"))
        : types.includes("boss"));
      mark("cadena", `s${seed} ${l.id} ${types.join(",")}`, n === LEVELS_PER_STAGE
        ? !(ir.length >= 2 && ir.length <= 3 && new Set(ir.slice(0, -1).map((o) => o.type)).size === ir.length - 1 && ir.slice(0, -1).every((o) => SHORT.includes(o.type)))
        : !(types.at(-1) === "extract" && ir.length >= 2 && ir.length <= 4 && new Set(types).size === types.length && ir.every((o) => POOL.includes(o.type))));
      if (e === 1 && n === 1) mark("e1l1", `s${seed} ${types.join(",")} rooms=${l.rooms}`, !(ir.every((o) => ["clear", "hack", "destroy"].includes(o.type)) && l.rooms <= 4));
      mark("dificultad", `s${seed} ${l.id} diff=${l.difficulty}`, l.difficulty !== st.difficulty || l.difficulty < prevDiff);
      prevDiff = l.difficulty;
      const evRooms = (l.events ?? []).map((ev) => ev.room);
      mark("eventos", `s${seed} ${l.id} ev=${evRooms.join(",")}`, (l.events ?? []).length > (n === LEVELS_PER_STAGE ? 1 : 2) || new Set(evRooms).size !== evRooms.length || evRooms.some((r) => !(Number.isInteger(r) && r >= 1 && r <= l.rooms)));
      if (n < LEVELS_PER_STAGE) mark("recompensaGen", `s${seed} ${l.id} credits=${l.reward.credits} esperado=${st.reward.credits + st.reward.creditsStep * (n - 1)}`, l.reward.credits !== st.reward.credits + st.reward.creditsStep * (n - 1));
      const p = planLevel(l, seed), got = p.rooms.filter((r) => r.objective).map((r) => r.objective!.type);
      mark("plan", `s${seed} ${l.id}`, p.rooms.length !== l.rooms || got.join(",") !== ir.map((o) => o.type).join(",")
        || (types.includes("boss") && p.rooms.at(-1)?.objective?.type !== "boss") || !(p.chestRoom >= 1 && p.chestRoom <= l.rooms));
    });
  }
}
const out: Record<string, unknown> = { semillas: [FROM, FROM + N - 1], firmas: SIGNATURE, categorias: {} };
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
